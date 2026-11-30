import type { Artist, Track } from "../types";

const localArtist: Artist = {
  id: 0,
  name: "Local file",
  farsi_name: null,
  slug: "local",
  is_verified: false,
  image_thumbnail_url: null,
  image_medium_url: null,
  image_large_url: null,
};

function stableId(key: string): number {
  let hash = 0xcbf26ce4;
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return Math.abs(hash) % 4503599627370496;
}

function readDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = document.createElement("audio");
    let done = false;
    const finish = (seconds: number) => {
      if (done) return;
      done = true;
      audio.removeAttribute("src");
      audio.load();
      resolve(Number.isFinite(seconds) ? seconds : 0);
    };
    audio.preload = "metadata";
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish(0);
    window.setTimeout(() => finish(0), 3000);
    audio.src = url;
  });
}

/** Convert picked audio files into playable tracks with blob URLs. */
export async function filesToTracks(files: File[]): Promise<Track[]> {
  const audioFiles = files.filter((file) => file.type.startsWith("audio/") || /\.(mp3|m4a|aac|ogg|wav|flac|opus)$/i.test(file.name));
  const tracks: Track[] = [];
  for (const file of audioFiles) {
    const streamUrl = URL.createObjectURL(file);
    const seconds = await readDuration(streamUrl);
    const title = file.name.replace(/\.[^.]+$/, "");
    const id = stableId(`${file.name}:${file.size}:${file.lastModified}`);
    tracks.push({
      id,
      title,
      farsi_title: null,
      slug: `local-${id}`,
      duration: seconds,
      duration_seconds: seconds,
      reactor_energy: null,
      reactor_bands: null,
      artist: localArtist,
      secondary_artists: [],
      remixer: null,
      audio_key: file.name,
      cover_image_key: null,
      cover_thumbnail_key: null,
      cover_medium_key: null,
      cover_large_key: null,
      cover_thumbnail_width: null,
      cover_thumbnail_height: null,
      cover_medium_width: null,
      cover_medium_height: null,
      cover_large_width: null,
      cover_large_height: null,
      audio_url: null,
      cover_url: null,
      cover_thumbnail_url: null,
      cover_medium_url: null,
      cover_large_url: null,
      cover_is_fallback: null,
      play_url: null,
      tags: [],
      credits: [],
      play_count: 0,
      like_count: 0,
      liked_by_me: false,
      is_active: true,
      release_date: null,
      release_date_shamsi: null,
      listen_access: null,
      created_at: null,
      updated_at: null,
      source: "local",
      external_id: `${file.name}:${file.size}`,
      stream_url: streamUrl,
      external_url: null,
      is_preview: false,
    });
  }
  return tracks;
}
