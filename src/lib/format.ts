/**
 * Deterministic graphite and lime gradients for generated artwork.
 * Muted, low-noise variations keep missing covers inside the brand.
 */
export const GRADIENTS = [
  "linear-gradient(140deg, #182017 0%, #789b3b 100%)",
  "linear-gradient(140deg, #101510 0%, #536d2e 100%)",
  "linear-gradient(140deg, #26311f 0%, #a1c85a 100%)",
  "linear-gradient(140deg, #171d17 0%, #667c3e 100%)",
  "linear-gradient(140deg, #20271b 0%, #c7f36b 100%)",
  "linear-gradient(140deg, #0d110e 0%, #39482c 100%)",
];

export function gradientFor(seed: string | number): string {
  const key = String(seed);
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  return GRADIENTS[hash % GRADIENTS.length];
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

export function formatBytes(bytes: number): string {
  if (!bytes) return "0 MB";
  const mb = bytes / (1024 * 1024);
  if (mb < 1024) return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function relativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  return new Date(timestamp).toLocaleDateString();
}
