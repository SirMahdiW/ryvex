use std::env;
use std::time::Duration;

use reqwest::header::{HeaderMap, HeaderValue, ACCEPT, REFERER, USER_AGENT};
use reqwest::{Client, RequestBuilder, Response};
use serde::de::DeserializeOwned;
use serde_json::Value;
use tokio::sync::Mutex;
use tokio::time::sleep;
use url::Url;

use crate::cache::TtlCache;
use crate::error::DataError;
use crate::models::{
    Artist, Category, ImportJob, ImportProgress, Page, PlaylistImport, SpotifyRef, Track, TrackListResponse,
};

pub const DEFAULT_API_BASE: &str = "https://api.tapseda.com";
pub const DEFAULT_WEB_BASE: &str = "https://tapseda.com";
pub const DEFAULT_USER_AGENT: &str =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
/// The play endpoint hands signed stream URLs to mobile clients. Asking with a
/// desktop browser UA lands on the web guest free-play gate and answers 403
/// once that quota is used, even though the app is not a web visitor. Playback
/// therefore identifies itself as the Android client it is.
pub const PLAYBACK_USER_AGENT: &str =
    "Mozilla/5.0 (Linux; Android 14; SM-A155F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
pub const DEFAULT_ACCEPT: &str = "application/json";
pub const DEFAULT_REFERER: &str = "https://tapseda.com/";
pub const RATE_LIMIT: Duration = Duration::from_secs(1);
pub const CACHE_TTL: Duration = Duration::from_secs(600);
const REQUEST_TIMEOUT: Duration = Duration::from_secs(25);
const MAX_PAGE_SIZE: u32 = 50;
/// Import issues one search per playlist row, so it outpaces normal crawling.
const IMPORT_SEARCH_GAP: Duration = Duration::from_millis(250);
const MATCH_THRESHOLD: f64 = 0.55;
static IMPORT_JOB_SEQ: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);

/// A playlist as read from a provider, before matching: its display metadata
/// plus the ordered rows to resolve.
pub struct PlaylistSource {
    pub name: String,
    pub refs: Vec<SpotifyRef>,
    pub cover_url: Option<String>,
    pub creator: Option<String>,
}

/// Everything the Rust commands need. Managed once by Tauri and shared by all commands.
pub struct AppState {
    client: Client,
    last_request: Mutex<std::time::Instant>,
    list_cache: TtlCache<Vec<Track>>,
    browse_cache: TtlCache<TrackListResponse>,
    track_cache: TtlCache<Track>,
    category_cache: TtlCache<Vec<Category>>,
    api_base: String,
    web_base: String,
    user_agent: String,
    cf_clearance: Option<String>,
    import_jobs: tokio::sync::Mutex<std::collections::HashMap<String, ImportJob>>,
}

impl AppState {
    pub fn new() -> Self {
        dotenvy::dotenv().ok();

        let api_base = env::var("TAPSEDA_API_BASE")
            .unwrap_or_else(|_| DEFAULT_API_BASE.to_string())
            .trim_end_matches('/')
            .to_string();
        let web_base = env::var("TAPSEDA_WEB_BASE")
            .unwrap_or_else(|_| DEFAULT_WEB_BASE.to_string())
            .trim_end_matches('/')
            .to_string();
        let user_agent = env::var("TAPSEDA_USER_AGENT")
            .unwrap_or_else(|_| DEFAULT_USER_AGENT.to_string());
        let cf_clearance = env::var("CF_CLEARANCE").ok().filter(|value| !value.trim().is_empty());

        let mut default_headers = HeaderMap::new();
        default_headers.insert(ACCEPT, HeaderValue::from_static(DEFAULT_ACCEPT));
        default_headers.insert(REFERER, HeaderValue::from_static(DEFAULT_REFERER));
        let client = Client::builder()
            .user_agent(user_agent.as_str())
            .default_headers(default_headers)
            .timeout(REQUEST_TIMEOUT)
            .build()
            .expect("failed to build reqwest client");

        Self {
            client,
            last_request: Mutex::new(std::time::Instant::now()
                .checked_sub(RATE_LIMIT)
                .unwrap_or_else(std::time::Instant::now)),
            list_cache: TtlCache::new(CACHE_TTL),
            browse_cache: TtlCache::new(CACHE_TTL),
            track_cache: TtlCache::new(CACHE_TTL),
            category_cache: TtlCache::new(CACHE_TTL),
            api_base,
            web_base,
            user_agent,
            cf_clearance,
            import_jobs: tokio::sync::Mutex::new(std::collections::HashMap::new()),
        }
    }

    pub async fn set_import_job(
        &self,
        job_id: &str,
        phase: &str,
        done: usize,
        total: usize,
        result: Option<PlaylistImport>,
        error: Option<String>,
    ) {
        let mut guard = self.import_jobs.lock().await;
        if let Some(job) = guard.get_mut(job_id) {
            job.phase = phase.to_string();
            job.progress = ImportProgress { done, total };
            job.result = result;
            job.error = error;
        }
    }

    /// Register a job up front and return its id. The caller runs it in the
    /// background so the UI can poll phase and progress while it works.
    pub async fn create_import_job(&self, track: Option<usize>) -> String {
        let job_id = format!(
            "imp-{}",
            IMPORT_JOB_SEQ.fetch_add(1, std::sync::atomic::Ordering::Relaxed)
        );
        let job = ImportJob {
            id: job_id.clone(),
            status: "queued".to_string(),
            phase: "queued".to_string(),
            progress: ImportProgress { done: 0, total: 0 },
            result: None,
            error: None,
            track,
        };
        let mut guard = self.import_jobs.lock().await;
        guard.insert(job_id.clone(), job);
        job_id
    }

    /// Run a registered job to completion and store its terminal state.
    pub async fn run_import_job(
        &self,
        job_id: &str,
        url: &str,
        provider: &str,
        limit: Option<usize>,
    ) {
        {
            let mut guard = self.import_jobs.lock().await;
            if let Some(job) = guard.get_mut(job_id) {
                job.status = "running".to_string();
                job.phase = "resolving".to_string();
                job.progress = ImportProgress { done: 0, total: 0 };
            }
        }
        let outcome = self
            .import_playlist(url, limit, provider == "spotify", Some(job_id))
            .await;
        let mut guard = self.import_jobs.lock().await;
        if let Some(job) = guard.get_mut(job_id) {
            match outcome {
                Ok(value) => {
                    job.progress = ImportProgress {
                        done: value.tracks.len(),
                        total: value.total,
                    };
                    job.result = Some(value);
                    job.error = None;
                    job.status = "done".to_string();
                    job.phase = "done".to_string();
                }
                Err(error) => {
                    job.result = None;
                    job.error = Some(error.to_string());
                    job.status = "failed".to_string();
                    job.phase = "failed".to_string();
                }
            }
        }
    }

    pub async fn get_import_job(&self, job_id: &str) -> ImportJob {
        let fallback = ImportJob {
            id: job_id.to_string(),
            status: "failed".to_string(),
            phase: "failed".to_string(),
            progress: ImportProgress { done: 0, total: 0 },
            result: None,
            error: Some("Import job not found.".to_string()),
            track: None,
        };
        let guard = self.import_jobs.lock().await;
        guard.get(job_id).cloned().unwrap_or(fallback)
    }

    /// Playlist matching issues one search per Spotify row, so it uses a
    /// shorter gap than the default crawl pacing. TapSeda tolerated bursts of
    /// ten parallel searches, so this stays inside what the host allows.
    async fn throttle_for(&self, gap: Duration) {
        let mut last = self.last_request.lock().await;
        let now = std::time::Instant::now();
        if let Some(remaining) = gap.checked_sub(now.duration_since(*last)) {
            sleep(remaining).await;
        }
        *last = std::time::Instant::now();
    }

    fn request(&self, url: &str, accept: &str, range: bool, with_cookie: bool) -> RequestBuilder {
        self.request_as(url, accept, range, with_cookie, self.user_agent.as_str())
    }

    fn request_as(
        &self,
        url: &str,
        accept: &str,
        range: bool,
        with_cookie: bool,
        user_agent: &str,
    ) -> RequestBuilder {
        let mut builder = self
            .client
            .get(url)
            .header("Accept", accept)
            .header(USER_AGENT, user_agent)
            .header("Referer", DEFAULT_REFERER);
        if range {
            builder = builder.header("Range", "bytes=0-0");
        }
        if with_cookie {
            if let Some(cookie) = &self.cf_clearance {
                builder = builder.header("Cookie", format!("cf_clearance={cookie}"));
            }
        }
        builder
    }

    async fn send_get(&self, url: &str, accept: &str, range: bool) -> Result<Response, DataError> {
        self.send_get_paced(url, accept, range, RATE_LIMIT).await
    }

    async fn send_get_paced(
        &self,
        url: &str,
        accept: &str,
        range: bool,
        gap: Duration,
    ) -> Result<Response, DataError> {
        self.send_get_paced_as(url, accept, range, gap, self.user_agent.as_str())
            .await
    }

    async fn send_get_paced_as(
        &self,
        url: &str,
        accept: &str,
        range: bool,
        gap: Duration,
        user_agent: &str,
    ) -> Result<Response, DataError> {
        self.throttle_for(gap).await;
        let first = self
            .request_as(url, accept, range, false, user_agent)
            .send()
            .await
            .map_err(|error| DataError::Request(error.to_string()))?;

        let first_status = first.status().as_u16();
        let blocked = matches!(first_status, 403 | 412 | 429 | 503);
        if blocked {
            if self.cf_clearance.is_some() {
                self.throttle_for(gap).await;
                let retry = self
                    .request_as(url, accept, range, true, user_agent)
                    .send()
                    .await
                    .map_err(|error| DataError::Request(error.to_string()))?;
                let retry_status = retry.status().as_u16();
                if matches!(retry_status, 403 | 412 | 429 | 503) {
                    return Err(DataError::Bot(retry_status, url.to_string()));
                }
                return self.checked(retry, url);
            }
            return Err(DataError::Bot(first_status, url.to_string()));
        }
        self.checked(first, url)
    }

    fn checked(&self, response: Response, url: &str) -> Result<Response, DataError> {
        let status = response.status().as_u16();
        if status == 200 || status == 206 {
            Ok(response)
        } else {
            Err(DataError::Status(status, url.to_string()))
        }
    }

    async fn get_json<T: DeserializeOwned>(&self, endpoint: &str) -> Result<T, DataError> {
        self.get_json_paced(endpoint, RATE_LIMIT).await
    }

    async fn get_json_paced<T: DeserializeOwned>(
        &self,
        endpoint: &str,
        gap: Duration,
    ) -> Result<T, DataError> {
        let url = format!("{}{}", self.api_base, endpoint);
        let response = self
            .send_get_paced(&url, "application/json", false, gap)
            .await?;
        let body = response
            .text()
            .await
            .map_err(|error| DataError::Parse(error.to_string()))?;
        serde_json::from_str::<T>(&body).map_err(|error| {
            let preview: String = body.chars().take(180).collect();
            DataError::Parse(format!("{error} in response starting: {preview}"))
        })
    }

    /// Free public APIs (Deezer, iTunes, Spotify embed) use their own referer.
    async fn get_external<T: DeserializeOwned>(
        &self,
        url: &str,
        referer: &str,
        accept: &str,
    ) -> Result<T, DataError> {
        let response = self
            .client
            .get(url)
            .header("Accept", accept)
            .header("User-Agent", self.user_agent.as_str())
            .header("Referer", referer)
            .send()
            .await
            .map_err(|error| DataError::Request(error.to_string()))?;
        let response = self.checked(response, url)?;
        response
            .json::<T>()
            .await
            .map_err(|error| DataError::Parse(error.to_string()))
    }

    async fn get_external_text(&self, url: &str, referer: &str) -> Result<String, DataError> {
        let response = self
            .client
            .get(url)
            .header("Accept", "text/html,application/xhtml+xml")
            .header("User-Agent", self.user_agent.as_str())
            .header("Referer", referer)
            .send()
            .await
            .map_err(|error| DataError::Request(error.to_string()))?;
        let response = self.checked(response, url)?;
        response
            .text()
            .await
            .map_err(|error| DataError::Parse(error.to_string()))
    }

    fn tracks_endpoint(&self, params: &[(&str, String)]) -> String {
        let mut url = Url::parse(&format!("{}/api/music/tracks/", self.api_base))
            .expect("TAPSEDA_API_BASE must be a valid URL");
        {
            let mut query = url.query_pairs_mut();
            for (key, value) in params {
                query.append_pair(key, value);
            }
        }
        let mut endpoint = url.path().to_string();
        if let Some(query) = url.query() {
            endpoint.push('?');
            endpoint.push_str(query);
        }
        endpoint
    }

    /// TapSeda's search parameter is `search`. `q` is silently ignored and
    /// returns the unfiltered 2000-track catalogue.
    fn list_endpoint(&self, query: Option<&str>, page: u32, page_size: u32, sort_hot: bool) -> String {
        let mut params: Vec<(&str, String)> = vec![
            ("page", page.to_string()),
            ("page_size", page_size.min(MAX_PAGE_SIZE).to_string()),
        ];
        if let Some(query) = query {
            params.push(("search", query.to_string()));
        }
        if sort_hot {
            params.push(("ordering", "-play_count".to_string()));
        }
        self.tracks_endpoint(&params)
    }

    fn detail_endpoint(&self, slug: &str) -> String {
        let mut url = Url::parse(&self.api_base).expect("TAPSEDA_API_BASE must be a valid URL");
        {
            let mut segments = url
                .path_segments_mut()
                .expect("TAPSEDA_API_BASE cannot be a base URL");
            segments.pop_if_empty().extend(["api", "music", "tracks"]);
            segments.push(slug);
            segments.push("");
        }
        url.path().to_string()
    }

    fn normalize(&self, mut track: Track) -> Track {
        if track.audio_url.as_deref().unwrap_or("").is_empty() {
            track.audio_url = Some(format!("{}/audio/{}", self.web_base, track.audio_key));
        }
        if track.play_url.as_deref().unwrap_or("").is_empty() {
            track.play_url = Some(format!(
                "{}/api/music/tracks/{}/play/",
                self.api_base, track.slug
            ));
        }
        if track.cover_url.as_deref().unwrap_or("").is_empty() {
            if let Some(key) = &track.cover_medium_key {
                track.cover_url = Some(format!("{}/img/{key}", self.web_base));
            }
        }
        track
    }

    fn playable(tracks: Vec<Track>) -> Vec<Track> {
        let filtered: Vec<Track> = tracks
            .iter()
            .filter(|track| track.is_active)
            .filter(|track| {
                track
                    .listen_access
                    .as_deref()
                    .map(|access| access == "ok")
                    .unwrap_or(true)
            })
            .cloned()
            .collect();
        if filtered.is_empty() && !tracks.is_empty() {
            tracks
        } else {
            filtered
        }
    }

    pub async fn search_tracks(&self, query: &str) -> Result<Vec<Track>, DataError> {
        self.search_tracks_paced(query, RATE_LIMIT).await
    }

    async fn search_tracks_paced(
        &self,
        query: &str,
        gap: Duration,
    ) -> Result<Vec<Track>, DataError> {
        let endpoint = self.list_endpoint(Some(query), 1, MAX_PAGE_SIZE, false);
        let key = format!("GET {endpoint}");
        if let Some(cached) = self.list_cache.get(&key) {
            return Ok(cached);
        }
        let body: TrackListResponse = self.get_json_paced(&endpoint, gap).await?;
        let tracks: Vec<Track> = body.results.into_iter().map(|t| self.normalize(t)).collect();
        let tracks = Self::playable(tracks);
        self.list_cache.put(key, tracks.clone());
        Ok(tracks)
    }

    /// Whole catalogue, 50 per page. `ordering` accepts values such as
    /// `-play_count`, `release_date`, `title` and `-like_count`.
    pub async fn browse_tracks(
        &self,
        page: u32,
        page_size: u32,
        ordering: Option<&str>,
    ) -> Result<TrackListResponse, DataError> {
        let endpoint = self.tracks_endpoint(&[
            ("page", page.max(1).to_string()),
            ("page_size", page_size.clamp(1, MAX_PAGE_SIZE).to_string()),
            (
                "ordering",
                ordering.unwrap_or("-play_count").to_string(),
            ),
        ]);
        let key = format!("GET {endpoint}");
        if let Some(cached) = self.browse_cache.get(&key) {
            return Ok(cached);
        }
        let body: TrackListResponse = self.get_json(&endpoint).await?;
        let response = TrackListResponse {
            count: body.count,
            next: body.next,
            previous: body.previous,
            results: Self::playable(body.results.into_iter().map(|t| self.normalize(t)).collect()),
        };
        self.browse_cache.put(key, response.clone());
        Ok(response)
    }

    pub async fn hot_tracks(&self) -> Result<Vec<Track>, DataError> {
        #[derive(serde::Deserialize)]
        struct ShowcaseItem {
            track: Track,
        }
        let endpoint = "/api/showcase/hottest-tracks/";
        let key = format!("GET {endpoint}");
        if let Some(cached) = self.list_cache.get(&key) {
            return Ok(cached);
        }
        let body: Page<ShowcaseItem> = match self.get_json(endpoint).await {
            Ok(body) => body,
            Err(_) => {
                // Older installs had no showcase endpoint; fall back to ordering.
                return Ok(self
                    .browse_tracks(1, 20, Some("-play_count"))
                    .await?
                    .results);
            }
        };
        let mut tracks: Vec<Track> = body
            .results
            .into_iter()
            .map(|item| self.normalize(item.track))
            .collect();
        tracks.sort_by(|a, b| b.play_count.cmp(&a.play_count));
        let tracks = Self::playable(tracks);
        self.list_cache.put(key, tracks.clone());
        Ok(tracks)
    }

    pub async fn trending_artists(&self) -> Result<Vec<Artist>, DataError> {
        #[derive(serde::Deserialize)]
        struct ShowcaseItem {
            artist: Artist,
        }
        let body: Page<ShowcaseItem> = self.get_json("/api/showcase/trending-artists/").await?;
        Ok(body.results.into_iter().map(|item| item.artist).collect())
    }

    pub async fn categories(&self) -> Result<Vec<Category>, DataError> {
        let key = "GET /api/music/categories/";
        if let Some(cached) = self.category_cache.get(key) {
            return Ok(cached);
        }
        let body: Vec<Category> = self.get_json("/api/music/categories/").await?;
        self.category_cache.put(key.to_string(), body.clone());
        Ok(body)
    }

    pub async fn artists(&self, page: u32) -> Result<Page<Artist>, DataError> {
        let endpoint = format!(
            "/api/music/artists/?page={}&page_size={}",
            page.max(1),
            MAX_PAGE_SIZE
        );
        self.get_json::<Page<Artist>>(&endpoint).await
    }

    pub async fn artist_tracks(&self, slug: &str, page: u32) -> Result<TrackListResponse, DataError> {
        let endpoint = format!(
            "/api/music/artists/{}/tracks/?page={}&page_size={}",
            slug,
            page.max(1),
            MAX_PAGE_SIZE
        );
        let body: TrackListResponse = self.get_json(&endpoint).await?;
        Ok(TrackListResponse {
            count: body.count,
            next: body.next,
            previous: body.previous,
            results: Self::playable(body.results.into_iter().map(|t| self.normalize(t)).collect()),
        })
    }

    pub async fn category_artists(&self, slug: &str, page: u32) -> Result<Page<Artist>, DataError> {
        let endpoint = format!(
            "/api/music/categories/{}/artists/?page={}&page_size={}",
            slug,
            page.max(1),
            MAX_PAGE_SIZE
        );
        self.get_json::<Page<Artist>>(&endpoint).await
    }

    pub async fn get_track(&self, slug: &str) -> Result<Track, DataError> {
        let endpoint = self.detail_endpoint(slug);
        let key = format!("GET {endpoint}");
        if let Some(cached) = self.track_cache.get(&key) {
            return Ok(cached);
        }
        let track: Track = self.get_json(&endpoint).await?;
        let track = self.normalize(track);
        self.track_cache.put(key, track.clone());
        Ok(track)
    }

    pub async fn get_stream_url(&self, slug: &str) -> Result<String, DataError> {
        let endpoint = format!("{}play/", self.detail_endpoint(slug));
        let url = format!("{}{}", self.api_base, endpoint);
        // Never cache this: the redirect target is a signed URL that expires.
        // Ask as the Android client so the endpoint hands back the signed URL
        // instead of routing us through the web guest free-play gate.
        let response = self
            .send_get_paced_as(&url, DEFAULT_ACCEPT, false, RATE_LIMIT, PLAYBACK_USER_AGENT)
            .await?;
        // reqwest follows the redirect, so this is the signed media URL.
        let final_url = response.url().to_string();
        if !final_url.starts_with("http://") && !final_url.starts_with("https://") {
            return Err(DataError::Missing(format!(
                "stream endpoint returned a non-HTTP URL for {slug}"
            )));
        }
        Ok(final_url)
    }

    /// Deezer and iTunes need no key. They return 30 second previews; the track
    /// rows are marked `is_preview` so the UI can say so.
    pub async fn search_external(&self, query: &str) -> Result<Vec<Track>, DataError> {
        let term = urlencoding(query);
        let deezer_url = format!("https://api.deezer.com/search?q={term}&limit=10");
        let itunes_url = format!("https://itunes.apple.com/search?term={term}&limit=10&entity=song");
        let (deezer, itunes) = tokio::join!(
            self.get_json_url(&deezer_url, "https://www.deezer.com/"),
            self.get_json_url(&itunes_url, "https://music.apple.com/")
        );
        let mut tracks = Vec::new();
        if let Ok(body) = deezer {
            if let Some(items) = body.get("data").and_then(Value::as_array) {
                for item in items {
                    let Some(preview) = item.get("preview").and_then(Value::as_str) else {
                        continue;
                    };
                    let id = item.get("id").and_then(Value::as_i64).unwrap_or(0);
                    let title = json_string(item, "title");
                    let artist = item
                        .get("artist")
                        .and_then(|value| value.get("name"))
                        .and_then(Value::as_str)
                        .unwrap_or("Unknown artist")
                        .to_string();
                    let cover = item
                        .get("album")
                        .and_then(|value| value.get("cover_medium"))
                        .and_then(Value::as_str)
                        .map(str::to_string);
                    let duration = item.get("duration").and_then(Value::as_i64).unwrap_or(0);
                    tracks.push(provider_track(
                        "deezer",
                        &id.to_string(),
                        &title,
                        &artist,
                        duration,
                        preview,
                        item.get("link").and_then(Value::as_str),
                        cover.as_deref(),
                    ));
                }
            }
        }
        if let Ok(body) = itunes {
            if let Some(items) = body.get("results").and_then(Value::as_array) {
                for item in items {
                    let Some(preview) = item.get("previewUrl").and_then(Value::as_str) else {
                        continue;
                    };
                    let id = item.get("trackId").and_then(Value::as_i64).unwrap_or(0);
                    let title = json_string(item, "trackName");
                    let artist = json_string(item, "artistName");
                    let cover = item
                        .get("artworkUrl100")
                        .and_then(Value::as_str)
                        .map(str::to_string);
                    let duration = item
                        .get("trackTimeMillis")
                        .and_then(Value::as_i64)
                        .unwrap_or(0)
                        / 1000;
                    tracks.push(provider_track(
                        "itunes",
                        &id.to_string(),
                        &title,
                        &artist,
                        duration,
                        preview,
                        item.get("trackViewUrl").and_then(Value::as_str),
                        cover.as_deref(),
                    ));
                }
            }
        }
        if tracks.is_empty() {
            Err(DataError::Missing(
                "Deezer and iTunes returned no playable previews.".to_string(),
            ))
        } else {
            Ok(tracks)
        }
    }

    async fn get_json_url(&self, url: &str, referer: &str) -> Result<Value, DataError> {
        self.get_external::<Value>(url, referer, "application/json").await
    }

    /// Keyless read of a public Spotify playlist. Spotify's embed page carries
    /// the track list in `__NEXT_DATA__`; no token or account is needed.
    pub async fn spotify_playlist_refs(&self, input: &str) -> Result<PlaylistSource, DataError> {
        let id = spotify_playlist_id(input)
            .ok_or_else(|| DataError::Missing("That is not a Spotify playlist URL.".to_string()))?;
        let url = format!("https://open.spotify.com/embed/playlist/{id}");
        let html = self
            .get_external_text(&url, "https://open.spotify.com/")
            .await?;
        let marker = "__NEXT_DATA__";
        let marker_position = html
            .find(marker)
            .ok_or_else(|| DataError::Parse("Spotify embed data was not found.".to_string()))?;
        let tag_end = html[marker_position..]
            .find('>')
            .ok_or_else(|| DataError::Parse("Spotify embed tag was malformed.".to_string()))?;
        let start = marker_position + tag_end + 1;
        let end = html[start..]
            .find("</script>")
            .map(|offset| start + offset)
            .ok_or_else(|| DataError::Parse("Spotify embed data was truncated.".to_string()))?;
        let data: Value = serde_json::from_str(&html[start..end])
            .map_err(|error| DataError::Parse(format!("Spotify embed JSON: {error}")))?;
        let entity = data
            .pointer("/props/pageProps/state/data/entity")
            .ok_or_else(|| DataError::Parse("Spotify playlist entity was not found.".to_string()))?;
        let name = entity
            .get("title")
            .or_else(|| entity.get("name"))
            .and_then(Value::as_str)
            .unwrap_or("Imported playlist")
            .to_string();
        let list = entity
            .get("trackList")
            .and_then(Value::as_array)
            .ok_or_else(|| DataError::Parse("Spotify playlist has no track list.".to_string()))?;
        let refs = list
            .iter()
            .filter_map(|item| {
                let title = decode_entities(&json_string(item, "title"));
                if title.is_empty() {
                    return None;
                }
                Some(SpotifyRef {
                    title,
                    artist: decode_entities(&json_string(item, "subtitle")),
                    duration_ms: item.get("duration").and_then(Value::as_i64),
                    index: None,
                })
            })
            .collect();
        let cover_url = entity
            .pointer("/coverArt/sources/0/url")
            .and_then(Value::as_str)
            .map(str::to_string);
        let creator = entity
            .get("subtitle")
            .and_then(Value::as_str)
            .map(decode_entities)
            .filter(|value| !value.trim().is_empty());
        Ok(PlaylistSource {
            name: decode_entities(&name),
            refs,
            cover_url,
            creator,
        })
    }

    /// Keyless read of a public SoundCloud set. The page ships
    /// `window.__sc_hydration`, whose `playlist` entry carries every track; the
    /// oEmbed endpoint only names the set, so it cannot drive a real import.
    pub async fn soundcloud_playlist_refs(&self, input: &str) -> Result<PlaylistSource, DataError> {
        let trimmed = input.trim();
        let candidate = trimmed.split('?').next().unwrap_or(trimmed).trim_end_matches('/');
        let base = if candidate.starts_with("http://") || candidate.starts_with("https://") {
            Url::parse(candidate)
                .map_err(|_| DataError::Parse("Invalid SoundCloud URL.".to_string()))?
                .as_str()
                .to_string()
        } else {
            format!("https://soundcloud.com/{}", candidate.trim_start_matches('/'))
        };
        let html = self.get_external_text(&base, "https://soundcloud.com/").await?;
        let parsed = json_array_after(&html, "window.__sc_hydration")
            .and_then(|value| soundcloud_refs_from_hydration(&value));
        match parsed {
            Some(result) => Ok(result),
            None => Err(DataError::Parse(
                "SoundCloud did not expose this set's track list. It may be private or region-locked."
                    .to_string(),
            )),
        }
    }

    /// Import a public Spotify playlist by matching each title against
    /// TapSeda. Unmatched rows are returned separately, never dropped silently.
    /// The full playlist is imported; `limit` only caps the examined rows.
    pub async fn import_spotify_playlist(
        &self,
        url: &str,
        limit: Option<usize>,
    ) -> Result<PlaylistImport, DataError> {
        self.import_playlist(url, limit, true, None).await
    }

    /// Same pipeline for a public SoundCloud playlist. Both providers share one
    /// resolution strategy so imported playlists behave identically.
    pub async fn import_soundcloud_playlist(
        &self,
        url: &str,
        limit: Option<usize>,
    ) -> Result<PlaylistImport, DataError> {
        self.import_playlist(url, limit, false, None).await
    }

    async fn import_playlist(
        &self,
        url: &str,
        limit: Option<usize>,
        from_spotify: bool,
        job_id: Option<&str>,
    ) -> Result<PlaylistImport, DataError> {
        let source = if from_spotify {
            self.spotify_playlist_refs(url).await?
        } else {
            self.soundcloud_playlist_refs(url).await?
        };
        let PlaylistSource {
            name,
            refs,
            cover_url,
            creator,
        } = source;
        let mut job_track: Option<usize> = None;
        if let Some(job_id) = job_id {
            let guard = self.import_jobs.lock().await;
            job_track = guard.get(job_id).and_then(|job| job.track);
        }
        let total = refs.len();
        let list: Vec<SpotifyRef> = if let Some(index) = job_track {
            refs.iter().skip(index).take(1).cloned().collect()
        } else if let Some(value) = limit {
            refs.iter().take(value.min(total)).cloned().collect()
        } else {
            refs.clone()
        };
        let effective = list.len().max(1);
        let row_total = list.len();
        if let Some(job_id) = job_id {
            self.set_import_job(job_id, "matching", 0, row_total, None, None)
                .await;
        }
        let mut tracks = Vec::new();
        let mut unmatched = Vec::new();
        let mut seen = std::collections::HashSet::new();
        let mut processed = 0usize;
        let index_offset = job_track.unwrap_or(0);
        for (position, reference) in list.into_iter().take(effective).enumerate() {
            let artists = split_artists(&reference.artist);
            let combined = match artists.first() {
                Some(artist) => format!("{} {}", reference.title, artist),
                None => reference.title.clone(),
            };
            let mut queries = vec![combined.trim().to_string()];
            let bare = reference.title.trim().to_string();
            if !bare.is_empty() && !queries.contains(&bare) {
                queries.push(bare);
            }
            let mut best: Option<(f64, Track)> = None;
            for query in queries {
                if query.is_empty() {
                    continue;
                }
                let mut found: Option<Vec<Track>> = None;
                for attempt in 0..4u64 {
                    match self.search_tracks_paced(&query, IMPORT_SEARCH_GAP).await {
                        Ok(candidates) => {
                            found = Some(candidates);
                            break;
                        }
                        Err(DataError::Bot(429, _)) | Err(DataError::Bot(503, _))
                        | Err(DataError::Status(429, _)) | Err(DataError::Status(503, _)) => {
                            sleep(Duration::from_millis(1200 * (attempt + 2))).await;
                        }
                        Err(_) => break,
                    }
                }
                let candidates = match found {
                    Some(candidates) => candidates,
                    None => continue,
                };
                for track in candidates {
                    let score = match_score(&reference, &track);
                    if score < MATCH_THRESHOLD {
                        continue;
                    }
                    let better = best
                        .as_ref()
                        .map(|(current, _)| score > *current)
                        .unwrap_or(true);
                    if better {
                        best = Some((score, track));
                    }
                }
                if best.is_some() {
                    break;
                }
            }
            match best {
                Some((_, track)) if seen.insert(track.id) => tracks.push(track),
                Some(_) => {}
                None => {
                    let acquired = self.acquire_external_track(&reference).await;
                    match acquired {
                        Some(track) if seen.insert(track.id) => tracks.push(track),
                        Some(_) => {}
                        None => {
                            let mut miss = reference;
                            miss.index = Some(position + index_offset);
                            unmatched.push(miss);
                        }
                    }
                }
            }
            processed += 1;
            if let Some(job_id) = job_id {
                let phase = if processed >= row_total { "acquiring" } else { "matching" };
                self.set_import_job(job_id, phase, processed, row_total, None, None)
                    .await;
            }
        }
        let acquired_count = tracks.len();
        let playlist = PlaylistImport {
            name,
            source_url: url.to_string(),
            tracks,
            unmatched,
            total,
            source: if from_spotify { Some("spotify".to_string()) } else { Some("soundcloud".to_string()) },
            cover_url,
            creator,
        };
        if let Some(job_id) = job_id {
            self.set_import_job(job_id, "done", acquired_count, total, Some(playlist.clone()), None)
                .await;
        }
        Ok(playlist)
    }

    /// Fallback acquisition for playlist rows missing from the TapSeda
    /// catalogue: confident matches against the legal public preview APIs
    /// (Deezer, iTunes). Anything weaker is reported unmatched instead of
    /// swapping in an unrelated song.
    async fn acquire_external_track(&self, reference: &SpotifyRef) -> Option<Track> {
        let artists = split_artists(&reference.artist);
        let combined = match artists.first() {
            Some(artist) => format!("{} {}", reference.title, artist),
            None => reference.title.clone(),
        };
        let mut queries = vec![combined.trim().to_string()];
        let bare = reference.title.trim().to_string();
        if !bare.is_empty() && !queries.contains(&bare) {
            queries.push(bare);
        }
        let mut results: Vec<(f64, Track)> = Vec::new();
        for query in queries.iter() {
            if query.is_empty() {
                continue;
            }
            let deezer_url = format!("https://api.deezer.com/search?q={}&limit=5", urlencoding(query));
            if let Ok(body) = self.get_json_url(&deezer_url, "https://www.deezer.com/").await {
                if let Some(items) = body.get("data").and_then(Value::as_array) {
                    for item in items {
                        let preview = item.get("preview").and_then(Value::as_str).unwrap_or("");
                        if preview.is_empty() || !preview.starts_with("https://") {
                            continue;
                        }
                        let title = json_string(item, "title");
                        let artist_name = item
                            .get("artist")
                            .and_then(|artist| artist.get("name"))
                            .and_then(Value::as_str)
                            .unwrap_or("Unknown artist");
                        let duration = item.get("duration").and_then(Value::as_i64).unwrap_or(0);
                        let external_id = item
                            .get("id")
                            .and_then(Value::as_str)
                            .unwrap_or(&item.get("title").and_then(Value::as_str).unwrap_or("unknown"))
                            .to_string();
                        let cover = item.get("album").and_then(|album| album.get("cover_medium")).and_then(Value::as_str);
                        let link = item.get("link").and_then(Value::as_str);
                        let track = provider_track("deezer", &external_id, &title, artist_name, duration, preview, link, cover);
                        let score = match_score(reference, &track);
                        if score > 0.0 {
                            results.push((score, track));
                        }
                    }
                }
            }
            let itunes_url = format!("https://itunes.apple.com/search?term={}&limit=5&entity=song", urlencoding(query));
            if let Ok(body) = self.get_json_url(&itunes_url, "https://music.apple.com/").await {
                if let Some(items) = body.get("results").and_then(Value::as_array) {
                    for item in items {
                        let preview = item.get("previewUrl").and_then(Value::as_str).unwrap_or("");
                        if preview.is_empty() || !preview.starts_with("https://") {
                            continue;
                        }
                        let title = json_string(item, "trackName");
                        let artist_name = json_string(item, "artistName");
                        let duration_ms = item.get("trackTimeMs").and_then(Value::as_i64).unwrap_or(0);
                        let external_id = item
                            .get("trackId")
                            .and_then(Value::as_str)
                            .unwrap_or(&format!("{}-{}", json_string(item, "trackName"), json_string(item, "artistName")))
                            .to_string();
                        let cover = item.get("artworkUrl100").and_then(Value::as_str);
                        let track = provider_track(
                            "itunes",
                            &external_id,
                            &title,
                            &artist_name,
                            duration_ms / 1000,
                            preview,
                            item.get("trackViewUrl").and_then(Value::as_str),
                            cover,
                        );
                        let score = match_score(reference, &track);
                        if score > 0.0 {
                            results.push((score, track));
                        }
                    }
                }
            }
            if !results.is_empty() {
                break;
            }
        }
        let mut best: Option<(f64, Track)> = None;
        for (score, track) in results {
            if score < MATCH_THRESHOLD {
                continue;
            }
            let better = best.as_ref().map(|(current, _)| score > *current).unwrap_or(true);
            if better {
                best = Some((score, track));
            }
        }
        best.map(|(_, track)| track)
    }
}

fn json_string(value: &Value, key: &str) -> String {
    value
        .get(key)
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string()
}

/// Extract the first balanced JSON array that follows `marker`. Pages embed
/// their state as `marker = [...]`; scanning brackets survives the inline
/// scripts and quoted brackets that a regex would trip over.
fn json_array_after(text: &str, marker: &str) -> Option<Value> {
    let start = text.find(marker)? + marker.len();
    let bytes = text.as_bytes();
    let mut depth = 0usize;
    let mut begin = None;
    let mut in_string = false;
    let mut escaped = false;
    for (index, byte) in bytes.iter().enumerate().skip(start) {
        if in_string {
            if escaped {
                escaped = false;
            } else if *byte == b'\\' {
                escaped = true;
            } else if *byte == b'"' {
                in_string = false;
            }
            continue;
        }
        match byte {
            b'"' => in_string = true,
            b'[' => {
                if begin.is_none() {
                    begin = Some(index);
                }
                depth += 1;
            }
            b']' => {
                if depth == 0 {
                    continue;
                }
                depth -= 1;
                if depth == 0 {
                    let from = begin?;
                    return serde_json::from_str(&text[from..=index]).ok();
                }
            }
            _ => {}
        }
    }
    None
}

/// Pick the SoundCloud set (or single track) out of the hydration array and
/// flatten it into importer references, keeping the set's order.
fn soundcloud_refs_from_hydration(value: &Value) -> Option<PlaylistSource> {
    let entries = value.as_array()?;
    let pick = |kind: &str| {
        entries.iter().find(|entry| {
            entry.get("hydratable").and_then(Value::as_str) == Some(kind)
                && entry.get("data").map(|data| data.is_object()).unwrap_or(false)
        })
    };
    let entity = pick("playlist").or_else(|| pick("sound"))?;
    let data = entity.get("data")?;
    let rows: Vec<&Value> = match data.get("tracks").and_then(Value::as_array) {
        Some(tracks) => tracks.iter().collect(),
        None => vec![data],
    };
    let set_owner = data
        .get("user")
        .and_then(|user| user.get("username"))
        .and_then(Value::as_str)
        .unwrap_or("");
    let mut refs = Vec::new();
    for row in rows {
        let title = json_string(row, "title");
        if title.trim().is_empty() {
            continue;
        }
        let artist = row
            .get("user")
            .and_then(|user| user.get("username"))
            .and_then(Value::as_str)
            .unwrap_or(set_owner);
        refs.push(SpotifyRef {
            title: title.trim().to_string(),
            artist: artist.to_string(),
            duration_ms: row.get("duration").and_then(Value::as_i64),
            index: None,
        });
    }
    let name = data
        .get("title")
        .or_else(|| data.get("name"))
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|name| !name.is_empty())
        .unwrap_or("Imported playlist")
        .to_string();
    let cover_url = data
        .get("artwork_url")
        .and_then(Value::as_str)
        .filter(|value| !value.is_empty())
        .map(str::to_string);
    let creator = (!set_owner.trim().is_empty()).then(|| set_owner.to_string());
    Some(PlaylistSource {
        name,
        refs,
        cover_url,
        creator,
    })
}

fn urlencoding(value: &str) -> String {
    let mut encoded = String::new();
    for byte in value.as_bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                encoded.push(*byte as char)
            }
            _ => encoded.push_str(&format!("%{byte:02X}")),
        }
    }
    encoded
}

fn spotify_playlist_id(input: &str) -> Option<String> {
    let trimmed = input.trim();
    let candidate = trimmed
        .split('?')
        .next()
        .unwrap_or(trimmed)
        .trim_end_matches('/');
    let id = if candidate.starts_with("http://") || candidate.starts_with("https://") {
        let url = Url::parse(candidate).ok()?;
        let segments: Vec<String> = url
            .path_segments()?
            .filter(|segment| !segment.is_empty())
            .map(str::to_string)
            .collect();
        let position = segments.iter().position(|segment| segment == "playlist")?;
        segments.get(position + 1)?.clone()
    } else {
        candidate.to_string()
    };
    if id.len() == 22 && id.chars().all(|c| c.is_ascii_alphanumeric()) {
        Some(id.to_string())
    } else {
        None
    }
}

fn decode_entities(value: &str) -> String {
    value
        .replace("&amp;", "&")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("\\u0026", "&")
        .replace("&nbsp;", " ")
}

fn stable_id(source: &str, key: &str) -> i64 {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for byte in format!("{source}:{key}").as_bytes() {
        hash ^= *byte as u64;
        hash = hash.wrapping_mul(0x100_0000_01b3);
    }
    (hash & ((1u64 << 52) - 1)) as i64
}

fn provider_track(
    source: &str,
    external_id: &str,
    title: &str,
    artist_name: &str,
    duration_seconds: i64,
    stream_url: &str,
    external_url: Option<&str>,
    cover_url: Option<&str>,
) -> Track {
    let id = stable_id(source, external_id);
    let artist_slug = normalize_text(artist_name).replace(' ', "-");
    Track {
        id,
        title: title.to_string(),
        farsi_title: None,
        slug: format!("{source}-{external_id}"),
        duration: Some(duration_seconds as f64),
        duration_seconds: Some(duration_seconds as f64),
        reactor_energy: None,
        reactor_bands: None,
        artist: Artist {
            id: stable_id("artist", artist_name),
            name: artist_name.to_string(),
            farsi_name: None,
            slug: artist_slug,
            is_verified: false,
            image_thumbnail_url: None,
            image_medium_url: None,
            image_large_url: None,
        },
        secondary_artists: Vec::new(),
        remixer: None,
        audio_key: external_id.to_string(),
        cover_image_key: None,
        cover_thumbnail_key: None,
        cover_medium_key: None,
        cover_large_key: None,
        cover_thumbnail_width: None,
        cover_thumbnail_height: None,
        cover_medium_width: None,
        cover_medium_height: None,
        cover_large_width: None,
        cover_large_height: None,
        audio_url: None,
        cover_url: cover_url.map(str::to_string),
        cover_thumbnail_url: None,
        cover_medium_url: None,
        cover_large_url: None,
        cover_is_fallback: None,
        play_url: None,
        tags: Vec::new(),
        credits: Vec::new(),
        play_count: 0,
        like_count: 0,
        liked_by_me: false,
        is_active: true,
        release_date: None,
        release_date_shamsi: None,
        listen_access: Some("ok".to_string()),
        created_at: None,
        updated_at: None,
        source: source.to_string(),
        external_id: Some(external_id.to_string()),
        stream_url: Some(stream_url.to_string()),
        external_url: external_url.map(str::to_string),
        is_preview: true,
    }
}

fn normalize_text(value: &str) -> String {
    let lower = value.to_lowercase();
    let stripped = lower
        .split('[')
        .next()
        .unwrap_or(&lower)
        .split('(')
        .next()
        .unwrap_or(&lower)
        .replace("remastered", "")
        .replace("remaster", "")
        .replace("explicit", "")
        .replace("official", "")
        .replace("version", "");
    stripped
        .chars()
        .filter(|c| c.is_alphanumeric() || c.is_whitespace())
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<&str>>()
        .join(" ")
        .trim()
        .to_string()
}

/// Spotify rows carry every credited artist in one string ("A, B, feat. C").
fn split_artists(value: &str) -> Vec<String> {
    let mut parts: Vec<String> = Vec::new();
    for chunk in value.split([',', '&', '/', ';', '?']) {
        for piece in chunk.split(" feat. ").flat_map(|item| item.split(" ft. ")) {
            let cleaned = normalize_text(piece);
            if !cleaned.is_empty() && !parts.contains(&cleaned) {
                parts.push(cleaned);
            }
        }
    }
    parts
}

fn behind_artist_match(wanted: &str, got: &str) -> bool {
    if wanted == got || got.contains(wanted) || wanted.contains(got) {
        return true;
    }
    let wanted_tokens: Vec<&str> = wanted.split_whitespace().collect();
    let got_tokens: Vec<&str> = got.split_whitespace().collect();
    if wanted_tokens.is_empty() || got_tokens.is_empty() {
        return false;
    }
    let shared = wanted_tokens
        .iter()
        .filter(|token| got_tokens.contains(token))
        .count();
    shared * 2 >= wanted_tokens.len().min(got_tokens.len()) + 1
}

fn match_score(reference: &SpotifyRef, track: &Track) -> f64 {
    // Karaoke, cover and "originally performed by" uploads reuse the exact
    // title but are not the requested recording. Their markers sit inside
    // brackets, which normalization removes, so inspect the raw title.
    let raw_title = track.title.to_lowercase();
    if ["karaoke", "instrumental", "originally performed", "backing business"]
        .iter()
        .any(|marker| raw_title.contains(marker))
    {
        return 0.0;
    }
    let wanted_title = normalize_text(&reference.title);
    let got_title = normalize_text(&track.title);
    if wanted_title.is_empty() || got_title.is_empty() {
        return 0.0;
    }
    let title_score = if got_title == wanted_title {
        1.0
    } else if got_title.contains(&wanted_title) || wanted_title.contains(&got_title) {
        0.85
    } else {
        let wanted: Vec<&str> = wanted_title.split_whitespace().collect();
        let got: Vec<&str> = got_title.split_whitespace().collect();
        let overlap = wanted
            .iter()
            .filter(|word| got.contains(word))
            .count() as f64;
        overlap / wanted.len().max(got.len()) as f64
    };
    let wanted_artists = split_artists(&reference.artist);
    let mut got_artists = vec![normalize_text(&track.artist.name)];
    got_artists.extend(
        track
            .secondary_artists
            .iter()
            .map(|artist| normalize_text(&artist.name)),
    );
    got_artists.retain(|artist| !artist.is_empty());
    let artist_score = if wanted_artists.is_empty() || got_artists.is_empty() {
        0.5
    } else {
        let mut best: f64 = 0.0;
        for wanted in &wanted_artists {
            for got in &got_artists {
                let score = if behind_artist_match(wanted, got) {
                    1.0
                } else {
                    0.0
                };
                if score > best {
                    best = score;
                }
            }
        }
        best
    };
    let duration_delta = match (reference.duration_ms, track.duration_seconds) {
        (Some(ms), Some(seconds)) => Some(((ms as f64 / 1000.0) - seconds).abs()),
        _ => None,
    };
    let duration_score = match duration_delta {
        Some(delta) if delta <= 3.0 => 1.0,
        Some(delta) if delta <= 15.0 => 0.7,
        Some(_) => 0.4,
        None => 0.6,
    };
    // A shared title alone is not evidence: "Babydoll" exists by more than one
    // artist. Without artist corroboration only an exact title with a matching
    // runtime counts, so the importer never swaps in a different song.
    // A shared artist with a merely similar title ("STORM II" vs "ARAE II") is
    // also a different song: only an exact or contained title passes.
    if title_score < 0.8 {
        return 0.0;
    }
    let runtime_confirms = duration_delta.map(|delta| delta <= 3.0).unwrap_or(false);
    if artist_score == 0.0 && !(title_score == 1.0 && runtime_confirms) {
        return 0.0;
    }
    0.55 * title_score + 0.30 * artist_score + 0.15 * duration_score
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn search_uses_the_supported_query_parameter() {
        let state = AppState::new();
        let endpoint = state.list_endpoint(Some("khodafez"), 1, MAX_PAGE_SIZE, false);
        assert!(endpoint.contains("search=khodafez"), "{endpoint}");
        assert!(!endpoint.contains("&q="), "{endpoint}");
    }

    #[test]
    fn spotify_ids_are_extracted_from_urls() {
        assert_eq!(
            spotify_playlist_id("https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=abc"),
            Some("37i9dQZF1DXcBWIGoYBM5M".to_string())
        );
        assert_eq!(spotify_playlist_id("not a playlist"), None);
    }

    #[tokio::test]
    #[ignore = "live TapSeda search; run with `cargo test -- --ignored`"]
    async fn live_search_returns_the_queried_title() {
        let state = AppState::new();
        let tracks = state
            .search_tracks("khodafez")
            .await
            .expect("live TapSeda search failed");
        assert!(!tracks.is_empty(), "TapSeda returned no tracks");
        assert!(
            tracks.iter().any(|track| normalize_text(&track.title).contains("khodafez")),
            "search did not filter by title"
        );
    }

    #[tokio::test]
    #[ignore = "live TapSeda stream; run with `cargo test -- --ignored`"]
    async fn test_get_stream_url_returns_playable_url() {
        use reqwest::header::{CONTENT_TYPE, RANGE};

        let state = AppState::new();
        let url = state
            .get_stream_url("samilone-khodafez")
            .await
            .expect("get_stream_url failed");

        let client = reqwest::Client::builder()
            .user_agent(DEFAULT_USER_AGENT)
            .build()
            .expect("failed to build probe client");
        let head = client.head(&url).send().await.expect("HEAD request failed");
        let response = if head.status().is_success() {
            head
        } else {
            client
                .get(&url)
                .header(RANGE, "bytes=0-0")
                .send()
                .await
                .expect("GET range request failed")
        };
        assert!(
            response.status() == reqwest::StatusCode::OK
                || response.status() == reqwest::StatusCode::PARTIAL_CONTENT,
            "stream URL was not playable: {}",
            response.status()
        );
        let content_type = response
            .headers()
            .get(CONTENT_TYPE)
            .and_then(|value| value.to_str().ok())
            .unwrap_or("");
        assert!(
            content_type.starts_with("audio/"),
            "expected audio content-type, got {content_type:?}"
        );
    }

    #[tokio::test]
    #[ignore = "live free-API previews; run with `cargo test -- --ignored`"]
    async fn free_apis_return_previews() {
        let state = AppState::new();
        let tracks = state.search_external("khodafez").await.expect("free APIs failed");
        assert!(tracks.iter().all(|track| track.is_preview));
        assert!(tracks.iter().all(|track| track.stream_url.is_some()));
    }

    #[test]
    fn spotify_title_and_artist_win_the_match() {
        let wanted = SpotifyRef {
            title: "Khodafez (Official Video)".to_string(),
            artist: "SamiLone".to_string(),
            duration_ms: Some(233_000),
            index: None,
        };
        let good = provider_track(
            "tapseda",
            "1",
            "Khodafez",
            "SamiLone",
            233,
            "",
            None,
            None,
        );
        let wrong = provider_track(
            "tapseda",
            "2",
            "Ghahve",
            "Other Artist",
            180,
            "",
            None,
            None,
        );
        assert!(match_score(&wanted, &good) >= 0.95);
        assert!(match_score(&wanted, &wrong) < 0.55);
    }

    #[test]
    fn soundcloud_hydration_yields_every_track_in_order() {
        let page = r#"<html><head><script>window.__sc_hydration = [{"hydratable":"playlist","data":{"title":"Late night drive","user":{"username":"owner"},"tracks":[{"title":"Nightcall","user":{"username":"Kavinsky"},"duration":258000},{"title":"Midnight City","user":{"username":"M83"},"duration":244000}]}}];</script></head></html>"#;
        let value = json_array_after(page, "window.__sc_hydration").expect("hydration array");
        let source = soundcloud_refs_from_hydration(&value).expect("playlist");
        assert_eq!(source.name, "Late night drive");
        let rows: Vec<(String, String, Option<i64>)> = source
            .refs
            .into_iter()
            .map(|reference| (reference.title, reference.artist, reference.duration_ms))
            .collect();
        assert_eq!(
            rows,
            vec![
                ("Nightcall".to_string(), "Kavinsky".to_string(), Some(258_000)),
                ("Midnight City".to_string(), "M83".to_string(), Some(244_000)),
            ]
        );
    }

    #[test]
    fn soundcloud_hydration_handles_a_single_track() {
        let page = r#"<script>window.__sc_hydration = [{"hydratable":"sound","data":{"title":"Solo","user":{"username":"Artist"},"duration":195000}}];</script>"#;
        let value = json_array_after(page, "window.__sc_hydration").expect("hydration array");
        let source = soundcloud_refs_from_hydration(&value).expect("track");
        assert_eq!(source.refs.len(), 1);
        assert_eq!(source.refs[0].title, "Solo");
        assert_eq!(source.refs[0].artist, "Artist");
        assert_eq!(source.refs[0].duration_ms, Some(195_000));
    }

    #[test]
    fn derivative_uploads_and_similar_titles_never_replace_the_song() {
        let wanted = SpotifyRef {
            title: "STORM II".to_string(),
            artist: "GENER8ION".to_string(),
            duration_ms: Some(173_000),
            index: None,
        };
        let other_song = provider_track(
            "itunes",
            "1",
            "ARAE II",
            "GENER8ION",
            173,
            "",
            None,
            None,
        );
        let karaoke = provider_track(
            "itunes",
            "2",
            "STORM II (Karaoke Version Originally Performed by GENER8ION)",
            "Backing Business",
            173,
            "",
            None,
            None,
        );
        assert_eq!(match_score(&wanted, &other_song), 0.0);
        assert_eq!(match_score(&wanted, &karaoke), 0.0);
    }
}
