// KESTREL RUN — the entrypoint the bounty runs. Node 22, standard library only: it copies the
// static game and its four screenshots into /output and writes /output/dossier.json with the
// kit's own dossier builder, so the judge reads exactly what this repository holds.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, repeated here so a run that would be refused locally says so before
// anything is uploaded. Only text_max_bytes shapes the dossier's bytes; the rest are the
// limits game_files and screenshots hold an entry to.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

mkdirSync(join(out, 'game'), { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });

mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`kestrel run: wrote ${join(out, 'dossier.json')} (${dossier.byteLength} bytes)`);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(`kestrel run: no dossier written — ${error.message}`);
  process.exitCode = 1;
}
