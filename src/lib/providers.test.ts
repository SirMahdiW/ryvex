import { describe, expect, it } from "vitest";
import { audiusTracks, deezerTracks, itunesTracks } from "./providers";

describe("deezerTracks", () => {
  it("keeps only rows with https previews", () => {
    const body = {
      data: [
        { id: 1, title: "A", artist: { name: "Art" }, duration: 120, preview: "https://cdn/deezer/1.mp3", album: { cover_medium: "https://img/cover.jpg" }, link: "https://deezer.com/track/1" },
        { id: 2, title: "B", artist: { name: "Art" }, duration: 90, preview: "http://insecure/2.mp3" },
      ],
    };
    const tracks = deezerTracks(body);
    expect(tracks).toHaveLength(1);
    expect(tracks[0].title).toBe("A");
    expect(tracks[0].source).toBe("deezer");
    expect(tracks[0].stream_url).toBe("https://cdn/deezer/1.mp3");
    expect(tracks[0].cover_url).toBe("https://img/cover.jpg");
    expect(tracks[0].is_preview).toBe(true);
  });
});

describe("itunesTracks", () => {
  it("normalises preview rows", () => {
    const body = {
      results: [
        { trackId: 7, trackName: "Song", artistName: "Singer", trackTimeMillis: 200000, previewUrl: "https://audio-ssl.itunes.apple.com/x.m4a", trackViewUrl: "https://itunes.apple.com/song", artworkUrl100: "https://is1-ssl.mzstatic.com/cover.jpg" },
      ],
    };
    const tracks = itunesTracks(body);
    expect(tracks).toHaveLength(1);
    expect(tracks[0].title).toBe("Song");
    expect(tracks[0].source).toBe("itunes");
    expect(tracks[0].duration_seconds).toBe(200);
    expect(tracks[0].external_url).toBe("https://itunes.apple.com/song");
  });
});

describe("audiusTracks", () => {
  it("normalises full-track rows", () => {
    const body = {
      data: [
        { id: "abc123", title: "Full Song", user: { name: "Artist" }, duration: 240, artwork: { "480x480": "https://cdn.audius.co/cover.jpg" }, permalink: "https://audius.co/artist/full-song" },
        { id: "", title: "Bad", user: { name: "X" }, duration: 10, artwork: null },
      ],
    };
    const tracks = audiusTracks(body);
    expect(tracks).toHaveLength(1);
    expect(tracks[0].title).toBe("Full Song");
    expect(tracks[0].source).toBe("audius");
    expect(tracks[0].is_preview).toBe(false);
    expect(tracks[0].stream_url).toContain("/v1/tracks/abc123/stream");
    expect(tracks[0].cover_url).toBe("https://cdn.audius.co/cover.jpg");
    expect(tracks[0].external_url).toBe("https://audius.co/artist/full-song");
  });
});