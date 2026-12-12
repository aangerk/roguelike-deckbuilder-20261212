// Lanternbound hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ beside itself to the
// output directory (/output in the grader; MAKEFUN_OUTPUT_DIR outside it)
// and writes dossier.json there with the kit's vendored library, unchanged.
// The game is plain static files: game/index.html plus ES modules under
// game/src/, no build step and no network request.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (from the kit): source text that fits the dossier,
// screenshot count and size, and the game tree's entry count, byte total
// and path length. Passing them to buildDossier makes this program refuse
// exactly what the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const PNG_HEAD = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Every preflight problem found beside this file, one line each. */
function preflightProblems(): string[] {
  const problems: string[] = [];
  const gameDir = join(here, 'game');
  const indexPath = join(gameDir, 'index.html');
  if (!existsSync(indexPath)) {
    problems.push('game/index.html is missing (the page a browser opens, at the root of game/)');
  } else {
    const bytes = lstatSync(indexPath).size;
    if (bytes > 1048576) problems.push(`game/index.html is ${bytes} bytes (max 1048576)`);
  }
  if (existsSync(gameDir)) {
    let entries = 0;
    const stack = [gameDir];
    while (stack.length > 0) {
      const dir = stack.pop() as string;
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        entries += 1;
        if (entry.isDirectory()) stack.push(join(dir, entry.name));
      }
    }
    if (entries > 993) problems.push(`game/ has ${entries} files and directories (max 993)`);
  }
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing (it holds 3 or 4 PNG or JPEG renders, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length < 3 || shots.length > 4) {
      problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4): ${shots.join(', ')}`);
    }
    for (const name of shots) {
      const path = join(shotsDir, name);
      const bytes = lstatSync(path).size;
      if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
      const head = readFileSync(path).subarray(0, 8);
      const isPng = head.equals(PNG_HEAD);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither PNG nor JPEG`);
    }
  }
  if (!existsSync(join(here, 'vendor', 'makefun-game.ts'))) {
    problems.push('vendor/makefun-game.ts is missing (the kit copy, unchanged)');
  }
  return problems;
}

const problems = preflightProblems();
if (problems.length > 0) {
  console.error(`main.ts: refusing to hand in (${problems.length} problem${problems.length === 1 ? '' : 's'}):`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  // Clear a previous local run's output first, so rerunning into the same
  // directory can never leave stale files that change the dossier.
  for (const stale of ['game', 'screenshots', 'dossier.json']) {
    rmSync(join(out, stale), { recursive: true, force: true });
  }
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}
