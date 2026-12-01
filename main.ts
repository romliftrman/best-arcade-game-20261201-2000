// Bloomfall — a pruner arcade (Node 22, standard library only).
// The program hands the game in: it copies this directory's game/ and
// screenshots/ to /output and writes /output/dossier.json, the summary the
// judge reads, with the vendored make.fun library.
//
// Serve the game locally first (any static server over game/), play it, and
// take its screenshots into screenshots/ (the first by name is the cover).
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier, DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes;
// the others refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB
// of game files, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots'))
    .filter((n) => !n.startsWith('.'))
    .sort();
  const gameBytes = treeBytes(join(out, 'game'));
  console.log(`Bloomfall: dossier written (${dossier.length} bytes), `
    + `${shots.length} screenshots (${shots.join(', ')}), game/ ${gameBytes} bytes.`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(dossierHint(out));
  process.exitCode = 1;
}

// Total bytes under a directory, for the success line above.
function treeBytes(dir: string): number {
  let total = 0;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) total += treeBytes(path);
    else total += st.size;
  }
  return total;
}

// A short hint at what buildDossier refused, so a local run says it plainly
// instead of only the library's first refusal.
function dossierHint(dir: string): string {
  const lines: string[] = [];
  const gameDir = join(dir, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    lines.push('  game/index.html is missing');
  }
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    lines.push('  screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length < 3) lines.push(`  screenshots/ holds ${shots.length} images (need 3 or 4)`);
    if (shots.length > 4) lines.push(`  screenshots/ holds ${shots.length} images (at most 4)`);
    for (const name of shots) {
      const bytes = statSync(join(shotsDir, name)).size;
      if (bytes > 262144) lines.push(`  screenshots/${name} is ${bytes} bytes (max 262144)`);
    }
  }
  return lines.length > 0
    ? `main.ts: hints:\n${lines.join('\n')}`
    : 'main.ts: see the error above; the gate counts game/ files, paths and references too.';
}
