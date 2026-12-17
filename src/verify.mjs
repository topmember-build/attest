// Deterministic checks. Exact, auditable findings that do not depend on the model.
import { posix } from 'node:path';
import { getContent } from './ingest.mjs';

const MD_LINK_RE = /!?\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;

function isExternal(target) {
  if (!target) return true;
  if (/^[a-z][a-z0-9+.-]*:/i.test(target)) return true; // http:, https:, mailto:, tel:
  if (target.startsWith('#')) return true;
  if (target.startsWith('/')) return true; // site-absolute, not a repo path
  if (target.startsWith('{{') || target.includes('{%') || target.includes('<')) return true;
  if (target.includes('*')) return true;
  return false;
}

/** Check relative markdown links in doc files against the repository's file list. */
export function checkBrokenLinks(ingest) {
  const findings = [];
  const allPaths = ingest.files.map((f) => f.path);
  const pathSet = new Set(allPaths);
  const dirSet = new Set();
  for (const p of allPaths) {
    const parts = p.split('/');
    for (let i = 1; i < parts.length; i++) dirSet.add(parts.slice(0, i).join('/'));
  }
  // also count directories that exist on disk even if all their files were skipped, plus skipped paths
  for (const s of ingest.skipped) {
    if (s.path.endsWith('/')) dirSet.add(s.path.slice(0, -1));
    else pathSet.add(s.path);
  }
  const isDirOnDisk = (rel) => dirSet.has(rel);

  for (const f of ingest.files) {
    if (f.kind !== 'doc') continue;
    if (f.ext !== '.md' && f.ext !== '.mdx' && f.ext !== '.markdown') continue;
    const content = getContent(f);
    const lines = content.split('\n');
    const baseDir = posix.dirname(f.path) === '.' ? '' : posix.dirname(f.path);
    let m;
    MD_LINK_RE.lastIndex = 0;
    while ((m = MD_LINK_RE.exec(content))) {
      let target = m[2].trim();
      if (isExternal(target)) continue;
      const before = content.slice(0, m.index);
      const lineNo = before.split('\n').length;
      let clean = target.replace(/[?#].*$/, '');
      try { clean = decodeURIComponent(clean); } catch {}
      clean = clean.replace(/\\/g, '/');
      if (!clean) continue;
      const resolved = posix.normalize(baseDir ? baseDir + '/' + clean : clean).replace(/^\.\//, '');
      if (resolved.startsWith('..')) continue; // points outside the repo
      const isDirLink = clean.endsWith('/') || target.endsWith('/');
      let exists;
      if (isDirLink) exists = isDirOnDisk(resolved.replace(/\/$/, '')) || resolved === '' || resolved === '.';
      else exists = pathSet.has(resolved) || isDirOnDisk(resolved);
      if (exists) continue;
      const lineText = (lines[lineNo - 1] ?? '').trim();
      // Skip link-like text inside fenced code blocks (examples, templates)
      if (inFence(lines, lineNo - 1)) continue;
      findings.push({
        id: null,
        doc_path: f.path,
        doc_line_start: lineNo,
        doc_line_end: lineNo,
        claim_quote: lineText.slice(0, 400),
        claim: `Relative link target "${target}" does not exist in the repository`,
        class: 'meta',
        verdict: 'contradicted',
        original_verdict: 'contradicted',
        downgraded: null,
        severity: 'minor',
        confidence: 'high',
        evidence: [],
        rejected_evidence: [],
        rationale: `Markdown link in ${f.path} line ${lineNo} points to ${resolved}, which is not a file or directory in the repository.`,
        quote_match: 'exact',
        grounded: true,
        source: 'mechanical',
        verifier: 'broken-link',
        link_target: target,
        link_resolved: resolved
      });
    }
  }
  return findings;
}

function inFence(lines, idx) {
  let fences = 0;
  for (let i = 0; i < idx; i++) {
    if (/^\s*(```|~~~)/.test(lines[i])) fences++;
  }
  return fences % 2 === 1;
}

export function runDeterministic(ingest) {
  const t0 = Date.now();
  const findings = checkBrokenLinks(ingest);
  return { findings, stats: { brokenLinks: findings.length, ms: Date.now() - t0 } };
}
