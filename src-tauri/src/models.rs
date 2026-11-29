use serde::{Deserialize, Serialize};

/// Field names mirror the live TapSeda JSON exactly (snake_case) so the same
/// names are used in `src/types.ts` and nowhere else in the app.

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Artist {
    pub id: i64,
    pub name: String,
    #[serde(default)]
    pub farsi_name: Option<String>,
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
    pub id: i64,
    pub role: String,
    #[serde(default)]
    pub role_display: Option<String>,
    pub artist: Artist,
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
    pub tags: Vec<String>,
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
