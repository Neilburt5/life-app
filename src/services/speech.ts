/**
 * Reads Chinese aloud with the system voices (speechSynthesis), offline on iPhone.
 *
 * iOS: the first utterance must come from a tap, so `primeSpeech` is called from tap handlers;
 * after that, autoplay works. Volume follows the phone; with no Chinese voice installed,
 * iOS falls back to its default for zh-CN.
 */

let voice: SpeechSynthesisVoice | null | undefined;
let primed = false;

const synth = (): SpeechSynthesis | null => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);

export const canSpeak = () => synth() !== null;

function chineseVoice(): SpeechSynthesisVoice | null {
  const s = synth();
  if (!s) return null;
  if (voice) return voice;
  const voices = s.getVoices();
  const norm = (lang: string) => lang.replace('_', '-').toLowerCase();
  voice = voices.find((v) => norm(v.lang) === 'zh-cn' && v.localService) ?? voices.find((v) => norm(v.lang) === 'zh-cn') ?? voices.find((v) => norm(v.lang).startsWith('zh')) ?? null;
  return voice;
}

if (canSpeak()) synth()!.addEventListener?.('voiceschanged', () => { voice = undefined; });

/** Call from a tap so later automatic reading is allowed (iOS). */
export function primeSpeech(): void {
  const s = synth();
  if (!s || primed) return;
  primed = true;
  const u = new SpeechSynthesisUtterance('');
  u.volume = 0;
  s.speak(u);
}

export function speakChinese(text: string): void {
  const s = synth();
  if (!s || text.trim() === '') return;
  s.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'zh-CN';
  const v = chineseVoice();
  if (v) u.voice = v;
  u.rate = 0.85;
  s.speak(u);
}

export function stopSpeech(): void {
  synth()?.cancel();
}
