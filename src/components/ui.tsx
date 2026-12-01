import { useState } from "react";
import type { ComponentType, ReactNode } from "react";
import { Disc3, Music2 } from "lucide-react";
import type { Artist, Track } from "../types";
import { artistImage, trackCover } from "../types";

export function Cover({
  track,
  size = "medium",
  className = "",
  rounded = "rounded-2xl",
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
          alt={alt ?? `${track.title} cover`}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setBroken(true)}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-accent/25 via-bg-elevated to-bg-deep">
          <Music2 className="text-accent/60" size={28} />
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
        <img src={source} alt={artist.name} className="h-full w-full object-cover" loading="lazy" onError={() => setBroken(true)} />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-accent/30 to-accent-2/20">
          <Disc3 className="text-white/60" size={26} />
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
  icon?: ComponentType<{ size?: number | string; className?: string }>;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="glass-soft flex flex-col items-center justify-center gap-4 px-6 py-14 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-soft text-accent-hover">
        <Icon size={28} />
      </span>
      <div>
        <h3 className="text-[17px] font-semibold">{title}</h3>
        <p className="mx-auto mt-1 max-w-[380px] text-[12.5px] leading-relaxed text-text-secondary">{body}</p>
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
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
        <h1 className="text-[30px] font-bold leading-[1.05] tracking-[-0.035em] sm:text-[34px]">{title}</h1>
        {subtitle ? <p className="mt-2 max-w-[560px] text-[13px] leading-relaxed text-text-secondary">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="glass-soft px-4 py-3">
      <p className="text-[10px] uppercase tracking-[0.16em] text-text-muted">{label}</p>
      <p className="mt-1 truncate text-[20px] font-semibold tracking-[-0.02em]">{value}</p>
      {hint ? <p className="mt-0.5 truncate text-[11px] text-text-secondary">{hint}</p> : null}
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

export function SectionHeading({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <h2 className="section-title">{children}</h2>
      {action}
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
