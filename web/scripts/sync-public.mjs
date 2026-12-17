// Copy scan outputs into public/out/<slug>/ so the static site can link raw JSON files.
import { readdirSync, existsSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const webDir = resolve(here, '..');
const outDir = process.env.ATTEST_OUT_DIR ? resolve(process.env.ATTEST_OUT_DIR) : resolve(webDir, '..', 'out');
const pubDir = join(webDir, 'public', 'out');

if (existsSync(pubDir)) rmSync(pubDir, { recursive: true, force: true });
mkdirSync(pubDir, { recursive: true });

const files = ['ledger.json', 'ablation.json', 'ablation.md', 'manifest.json', 'summary.md', 'raw-response.txt'];
let copied = 0;
if (existsSync(outDir)) {
  for (const slug of readdirSync(outDir, { withFileTypes: true })) {
    if (!slug.isDirectory()) continue;
    const src = join(outDir, slug.name);
    if (!existsSync(join(src, 'ledger.json'))) continue;
    const dst = join(pubDir, slug.name);
    mkdirSync(dst, { recursive: true });
    for (const f of files) {
      if (existsSync(join(src, f))) { copyFileSync(join(src, f), join(dst, f)); copied++; }
    }
  }
}
console.log(`[sync] copied ${copied} files from ${outDir} to ${pubDir}`);
