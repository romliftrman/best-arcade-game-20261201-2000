// autopilot.js — a simple bot that plays Bloomfall: it chases the nearest
// orb, keeps its distance from the nearest threat, aims at the nearest enemy
// and fires, and dashes when a seed is about to hit it. It drives the title
// screen's attract mode and every ?shot= scene, so both run the real sim.

import { VIEW_W, VIEW_H } from './config.js';

export function autopilotCtl(w, opts = {}) {
  const p = w.player;
  const ctl = { ax: 0, ay: 0, mx: p.x, my: p.y - 120, fire: true, dash: false };
  if (!p.alive) return ctl;

  // Aim at the nearest enemy; if none, sweep toward the top of the field.
  let target = null;
  let best = Infinity;
  for (const e of w.enemies) {
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < best) {
      best = d;
      target = e;
    }
  }
  // Aim at the nearest enemy, leading it: a bullet needs dist/620 s to get
  // there, and the target keeps drifting while it flies. Hold fire past
  // engagement range: spraying the dark wastes shots and the accuracy line.
  const ENGAGE = 520;
  if (target) {
    const dist = Math.sqrt(best) || 1;
    const flight = dist / 620;
    ctl.mx = target.x + (target.vx || 0) * flight;
    ctl.my = target.y + (target.vy || 0) * flight;
    ctl.fire = dist < ENGAGE;
  } else {
    ctl.fire = false;
  }

  // Move: toward the nearest orb, away from the nearest threat, and never
  // into the top strip where spores are born.
  let mx = 0;
  let my = 0;
  let orb = null;
  let od = Infinity;
  for (const o of w.orbsList) {
    const d = (o.x - p.x) ** 2 + (o.y - p.y) ** 2;
    if (d < od) {
      od = d;
      orb = o;
    }
  }
  if (orb) {
    mx += (orb.x - p.x) / (Math.sqrt(od) || 1);
    my += (orb.y - p.y) / (Math.sqrt(od) || 1);
  }
  let threat = null;
  let td = Infinity;
  for (const e of w.enemies) {
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < td) {
      td = d;
      threat = e;
    }
  }
  if (threat && td < 150 * 150) {
    const d = Math.sqrt(td) || 1;
    mx -= ((threat.x - p.x) / d) * 1.4;
    my -= ((threat.y - p.y) / d) * 1.4;
  }
  for (const b of w.bullets) {
    if (b.friendly) continue;
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 90) {
      // Sidestep the seed's path, and dash if it is nearly on us.
      const px = -b.vy;
      const py = b.vx;
      const side = px * dx + py * dy >= 0 ? 1 : -1;
      mx += (px / (Math.hypot(px, py) || 1)) * side * 1.6;
      my += (py / (Math.hypot(px, py) || 1)) * side * 1.6;
      if (d < 46 && p.dashCd <= 0) ctl.dash = true;
    }
  }
  // Hold the middle band of the arena: drift back down when too high, and
  // stay inside the walls with a soft margin.
  if (p.y < 130) my += 0.8;
  if (p.y > VIEW_H - 70) my -= 0.8;
  if (p.x < 70) mx += 0.8;
  if (p.x > VIEW_W - 70) mx -= 0.8;
  const len = Math.hypot(mx, my);
  if (len > 0.01) {
    ctl.ax = mx / len;
    ctl.ay = my / len;
  }
  if (opts.idle) {
    // The "end" scene: a pilot who never moves and never fires.
    ctl.ax = 0;
    ctl.ay = 0;
    ctl.fire = false;
    ctl.dash = false;
  }
  return ctl;
}
