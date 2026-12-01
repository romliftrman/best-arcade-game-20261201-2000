// entities.js — factories for everything that moves. Each factory returns a
// plain object; world.js owns the lists and the rules that change them.

import { ENEMY, PLAYER } from './config.js';
import { range, angle } from './random.js';

export function makePlayer(x, y) {
  return {
    kind: 'player',
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    radius: PLAYER.radius,
    hull: PLAYER.maxHull,
    invuln: 0,
    fireCd: 0,
    dashTime: 0,
    dashCd: 0,
    dashX: 0, dashY: 0,
    shield: 0, // hits absorbed
    rapidUntil: 0,
    magnetUntil: 0,
    alive: true,
  };
}

export function makeSpore(x, y, wave) {
  const speed = range(ENEMY.sporeSpeed[0], ENEMY.sporeSpeed[1]) + wave * 2;
  return {
    kind: 'spore',
    x, y,
    vx: range(-14, 14),
    vy: speed,
    radius: ENEMY.sporeRadius,
    growth: 0, // 0..1; at 1 it blooms
    growTime: Math.max(4, ENEMY.sporeGrowTime - wave * ENEMY.growTimePerWave),
    wobble: range(0, Math.PI * 2),
    wobbleSpeed: range(0.8, 1.8),
    hp: 1,
  };
}

export function makeSplitter(x, y) {
  return {
    kind: 'splitter',
    x, y,
    vx: range(-30, 30),
    vy: ENEMY.splitterSpeed,
    radius: ENEMY.splitterRadius,
    hp: 3,
    wobble: range(0, Math.PI * 2),
  };
}

export function makeSeeker(x, y) {
  const a = angle();
  return {
    kind: 'seeker',
    x, y,
    vx: Math.cos(a) * ENEMY.seekerSpeed,
    vy: Math.sin(a) * ENEMY.seekerSpeed,
    radius: ENEMY.seekerRadius,
    hp: 2,
  };
}

export function makeSpinner(x, y) {
  return {
    kind: 'spinner',
    x, y,
    vx: range(-20, 20),
    vy: ENEMY.spinnerSpeed,
    radius: ENEMY.spinnerRadius,
    hp: 3,
    shotCd: range(1.5, 3),
    spin: range(0, Math.PI * 2),
  };
}

export function makeBloom(x, y) {
  return {
    kind: 'bloom',
    x, y,
    vx: range(-8, 8),
    vy: range(6, 18),
    radius: ENEMY.bloomRadius,
    hp: 4,
    shotCd: range(1.2, 2.2),
    spin: range(0, Math.PI * 2),
    born: 0,
  };
}

export function makeMini(x, y) {
  const a = angle();
  return {
    kind: 'mini',
    x, y,
    vx: Math.cos(a) * ENEMY.miniSpeed,
    vy: Math.sin(a) * ENEMY.miniSpeed,
    radius: ENEMY.miniRadius,
    hp: 1,
    life: 6,
  };
}

export function makeBullet(x, y, vx, vy, friendly) {
  return {
    kind: 'bullet',
    x, y, vx, vy,
    radius: friendly ? PLAYER.bulletRadius : ENEMY.seedRadius,
    friendly,
    life: 2.2,
  };
}

export function makeOrb(x, y, value) {
  const a = angle();
  return {
    kind: 'orb',
    x, y,
    vx: Math.cos(a) * range(30, 80),
    vy: Math.sin(a) * range(30, 80),
    radius: 7,
    value,
    life: 6.0,
  };
}

export function makePowerup(x, y, type) {
  return {
    kind: 'powerup',
    x, y,
    vx: 0,
    vy: 26,
    radius: 13,
    type, // 'shield' | 'rapid' | 'magnet'
    life: 9.0,
  };
}

export function makeParticle(x, y, vx, vy, life, color, size) {
  return { x, y, vx, vy, life, maxLife: life, color, size };
}

export function makePopup(x, y, text, color) {
  return { x, y, text, color, life: 1.0 };
}

export function burst(particles, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = angle();
    const s = range(speed * 0.3, speed);
    particles.push(makeParticle(
      x, y,
      Math.cos(a) * s, Math.sin(a) * s,
      range(0.3, 0.8), color, range(2, 5),
    ));
  }
}
