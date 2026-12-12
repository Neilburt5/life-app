/**
 * Short beeps with Web Audio, for the rest timer.
 *
 * iOS: audio can only start after a tap, so `unlockAudio` must be called from a tap handler
 * (marking a set done). The session is set to 'ambient' where supported (Safari 17+): it mixes with
 * the music already playing and stays silent when the phone is muted. With the app in the
 * background iOS suspends audio, so a scheduled beep is rescheduled when the app comes back.
 */

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };
type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

let ctx: AudioContext | null = null;
let scheduled: OscillatorNode[] = [];

export function unlockAudio(): AudioContext | null {
  try {
    const nav = navigator as AudioSessionNavigator;
    if (nav.audioSession && nav.audioSession.type !== 'ambient') nav.audioSession.type = 'ambient';
    const AC = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
    if (!AC) return null;
    ctx ??= new AC();
    if (ctx.state !== 'running') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function cancelBeep(): void {
  for (const osc of scheduled) {
    try {
      osc.stop();
      osc.disconnect();
    } catch {
      /* already stopped */
    }
  }
  scheduled = [];
}

/** Three short beeps `inSec` seconds from now. Replaces any beep already scheduled. */
export function scheduleBeep(inSec: number): void {
  cancelBeep();
  const c = unlockAudio();
  if (!c) return;
  const start = c.currentTime + Math.max(0, inSec);
  for (let i = 0; i < 3; i += 1) {
    const t = start + i * 0.28;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = i === 2 ? 1320 : 880;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.2);
    scheduled.push(osc);
  }
}

/** Vibrates where supported (not on iPhone). */
export function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* not supported */
  }
}
