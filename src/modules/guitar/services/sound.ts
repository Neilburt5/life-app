/**
 * Guitar sounds (phase 20, T93), synthesised with Web Audio: no samples, works offline.
 * A plucked string is Karplus–Strong (a burst of noise through a short, damped delay line), rendered
 * once per note into a buffer; the metronome is a short tone scheduled ahead on the audio clock.
 * iOS only starts audio inside a tap: call `unlockAudio()` from the click handler first.
 */

let ctx: AudioContext | null = null;
const cache = new Map<number, AudioBuffer>();

type AudioCtor = typeof AudioContext;
const Ctor = (): AudioCtor | undefined =>
  typeof window === 'undefined' ? undefined : window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;

export const audioAvailable = (): boolean => Ctor() !== undefined;

/** Creates or resumes the shared context; call from a tap. */
export function unlockAudio(): AudioContext | null {
  const C = Ctor();
  if (!C) return null;
  ctx ??= new C();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** A plucked string, 2.5 s, rendered once per note. */
function pluckBuffer(c: AudioContext, midi: number): AudioBuffer {
  const hit = cache.get(midi);
  if (hit) return hit;
  const rate = c.sampleRate;
  const length = Math.floor(rate * 2.5);
  const buffer = c.createBuffer(1, length, rate);
  const out = buffer.getChannelData(0);
  const period = Math.max(2, Math.round(rate / freq(midi)));
  const line = new Float32Array(period);
  // Softer pick: noise smoothed once, so the attack is less harsh.
  let prev = 0;
  for (let i = 0; i < period; i++) {
    const r = Math.random() * 2 - 1;
    line[i] = (r + prev) / 2;
    prev = r;
  }
  // Lower strings ring longer.
  const damping = 0.996 - Math.min(0.004, (midi - 40) * 0.00012);
  let idx = 0;
  for (let i = 0; i < length; i++) {
    const next = (idx + 1) % period;
    const v = line[idx];
    out[i] = v;
    line[idx] = damping * 0.5 * (v + line[next]);
    idx = next;
  }
  cache.set(midi, buffer);
  return buffer;
}

/** Strums the notes low to high, `spreadMs` apart. */
export function strum(midiNotes: number[], spreadMs = 35): void {
  const c = unlockAudio();
  if (!c) return;
  const master = c.createGain();
  master.gain.value = 0.5 / Math.sqrt(Math.max(1, midiNotes.length));
  master.connect(c.destination);
  const start = c.currentTime + 0.02;
  midiNotes.forEach((m, i) => {
    const src = c.createBufferSource();
    src.buffer = pluckBuffer(c, m);
    src.connect(master);
    src.start(start + (i * spreadMs) / 1000);
  });
}

function click(c: AudioContext, at: number, accent: boolean): void {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.frequency.value = accent ? 1600 : 1000;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.3, at + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
  osc.connect(gain).connect(c.destination);
  osc.start(at);
  osc.stop(at + 0.06);
}

export interface Metronome {
  stop: () => void;
}

/**
 * Clicks at `bpm`, accent every `beatsPerBar`; `onBeat(n)` is called on the main thread close to
 * each click (n counts from 0). Schedules 120 ms ahead every 25 ms so timers' jitter is not heard.
 */
export function startMetronome(bpm: number, beatsPerBar: number, onBeat?: (n: number) => void): Metronome | null {
  const c = unlockAudio();
  if (!c) return null;
  const interval = 60 / bpm;
  let next = c.currentTime + 0.1;
  let beat = 0;
  const timeouts = new Set<ReturnType<typeof setTimeout>>();
  const tick = () => {
    while (next < c.currentTime + 0.12) {
      const n = beat;
      click(c, next, n % beatsPerBar === 0);
      if (onBeat) {
        const t = setTimeout(() => {
          timeouts.delete(t);
          onBeat(n);
        }, Math.max(0, (next - c.currentTime) * 1000));
        timeouts.add(t);
      }
      next += interval;
      beat += 1;
    }
  };
  tick();
  const timer = setInterval(tick, 25);
  return {
    stop: () => {
      clearInterval(timer);
      timeouts.forEach(clearTimeout);
      timeouts.clear();
    },
  };
}

/** One metronome click now (the lead-in before a round). */
export function beep(accent = false): void {
  const c = unlockAudio();
  if (c) click(c, c.currentTime + 0.01, accent);
}

/** Time is up: a soft two-note chime. */
export function endBell(): void {
  const c = unlockAudio();
  if (!c) return;
  [880, 1320].forEach((f, i) => {
    const at = c.currentTime + 0.02 + i * 0.16;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.35, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.6);
    osc.connect(gain).connect(c.destination);
    osc.start(at);
    osc.stop(at + 0.65);
  });
}
