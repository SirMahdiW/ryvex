import { describe, expect, it } from "vitest";
import { artistAffinity, buildTasteMixes, TASTE_MIN_LISTEN_SECONDS } from "./taste";
import type { Track } from "../types";

function track(id: number, artistSlug: string, title: string): Track {
  const artistId = id * 10;
  return {
    id,
    title,
    farsi_title: null,
    slug: `track-${id}`,
    duration: 200,
    duration_seconds: 200,
    reactor_energy: null,
    reactor_bands: null,
    artist: {
      id: artistId,
      name: `Artist ${artistSlug}`,
      farsi_name: null,
      slug: artistSlug,
      is_verified: false,
      image_thumbnail_url: null,
      image_medium_url: null,
      image_large_url: null,
    },
    secondary_artists: [],
    remixer: null,
    audio_key: "",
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
  } as unknown as Track;
}

describe("artistAffinity", () => {
  it("orders artists by weighted listening time", () => {
    const affinity = artistAffinity([
      { track: track(1, "alpha", "A1"), listenedSeconds: 60, completed: true, at: 30 },
      { track: track(2, "beta", "B1"), listenedSeconds: 120, completed: true, at: 20 },
      { track: track(3, "alpha", "A2"), listenedSeconds: 30, completed: true, at: 10 },
    ]);
    expect(affinity[0]).toEqual({ slug: "beta", score: 120 });
    expect(affinity[1]?.slug).toBe("alpha");
  });

  it("ignores taps below the affinity floor", () => {
    const affinity = artistAffinity([{ track: track(9, "gamma", "G1"), listenedSeconds: 1, completed: false, at: 5 }]);
    expect(affinity).toEqual([]);
    expect(TASTE_MIN_LISTEN_SECONDS).toBeGreaterThan(0);
  });
});

describe("buildTasteMixes", () => {
  const input = {
    history: [
      { track: track(1, "alpha", "A1"), listenedSeconds: 90, completed: true, at: 40 },
      { track: track(2, "beta", "B1"), listenedSeconds: 60, completed: true, at: 30 },
    ],
    favorites: [track(3, "beta", "B2")],
    catalogue: [track(1, "alpha", "A1"), track(2, "beta", "B1"), track(3, "beta", "B2"), track(4, "gamma", "G1")],
  };

  it("returns personal mixes when there is listening history", () => {
    const mixes = buildTasteMixes(input, {
      "right-now": { name: "Right now", blurb: "Now" },
      "your-mix": { name: "Your mix", blurb: "You" },
      discovery: { name: "Discovery", blurb: "New" },
      favorites: { name: "Favorites", blurb: "Likes" },
    });
    expect(mixes.length).toBeGreaterThan(0);
    expect(mixes.every((mix) => mix.tracks.length > 0)).toBe(true);
  });

  it("drops mixes that have no tracks", () => {
    const mixes = buildTasteMixes(
      { history: [], favorites: [], catalogue: [] },
      {
        "right-now": { name: "Right now", blurb: "" },
        "your-mix": { name: "Your mix", blurb: "" },
        discovery: { name: "Discovery", blurb: "" },
        favorites: { name: "Favorites", blurb: "" },
      },
    );
    expect(mixes).toEqual([]);
  });
});
