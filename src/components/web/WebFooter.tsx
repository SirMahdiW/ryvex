import { ArrowUpRight, ExternalLink, Github } from "lucide-react";
import { useNav } from "../../context/NavContext";
import { APOLLO_STATION_URL } from "../../types";
import BrandMark from "../BrandMark";

export default function WebFooter() {
  const { navigate } = useNav();
  return (
    <footer className="mt-20 border-t border-border-subtle">
      <div className="web-wrap grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-accent text-white">
              <BrandMark size={19} />
            </span>
            <span className="text-[14px] font-semibold">SirW music</span>
          </div>
          <p className="mt-4 max-w-[380px] text-[12.5px] leading-relaxed text-text-secondary">
            A focused player for the TapSeda catalogue. Full-length streams, a ten-band equalizer, offline downloads and
            playlists that stay on your device.
          </p>
          <p className="mt-4 text-[11px] text-text-muted">No account required. Nothing leaves your browser.</p>
        </div>

        <div>
          <p className="kicker mb-3">Explore</p>
          <div className="flex flex-col items-start gap-2.5 text-[12.5px] text-text-secondary">
            <button type="button" className="link-underline" onClick={() => navigate("browse")}>Browse catalogue</button>
            <button type="button" className="link-underline" onClick={() => navigate("categories")}>Genres</button>
            <button type="button" className="link-underline" onClick={() => navigate("search")}>Search</button>
            <button type="button" className="link-underline" onClick={() => navigate("premium")}>Premium</button>
          </div>
        </div>

        <div>
          <p className="kicker mb-3">Listen</p>
          <div className="flex flex-col items-start gap-2.5 text-[12.5px] text-text-secondary">
            <button type="button" className="link-underline" onClick={() => navigate("library")}>Your library</button>
            <button type="button" className="link-underline" onClick={() => navigate("favorites")}>Favorites</button>
            <button type="button" className="link-underline" onClick={() => navigate("downloads")}>Downloads</button>
            <a className="link-underline inline-flex items-center gap-1" href={APOLLO_STATION_URL} target="_blank" rel="noreferrer">
              Apollo Station <ExternalLink size={11} />
            </a>
          </div>
        </div>
      </div>

      <div className="web-wrap flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle py-6 text-[11px] text-text-muted">
        <p>© {new Date().getFullYear()} SirW music. Catalogue and streams belong to TapSeda.</p>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <Github size={12} /> Static build for GitHub Pages
          </span>
          <button type="button" className="inline-flex items-center gap-1 text-text-secondary transition-colors hover:text-text-primary" onClick={() => navigate("settings")}>
            Settings <ArrowUpRight size={11} />
          </button>
        </div>
      </div>
    </footer>
  );
}
