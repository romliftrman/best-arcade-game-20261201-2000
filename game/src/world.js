// world.js — the whole game state and its rules: movement, firing, waves,
// growth, collisions, scoring, combo, graze, drops, death and restart.
// update() takes a control snapshot { ax, ay, mx, my, fire, dash } so the
// real player, the autopilot and the shot scenes all drive the same sim.

import {
  VIEW_W, VIEW_H, PLAYER, SCORE, COMBO, ENEMY, WAVES, DROPS, FX,
} from './config.js';
import { rand, range, rangeInt, pick, chance } from './random.js';
import {
  makePlayer, makeSpore, makeSplitter, makeSeeker, makeSpinner, makeBloom,
  makeMini, makeBullet, makeOrb, makePowerup, makeParticle, makePopup, burst,
} from './entities.js';
import { sfx } from './audio.js';

const HI_KEY = 'bloomfall-best';

export function loadBest() {
  try {
    return Number(localStorage.getItem(HI_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    localStorage.setItem(HI_KEY, String(score));
  } catch { /* storage is a nicety, never a failure */ }
}

export function createWorld() {
  return {
    state: 'title', // title | playing | waveclear | gameover
    time: 0,
    score: 0,
    best: loadBest(),
    wave: 0,
    hull: PLAYER.maxHull,
    combo: 1,
    comboTimer: 0,
    bestCombo: 1,
    kills: 0,
    grazes: 0,
    orbs: 0,
    shotsFired: 0,
    shotsHit: 0,
    player: makePlayer(VIEW_W / 2, VIEW_H - 90),
    enemies: [],
    bullets: [],
    orbsList: [],
    powerups: [],
    particles: [],
    popups: [],
    spawnQueue: [],
    spawnTimer: 0,
    waveTotal: 0,
    waveSpawned: 0,
    banner: '',
    bannerTime: 0,
    shake: 0,
    flash: 0,
    deathCause: '',
    deathBy: '',
    attract: true,
    paused: false,
    nextWavePreview: '',
  };
}

function waveComposition(n) {
  // The forecast the wave-clear banner shows: what joins next wave.
  const parts = [`${WAVES.baseCount + WAVES.perWave * (n - 1)} spores`];
  if (n >= WAVES.splitterFrom) parts.push('splitters');
  if (n >= WAVES.spinnerFrom) parts.push('spinners');
  if (n >= WAVES.seekerFrom) parts.push('seekers');
  return parts.join(' + ');
}

export function startGame(w) {
  w.state = 'playing';
  w.time = 0;
  w.score = 0;
  w.wave = 0;
  w.hull = PLAYER.maxHull;
  w.combo = 1;
  w.comboTimer = 0;
  w.bestCombo = 1;
  w.kills = 0;
  w.grazes = 0;
  w.orbs = 0;
  w.shotsFired = 0;
  w.shotsHit = 0;
  w.player = makePlayer(VIEW_W / 2, VIEW_H - 90);
  w.enemies = [];
  w.bullets = [];
  w.orbsList = [];
  w.powerups = [];
  w.particles = [];
  w.popups = [];
  w.deathCause = '';
  w.attract = false;
  startWave(w, 1);
}

export function startWave(w, n) {
  w.wave = n;
  w.spawnQueue = [];
  const spores = WAVES.baseCount + WAVES.perWave * (n - 1);
  for (let i = 0; i < spores; i++) w.spawnQueue.push('spore');
  if (n >= WAVES.splitterFrom) for (let i = 0; i < Math.min(2 + (n - 3), 6); i++) w.spawnQueue.push('splitter');
  if (n >= WAVES.spinnerFrom) for (let i = 0; i < Math.min(1 + (n - 5), 4); i++) w.spawnQueue.push('spinner');
  if (n >= WAVES.seekerFrom) for (let i = 0; i < Math.min(1 + (n - 7), 4); i++) w.spawnQueue.push('seeker');
  // Shuffle the queue so the wave never arrives in one predictable clump.
  for (let i = w.spawnQueue.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [w.spawnQueue[i], w.spawnQueue[j]] = [w.spawnQueue[j], w.spawnQueue[i]];
  }
  w.waveTotal = w.spawnQueue.length;
  w.waveSpawned = 0;
  w.spawnTimer = 0.5;
  w.nextWavePreview = waveComposition(n + 1);
}

function spawnOne(w) {
  const kind = w.spawnQueue.shift();
  if (!kind) return;
  w.waveSpawned++;
  const x = range(30, VIEW_W - 30);
  if (kind === 'spore') w.enemies.push(makeSpore(x, -20, w.wave));
  else if (kind === 'splitter') w.enemies.push(makeSplitter(x, -24, w.wave));
  else if (kind === 'spinner') w.enemies.push(makeSpinner(x, -24, w.wave));
  else if (kind === 'seeker') w.enemies.push(makeSeeker(range(60, VIEW_W - 60), range(60, 160)));
}

function addScore(w, base, x, y, label) {
  const pts = base * w.combo;
  w.score += pts;
  w.popups.push(makePopup(x, y, `+${pts}${label ? ' ' + label : ''}`, '#ffe14d'));
}

function raiseCombo(w) {
  w.combo = Math.min(w.combo + 1, COMBO.max);
  w.comboTimer = COMBO.window;
  if (w.combo > w.bestCombo) w.bestCombo = w.combo;
}

function dropLoot(w, e) {
  if (e.kind === 'bloom') {
    for (let i = 0; i < DROPS.orbFromBloom; i++) {
      w.orbsList.push(makeOrb(e.x, e.y, SCORE.orb));
    }
    if (chance(DROPS.powerupChance)) {
      w.powerups.push(makePowerup(e.x, e.y, pick(['shield', 'rapid', 'magnet'])));
    }
  } else if (chance(0.06)) {
    w.orbsList.push(makeOrb(e.x, e.y, SCORE.orb));
  }
}

function killEnemy(w, e, award = true) {
  const idx = w.enemies.indexOf(e);
  if (idx >= 0) w.enemies.splice(idx, 1);
  if (!award) return;
  w.kills++;
  const table = {
    spore: SCORE.spore, mini: SCORE.mini, splitter: SCORE.splitter,
    seeker: SCORE.seeker, spinner: SCORE.spinner, bloom: SCORE.bloom,
  };
  // Score at the combo the kill was made at; the combo rises after, so the
  // first kill of a run pays the base value, not the raised one.
  addScore(w, table[e.kind] || SCORE.spore, e.x, e.y, e.kind === 'bloom' ? 'BLOOM!' : '');
  raiseCombo(w);
  burst(w.particles, e.x, e.y, e.kind === 'bloom' ? '#ffb020' : '#ff4fd8', e.kind === 'bloom' ? 22 : 12, 220);
  w.shake = Math.max(w.shake, FX.shakeOnKill);
  sfx.pop();
  if (e.kind === 'splitter') {
    for (let i = 0; i < 3; i++) w.enemies.push(makeMini(e.x, e.y));
  }
  dropLoot(w, e);
}

function damagePlayer(w, cause) {
  const p = w.player;
  if (p.invuln > 0 || p.dashTime > 0 || !p.alive) return;
  if (p.shield > 0) {
    p.shield--;
    p.invuln = 1.0;
    burst(w.particles, p.x, p.y, '#5ec8ff', 18, 260);
    w.popups.push(makePopup(p.x, p.y - 24, 'SHIELD DOWN', '#5ec8ff'));
    sfx.shieldBreak();
    return;
  }
  w.hull--;
  w.combo = 1;
  w.comboTimer = 0;
  p.invuln = PLAYER.invulnTime;
  w.shake = FX.shakeOnHit;
  w.flash = FX.flashOnHit;
  burst(w.particles, p.x, p.y, '#35f2ff', 26, 300);
  w.popups.push(makePopup(p.x, p.y - 28, 'HULL HIT', '#ff4d5e'));
  sfx.hit();
  if (w.hull <= 0) {
    p.alive = false;
    w.deathBy = cause;
    w.deathCause = `Last hit: ${cause}`;
    burst(w.particles, p.x, p.y, '#35f2ff', 60, 380);
    burst(w.particles, p.x, p.y, '#ffffff', 30, 240);
    gameOver(w);
  }
}

function gameOver(w) {
  w.state = 'gameover';
  // The floating combat text dies with the ship: the game-over screen
  // reads clean, with the field still visible behind it.
  w.popups = [];
  if (w.score > w.best) {
    w.best = w.score;
    saveBest(w.score);
  }
  sfx.gameOver();
}

function fireSeeds(w, from) {
  const p = w.player;
  const base = Math.atan2(p.y - from.y, p.x - from.x);
  for (let i = -1; i <= 1; i++) {
    const a = base + i * 0.22;
    w.bullets.push(makeBullet(
      from.x, from.y,
      Math.cos(a) * ENEMY.seedSpeed, Math.sin(a) * ENEMY.seedSpeed,
      false,
    ));
  }
  sfx.bloom();
}

function updatePlayer(w, dt, ctl) {
  const p = w.player;
  if (!p.alive) return;
  if (p.invuln > 0) p.invuln -= dt;
  if (p.dashCd > 0) p.dashCd -= dt;
  if (p.dashTime > 0) {
    p.dashTime -= dt;
    p.x += p.dashX * PLAYER.dashSpeed * dt;
    p.y += p.dashY * PLAYER.dashSpeed * dt;
  } else {
    p.vx += ctl.ax * PLAYER.accel * dt;
    p.vy += ctl.ay * PLAYER.accel * dt;
    p.vx *= Math.pow(PLAYER.drag, dt * 60);
    p.vy *= Math.pow(PLAYER.drag, dt * 60);
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > PLAYER.maxSpeed) {
      p.vx = (p.vx / sp) * PLAYER.maxSpeed;
      p.vy = (p.vy / sp) * PLAYER.maxSpeed;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  if (ctl.dash && p.dashCd <= 0 && p.dashTime <= 0) {
    // Dash along the move keys, or toward the mouse when standing still.
    let dx = ctl.ax;
    let dy = ctl.ay;
    if (dx === 0 && dy === 0) {
      dx = ctl.mx - p.x;
      dy = ctl.my - p.y;
    }
    const len = Math.hypot(dx, dy) || 1;
    p.dashX = dx / len;
    p.dashY = dy / len;
    p.dashTime = PLAYER.dashTime;
    p.dashCd = PLAYER.dashCooldown;
    p.invuln = Math.max(p.invuln, PLAYER.dashTime + 0.05);
    sfx.dash();
  }
  p.x = Math.max(p.radius, Math.min(VIEW_W - p.radius, p.x));
  p.y = Math.max(p.radius, Math.min(VIEW_H - p.radius, p.y));
  p.angle = Math.atan2(ctl.my - p.y, ctl.mx - p.x);

  if (p.fireCd > 0) p.fireCd -= dt;
  if (ctl.fire && p.fireCd <= 0) {
    const interval = w.time < p.rapidUntil ? PLAYER.rapidFireInterval : PLAYER.fireInterval;
    p.fireCd = interval;
    const spread = w.time < p.rapidUntil ? 0.1 : 0;
    const a = p.angle + range(-spread, spread);
    const nx = p.x + Math.cos(p.angle) * (p.radius + 6);
    const ny = p.y + Math.sin(p.angle) * (p.radius + 6);
    w.bullets.push(makeBullet(nx, ny, Math.cos(a) * PLAYER.bulletSpeed, Math.sin(a) * PLAYER.bulletSpeed, true));
    w.shotsFired++;
    sfx.shoot();
  }
}

function updateEnemies(w, dt) {
  const p = w.player;
  for (const e of w.enemies) {
    if (e.kind === 'spore') {
      e.wobble += e.wobbleSpeed * dt;
      e.x += e.vx * dt + Math.sin(e.wobble) * 22 * dt;
      e.y += e.vy * dt;
      e.growth += dt / e.growTime;
      if (e.growth >= 1) {
        const idx = w.enemies.indexOf(e);
        if (idx >= 0) w.enemies.splice(idx, 1);
        const bloom = makeBloom(e.x, e.y);
        bloom.born = w.time;
        w.enemies.push(bloom);
        w.popups.push(makePopup(e.x, e.y - 20, 'BLOOMED ×5', '#ffb020'));
        burst(w.particles, e.x, e.y, '#ffb020', 14, 160);
        sfx.bloom();
      }
    } else if (e.kind === 'bloom') {
      e.spin += dt * 1.4;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.shotCd -= dt;
      if (e.shotCd <= 0 && p.alive && e.y > 0 && e.y < VIEW_H - 40) {
        e.shotCd = ENEMY.bloomShotInterval * range(0.85, 1.2);
        fireSeeds(w, e);
      }
    } else if (e.kind === 'splitter') {
      e.wobble += dt * 2;
      e.x += e.vx * dt + Math.sin(e.wobble) * 30 * dt;
      e.y += e.vy * dt;
    } else if (e.kind === 'seeker') {
      const a = Math.atan2(p.y - e.y, p.x - e.x);
      const cur = Math.atan2(e.vy, e.vx);
      let diff = a - cur;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = Math.max(-ENEMY.seekerTurn * dt, Math.min(ENEMY.seekerTurn * dt, diff));
      const na = cur + turn;
      e.vx = Math.cos(na) * ENEMY.seekerSpeed;
      e.vy = Math.sin(na) * ENEMY.seekerSpeed;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    } else if (e.kind === 'spinner') {
      e.spin += dt * 3;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.shotCd -= dt;
      if (e.shotCd <= 0 && p.alive) {
        e.shotCd = ENEMY.spinnerShotInterval;
        const a = Math.atan2(p.y - e.y, p.x - e.x);
        w.bullets.push(makeBullet(e.x, e.y, Math.cos(a) * 190, Math.sin(a) * 190, false));
      }
    } else if (e.kind === 'mini') {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.life -= dt;
      if (e.life <= 0) {
        const idx = w.enemies.indexOf(e);
        if (idx >= 0) w.enemies.splice(idx, 1);
      }
    }
    // Anything that drifts off the bottom without being killed is a miss,
    // not a death: it simply leaves, and the wave still counts it spawned.
    if (e.y > VIEW_H + 60 || e.x < -80 || e.x > VIEW_W + 80) {
      const idx = w.enemies.indexOf(e);
      if (idx >= 0) w.enemies.splice(idx, 1);
      if (e.kind === 'spore') {
        w.popups.push(makePopup(e.x, Math.min(e.y, VIEW_H - 30), 'ESCAPED', '#9fb0d8'));
      }
    }
  }
}

function updateBullets(w, dt) {
  const p = w.player;
  for (const b of [...w.bullets]) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > VIEW_W + 20 || b.y < -20 || b.y > VIEW_H + 20) {
      const idx = w.bullets.indexOf(b);
      if (idx >= 0) w.bullets.splice(idx, 1);
      continue;
    }
    if (b.friendly) {
      for (const e of [...w.enemies]) {
        const dx = e.x - b.x;
        const dy = e.y - b.y;
        const rr = e.radius + b.radius;
        if (dx * dx + dy * dy < rr * rr) {
          w.shotsHit++;
          const idx = w.bullets.indexOf(b);
          if (idx >= 0) w.bullets.splice(idx, 1);
          e.hp--;
          burst(w.particles, b.x, b.y, '#eafcff', 4, 120);
          if (e.hp <= 0) killEnemy(w, e);
          break;
        }
      }
    } else if (p.alive) {
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const d = Math.hypot(dx, dy);
      const rr = p.radius + b.radius;
      if (d < rr) {
        const idx = w.bullets.indexOf(b);
        if (idx >= 0) w.bullets.splice(idx, 1);
        damagePlayer(w, 'seed burst');
      } else if (d < rr + 16 && !b.grazed) {
        // Graze: a seed that passes within a hair pays for the risk.
        b.grazed = true;
        w.grazes++;
        w.score += SCORE.graze * w.combo;
        w.popups.push(makePopup(b.x, b.y - 10, `GRAZE +${SCORE.graze * w.combo}`, '#7dff5e'));
        sfx.graze();
      }
    }
  }
}

function updateCollisions(w) {
  const p = w.player;
  if (!p.alive) return;
  for (const e of [...w.enemies]) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const rr = p.radius + e.radius;
    if (dx * dx + dy * dy < rr * rr) {
      if (e.kind === 'mini') {
        killEnemy(w, e, false);
        damagePlayer(w, 'mini shard');
      } else {
        damagePlayer(w, e.kind === 'bloom' ? 'bloom thorns' : `${e.kind} ram`);
        if (e.kind === 'spore' || e.kind === 'mini') {
          const idx = w.enemies.indexOf(e);
          if (idx >= 0) w.enemies.splice(idx, 1);
          burst(w.particles, e.x, e.y, '#ff4fd8', 10, 180);
        }
      }
      if (!p.alive) return;
    }
  }
}

function updatePickups(w, dt) {
  const p = w.player;
  const magnet = w.time < p.magnetUntil;
  for (const o of [...w.orbsList]) {
    o.life -= dt;
    if (magnet || Math.hypot(p.x - o.x, p.y - o.y) < DROPS.orbMagnetRadius) {
      const a = Math.atan2(p.y - o.y, p.x - o.x);
      const pull = magnet ? 420 : 160;
      o.vx += Math.cos(a) * pull * dt;
      o.vy += Math.sin(a) * pull * dt;
    }
    o.vx *= 0.98;
    o.vy *= 0.98;
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    if (o.life <= 0) {
      const idx = w.orbsList.indexOf(o);
      if (idx >= 0) w.orbsList.splice(idx, 1);
      continue;
    }
    if (p.alive && Math.hypot(p.x - o.x, p.y - o.y) < p.radius + o.radius + 4) {
      const idx = w.orbsList.indexOf(o);
      if (idx >= 0) w.orbsList.splice(idx, 1);
      w.orbs++;
      w.score += SCORE.orb * w.combo;
      w.popups.push(makePopup(o.x, o.y - 10, `+${SCORE.orb * w.combo}`, '#7dff5e'));
      sfx.pickup();
    }
  }
  for (const u of [...w.powerups]) {
    u.life -= dt;
    u.y += u.vy * dt;
    if (u.life <= 0 || u.y > VIEW_H + 20) {
      const idx = w.powerups.indexOf(u);
      if (idx >= 0) w.powerups.splice(idx, 1);
      continue;
    }
    if (p.alive && Math.hypot(p.x - u.x, p.y - u.y) < p.radius + u.radius + 4) {
      const idx = w.powerups.indexOf(u);
      if (idx >= 0) w.powerups.splice(idx, 1);
      if (u.type === 'shield') {
        p.shield = DROPS.shieldHits;
        w.popups.push(makePopup(p.x, p.y - 26, 'SHIELD UP', '#5ec8ff'));
      } else if (u.type === 'rapid') {
        p.rapidUntil = w.time + DROPS.rapidTime;
        w.popups.push(makePopup(p.x, p.y - 26, 'RAPID 8s', '#ffe14d'));
      } else {
        p.magnetUntil = w.time + DROPS.magnetTime;
        w.popups.push(makePopup(p.x, p.y - 26, 'MAGNET 10s', '#7dff5e'));
      }
      sfx.powerup();
    }
  }
}

function updateFx(w, dt) {
  for (const pt of [...w.particles]) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.985;
    pt.vy *= 0.985;
    if (pt.life <= 0) {
      const idx = w.particles.indexOf(pt);
      if (idx >= 0) w.particles.splice(idx, 1);
    }
  }
  for (const pp of [...w.popups]) {
    pp.life -= dt;
    pp.y -= 34 * dt;
    if (pp.life <= 0) {
      const idx = w.popups.indexOf(pp);
      if (idx >= 0) w.popups.splice(idx, 1);
    }
  }
  if (w.shake > 0) w.shake = Math.max(0, w.shake - 40 * dt);
  if (w.flash > 0) w.flash = Math.max(0, w.flash - dt);
  if (w.bannerTime > 0) w.bannerTime -= dt;
  if (w.comboTimer > 0) {
    w.comboTimer -= dt;
    if (w.comboTimer <= 0 && w.combo > 1) {
      w.combo--;
      w.comboTimer = COMBO.window;
    }
  }
}

export function update(w, dt, ctl) {
  w.time += dt;
  if (w.state === 'playing') {
    updatePlayer(w, dt, ctl);
    if (w.spawnQueue.length > 0) {
      w.spawnTimer -= dt;
      if (w.spawnTimer <= 0) {
        // Spores arrive in clusters that grow with the wave, so the field
        // stays busy instead of trickling one at a time.
        const cluster = 1 + Math.floor(w.wave / 3);
        for (let i = 0; i < cluster && w.spawnQueue.length > 0; i++) spawnOne(w);
        const interval = Math.max(0.4, WAVES.spawnInterval - w.wave * WAVES.intervalPerWave);
        w.spawnTimer = interval * range(0.7, 1.3);
      }
    }
    updateEnemies(w, dt);
    updateBullets(w, dt);
    updateCollisions(w);
    updatePickups(w, dt);
    // Wave cleared: nothing left to spawn and nothing left alive.
    if (w.player.alive && w.spawnQueue.length === 0 && w.enemies.length === 0) {
      const bonus = SCORE.waveClear * w.wave;
      w.score += bonus;
      w.state = 'waveclear';
      w.banner = `WAVE ${w.wave} CLEARED  +${bonus}`;
      w.bannerTime = WAVES.clearBannerTime;
      w.nextWavePreview = `NEXT: WAVE ${w.wave + 1} — ${waveComposition(w.wave + 1)}`;
      sfx.waveClear();
    }
  } else if (w.state === 'waveclear') {
    updateEnemies(w, dt);
    updateBullets(w, dt);
    updatePickups(w, dt);
    if (w.bannerTime <= 0) {
      w.state = 'playing';
      startWave(w, w.wave + 1);
    }
  }
  updateFx(w, dt);
}

export function accuracy(w) {
  if (w.shotsFired === 0) return 0;
  return Math.round((w.shotsHit / w.shotsFired) * 100);
}

export function waveProgress(w) {
  if (w.waveTotal === 0) return 1;
  const left = w.spawnQueue.length + w.enemies.length;
  return 1 - left / w.waveTotal;
}

export function step(w, seconds, ctl) {
  // Fixed-step the sim without rendering: what the shot scenes use.
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) update(w, 1 / 60, ctl);
}
