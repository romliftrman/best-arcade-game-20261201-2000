// audio.js — every sound is a WebAudio oscillator, synthesized at run time.
// No audio files, no network. The context starts on the first user gesture;
// headless or muted runs simply stay silent and never throw.

let ctx = null;
let master = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.16;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freqFrom, freqTo, dur, type, vol, when = 0) {
  const c = ensure();
  if (!c || muted) return;
  try {
    const t0 = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(1, freqFrom), t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  } catch { /* sound is decoration; never break the game */ }
}

function noise(dur, vol, freq) {
  const c = ensure();
  if (!c || muted) return;
  try {
    const t0 = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
  } catch { /* decoration only */ }
}

export const sfx = {
  shoot() { tone(920, 320, 0.09, 'square', 0.5); },
  pop() { noise(0.12, 0.7, 2400); tone(320, 60, 0.14, 'triangle', 0.7); },
  bloom() { tone(220, 880, 0.28, 'sine', 0.6); },
  pickup() { tone(660, 660, 0.06, 'sine', 0.5); tone(990, 990, 0.08, 'sine', 0.5, 0.06); },
  powerup() { tone(523, 523, 0.09, 'triangle', 0.6); tone(659, 659, 0.09, 'triangle', 0.6, 0.09); tone(784, 784, 0.14, 'triangle', 0.6, 0.18); },
  hit() { noise(0.3, 0.9, 900); tone(180, 40, 0.35, 'sawtooth', 0.8); },
  dash() { noise(0.14, 0.5, 5200); },
  graze() { tone(1400, 1800, 0.05, 'sine', 0.35); },
  waveClear() { tone(523, 523, 0.1, 'triangle', 0.6); tone(659, 659, 0.1, 'triangle', 0.6, 0.1); tone(784, 784, 0.1, 'triangle', 0.6, 0.2); tone(1046, 1046, 0.22, 'triangle', 0.6, 0.3); },
  gameOver() { tone(392, 392, 0.22, 'triangle', 0.6); tone(311, 311, 0.22, 'triangle', 0.6, 0.22); tone(233, 180, 0.5, 'triangle', 0.6, 0.44); },
  shieldBreak() { tone(1200, 200, 0.2, 'square', 0.5); },
};
