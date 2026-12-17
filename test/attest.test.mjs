// Unit tests for the parts that must never be wrong: quote grounding, scoring, salvage, deterministic checks.
// Run: node --test test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { normalizeWithMap, locateQuote, groundClaims } from '../src/ground.mjs';
import { computeScore } from '../src/score.mjs';
import { salvageTruncatedClaims } from '../src/scan.mjs';
import { ingestRepo } from '../src/ingest.mjs';
import { packRepo } from '../src/pack.mjs';
import { checkBrokenLinks } from '../src/verify.mjs';

test('normalize collapses whitespace runs and maps back to original indexes', () => {
  const text = '  a   b\n\nc  ';
  const { norm, map } = normalizeWithMap(text);
  assert.equal(norm, 'a b c');
  assert.equal(text[map[0]], 'a');
  assert.equal(text[map[2]], 'b');
  assert.equal(text[map[4]], 'c');
});

test('locateQuote finds exact multi-line quotes and computes 1-based line spans', () => {
  const content = 'line one\nRETRIES = 3\nDEFAULT_TIMEOUT = 60  # seconds\nline four\n';
  const loc = locateQuote(content, 'DEFAULT_TIMEOUT = 60 # seconds');
  assert.equal(loc.found, true);
  assert.equal(loc.match, 'exact');
  assert.equal(loc.lineStart, 3);
  assert.equal(loc.lineEnd, 3);

  const multi = locateQuote(content, 'RETRIES = 3\nDEFAULT_TIMEOUT = 60');
  assert.equal(multi.found, true);
  assert.equal(multi.lineStart, 2);
  assert.equal(multi.lineEnd, 3);
});

test('locateQuote loose fallback folds markdown emphasis and case, strict does not', () => {
  const content = 'Run `tiny serve` to start the **server**.';
  assert.equal(locateQuote(content, 'run tiny serve to start the server').match, 'loose');
  assert.equal(locateQuote(content, 'tiny serve` to start').match, 'exact');
  assert.equal(locateQuote(content, 'this text is not present').found, false);
});

test('locateQuote rejects empty and single-character quotes', () => {
  const content = 'anything at all';
  assert.equal(locateQuote(content, '').found, false);
  assert.equal(locateQuote(content, 'a').found, false);
});

test('groundClaims keeps grounded claims, downgrades ungrounded verdicts, dedupes, rejects doc evidence', () => {
  // Dedupe key is doc_path + quote + claim text: two different claims may share one quote, exact repeats are dropped.
  const dir = mkdtempSync(join(tmpdir(), 'attest-test-'));
  try {
    mkdirSync(join(dir, 'docs'), { recursive: true });
    writeFileSync(join(dir, 'README.md'), '# Demo\n\nThe timeout is 30 seconds.\nThe limit is 5 items.\n');
    writeFileSync(join(dir, 'docs', 'guide.md'), 'Set FOO=bar to enable it.\n');
    writeFileSync(join(dir, 'app.py'), 'TIMEOUT = 60\nLIMIT = 5\n');
    const ing = ingestRepo(dir);
    const claims = [
      // grounded contradiction with good evidence
      { doc_path: 'README.md', claim_quote: 'The timeout is 30 seconds.', claim: 'timeout is 30s', class: 'quant', verdict: 'contradicted', severity: 'critical', confidence: 'high', evidence: [{ path: 'app.py', quote: 'TIMEOUT = 60' }], rationale: 'code sets 60' },
      // duplicate of the first (should be dropped)
      { doc_path: 'README.md', claim_quote: 'THE TIMEOUT IS  30 SECONDS.', claim: 'timeout is 30s', class: 'quant', verdict: 'supported', severity: 'minor', confidence: 'low', evidence: [{ path: 'app.py', quote: 'LIMIT = 5' }], rationale: 'dup' },
      // evidence from a doc file is rejected -> downgraded to unverifiable
      { doc_path: 'README.md', claim_quote: 'The limit is 5 items.', claim: 'limit is 5', class: 'quant', verdict: 'supported', severity: 'minor', confidence: 'medium', evidence: [{ path: 'docs/guide.md', quote: 'Set FOO=bar' }], rationale: 'doc evidence' },
      // invented quote -> downgraded
      { doc_path: 'README.md', claim_quote: 'The limit is 5 items.', claim: 'x', class: 'quant', verdict: 'contradicted', severity: 'major', confidence: 'high', evidence: [{ path: 'app.py', quote: 'LIMIT = 99' }], rationale: 'invented' },
      // claim quote not in the doc at all -> dropped
      { doc_path: 'README.md', claim_quote: 'This sentence is not in the file.', claim: 'ghost', class: 'meta', verdict: 'supported', severity: 'minor', confidence: 'high', evidence: [{ path: 'app.py', quote: 'LIMIT = 5' }], rationale: 'ghost' },
      // doc path is source code -> dropped
      { doc_path: 'app.py', claim_quote: 'TIMEOUT = 60', claim: 'from code', class: 'quant', verdict: 'supported', severity: 'minor', confidence: 'high', evidence: [{ path: 'README.md', quote: 'The timeout is 30 seconds.' }], rationale: 'bad doc path' }
    ];
    const out = groundClaims(claims, ing);
    assert.equal(out.stats.input, 6);
    assert.equal(out.stats.kept, 3);
    assert.equal(out.stats.duplicates, 1);
    assert.equal(out.stats.missingDocQuote, 1);
    assert.equal(out.stats.invalidDocPath, 1);
    assert.equal(out.stats.downgradedNoEvidence, 2);

    const c0 = out.claims[0];
    assert.equal(c0.verdict, 'contradicted');
    assert.equal(c0.doc_line_start, 3);
    assert.equal(c0.evidence.length, 1);
    assert.equal(c0.evidence[0].line_start, 1);

    const c1 = out.claims[1];
    assert.equal(c1.verdict, 'unverifiable');
    assert.equal(c1.original_verdict, 'supported');
    assert.equal(c1.downgraded, 'no grounded evidence');
    assert.equal(c1.rejected_evidence[0].reason, 'evidence-from-doc');
    assert.equal(c1.evidence.length, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('computeScore: truth score over decided, coverage over grounded, unverifiable excluded', () => {
  const s = computeScore([
    { verdict: 'supported', severity: 'minor', class: 'api', source: 'model' },
    { verdict: 'contradicted', severity: 'critical', class: 'config', source: 'model' },
    { verdict: 'contradicted', severity: 'minor', class: 'meta', source: 'mechanical' },
    { verdict: 'unverifiable', severity: 'major', class: 'behavior', source: 'model' }
  ]);
  assert.equal(s.counts.supported, 1);
  assert.equal(s.counts.contradicted, 2);
  assert.equal(s.counts.unverifiable, 1);
  assert.equal(s.counts.decided, 3);
  assert.equal(s.truth_score, 0.3333);
  assert.equal(s.coverage, 0.75);
  // weights: supported 1, contradicted 3 + 1 = 4 -> 1/5
  assert.equal(s.weighted_truth_score, 0.2);
  assert.equal(s.counts.contradicted_critical, 1);
});

test('salvageTruncatedClaims recovers complete claim objects from a cut-off response', () => {
  const content = '{"claims":[{"doc_path":"a.md","claim_quote":"q1"},{"doc_path":"a.md","claim_quote":"q2"},{"doc_path":"a.md","claim_qu';
  const out = salvageTruncatedClaims(content);
  assert.ok(out);
  assert.equal(out.claims.length, 2);
  assert.equal(out.claims[1].claim_quote, 'q2');
});

test('ingest classifies docs, source, tests, config, and skips lockfiles and binaries', () => {
  const dir = mkdtempSync(join(tmpdir(), 'attest-ing-'));
  try {
    mkdirSync(join(dir, 'docs'), { recursive: true });
    mkdirSync(join(dir, 'tests'), { recursive: true });
    writeFileSync(join(dir, 'README.md'), '# Hi\n');
    writeFileSync(join(dir, 'docs', 'ref.rst'), 'Reference\n');
    writeFileSync(join(dir, 'pkg.py'), 'X = 1\n');
    writeFileSync(join(dir, 'tests', 'test_pkg.py'), 'def test_x(): pass\n');
    writeFileSync(join(dir, 'pyproject.toml'), '[project]\nname = "x"\n');
    writeFileSync(join(dir, 'package-lock.json'), '{}');
    writeFileSync(join(dir, 'logo.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2]));
    const ing = ingestRepo(dir);
    const kinds = Object.fromEntries(ing.files.map((f) => [f.path, f.kind]));
    assert.equal(kinds['README.md'], 'doc');
    assert.equal(kinds['docs/ref.rst'], 'doc');
    assert.equal(kinds['pkg.py'], 'source');
    assert.equal(kinds['tests/test_pkg.py'], 'test');
    assert.equal(kinds['pyproject.toml'], 'config');
    assert.equal(kinds['package-lock.json'], undefined);
    assert.equal(kinds['logo.png'], undefined);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('pack is deterministic, respects the budget, and lists excluded files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'attest-pack-'));
  try {
    writeFileSync(join(dir, 'README.md'), '# Demo\n' + 'word '.repeat(2000));
    writeFileSync(join(dir, 'app.py'), 'X = 1\n' + 'y = 2\n'.repeat(2000));
    const ing = ingestRepo(dir);
    const full = packRepo(ing, { budgetTokens: 10_000_000 });
    const again = packRepo(ing, { budgetTokens: 10_000_000 });
    assert.equal(full.corpusHash, again.corpusHash);
    assert.equal(full.prompt, again.prompt);
    assert.ok(full.prompt.indexOf('README.md') < full.prompt.indexOf('app.py'), 'docs are packed before source');
    const small = packRepo(ing, { budgetTokens: 3000 });
    assert.equal(small.truncated, true);
    assert.equal(small.included.length, 1);
    assert.equal(small.included[0].path, 'README.md');
    assert.equal(small.excluded.filter((e) => e.reason === 'over-budget').length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('broken-link check flags missing relative targets and ignores external links and fenced code', () => {
  const dir = mkdtempSync(join(tmpdir(), 'attest-link-'));
  try {
    mkdirSync(join(dir, 'docs'), { recursive: true });
    writeFileSync(join(dir, 'README.md'), [
      '# Demo',
      'See [the guide](docs/guide.md) and [missing](docs/missing.md).',
      'External [site](https://example.com/x) and [anchor](#demo).',
      '```md',
      '[inside a fence](not/a/real/path.md)',
      '```',
      'Directory link [docs](docs/) is fine.'
    ].join('\n'));
    writeFileSync(join(dir, 'docs', 'guide.md'), '# Guide\n');
    const ing = ingestRepo(dir);
    const findings = checkBrokenLinks(ing);
    assert.equal(findings.length, 1);
    assert.equal(findings[0].doc_line_start, 2);
    assert.equal(findings[0].link_resolved, 'docs/missing.md');
    assert.equal(findings[0].verifier, 'broken-link');
    assert.equal(findings[0].verdict, 'contradicted');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
