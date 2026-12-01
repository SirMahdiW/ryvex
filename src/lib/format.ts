/**
 * Deterministic gradients so generated artwork stays inside the brand.
 * One violet family with a single electric accent — no rainbow tiles.
 */
export const GRADIENTS = [
  "linear-gradient(140deg, #5b21b6 0%, #a855f7 100%)",
  "linear-gradient(140deg, #3b0764 0%, #7c3aed 100%)",
  "linear-gradient(140deg, #4c1d95 0%, #c084fc 100%)",
  "linear-gradient(140deg, #312e81 0%, #8b5cf6 100%)",
  "linear-gradient(140deg, #6d28d9 0%, #d8b4fe 100%)",
  "linear-gradient(140deg, #1e1b4b 0%, #6366f1 100%)",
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
