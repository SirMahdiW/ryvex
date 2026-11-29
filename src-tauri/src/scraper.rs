use std::env;
use std::time::Duration;

use reqwest::header::{HeaderMap, HeaderValue, ACCEPT, REFERER};
use reqwest::{Client, RequestBuilder, Response};
use serde::de::DeserializeOwned;
use tokio::sync::Mutex;
use tokio::time::sleep;
use url::Url;

use crate::cache::TtlCache;
use crate::error::DataError;
use crate::models::{Track, TrackListResponse};

pub const DEFAULT_API_BASE: &str = "https://api.tapseda.com";
pub const DEFAULT_WEB_BASE: &str = "https://tapseda.com";
pub const DEFAULT_USER_AGENT: &str =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
pub const DEFAULT_ACCEPT: &str = "application/json";
pub const DEFAULT_REFERER: &str = "https://tapseda.com/";
pub const RATE_LIMIT: Duration = Duration::from_secs(1);
pub const CACHE_TTL: Duration = Duration::from_secs(600);
const REQUEST_TIMEOUT: Duration = Duration::from_secs(25);

/// Everything the Rust commands need. Managed once by Tauri and shared by all commands.
pub struct AppState {
    client: Client,
    last_request: Mutex<std::time::Instant>,
    list_cache: TtlCache<Vec<Track>>,
    track_cache: TtlCache<Track>,
    api_base: String,
    web_base: String,
    user_agent: String,
    cf_clearance: Option<String>,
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
            track_cache: TtlCache::new(CACHE_TTL),
            api_base,
            web_base,
            user_agent,
            cf_clearance,
        }
    }

    async fn throttle(&self) {
        let mut last = self.last_request.lock().await;
        let now = std::time::Instant::now();
        if let Some(remaining) = RATE_LIMIT.checked_sub(now.duration_since(*last)) {
            sleep(remaining).await;
        }
        *last = std::time::Instant::now();
    }

    fn request(&self, url: &str, accept: &str, range: bool, with_cookie: bool) -> RequestBuilder {
        let mut builder = self
            .client
            .get(url)
            .header("Accept", accept)
            .header("User-Agent", self.user_agent.as_str())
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
        self.throttle().await;
        let first = self
            .request(url, accept, range, false)
            .send()
            .await
            .map_err(|error| DataError::Request(error.to_string()))?;

        let first_status = first.status().as_u16();
        let blocked = matches!(first_status, 403 | 412 | 429 | 503);
        if blocked {
            if self.cf_clearance.is_some() {
                self.throttle().await;
                let retry = self
                    .request(url, accept, range, true)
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
        let url = format!("{}{}", self.api_base, endpoint);
        let response = self.send_get(&url, "application/json", false).await?;
        response
            .json::<T>()
            .await
            .map_err(|error| DataError::Parse(error.to_string()))
    }

    fn list_endpoint(&self, query: Option<&str>, sort_hot: bool, page: u32) -> String {
        let mut url = Url::parse(&format!("{}/api/music/tracks/", self.api_base))
            .expect("TAPSEDA_API_BASE must be a valid URL");
        url.query_pairs_mut().append_pair("page", &page.to_string());
        if let Some(query) = query {
            url.query_pairs_mut().append_pair("q", query);
        }
        if sort_hot {
            url.query_pairs_mut().append_pair("sort", "hot");
        }
        let mut endpoint = url.path().to_string();
        if let Some(query) = url.query() {
            endpoint.push('?');
            endpoint.push_str(query);
        }
        endpoint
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
        let endpoint = self.list_endpoint(Some(query), false, 1);
        let key = format!("GET {endpoint}");
        if let Some(cached) = self.list_cache.get(&key) {
            return Ok(cached);
        }
        let body: TrackListResponse = self.get_json(&endpoint).await?;
        let tracks: Vec<Track> = body.results.into_iter().map(|t| self.normalize(t)).collect();
        let tracks = Self::playable(tracks);
        self.list_cache.put(key, tracks.clone());
        Ok(tracks)
    }

    pub async fn hot_tracks(&self) -> Result<Vec<Track>, DataError> {
        // The site currently ignores `sort=hot`; sort by play_count ourselves so
        // "hot" stays meaningful even when the remote param changes.
        let endpoint = self.list_endpoint(None, true, 1);
        let key = format!("GET {endpoint}");
        if let Some(cached) = self.list_cache.get(&key) {
            return Ok(cached);
        }
        let body: TrackListResponse = self.get_json(&endpoint).await?;
        let mut tracks: Vec<Track> = body.results.into_iter().map(|t| self.normalize(t)).collect();
        tracks.sort_by(|a, b| b.play_count.cmp(&a.play_count));
        let tracks: Vec<Track> = Self::playable(tracks).into_iter().take(20).collect();
        self.list_cache.put(key, tracks.clone());
        Ok(tracks)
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
        let response = self.send_get(&url, DEFAULT_ACCEPT, false).await?;
        let final_url = response.url().to_string();
        if !final_url.starts_with("http://") && !final_url.starts_with("https://") {
            return Err(DataError::Missing(format!(
                "stream endpoint returned a non-HTTP URL for {slug}"
            )));
        }
        Ok(final_url)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn live_search_returns_first_slug() {
        let state = AppState::new();
        let tracks = state
            .search_tracks("khodafez")
            .await
            .expect("live TapSeda search failed");
        let first = tracks.first().expect("TapSeda returned no tracks");
        println!("first slug: {}", first.slug);
        assert!(!first.slug.is_empty());
    }

    #[tokio::test]
    async fn test_get_stream_url_returns_playable_url() {
        use reqwest::header::{CONTENT_TYPE, RANGE};

        let state = AppState::new();
        let url = state
            .get_stream_url("samilone-khodafez")
            .await
            .expect("get_stream_url failed");
        println!("stream url: {url}");

        let client = reqwest::Client::builder()
            .user_agent(DEFAULT_USER_AGENT)
            .build()
            .expect("failed to build probe client");
        let head = client.head(&url).send().await.expect("HEAD request failed");
        println!(
            "HEAD: {} content-type={:?}",
            head.status(),
            head.headers().get(CONTENT_TYPE)
        );

        // The signed object store rejects HEAD here; browsers and <audio> use GET
        // with a Range request, so assert that exact path instead.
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
        println!(
            "playable response: {} content-type={:?}",
            response.status(),
            response.headers().get(CONTENT_TYPE)
        );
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
}
