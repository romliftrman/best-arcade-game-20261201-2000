// config.js — every tunable number of Bloomfall in one place, so a balance
// change is one edit here and the sim, the HUD and the shots all agree.

export const VIEW_W = 960;
export const VIEW_H = 540;

export const COLORS = {
  bgTop: '#0b1030',
  bgBottom: '#05070f',
  star: '#cdd8ff',
  mote: '#8f7bff',
  ship: '#35f2ff',
  shipDark: '#0e7d99',
  bullet: '#eafcff',
  enemyBullet: '#ff5a6e',
  spore: '#ff4fd8',
  sporeCore: '#ffd7f6',
  bloom: '#ffb020',
  bloomCore: '#fff3c4',
  splitter: '#b78cff',
  seeker: '#ff7a3c',
  mini: '#ff9de2',
  orb: '#7dff5e',
  shield: '#5ec8ff',
  rapid: '#ffe14d',
  magnet: '#7dff5e',
  text: '#f2f6ff',
  dim: '#9fb0d8',
  danger: '#ff4d5e',
  panel: 'rgba(8, 12, 32, 0.72)',
};

export const PLAYER = {
  radius: 13,
  accel: 2600,
  maxSpeed: 340,
  drag: 0.86, // per-frame velocity retention at 60 Hz
  fireInterval: 0.14,
  rapidFireInterval: 0.07,
  bulletSpeed: 620,
  bulletRadius: 4,
  dashSpeed: 900,
  dashTime: 0.16,
  dashCooldown: 1.6,
  invulnTime: 2.0,
  maxHull: 3,
};

export const SCORE = {
  spore: 50,
  mini: 25,
  splitter: 120,
  seeker: 150,
  spinner: 180,
  bloom: 250,
  orb: 25,
  graze: 10,
  waveClear: 100, // times the wave number
};

export const COMBO = {
  max: 8, // multiplier caps at x8
  window: 4.0, // seconds without a kill before the combo decays one step
};

export const ENEMY = {
  // A spore drifts down and grows; at full growth it becomes a Bloom.
  sporeSpeed: [26, 46],
  sporeRadius: 15,
  sporeGrowTime: 9.0, // seconds to full bloom at wave 1
  growTimePerWave: 0.55, // subtracted per wave, floored at 4.0 s
  bloomRadius: 24,
  bloomShotInterval: 2.4,
  bloomSeeds: 3,
  seedSpeed: 150,
  seedRadius: 5,
  splitterRadius: 18,
  splitterSpeed: 55,
  seekerRadius: 11,
  seekerSpeed: 118,
  seekerTurn: 2.6,
  spinnerRadius: 17,
  spinnerSpeed: 70,
  spinnerShotInterval: 3.1,
  miniRadius: 8,
  miniSpeed: 150,
};

export const WAVES = {
  baseCount: 6, // spores in wave 1
  perWave: 3, // extra spores per wave
  spawnInterval: 0.85, // seconds between trickle spawns
  intervalPerWave: 0.04, // subtracted per wave, floored at 0.4 s
  splitterFrom: 3,
  spinnerFrom: 5,
  seekerFrom: 7,
  clearBannerTime: 2.4,
};

export const DROPS = {
  orbFromBloom: 3,
  orbLife: 6.0,
  orbMagnetRadius: 110,
  powerupChance: 0.12, // per bloom kill
  powerupLife: 9.0,
  shieldHits: 1,
  rapidTime: 8.0,
  magnetTime: 10.0,
};

export const FX = {
  shakeOnHit: 14,
  shakeOnKill: 3,
  flashOnHit: 0.45,
};
