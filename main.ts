// Twin Lanterns — make.fun program entry.
// Copies the static game and its screenshots into the output directory, then
// writes dossier.json using the vendored make.fun game library. Node standard
// library only; deterministic: the same repo bytes produce the same output.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
if (outputDir === repoRoot) throw new Error('MAKEFUN_OUTPUT_DIR must not be the repo root');

// Clear the contents of the output directory, never the directory itself:
// the grader owns that mount point and expects it to stay put.
mkdirSync(outputDir, { recursive: true });
for (const entry of readdirSync(outputDir)) {
  rmSync(join(outputDir, entry), { recursive: true, force: true });
}

for (const part of ['game', 'screenshots']) {
  const from = join(repoRoot, part);
  if (!existsSync(from)) throw new Error(`missing ${part}/ next to main.ts`);
  cpSync(from, join(outputDir, part), { recursive: true });
}

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`Twin Lanterns: wrote game/, screenshots/ and dossier.json (${dossier.length} bytes) to ${outputDir}`);
