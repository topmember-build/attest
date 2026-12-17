// Retrieval baseline (ablation): same model, same claims, BM25 top-k code chunks instead of the whole repo.
// Proves empirically that finding contradictions is not a retrieval task.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ingestRepo, getContent } from './ingest.mjs';
import { callSavant } from './savant.mjs';
import { locateQuote } from './ground.mjs';
import { BASELINE_SCHEMA } from './schema.mjs';
import { BASELINE_SYSTEM_PROMPT, buildBaselineUserPrompt } from './prompt.mjs';
import { DEFAULT_MODEL, fmtInt, pct, round, sha256, sleep } from './util.mjs';

const STOP = new Set('a an the and or but if then else of to in on at by for with from as is are was were be been being this that these those it its their there here which who whom what when where why how not no nor so than too very can could should would will shall may might must do does did done have has had having i we you they he she them his her our your my me us also such only own same other into out up down over under again further once about against between through during before after above below off'.split(' '));
const tokenize = (s) => (s.toLowerCase().match(/[a-z_][a-z0-9_]*/g) || []).filter((t) => t.length > 1 && !STOP.has(t));

export function buildChunks(ingest, chunkLines = 60, overlap = 12) {
  const chunks = [];
  for (const f of ingest.files) {
    if (f.kind === 'doc') continue;
    if (f.kind === 'test') continue; // retrieval index = source + config + other, the code that implements behavior
    const content = getContent(f);
    const lines = content.split('\n');
    if (lines.length > 6000) continue; // skip huge generated files
    const step = Math.max(1, chunkLines - overlap);
    for (let start = 0; start < lines.length; start += step) {
      const end = Math.min(lines.length, start + chunkLines);
      const text = lines.slice(start, end).join('\n');
      if (!text.trim()) continue;
      chunks.push({ i: chunks.length, path: f.path, kind: f.kind, lineStart: start + 1, lineEnd: end, text, len: 0, tf: null });
      if (end >= lines.length) break;
    }
  }
  return chunks;
}

export function buildBm25(chunks) {
  const df = new Map();
  let totalLen = 0;
  for (const c of chunks) {
    const toks = tokenize(c.text);
    c.len = toks.length;
    totalLen += c.len;
    const tf = new Map();
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
    c.tf = tf;
    for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  }
  const avgdl = totalLen / Math.max(1, chunks.length);
  const N = chunks.length;
  const k1 = 1.2, b = 0.75;
  const idf = (t) => { const n = df.get(t) || 0; return Math.log(1 + (N - n + 0.5) / (n + 0.5)); };
  return {
    N, avgdl,
    search(query, k = 8) {
      const qTokens = tokenize(query);
      const qCounts = new Map();
      for (const t of qTokens) qCounts.set(t, (qCounts.get(t) || 0) + 1);
      const scored = [];
      for (const c of chunks) {
        let s = 0;
        for (const [t, qc] of qCounts) {
          const f = c.tf.get(t);
          if (!f) continue;
          const denom = f + k1 * (1 - b + b * c.len / avgdl);
          s += (Math.log(1 + qc) * idf(t) * f * (k1 + 1)) / denom;
        }
        if (s > 0) scored.push([s, c]);
      }
      scored.sort((a, b) => b[0] - a[0]);
      return scored.slice(0, k).map(([score, c]) => ({ ...c, score }));
    }
  };
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function selectSample(claims, sampleSize, seed = 42) {
  const rnd = mulberry32(seed);
  const shuffled = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const contradicted = shuffled(claims.filter((c) => c.verdict === 'contradicted'));
  const supported = shuffled(claims.filter((c) => c.verdict === 'supported'));
  const capped = Math.min(contradicted.length, Math.floor(sampleSize * 0.5));
  const chosen = contradicted.slice(0, capped);
  const need = sampleSize - chosen.length;
  chosen.push(...supported.slice(0, need));
  if (chosen.length < sampleSize) {
    const extra = contradicted.slice(capped, capped + (sampleSize - chosen.length));
    chosen.push(...extra);
  }
  // restore ledger order
  const ids = new Set(chosen.map((c) => c.id));
  return claims.filter((c) => ids.has(c.id));
}

function renderContext(hits) {
  return hits.map((h) => `<<<<FILE path="${h.path}" lines="${h.lineStart}-${h.lineEnd}">>>>\n${h.text}\n<<<<END path="${h.path}">>>>`).join('\n');
}

export async function runBaseline(outDir, opts = {}) {
  outDir = resolve(outDir);
  const ledger = JSON.parse(readFileSync(join(outDir, 'ledger.json'), 'utf8'));
  const manifest = JSON.parse(readFileSync(join(outDir, 'manifest.json'), 'utf8'));
  const repoRoot = resolve(opts.repo || manifest.source_root || '');
  if (!repoRoot || !existsSync(repoRoot)) throw new Error('Repo root not found. Pass --repo <path> (manifest.source_root is used when present).');
  const log = opts.log || ((...a) => console.log(...a));
  const sampleSize = Number(opts.sample ?? 150);
  const k = Number(opts.k ?? 8);
  const concurrency = Number(opts.concurrency ?? 3);
  const batchSize = Number(opts.batch ?? 5);
  const model = opts.model || ledger.model || DEFAULT_MODEL;
  const effort = opts.effort || ledger.effort || 'high';
  const maxTokens = Number(opts.maxTokens ?? 120000);

  const ing = ingestRepo(repoRoot);
  const chunks = buildChunks(ing, Number(opts.chunkLines ?? 60), Number(opts.overlap ?? 12));
  const index = buildBm25(chunks);
  log(`[baseline] index: ${fmtInt(chunks.length)} chunks from source/config files; sample=${sampleSize}, top-k=${k}, model=${model}, effort=${effort}`);

  const eligible = ledger.claims.filter((c) => c.source === 'model' && (c.verdict === 'supported' || c.verdict === 'contradicted'));
  const sample = selectSample(eligible, sampleSize, Number(opts.seed ?? 42));
  log(`[baseline] eligible=${eligible.length} (contradicted=${eligible.filter((c) => c.verdict === 'contradicted').length}, supported=${eligible.filter((c) => c.verdict === 'supported').length}); sampled=${sample.length} (contradicted=${sample.filter((c) => c.verdict === 'contradicted').length})`);

  const items = sample.map((c) => {
    const hits = index.search(`${c.claim} ${c.claim_quote}`, k);
    return {
      id: c.id,
      claim: c.claim,
      claim_quote: c.claim_quote,
      doc_path: c.doc_path,
      context: renderContext(hits),
      hits: hits.map((h) => ({ path: h.path, lineStart: h.lineStart, lineEnd: h.lineEnd, score: round(h.score, 3) }))
    };
  });

  const batches = [];
  for (let i = 0; i < items.length; i += batchSize) batches.push(items.slice(i, i + batchSize));
  const resultsById = new Map();
  let done = 0;
  const errors = [];
  const cacheKeyBase = `attest-baseline:${ledger.slug}:${ledger.corpus.hash.slice(0, 16)}:${sha256(BASELINE_SYSTEM_PROMPT).slice(0, 8)}`;

  const worker = async (batch, bIdx) => {
    const user = buildBaselineUserPrompt(batch.map(({ id, claim, claim_quote, doc_path, context }) => ({ id, claim, claim_quote, doc_path, context })));
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await callSavant({
          system: BASELINE_SYSTEM_PROMPT, user, schema: BASELINE_SCHEMA, schemaName: 'baseline_results',
          model, effort, maxTokens, promptCacheKey: `${cacheKeyBase}:${bIdx}`, maxAttempts: 4, timeoutMs: 10 * 60 * 1000
        });
        if (!res.json || !Array.isArray(res.json.results)) throw new Error(`bad baseline response (finish=${res.finishReason})`);
        for (const r of res.json.results) resultsById.set(String(r.id), r);
        done++;
        if (done % 5 === 0 || done === batches.length) log(`[baseline] ${done}/${batches.length} batches`);
        return;
      } catch (e) {
        errors.push(String(e.message).slice(0, 200));
        if (attempt === 2) log(`[baseline] batch ${bIdx} failed: ${String(e.message).slice(0, 160)}`);
        await sleep(1500 * (attempt + 1));
      }
    }
  };

  let next = 0;
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, async () => {
    while (next < batches.length) { const idx = next++; await worker(batches[idx], idx); }
  }));

  // ground baseline evidence and compare to full-context verdicts
  const rows = [];
  for (const c of sample) {
    const r = resultsById.get(c.id);
    let verdict = r?.verdict ?? 'missing';
    const evidence = [];
    const rejected = [];
    for (const ev of r?.evidence || []) {
      const f = ing.filesMap.get(String(ev.path || '').replace(/^\.\//, ''));
      if (!f || f.kind === 'doc') { rejected.push(ev.path); continue; }
      const loc = locateQuote(getContent(f), ev.quote);
      if (!loc.found) { rejected.push(ev.path); continue; }
      evidence.push({ path: f.path, quote: ev.quote, line_start: loc.lineStart, line_end: loc.lineEnd });
    }
    if (verdict !== 'unverifiable' && verdict !== 'missing' && evidence.length === 0) verdict = 'unverifiable';
    if (verdict === 'unverifiable' || verdict === 'missing') evidence.length = 0;
    rows.push({
      id: c.id,
      doc_path: c.doc_path,
      doc_line_start: c.doc_line_start,
      claim: c.claim,
      claim_quote: c.claim_quote,
      class: c.class,
      severity: c.severity,
      full_verdict: c.verdict,
      baseline_verdict: verdict,
      raw_baseline_verdict: r?.verdict ?? null,
      agreement: verdict === c.verdict,
      baseline_evidence: evidence,
      rejected_evidence: rejected,
      baseline_rationale: r?.rationale ?? null,
      retrieved: items.find((it) => it.id === c.id)?.hits ?? []
    });
  }

  const fullContra = rows.filter((r) => r.full_verdict === 'contradicted');
  const fullSup = rows.filter((r) => r.full_verdict === 'supported');
  const metrics = {
    sample: rows.length,
    sampled_contradicted: fullContra.length,
    sampled_supported: fullSup.length,
    contradictions_found_by_baseline: fullContra.filter((r) => r.baseline_verdict === 'contradicted').length,
    contradiction_recall: fullContra.length ? round(fullContra.filter((r) => r.baseline_verdict === 'contradicted').length / fullContra.length, 4) : null,
    contradictions_called_supported: fullContra.filter((r) => r.baseline_verdict === 'supported').length,
    contradictions_called_unverifiable: fullContra.filter((r) => r.baseline_verdict === 'unverifiable' || r.baseline_verdict === 'missing').length,
    supported_agreement: fullSup.length ? round(fullSup.filter((r) => r.baseline_verdict === 'supported').length / fullSup.length, 4) : null,
    overall_agreement: round(rows.filter((r) => r.agreement).length / Math.max(1, rows.length), 4),
    baseline_false_contradictions: fullSup.filter((r) => r.baseline_verdict === 'contradicted').length,
    baseline_missing: rows.filter((r) => r.baseline_verdict === 'missing').length
  };
  const ablation = {
    tool: 'attest',
    generated_at: new Date().toISOString(),
    config: { model, effort, k, chunk_lines: Number(opts.chunkLines ?? 60), overlap: Number(opts.overlap ?? 12), batch: batchSize, concurrency, sample_size: sampleSize, seed: Number(opts.seed ?? 42), index: 'BM25 over source+config+other files (docs and tests excluded), top-k chunks per claim, one model call per batch of claims' },
    metrics,
    errors,
    rows
  };
  writeFileSync(join(outDir, 'ablation.json'), JSON.stringify(ablation, null, 1));
  writeFileSync(join(outDir, 'ablation.md'), renderAblationMd(ablation, ledger));
  log(`[baseline] full-context contradicted: ${fullContra.length}; baseline found ${metrics.contradictions_found_by_baseline} (recall ${pct(metrics.contradictions_found_by_baseline, fullContra.length)}); called supported ${metrics.contradictions_called_supported}, unverifiable ${metrics.contradictions_called_unverifiable}; supported agreement ${pct(fullSup.filter((r) => r.baseline_verdict === 'supported').length, fullSup.length)}`);
  return ablation;
}

export function renderAblationMd(ab, ledger) {
  const m = ab.metrics;
  const lines = [];
  lines.push(`# Ablation: full context vs retrieval (${ledger.name})`);
  lines.push('');
  lines.push(`Same model (\`${ab.config.model}\`, effort ${ab.config.effort}), same claims, same verdict schema. Baseline: BM25 over ${ab.config.chunk_lines}-line code chunks, top ${ab.config.k} per claim (~${ab.config.k * ab.config.chunk_lines} lines of code), docs and tests excluded from the index.`);
  lines.push('');
  lines.push('| Metric | Value |');
  lines.push('|---|---|');
  lines.push(`| Claims in sample | ${m.sample} (${m.sampled_contradicted} contradicted, ${m.sampled_supported} supported) |`);
  lines.push(`| Contradictions found by retrieval | **${m.contradictions_found_by_baseline} / ${m.sampled_contradicted}** (${pct(m.contradictions_found_by_baseline, m.sampled_contradicted)}) |`);
  lines.push(`| Contradictions retrieval called "supported" | ${m.contradictions_called_supported} |`);
  lines.push(`| Contradictions retrieval called "unverifiable" | ${m.contradictions_called_unverifiable} |`);
  lines.push(`| Agreement on supported claims | ${pct(Math.round(m.supported_agreement * 10000), 10000)} |`);
  lines.push(`| Overall agreement | ${pct(Math.round(m.overall_agreement * 10000), 10000)} |`);
  lines.push(`| False contradictions from retrieval | ${m.baseline_false_contradictions} |`);
  lines.push('');
  lines.push('## Contradictions missed by retrieval');
  lines.push('');
  for (const r of ab.rows.filter((x) => x.full_verdict === 'contradicted' && x.baseline_verdict !== 'contradicted').slice(0, 30)) {
    lines.push(`- ${r.doc_path}:${r.doc_line_start} — retrieval said **${r.baseline_verdict}** — ${String(r.claim).replace(/\n/g, ' ').slice(0, 180)}`);
  }
  lines.push('');
  return lines.join('\n');
}
