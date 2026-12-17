// Grounding: verify every quote against the real file, compute line spans, downgrade ungrounded verdicts.
import { getContent } from './ingest.mjs';

const WS = /\s/;

/** Collapse whitespace runs to one space, dropping leading/trailing; remember original index of each char. */
export function normalizeWithMap(text, { loose = false } = {}) {
  let norm = '';
  const map = [];
  const n = text.length;
  let i = 0;
  while (i < n) {
    const c = text[i];
    if (WS.test(c)) {
      let j = i;
      while (j < n && WS.test(text[j])) j++;
      if (norm.length > 0 && j < n) {
        norm += ' ';
        map.push(i);
      }
      i = j;
      continue;
    }
    if (loose && (c === '`' || c === '*' || c === '_' || c === '~' || c === '\u2018' || c === '\u2019' || c === '\u201c' || c === '\u201d')) {
      i++;
      continue;
    }
    if (loose && (c === '\u2014' || c === '\u2013')) {
      norm += '-';
      map.push(i);
      i++;
      continue;
    }
    norm += loose ? c.toLowerCase() : c;
    map.push(i);
    i++;
  }
  return { norm, map };
}

function lineAt(text, idx) {
  let line = 1;
  for (let i = 0; i < idx && i < text.length; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}

/**
 * Locate a verbatim quote inside a file's text.
 * @returns {{found:boolean, match?:'exact'|'loose', lineStart?:number, lineEnd?:number, startIndex?:number}}
 */
export function locateQuote(content, quote) {
  if (!quote || typeof quote !== 'string') return { found: false };
  const qStrict = normalizeWithMap(quote).norm;
  if (!qStrict) return { found: false };
  if (qStrict.length <= 2) return { found: false };
  const hay = normalizeWithMap(content);
  let pos = hay.norm.indexOf(qStrict);
  if (pos >= 0) {
    const startIndex = hay.map[pos];
    const endIndex = hay.map[pos + qStrict.length - 1];
    return { found: true, match: 'exact', startIndex, lineStart: lineAt(content, startIndex), lineEnd: lineAt(content, endIndex) };
  }
  // loose fallback: case-insensitive, markdown emphasis and smart punctuation folded
  const qLoose = normalizeWithMap(quote, { loose: true }).norm;
  const hayLoose = normalizeWithMap(content, { loose: true });
  pos = hayLoose.norm.indexOf(qLoose);
  if (pos >= 0) {
    const startIndex = hayLoose.map[pos];
    const endIndex = hayLoose.map[pos + qLoose.length - 1];
    return { found: true, match: 'loose', startIndex, lineStart: lineAt(content, startIndex), lineEnd: lineAt(content, endIndex) };
  }
  return { found: false };
}

const normKey = (s) => normalizeWithMap(String(s ?? '')).norm.toLowerCase();
const MAX_DOC_QUOTE_WORDS = 60;

/**
 * Ground model-produced claims: doc quote, evidence quotes, line spans, verdict downgrades, dedupe.
 */
export function groundClaims(claims, ingest) {
  const filesMap = ingest.filesMap;
  const out = [];
  const seen = new Map();
  const stats = { input: claims.length, kept: 0, duplicates: 0, invalidDocPath: 0, missingDocQuote: 0, downgradedNoEvidence: 0, evidenceItems: 0, evidenceDropped: 0, looseMatches: 0 };

  for (const raw of claims) {
    const c = { ...raw };
    let docPath = typeof c.doc_path === 'string' ? c.doc_path.trim().replace(/^\.\//, '') : '';
    const docFile = filesMap.get(docPath);
    if (!docFile || docFile.kind !== 'doc') {
      stats.invalidDocPath++;
      continue;
    }
    const docContent = getContent(docFile);
    const docLoc = locateQuote(docContent, c.claim_quote);
    if (!docLoc.found) {
      stats.missingDocQuote++;
      continue;
    }
    if (docLoc.match === 'loose') stats.looseMatches++;

    // dedupe on doc path + normalized quote + normalized claim text
    // (one sentence may legitimately yield two claims that share the same quote)
    const key = docPath + '|' + normKey(c.claim_quote) + '|' + normKey(c.claim);
    if (seen.has(key)) { stats.duplicates++; continue; }
    seen.set(key, true);

    const evidence = [];
    const rejected = [];
    for (const ev of Array.isArray(c.evidence) ? c.evidence : []) {
      const evPath = typeof ev?.path === 'string' ? ev.path.trim().replace(/^\.\//, '') : '';
      const evFile = filesMap.get(evPath);
      if (!evFile) { rejected.push({ path: evPath, reason: 'path-not-in-corpus' }); continue; }
      if (evFile.kind === 'doc') { rejected.push({ path: evPath, reason: 'evidence-from-doc' }); continue; }
      const content = getContent(evFile);
      const loc = locateQuote(content, ev.quote);
      if (!loc.found) { rejected.push({ path: evPath, reason: 'quote-not-found' }); continue; }
      if (loc.match === 'loose') stats.looseMatches++;
      stats.evidenceItems++;
      evidence.push({
        path: evPath,
        kind: evFile.kind,
        quote: ev.quote,
        line_start: loc.lineStart,
        line_end: loc.lineEnd,
        match: loc.match
      });
    }
    stats.evidenceDropped += rejected.length;

    let verdict = c.verdict;
    let downgraded = null;
    if (verdict !== 'unverifiable' && evidence.length === 0) {
      downgraded = 'no grounded evidence';
      verdict = 'unverifiable';
      stats.downgradedNoEvidence++;
    }
    if (verdict === 'unverifiable') {
      // keep rejected evidence for transparency but the claim carries none
      evidence.length = 0;
    }

    const ledgerClaim = {
      id: 'c' + String(out.length + 1).padStart(4, '0'),
      doc_path: docPath,
      doc_line_start: docLoc.lineStart,
      doc_line_end: docLoc.lineEnd,
      claim_quote: c.claim_quote,
      claim: String(c.claim ?? '').trim(),
      class: c.class,
      verdict,
      original_verdict: c.verdict,
      downgraded,
      severity: c.severity,
      confidence: c.confidence,
      evidence,
      rejected_evidence: rejected,
      rationale: String(c.rationale ?? '').trim(),
      quote_match: docLoc.match,
      source: 'model',
      verifier: null
    };
    out.push(ledgerClaim);
    stats.kept++;
  }
  return { claims: out, stats };
}
