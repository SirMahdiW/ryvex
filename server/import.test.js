const test = require("node:test");
const assert = require("node:assert/strict");

const { parseSoundcloudPage, matchScore } = require("./index.js");

function hydrationPage(entries) {
  return `<!doctype html><html><head><script>window.__sc_hydration = ${JSON.stringify(entries)};</script></head><body></body></html>`;
}

function track(title, artist, durationSeconds) {
  return {
    id: 1,
    title,
    artist: { name: artist },
    secondary_artists: [],
    duration_seconds: durationSeconds,
  };
}

test("reads every track of a SoundCloud set from hydration", () => {
  const page = hydrationPage([
    { hydratable: "sound", data: { title: "ignored single" } },
    {
      hydratable: "playlist",
      data: {
        title: "Late night drive",
        user: { username: "set owner" },
        tracks: [
          { title: "Nightcall", user: { username: "Kavinsky" }, duration: 258000 },
          { title: "Midnight City", user: { username: "M83" }, duration: 244000 },
          { title: "Odd Look", user: { username: "Kavinsky" }, duration: 251000 },
        ],
      },
    },
  ]);
  const parsed = parseSoundcloudPage(page);
  assert.equal(parsed.name, "Late night drive");
  assert.deepEqual(
    parsed.refs.map((ref) => [ref.title, ref.artist, ref.duration_ms]),
    [
      ["Nightcall", "Kavinsky", 258000],
      ["Midnight City", "M83", 244000],
      ["Odd Look", "Kavinsky", 251000],
    ],
  );
});

test("falls back to the set owner when a row has no user", () => {
  const page = hydrationPage([
    {
      hydratable: "playlist",
      data: {
        title: "Bootlegs",
        user: { username: "selector" },
        tracks: [{ title: "Untitled edit", duration: 180000 }],
      },
    },
  ]);
  const parsed = parseSoundcloudPage(page);
  assert.equal(parsed.refs[0].artist, "selector");
});

test("treats a single SoundCloud track as a one-row playlist", () => {
  const page = hydrationPage([
    {
      hydratable: "sound",
      data: { title: "Solo", user: { username: "Artist" }, duration: 195000 },
    },
  ]);
  const parsed = parseSoundcloudPage(page);
  assert.equal(parsed.name, "Solo");
  assert.deepEqual(parsed.refs, [{ title: "Solo", artist: "Artist", duration_ms: 195000 }]);
});

test("returns null when the page carries no hydration", () => {
  assert.equal(parseSoundcloudPage("<html><body>consent</body></html>"), null);
  assert.equal(parseSoundcloudPage("<script>window.__sc_hydration = nope;</script>"), null);
});

test("never matches a different title that merely shares the artist", () => {
  const reference = { title: "STORM II", artist: "GENER8ION", duration_ms: 200000 };
  assert.equal(matchScore(reference, track("ARAE II", "GENER8ION", 200)), 0);
});

test("matches the same song with a feature suffix", () => {
  const reference = { title: "Raindance (feat. Tems)", artist: "Dave, Tems", duration_ms: 228000 };
  assert.ok(matchScore(reference, track("Raindance", "Dave", 228)) >= 0.55);
});

test("matches an exact title and artist", () => {
  const reference = { title: "Loser", artist: "Tame Impala", duration_ms: 213000 };
  assert.ok(matchScore(reference, track("Loser", "Tame Impala", 213)) >= 0.9);
});

test("rejects an exact title by a different artist when the runtime differs", () => {
  const reference = { title: "Babydoll", artist: "Dominic Fike", duration_ms: 150000 };
  assert.equal(matchScore(reference, track("Babydoll", "Jamie Miller", 200)), 0);
});

test("rejects karaoke and backing-track uploads that reuse the title", () => {
  const reference = { title: "Suzuki (from GTAVI: The Album)", artist: "Fuerza Regida", duration_ms: 200000 };
  const karaoke = track('Suzuki (from "GTAVI, The Album") [Karaoke Version Originally Performed by Fuerza Regida]', "Backing Business", 200);
  assert.equal(matchScore(reference, karaoke), 0);
});

test("matches a title that starts with a parenthesised phrase", () => {
  const reference = {
    title: "(I Can't Get No) Satisfaction - Mono",
    artist: "The Rolling Stones",
    duration_ms: 223000,
  };
  assert.ok(matchScore(reference, track("Satisfaction", "The Rolling Stones", 223)) >= 0.9);
});

test("matches an original album version suffix", () => {
  const reference = {
    title: "Behind Blue Eyes - Original Album Version",
    artist: "The Who",
    duration_ms: 223000,
  };
  assert.ok(matchScore(reference, track("Behind Blue Eyes", "The Who", 223)) >= 0.9);
});
