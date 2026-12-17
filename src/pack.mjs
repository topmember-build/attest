// Deterministically pack a repository into one prompt string within a token budget.
import { createHash } from 'node:crypto';
import { getContent, estTokensFor } from './ingest.mjs';

const CATEGORY_ORDER = { doc: 0, config: 1, source: 2, test: 3, other: 4 };

function docSortKey(f) {
  const p = f.path;
  const low = p.toLowerCase();
  // root README first, then docs index/readme, then alphabetical
  if (/^readme(\.[a-z0-9]+)?$/.test(low)) return '0|' + p;
  if (/^docs?\/(index|readme|overview|intro)[^/]*$/i.test(p)) return '1|' + p;
  if (/^docs?\//i.test(p)) return '2|' + p;
  if (/^changelog|^changes|^history/i.test(low)) return '4|' + p;
  return '3|' + p;
}

export function orderFiles(files) {
  return [...files].sort((a, b) => {
    const ca = CATEGORY_ORDER[a.kind] ?? 9, cb = CATEGORY_ORDER[b.kind] ?? 9;
    if (ca !== cb) return ca - cb;
    if (a.kind === 'doc') return docSortKey(a) < docSortKey(b) ? -1 : docSortKey(a) > docSortKey(b) ? 1 : 0;
    return a.path < b.path ? -1 : a.path > b.path ? 1 : 0;
  });
}

export function packRepo(ingest, opts = {}) {
  const budget = opts.budgetTokens ?? 3_200_000;
  const ordered = orderFiles(ingest.files);
  const included = [];
  const excluded = [];
  let used = 0;
  let prompt = '';
  const hash = createHash('sha256');
  let truncated = false;

  for (const f of ordered) {
    if (used + f.estTokens > budget) {
      truncated = true;
      excluded.push({ path: f.path, kind: f.kind, lines: f.lines, chars: f.chars, estTokens: f.estTokens, reason: 'over-budget' });
      continue;
    }
    const content = getContent(f);
    const block = `<<<<FILE path="${f.path}" kind="${f.kind}">>>>\n${content}\n<<<<END path="${f.path}">>>>\n`;
    prompt += block;
    used += f.estTokens;
    hash.update(f.path + '\0' + content.length + '\0');
    hash.update(content);
    included.push({ path: f.path, kind: f.kind, lines: f.lines, chars: f.chars, estTokens: f.estTokens, sha256: createHash('sha256').update(content).digest('hex') });
  }
  const corpusHash = hash.digest('hex');
  const includedPaths = new Set(included.map((i) => i.path));
  // files skipped at ingest but text-like are listed for the manifest
  const excludedAll = [
    ...excluded,
    ...ingest.skipped.filter((s) => s.reason !== 'skip-dir' && s.reason !== 'symlink').map((s) => ({ path: s.path, reason: s.reason }))
  ];

  return {
    prompt,
    included,
    excluded: excludedAll,
    includedPaths,
    estTokens: used,
    budgetTokens: budget,
    truncated,
    corpusHash,
    fileCount: ingest.files.length
  };
}
