# Bloomfall — a pruner arcade

Pilot the pruner ship **Thorn** through a drifting spore field. Spores drift
down and grow: shoot one before it blooms for 50 points — or let it bloom
for **×5 points (250)**, but a bloom fires seed bursts back at you. That
gamble is the whole game: one rule learned in ten seconds, spent a hundred
rounds mastering.

- **5 spore types** — spore, splitter (bursts into 3 minis), spinner (shoots),
  seeker (hunts you), bloom (the ×5 gamble)
- **8-wave escalation** with a forecast of the next wave on every clear banner
- **Combo ×8** for kills without taking a hit; **graze bonus** for seeds that
  pass within a hair; pollen orbs worth 25 each
- **3 powerups** — Shield (absorbs a hit), Rapid (double fire rate, 8 s),
  Magnet (orb vacuum, 10 s)
- **Dash** (Shift / right-click) with a short cooldown and brief invulnerability
- **3 hull**, instant restart (R or click), every death names its cause on the
  game-over screen, which shows the final score and the run's numbers
- **Synth sound** (WebAudio, no files), attract mode on the title screen,
  `?shot=` scenes staged by playing the real sim, `?selftest=1` checks

## Play

WASD / arrows move · mouse aims · hold click or SPACE to fire ·
SHIFT or right-click dashes · M mutes · P pauses.

Serve `game/` with any static server and open `index.html` — no build step,
no network request, every file it loads lives under `game/`.

## Layout

- `main.ts` — the hand-in program (Node 22, stdlib only): copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json` via the vendored kit
  library
- `game/index.html` + `game/src/` — the game, one job per file:
  `config` (tuning), `random` (seeded RNG), `input` (keyboard + mouse),
  `audio` (synth SFX), `entities` (factories), `world` (rules + scoring),
  `autopilot` (demo bot), `render` (all drawing), `shots` (staged scenes),
  `main` (boot + loop + self-test)
- `screenshots/` — 4 real renders of the game's own code
- `vendor/makefun-game.ts` — the kit's library, unchanged
