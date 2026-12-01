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

export function isGraphReady(): boolean {
  return context !== null;
}

/**
 * Build the audio graph once per audio element. A MediaElementSource takes over
 * the element's output, so it must always be connected through to the destination.
 */
export function ensureAudioGraph(audio: HTMLAudioElement): void {
  if (context || typeof window === "undefined") return;
  const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return;
  try {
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
  }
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
