// Every noise the game makes, synthesised on the spot: no files. A dig is a soft thock in the soil that
// climbs a scale while you keep at it, a purchase is a crunch and a pop, a catch is a little fanfare. Muting sticks.

const MUTE_KEY = "potatoes-inc:muted";

let ac: AudioContext | null = null;
let muted = (() => {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
})();
let streak = 0;
let lastTap = 0;

function audio(): AudioContext | null {
  if (muted || typeof AudioContext === "undefined") return null;
  ac ??= new AudioContext();
  if (ac.state === "suspended") void ac.resume();
  return ac;
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; to?: number; at?: number } = {}): void {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + (opts.at ?? 0);
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = opts.type ?? "triangle";
  osc.frequency.setValueAtTime(freq, t);
  if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(opts.vol ?? 0.08, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** A short burst of filtered noise: soil, a crunch. */
function noise(dur: number, vol: number, freq: number, at = 0): void {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  const gain = a.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(a.destination);
  src.start(t);
}

function buzz(pattern: number | number[]): void {
  if (!muted) navigator.vibrate?.(pattern);
}

// A major pentatonic, so a long mash climbs without ever landing on a wrong note.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const note = (base: number, step: number) => base * 2 ** (step / 12);

export const sound = {
  get muted() {
    return muted;
  },
  setMuted(m: boolean) {
    muted = m;
    try {
      localStorage.setItem(MUTE_KEY, m ? "1" : "0");
    } catch {
      // Not worth failing over.
    }
    if (m) void ac?.suspend();
  },
  /** A dig: up the scale while the taps keep coming, back to the bottom after a breath. */
  tap() {
    const now = performance.now();
    streak = now - lastTap < 400 ? Math.min(streak + 1, SCALE.length - 1) : 0;
    lastTap = now;
    const f = note(196, SCALE[streak]!);
    tone(f, 0.1, { type: "sine", to: f * 0.5, vol: 0.14 });
    noise(0.05, 0.12, 900);
    buzz(6);
  },
  /** A crunch and a pop. */
  buy() {
    noise(0.09, 0.25, 2400);
    tone(660, 0.08, { type: "sine", to: 990, vol: 0.06, at: 0.04 });
    buzz(10);
  },
  /** A gate, a hand-down: something bigger than a purchase. */
  big() {
    [0, 4, 7, 12].forEach((s, i) => tone(note(392, s), 0.3, { type: "sine", vol: 0.06, at: i * 0.09 }));
    buzz([12, 40, 12]);
  },
  /** A moment caught. The bigger the prize, the longer the fanfare. */
  caught(tier: 0 | 1 | 2) {
    const steps = [[0, 4, 7], [0, 4, 7, 12, 16], [0, 4, 7, 12, 16, 19, 24, 28]][tier]!;
    steps.forEach((s, i) => tone(note(523, s), 0.16, { type: "square", vol: 0.035, at: i * 0.06 }));
    buzz(tier === 2 ? [20, 40, 20, 40, 40] : [15, 30, 15]);
  },
};
