// main.js — boot, the fixed-step loop, and the self-test hook.
//   ?shot=start|play|wave|end&seed=N  renders one staged scene and freezes.
//   ?selftest=1 runs the sim checks and reports PASS/FAIL in the title.
// Otherwise the game runs live: title with attract mode, then play.

import { VIEW_W, VIEW_H } from './config.js';
import { setSeed, rand } from './random.js';
import { attachInput, setViewport, moveAxis, firing, dashPressed, mouse, wasPressed, clearPressed } from './input.js';
import { unlockAudio, toggleMute } from './audio.js';
import { createWorld, startGame, startWave, update } from './world.js';
import { makeSpore } from './entities.js';
import { autopilotCtl } from './autopilot.js';
import { render } from './render.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
attachInput(canvas);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;
const selftest = params.get('selftest') === '1';

let world;

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H);
  const w = Math.floor(VIEW_W * scale);
  const h = Math.floor(VIEW_H * scale);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  setViewport(scale, (innerWidth - w) / 2, (innerHeight - h) / 2);
}
addEventListener('resize', fitCanvas);
fitCanvas();

function readCtl() {
  const mv = moveAxis();
  const m = mouse();
  return { ax: mv.x, ay: mv.y, mx: m.x, my: m.y, fire: firing(), dash: dashPressed() };
}

function handleKeys() {
  if (wasPressed('Enter')) {
    unlockAudio();
    if (world.state === 'title') startGame(world);
  }
  if (wasPressed('KeyR')) {
    if (world.state !== 'title') startGame(world);
  }
  if (wasPressed('KeyM')) toggleMute();
  if (wasPressed('KeyP')) {
    if (world.state === 'playing') world.paused = !world.paused;
  }
}

canvas.addEventListener('pointerdown', () => {
  unlockAudio();
  if (world.state === 'title' || world.state === 'gameover') startGame(world);
});

if (shot) {
  // One staged scene, rendered once and frozen: the screenshot is exact.
  world = setupShot(shot, seed);
  render(ctx, world);
} else if (selftest) {
  world = runSelftest();
  render(ctx, world);
} else {
  world = createWorld();
  setSeed((Date.now() % 2147483647) || 1);
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    handleKeys();
    if (!world.paused) {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 5) {
        if (world.state === 'title') {
          // Attract mode: the bot plays behind the title; never let it die.
          world.state = 'playing';
          update(world, STEP, autopilotCtl(world));
          if (world.state === 'gameover') {
            startGame(world);
            world.state = 'title';
          } else {
            world.state = 'title';
          }
          if (world.player.hull < 3) world.player.hull = 3;
          if (!world.player.alive) world.player.alive = true;
        } else {
          update(world, STEP, readCtl());
        }
        acc -= STEP;
        n++;
      }
      if (n === 5) acc = 0;
    }
    render(ctx, world);
    clearPressed();
  }
  requestAnimationFrame(frame);
}

// ---- self-test: the sim's own checks, no browser automation needed ----
function runSelftest() {
  const results = [];
  const check = (name, ok) => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  const idle = { ax: 0, ay: 0, mx: 480, my: 100, fire: false, dash: false };
  try {
    // Seeded RNG replays identically.
    setSeed(42);
    const seq1 = [rand(), rand(), rand()];
    setSeed(42);
    const seq2 = [rand(), rand(), rand()];
    check('rng-deterministic', seq1.every((v, i) => v === seq2[i]));
    // A wave spawns its full composition.
    const w = createWorld();
    startGame(w);
    check('wave1-count-6', w.spawnQueue.length === 6 && w.wave === 1);
    startWave(w, 5);
    check('wave5-has-spinner', w.spawnQueue.includes('spinner'));
    check('wave5-has-splitter', w.spawnQueue.includes('splitter'));
    check('wave5-count-23', w.spawnQueue.length === 23); // 18 spores + 4 splitters + 1 spinner
    // Scoring: a spore kill pays 50 at combo x1.
    const w2 = createWorld();
    startGame(w2);
    const before = w2.score;
    w2.enemies.push(makeSpore(480, 200, 1));
    w2.bullets.push({ kind: 'bullet', x: 480, y: 200, vx: 0, vy: 0, radius: 4, friendly: true, life: 1 });
    update(w2, 1 / 60, idle);
    check('spore-kill-scores-50', w2.score - before === 50 && w2.kills === 1);
    // A spore left alone blooms.
    const w3 = createWorld();
    startGame(w3);
    const s3 = makeSpore(480, 100, 1);
    s3.growTime = 0.1;
    w3.enemies.push(s3);
    update(w3, 0.2, idle);
    check('spore-blooms', w3.enemies.some((e) => e.kind === 'bloom'));
    // A hit costs one hull and resets the combo.
    const w4 = createWorld();
    startGame(w4);
    w4.combo = 5;
    w4.player.invuln = 0;
    w4.enemies.push(makeSpore(w4.player.x, w4.player.y, 1));
    update(w4, 1 / 60, idle);
    check('hit-costs-hull', w4.hull === 2 && w4.combo === 1);
  } catch (err) {
    results.push(`FAIL selftest-threw ${err && err.message ? err.message : String(err)}`);
  }
  const passed = results.every((r) => r.startsWith('PASS'));
  document.title = `selftest ${passed ? 'PASS' : 'FAIL'} — ${results.join(' | ')}`;
  window.__selftest = results;
  window.__shotReady = true;
  const w = createWorld();
  w.state = 'title';
  return w;
}
