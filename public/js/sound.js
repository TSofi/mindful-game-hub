import { settings } from './store.js';

let audio = null;

export function tone(freq, { type = 'sine', time = 0.12, volume = 0.1, delay = 0 } = {}) {
  if (!settings.sound) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const o = audio.createOscillator(), g = audio.createGain();
    o.connect(g).connect(audio.destination);
    o.type = type;
    o.frequency.value = freq;
    const t = audio.currentTime + delay;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + time);
    o.start(t);
    o.stop(t + time + 0.05);
  } catch { /* no sound is fine */ }
}
