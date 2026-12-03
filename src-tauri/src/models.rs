use serde::{Deserialize, Serialize};

/// Field names mirror the live TapSeda JSON exactly (snake_case) so the same
/// names are used in `src/types.ts` and nowhere else in the app.

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Artist {
    #[serde(default)]
    pub id: i64,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub farsi_name: Option<String>,
    #[serde(default)]
    pub slug: String,
    #[serde(default)]
    pub is_verified: bool,
    #[serde(default)]
    pub image_thumbnail_url: Option<String>,
    #[serde(default)]
    pub image_medium_url: Option<String>,
    #[serde(default)]
    pub image_large_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Credit {
    #[serde(default)]
    pub id: i64,
    #[serde(default)]
    pub role: String,
    #[serde(default)]
    pub role_display: Option<String>,
    pub artist: Artist,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Tag {
    #[serde(default)]
    pub id: i64,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub slug: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Track {
    pub id: i64,
    pub title: String,
    #[serde(default)]
    pub farsi_title: Option<String>,
    pub slug: String,
    #[serde(default)]
    pub duration: Option<f64>,
    #[serde(default)]
    pub duration_seconds: Option<f64>,
    #[serde(default)]
    pub reactor_energy: Option<f64>,
    #[serde(default)]
    pub reactor_bands: Option<f64>,
    pub artist: Artist,
    #[serde(default)]
    pub secondary_artists: Vec<Artist>,
    #[serde(default)]
    pub remixer: Option<Artist>,
    pub audio_key: String,
    #[serde(default)]
    pub cover_image_key: Option<String>,
    #[serde(default)]
    pub cover_thumbnail_key: Option<String>,
    #[serde(default)]
    pub cover_medium_key: Option<String>,
    #[serde(default)]
    pub cover_large_key: Option<String>,
    #[serde(default)]
    pub cover_thumbnail_width: Option<i64>,
    #[serde(default)]
    pub cover_thumbnail_height: Option<i64>,
    #[serde(default)]
    pub cover_medium_width: Option<i64>,
    #[serde(default)]
    pub cover_medium_height: Option<i64>,
    #[serde(default)]
    pub cover_large_width: Option<i64>,
    #[serde(default)]
    pub cover_large_height: Option<i64>,
    #[serde(default)]
    pub audio_url: Option<String>,
    #[serde(default)]
    pub cover_url: Option<String>,
    #[serde(default)]
    pub cover_thumbnail_url: Option<String>,
    #[serde(default)]
    pub cover_medium_url: Option<String>,
    #[serde(default)]
    pub cover_large_url: Option<String>,
    #[serde(default)]
    pub cover_is_fallback: Option<bool>,
    #[serde(default)]
    pub play_url: Option<String>,
    #[serde(default)]
    pub tags: Vec<Tag>,
    #[serde(default)]
    pub credits: Vec<Credit>,
    #[serde(default)]
    pub play_count: i64,
    #[serde(default)]
    pub like_count: i64,
    #[serde(default)]
    pub liked_by_me: bool,
    #[serde(default)]
    pub is_active: bool,
    #[serde(default)]
    pub release_date: Option<String>,
    #[serde(default)]
    pub release_date_shamsi: Option<String>,
    #[serde(default)]
    pub listen_access: Option<String>,
    #[serde(default)]
    pub created_at: Option<String>,
    #[serde(default)]
    pub updated_at: Option<String>,
    /// Provider that produced the row: tapseda, deezer, itunes or spotify.
    #[serde(default = "default_source")]
    pub source: String,
    #[serde(default)]
    pub external_id: Option<String>,
    /// Direct playable URL. Preview providers and local files use this instead
    /// of the TapSeda play endpoint.
    #[serde(default)]
    pub stream_url: Option<String>,
    #[serde(default)]
    pub external_url: Option<String>,
    /// True for the 30 second previews returned by the free metadata APIs.
    #[serde(default)]
    pub is_preview: bool,
}

fn default_source() -> String {
    "tapseda".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Category {
    pub id: i64,
    pub name: String,
    #[serde(default)]
    pub farsi_name: Option<String>,
    pub slug: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub artist_count: i64,
}

fn empty_results<T>() -> Vec<T> {
    Vec::new()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Page<T> {
    #[serde(default)]
    pub count: usize,
    #[serde(default)]
    pub next: Option<String>,
    #[serde(default)]
    pub previous: Option<String>,
    #[serde(default = "empty_results")]
    pub results: Vec<T>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SpotifyRef {
    pub title: String,
    pub artist: String,
    #[serde(default)]
    pub duration_ms: Option<i64>,
    /// Position in the source playlist, used to retry a single unmatched row.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub index: Option<usize>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlaylistImport {
    pub name: String,
    pub source_url: String,
    pub tracks: Vec<Track>,
    #[serde(default)]
    pub unmatched: Vec<SpotifyRef>,
    pub total: usize,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub source: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cover_url: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub creator: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImportProgress {
    pub done: usize,
    pub total: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImportJob {
    pub id: String,
    pub status: String,
    pub phase: String,
    pub progress: ImportProgress,
    pub result: Option<PlaylistImport>,
    pub error: Option<String>,
    /// When set, the job only retries this single playlist row.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub track: Option<usize>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrackListResponse {
    #[serde(default)]
    pub count: usize,
    #[serde(default)]
    pub next: Option<String>,
    #[serde(default)]
    pub previous: Option<String>,
    #[serde(default)]
    pub results: Vec<Track>,
}
