import { useState } from "react";
import type { ReactNode } from "react";
import { Disc3, Music2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Artist, Track } from "../types";
import { artistImage, trackCover, trackTitle } from "../types";
import { gradientFor } from "../lib/format";
import { tr } from "../lib/i18n";
import { localized } from "../lib/i18n";
import { usePlatform } from "../platform";

export function Cover({
  track,
  size = "medium",
  className = "",
  rounded = "rounded-[14px]",
  alt,
}: {
  track: Track;
  size?: "thumbnail" | "medium" | "large";
  className?: string;
  rounded?: string;
  alt?: string;
}) {
  const [broken, setBroken] = useState(false);
  const source = trackCover(track, size);
  return (
    <div className={`art-frame ${rounded} ${className}`}>
      {source && !broken ? (
        <img
          src={source}
          alt={alt ?? tr(`${trackTitle(track)} cover`, `کاور ${trackTitle(track)}`)}
          className="h-full w-full object-cover"
          loading="lazy"
          decoding="async"
          onError={() => setBroken(true)}
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center"
          style={{ background: gradientFor(track.slug || track.title) }}
        >
          <Music2 className="text-white/45" size={26} strokeWidth={1.5} />
        </div>
      )}
    </div>
  );
}

export function ArtistAvatar({
  artist,
  size = "medium",
  className = "",
}: {
  artist: Artist;
  size?: "thumbnail" | "medium" | "large";
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  const source = artistImage(artist, size);
  return (
    <div className={`art-frame rounded-full ${className}`}>
      {source && !broken ? (
        <img src={source} alt={localized(artist.name, artist.farsi_name)} className="h-full w-full object-cover" loading="lazy" onError={() => setBroken(true)} />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center"
          style={{ background: gradientFor(artist.slug || artist.name) }}
        >
          <Disc3 className="text-white/50" size={24} strokeWidth={1.5} />
        </div>
      )}
    </div>
  );
}

export function EmptyState({
  icon: Icon = Music2,
  title,
  body,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state flex flex-col items-start gap-5 rounded-[16px] border border-dashed border-border-subtle px-6 py-10 sm:items-center sm:text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-border-subtle bg-white/[0.03] text-text-secondary">
        <Icon size={20} strokeWidth={1.5} />
      </span>
      <div>
        <h3 className="text-[15px] font-semibold text-text-primary">{title}</h3>
        <p className="mx-auto mt-1.5 max-w-[420px] text-[12.5px] leading-relaxed text-text-secondary">{body}</p>
      </div>
      {action}
    </div>
  );
}

export function ScreenHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  const platform = usePlatform();
  const size = platform === "web" ? "text-[34px] sm:text-[40px]" : platform === "desktop" ? "text-[28px]" : "text-[26px]";
  return (
    <div className={`screen-header mb-6 flex flex-wrap items-end justify-between gap-4 ${platform === "web" ? "mb-9" : ""}`}>
      <div className="min-w-0">
        {eyebrow ? <p className="kicker mb-2">{eyebrow}</p> : null}
        <h1 className={`screen-title ${size} font-semibold leading-[1.02] tracking-[-0.04em]`}>{title}</h1>
        {subtitle ? <p className="screen-subtitle mt-2.5 max-w-[620px] text-[13px] leading-relaxed text-text-secondary">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function SectionHeading({
  children,
  action,
  hint,
}: {
  children: ReactNode;
  action?: ReactNode;
  hint?: string;
}) {
  return (
    <div className="section-heading mb-4 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="section-title">{children}</h2>
        {hint ? <p className="mt-1 hidden text-[12px] text-text-muted sm:block">{hint}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0 border-l border-border-subtle pl-4 first:border-l-0 first:pl-0">
      <p className="kicker">{label}</p>
      <p className="mt-1.5 truncate text-[22px] font-semibold tracking-[-0.03em] text-text-primary">{value}</p>
      {hint ? <p className="mt-0.5 truncate text-[11px] text-text-muted">{hint}</p> : null}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="switch"
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="seg">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          data-active={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <div className="progress-track">
      <div className="progress-fill" style={{ width: `${Math.max(0, Math.min(100, value * 100))}%` }} />
    </div>
  );
}

/** Small, quiet metric used in page headers. */
export function MetaStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-[0.14em] text-text-muted">{label}</p>
      <p className="mt-1 text-[15px] font-medium text-text-primary">{value}</p>
    </div>
  );
}
