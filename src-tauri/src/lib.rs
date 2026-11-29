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
        .setup(|app| {
            app.manage(AppState::new());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::search_tracks,
            commands::get_hot_tracks,
            commands::get_track,
            commands::get_stream_url
        ])
        .run(tauri::generate_context!())
        .expect("error while running tapseda-player");
}
