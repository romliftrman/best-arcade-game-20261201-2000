// random.js — one seeded generator for the whole game, so a shot scene with
// a fixed seed replays byte for byte. All gameplay randomness goes through
// here; nothing in the sim calls Math.random.

let state = 1 >>> 0;

export function setSeed(seed) {
  state = (seed >>> 0) || 1;
}

export function getSeed() {
  return state;
}

// mulberry32: small, fast, good enough for spawn and drift jitter.
export function rand() {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function range(min, max) {
  return min + (max - min) * rand();
}

export function rangeInt(min, max) {
  return Math.floor(range(min, max + 1));
}

export function pick(list) {
  return list[Math.floor(rand() * list.length)];
}

export function chance(p) {
  return rand() < p;
}

export function angle() {
  return rand() * Math.PI * 2;
}
