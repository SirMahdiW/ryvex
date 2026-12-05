use tauri::{Manager, State};

use crate::models::{Artist, Category, Page, PlaylistImport, Track, TrackListResponse};
use crate::scraper::AppState;

#[derive(serde::Serialize)]
pub struct DownloadInfo {
    pub path: String,
    pub size: u64,
}

#[tauri::command]
pub async fn download_track(
    slug: String,
    app: tauri::AppHandle,
    state: State<'_, AppState>,
) -> Result<DownloadInfo, String> {
    let url = state
        .get_stream_url(&slug)
        .await
        .map_err(|error| error.to_string())?;
    let client = reqwest::Client::builder()
        .user_agent(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        )
        .build()
        .map_err(|error| error.to_string())?;
    let response = client
        .get(&url)
        .header("Referer", "https://tapseda.com/")
        .send()
        .await
        .map_err(|error| format!("network error: {error}"))?;
    if !response.status().is_success() {
        return Err(format!("HTTP {} from the audio host", response.status()));
    }
    let bytes = response
        .bytes()
        .await
        .map_err(|error| format!("could not read the audio body: {error}"))?;
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?
        .join("downloads");
    std::fs::create_dir_all(&dir).map_err(|error| error.to_string())?;
    let path = dir.join(format!("{slug}.m4a"));
    std::fs::write(&path, &bytes).map_err(|error| error.to_string())?;
    Ok(DownloadInfo {
        path: path.to_string_lossy().to_string(),
        size: bytes.len() as u64,
    })
}

/// Read a track that was saved by `download_track` back into the webview. The
/// bytes are returned as a raw IPC response so the JS side can build a Blob
/// URL; this works on Android where the asset protocol is not enabled.
#[tauri::command]
pub async fn read_downloaded_track(
    slug: String,
    app: tauri::AppHandle,
) -> Result<tauri::ipc::Response, String> {
    let path = download_path(&app, &slug)?;
    let bytes = std::fs::read(&path).map_err(|error| format!("could not read {slug}: {error}"))?;
    Ok(tauri::ipc::Response::new(bytes))
}

#[tauri::command]
pub async fn delete_downloaded_track(slug: String, app: tauri::AppHandle) -> Result<(), String> {
    let path = download_path(&app, &slug)?;
    match std::fs::remove_file(&path) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(error.to_string()),
    }
}

fn download_path(app: &tauri::AppHandle, slug: &str) -> Result<std::path::PathBuf, String> {
    Ok(app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?
        .join("downloads")
        .join(format!("{slug}.m4a")))
}

/// Fetch any public TapSeda API path for the mobile webview, which cannot make
/// cross-origin requests itself. `path` is relative to `/api/`.
#[tauri::command]
pub async fn api_get(path: String) -> Result<serde_json::Value, String> {
    let clean = path.trim_start_matches('/');
    let url = format!("https://api.tapseda.com/api/{clean}");
    let client = reqwest::Client::builder()
        .user_agent(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        )
        .build()
        .map_err(|error| error.to_string())?;
    let response = client
        .get(&url)
        .header("Accept", "application/json")
        .header("Referer", "https://tapseda.com/")
        .send()
        .await
        .map_err(|error| format!("network error: {error}"))?;
    if !response.status().is_success() {
        return Err(format!("HTTP {} from the catalogue", response.status()));
    }
    response
        .json::<serde_json::Value>()
        .await
        .map_err(|error| format!("could not parse the catalogue: {error}"))
}

/// Look up lyrics for a track on LRCLIB, a free and open lyrics database that
/// needs no API key. The mobile webview cannot call it directly (CORS), so the
/// native side performs the request and hands the raw result back to JS, which
/// owns matching, parsing and caching.
#[tauri::command]
pub async fn lyrics_lookup(
    title: String,
    artist: String,
    duration: Option<u32>,
) -> Result<serde_json::Value, String> {
    let mut url = reqwest::Url::parse("https://lrclib.net/api/search")
        .map_err(|error| error.to_string())?;
    {
        let mut query = url.query_pairs_mut();
        query.append_pair("track_name", title.trim());
        query.append_pair("artist_name", artist.trim());
        if let Some(seconds) = duration {
            if seconds > 0 {
                query.append_pair("duration", &seconds.to_string());
            }
        }
    }
    let client = reqwest::Client::builder()
        .user_agent("SirW-music/0.3.0 (https://tapseda.com)")
        .build()
        .map_err(|error| error.to_string())?;
    let response = client
        .get(url)
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|error| format!("network error: {error}"))?;
    if !response.status().is_success() {
        return Err(format!("HTTP {} from LRCLIB", response.status()));
    }
    response
        .json::<serde_json::Value>()
        .await
        .map_err(|error| format!("could not parse lyrics: {error}"))
}

#[tauri::command]
pub async fn search_tracks(query: String, state: State<'_, AppState>) -> Result<Vec<Track>, String> {
    state
        .search_tracks(&query)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn get_hot_tracks(state: State<'_, AppState>) -> Result<Vec<Track>, String> {
    state.hot_tracks().await.map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn get_track(slug: String, state: State<'_, AppState>) -> Result<Track, String> {
    state
        .get_track(&slug)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn get_stream_url(slug: String, state: State<'_, AppState>) -> Result<String, String> {
    state
        .get_stream_url(&slug)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn browse_tracks(
    page: u32,
    page_size: u32,
    ordering: Option<String>,
    state: State<'_, AppState>,
) -> Result<TrackListResponse, String> {
    state
        .browse_tracks(page, page_size, ordering.as_deref())
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn get_categories(state: State<'_, AppState>) -> Result<Vec<Category>, String> {
    state.categories().await.map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn get_artists(page: u32, state: State<'_, AppState>) -> Result<Page<Artist>, String> {
    state.artists(page).await.map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn get_artist_tracks(
    slug: String,
    page: u32,
    state: State<'_, AppState>,
) -> Result<TrackListResponse, String> {
    state
        .artist_tracks(&slug, page)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn get_category_artists(
    slug: String,
    page: u32,
    state: State<'_, AppState>,
) -> Result<Page<Artist>, String> {
    state
        .category_artists(&slug, page)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn get_trending_artists(state: State<'_, AppState>) -> Result<Vec<Artist>, String> {
    state
        .trending_artists()
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn search_external(query: String, state: State<'_, AppState>) -> Result<Vec<Track>, String> {
    state
        .search_external(&query)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn import_spotify_playlist(
    url: String,
    limit: Option<usize>,
    state: State<'_, AppState>,
) -> Result<PlaylistImport, String> {
    state
        .import_spotify_playlist(&url, limit)
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn import_soundcloud_playlist(
    url: String,
    limit: Option<usize>,
    state: State<'_, AppState>,
) -> Result<PlaylistImport, String> {
    state
        .import_soundcloud_playlist(&url, limit)
        .await
        .map_err(|error| error.to_string())
}

/// Start a playlist import and return at once with its job id. The work runs
/// in the background so the UI can poll phase and progress.
#[tauri::command]
pub async fn start_import_job(
    app: tauri::AppHandle,
    url: String,
    provider: String,
    limit: Option<usize>,
    track: Option<usize>,
) -> Result<String, String> {
    let job_id = {
        let state = app.state::<AppState>();
        state.create_import_job(track).await
    };
    let handle = app.clone();
    let job = job_id.clone();
    tauri::async_runtime::spawn(async move {
        let state = handle.state::<AppState>();
        state.run_import_job(&job, &url, &provider, limit).await;
    });
    Ok(job_id)
}

#[tauri::command]
pub async fn get_import_job(
    state: State<'_, AppState>,
    job_id: String,
) -> Result<crate::models::ImportJob, String> {
    Ok(state.get_import_job(&job_id).await)
}