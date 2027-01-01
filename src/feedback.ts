// A short buzz and tone for each counted scan, so the counter can keep looking at the shelf.

const KEY = "stock-count.feedback";
let audio: AudioContext | null = null;

export const feedbackOn = () => localStorage.getItem(KEY) !== "off";
export const setFeedback = (on: boolean) => localStorage.setItem(KEY, on ? "on" : "off");

/** Call from a tap: browsers keep audio silent until the user has touched the page. */
export function unlockSound(): void {
  if (!feedbackOn() || !globalThis.AudioContext) return;
  audio ??= new AudioContext();
  void audio.resume().catch(() => {});
}

export function scanFeedback(): void {
  if (!feedbackOn()) return;
  navigator.vibrate?.(60); // not in Safari; the tone is all an iPhone gives
  if (audio?.state !== "running") return;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.frequency.value = 880;
  volume.gain.setValueAtTime(0.2, audio.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12); // fade out, no click at the end
  tone.connect(volume).connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + 0.12);
}
