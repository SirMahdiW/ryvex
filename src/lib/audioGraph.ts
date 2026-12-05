import type { EqualizerState } from "../userTypes";

/** Frequencies for the fixed 10-band graphic equalizer, in Hz. */
export const EQ_BANDS = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
export const EQ_MIN = -12;
export const EQ_MAX = 12;

export interface EqPreset {
  id: string;
  name: string;
  bands: number[];
  preamp?: number;
}

export const EQ_PRESETS: EqPreset[] = [
  { id: "flat", name: "Flat", bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: "bass", name: "Bass boost", bands: [8, 7, 5, 3, 0, -1, -2, -2, 0, 1] },
  { id: "vocal", name: "Vocal", bands: [-3, -2, 0, 3, 5, 5, 3, 1, -1, -2] },
  { id: "night", name: "Night", bands: [3, 2, 1, 0, -2, -3, -3, -2, 0, 1] },
  { id: "electronic", name: "Electronic", bands: [6, 5, 2, 0, -1, 2, 4, 5, 4, 2] },
  { id: "rock", name: "Rock", bands: [5, 4, 3, 2, 0, -1, 0, 2, 4, 5] },
];

let context: AudioContext | null = null;
let sourceNode: MediaElementAudioSourceNode | null = null;
let preampNode: GainNode | null = null;
let filters: BiquadFilterNode[] = [];
let analyserNode: AnalyserNode | null = null;
let lastState: EqualizerState | null = null;
// A failure is a property of the source origin, not of the whole session: a
// later CORS-capable track may still use the equalizer.
const blockedOrigins = new Set<string>();
let blockedAll = false;

export function isGraphReady(): boolean {
  return context !== null;
}

/** Origin used to key the CORS probe and the blocked cache. */
export function sourceOrigin(url: string): string | null {
  try {
    const target = new URL(url, window.location.href);
    return target.origin;
  } catch {
    return null;
  }
}

/**
 * A MediaElementSource runs the media through the graph, but a cross-origin
 * source without CORS headers is tainted: the browser outputs silence. Probe
 * the resolved URL before attaching anything so playback is never muted.
 *
 * The probe is cached per origin: CORS headers are a property of the server,
 * and re-probing on every track start added a full network round trip to the
 * time between tapping a track and hearing sound.
 */
const probeCache = new Map<string, boolean>();

export async function canProcessSource(url: string): Promise<boolean> {
  if (!url) return false;
  try {
    const target = new URL(url, window.location.href);
    if (target.protocol === "blob:" || target.protocol === "data:") return true;
    const cached = probeCache.get(target.origin);
    if (cached !== undefined) return cached;
    // A same-origin proxy can still redirect to a cross-origin CDN. Follow it
    // with a tiny range request so we never attach a tainted media source.
    const response = await fetch(target.href, {
      method: "GET",
      headers: { Range: "bytes=0-1" },
      mode: "cors",
      credentials: "omit",
      cache: "no-store",
    });
    const ok = response.ok || response.status === 206;
    probeCache.set(target.origin, ok);
    return ok;
  } catch {
    return false;
  }
}

/** Block the graph for one origin (or everything when no origin is known). */
export function blockAudioGraph(origin?: string | null): void {
  if (origin) blockedOrigins.add(origin);
  else blockedAll = true;
}

export function isAudioGraphBlocked(origin?: string | null): boolean {
  if (blockedAll) return true;
  return origin ? blockedOrigins.has(origin) : false;
}

/**
 * A media element can only be attached to one MediaElementSource. Before that
 * happens, CORS mode is opt-in; if the graph cannot be built the element must
 * go back to plain playback or a non-CORS source fails to load.
 */
export function resetAudioGraphFallback(audio: HTMLAudioElement): void {
  if (context) return;
  try {
    audio.crossOrigin = null;
  } catch {
    // Older WebViews may reject the assignment; playback still proceeds.
  }
}

/**
 * Build the audio graph once per audio element. A MediaElementSource takes over
 * the element's output, so it must always be connected through to the destination.
 */
export function ensureAudioGraph(audio: HTMLAudioElement): boolean {
  if (blockedAll || context || typeof window === "undefined") return false;
  const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return false;
  try {
    // A media element routed through Web Audio must opt into CORS, otherwise
    // the browser taints the source and outputs silence.
    audio.crossOrigin = "anonymous";
    context = new AudioCtor();
    sourceNode = context.createMediaElementSource(audio);
    preampNode = context.createGain();
    filters = EQ_BANDS.map((frequency) => {
      const filter = context!.createBiquadFilter();
      filter.type = "peaking";
      filter.frequency.value = frequency;
      filter.Q.value = 1.1;
      filter.gain.value = 0;
      return filter;
    });
    analyserNode = context.createAnalyser();
    analyserNode.fftSize = 128;
    analyserNode.smoothingTimeConstant = 0.8;

    let head: AudioNode = sourceNode;
    head.connect(preampNode);
    head = preampNode;
    for (const filter of filters) {
      head.connect(filter);
      head = filter;
    }
    head.connect(analyserNode);
    analyserNode.connect(context.destination);
    if (lastState) applyEqualizer(lastState);
  } catch {
    context = null;
    sourceNode = null;
    analyserNode = null;
    // Do not leave the element in CORS mode for a graph that does not exist.
    resetAudioGraphFallback(audio);
    return false;
  }
  return true;
}

export function applyEqualizer(state: EqualizerState): void {
  lastState = state;
  if (!context || !preampNode) return;
  const gains = state.enabled ? state.bands : new Array(EQ_BANDS.length).fill(0);
  filters.forEach((filter, index) => {
    const value = state.enabled ? gains[index] ?? 0 : 0;
    filter.gain.setTargetAtTime(value, context!.currentTime, 0.02);
  });
  const preamp = state.enabled ? state.preamp : 0;
  preampNode.gain.setTargetAtTime(10 ** (preamp / 20), context.currentTime, 0.02);
}

export async function resumeAudioGraph(): Promise<void> {
  if (context && context.state === "suspended") {
    try {
      await context.resume();
    } catch {
      // Autoplay policy may still hold it; the next user gesture retries.
    }
  }
}

export function getAnalyser(): AnalyserNode | null {
  return analyserNode;
}
