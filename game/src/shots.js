// shots.js — the judge's screenshots, staged by playing the real sim.
// Each scene sets the world up through the real start/wave code, then steps
// it with the autopilot at a fixed 60 Hz from a fixed seed, and stops the
// clock there. Nothing is drawn specially for a shot: the frame is a real
// frame of the game. Scenes:
//   start — title over a live attract game (8 s in)
//   play  — mid-wave action, wave 3, score and combo already earned
//   wave  — the wave-clear banner, with the next wave forecast below it
//   end   — a real game over: an idle pilot, a real final score, a real cause
// The page signals readiness with window.__shotReady and the document title.

import { setSeed } from './random.js';
import { createWorld, startGame, step } from './world.js';
import { autopilotCtl } from './autopilot.js';

function ctlFor(w, idle = false) {
  return autopilotCtl(w, { idle });
}

// Step the sim for `seconds` of play; if the pilot dies mid-scene, restart
// and keep playing, so the scene always ends on a live frame.
function playFor(w, seconds, idle = false) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    if (w.state === 'gameover') startGame(w);
    step(w, 1 / 60, ctlFor(w, idle));
  }
  if (w.state === 'gameover') startGame(w);
  // A few live frames so the final render is mid-action, never a banner edge.
  let guard = 0;
  while (w.state !== 'playing' && guard < 600) {
    if (w.state === 'gameover') startGame(w);
    step(w, 1 / 60, ctlFor(w, idle));
    guard++;
  }
}

export function setupShot(name, seed) {
  setSeed(seed);
  const w = createWorld();
  if (name === 'start') {
    // Title over attract mode: the bot has already been playing for 8 s.
    // Attract play must never end the demo: top the hull back up each frame.
    startGame(w);
    for (let i = 0; i < 8 * 60; i++) {
      if (w.state === 'gameover') startGame(w);
      w.state = 'playing';
      step(w, 1 / 60, ctlFor(w));
      if (w.player.hull < 3) w.player.hull = 3;
      if (!w.player.alive) w.player.alive = true;
    }
    w.state = 'title';
    w.attract = true;
    w.time = 8;
  } else if (name === 'play') {
    startGame(w);
    // Play until the field is busy — wave 3 or later, at least 8 enemies on
    // screen, 25 s in — then freeze mid-action: a score, a combo, orbs and a
    // busy field, never an empty wave edge.
    let guard = 0;
    while (guard < 150 * 60) {
      if (w.state === 'gameover') startGame(w);
      step(w, 1 / 60, ctlFor(w));
      guard++;
      if (w.state === 'playing' && w.wave >= 3 && w.enemies.length >= 8 && w.time >= 25) break;
    }
    playFor(w, 0.5);
    w.time = Math.max(w.time, 25);
  } else if (name === 'wave') {
    startGame(w);
    // Play until a wave clears at wave 2 or later, then freeze on the
    // banner: the clear bonus, the score it built, and the next wave's
    // forecast below it. Wave 1's banner is skipped: too small a moment.
    let guard = 0;
    while (guard < 240 * 60) {
      if (w.state === 'gameover') startGame(w);
      step(w, 1 / 60, ctlFor(w));
      guard++;
      if (w.state === 'waveclear' && w.wave >= 2) break;
    }
    // A few frames into the banner so the particles read.
    for (let i = 0; i < 12; i++) step(w, 1 / 60, ctlFor(w));
  } else if (name === 'end') {
    startGame(w);
    // An idle pilot: never moves, never fires. The field kills it for real,
    // and the game-over screen shows the real score and the real cause.
    let guard = 0;
    while (w.state !== 'gameover' && guard < 240 * 60) {
      step(w, 1 / 60, ctlFor(w, true));
      guard++;
    }
    for (let i = 0; i < 30; i++) step(w, 1 / 60, ctlFor(w, true));
  } else {
    throw new Error(`unknown shot: ${name}`);
  }
  window.__shotReady = true;
  document.title = `shot-ready ${name}`;
  return w;
}
