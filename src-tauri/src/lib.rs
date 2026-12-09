pub mod cache;
pub mod commands;
pub mod error;
pub mod models;
pub mod scraper;

use scraper::AppState;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            app.manage(AppState::new());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::search_tracks,
            commands::get_hot_tracks,
            commands::get_track,
            commands::get_stream_url,
            commands::browse_tracks,
            commands::get_categories,
            commands::get_artists,
            commands::get_artist_tracks,
            commands::get_category_artists,
            commands::get_trending_artists,
            commands::search_external,
            commands::import_spotify_playlist,
            commands::import_soundcloud_playlist,
            commands::start_import_job,
            commands::get_import_job,
            commands::download_track,
            commands::read_downloaded_track,
            commands::delete_downloaded_track,
            commands::api_get,
            commands::lyrics_lookup
        ])
        .run(tauri::generate_context!())
        .expect("error while running tapseda-player");
}
