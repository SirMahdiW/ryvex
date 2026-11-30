import { ChevronDown, Loader2 } from "lucide-react";
import { usePlayer } from "../context/PlayerContext";
import type { AppData } from "../types";
import TrackRow from "./TrackRow";

const ORDERS = [
  { value: "-play_count", label: "Most played" },
  { value: "-release_date", label: "Newest" },
  { value: "-like_count", label: "Most liked" },
  { value: "title", label: "Title A-Z" },
];

export default function BrowseView({ data, mobile = false }: { data: AppData; mobile?: boolean }) {
  const { play, playingTrackId } = usePlayer();
  const filterLabel =
    data.browseFilter.kind === "all"
      ? "Full catalogue"
      : data.browseFilter.kind === "artist"
        ? `Artist: ${data.browseFilter.slug}`
        : `Category: ${data.browseFilter.slug}`;

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="section-title">{filterLabel}</h2>
          <p className="mt-2 text-[12px] text-text-secondary">
            {data.browseCount.toLocaleString()} items in TapSeda. Page {data.browsePage}.
          </p>
        </div>
        {data.browseFilter.kind === "all" ? (
          <label className="flex items-center gap-2 text-[12px] text-text-secondary">
            Sort
            <span className="relative">
              <select
                className="search-pill appearance-none py-1.5 pl-3 pr-8 text-[12px]"
                value={data.browseOrder}
                onChange={(event) => data.setBrowseOrder(event.target.value)}
                aria-label="Sort catalogue"
              >
                {ORDERS.map((order) => (
                  <option key={order.value} value={order.value}>
                    {order.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" size={12} />
            </span>
          </label>
        ) : null}
      </div>

      {data.categories.length > 0 ? (
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className="chip" data-active={data.browseFilter.kind === "all"} onClick={() => data.openBrowse()}>
            All
          </button>
          {data.categories.map((category) => (
            <button
              key={category.slug}
              type="button"
              className="chip"
              data-active={data.browseFilter.kind === "category" && data.browseFilter.slug === category.slug}
              onClick={() => data.openBrowse({ kind: "category", slug: category.slug })}
              title={`${category.artist_count} artists`}
            >
              {category.name}
            </button>
          ))}
        </div>
      ) : null}

      {data.trends.length > 0 && data.browseFilter.kind === "all" ? (
        <div className="mt-5">
          <p className="mb-2 text-[11px] uppercase tracking-[0.08em] text-text-muted">Trending artists</p>
          <div className="flex flex-wrap gap-2">
            {data.trends.map((artist) => (
              <button
                key={artist.slug}
                type="button"
                className="chip"
                onClick={() => data.openBrowse({ kind: "artist", slug: artist.slug })}
              >
                {artist.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {data.browseArtists.length > 0 ? (
        <div className="mt-5 flex flex-wrap gap-2">
          {data.browseArtists.map((artist) => (
            <button
              key={artist.slug}
              type="button"
              className="chip"
              onClick={() => data.openBrowse({ kind: "artist", slug: artist.slug })}
            >
              {artist.name}
            </button>
          ))}
        </div>
      ) : null}

      {data.browseTracks.length > 0 ? (
        <div className="mt-5 overflow-hidden rounded-lg border border-border-subtle bg-bg-surface">
          {data.browseTracks.map((track, index) => (
            <TrackRow
              key={`${track.id}-${index}`}
              track={track}
              index={index}
              queue={data.browseTracks}
              active={playingTrackId === track.id}
              onPlay={() => play(track, data.browseTracks)}
              mobile={mobile}
            />
          ))}
        </div>
      ) : !data.loading && !data.error ? (
        <p className="mt-8 text-[13px] text-text-secondary">No tracks in this view.</p>
      ) : null}

      {data.browseFilter.kind !== "category" && data.browseTracks.length < data.browseCount ? (
        <button
          type="button"
          className="mt-5 inline-flex items-center gap-2 rounded-md border border-border-subtle px-4 py-2 text-[12px] hover:bg-bg-hover"
          onClick={data.loadMoreBrowse}
          disabled={data.loading}
        >
          {data.loading ? <Loader2 size={13} className="animate-spin" /> : null}
          Load more
        </button>
      ) : null}
    </section>
  );
}
