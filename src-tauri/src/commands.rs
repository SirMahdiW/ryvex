use tauri::State;

use crate::models::{Artist, Category, Page, PlaylistImport, Track, TrackListResponse};
use crate::scraper::AppState;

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
        .import_spotify_playlist(&url, limit.unwrap_or(50))
        .await
        .map_err(|error| error.to_string())
}
