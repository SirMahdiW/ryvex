use tauri::State;

use crate::models::Track;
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
