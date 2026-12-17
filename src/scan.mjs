// Orchestrator: ingest -> pack -> one Savant request -> ground -> deterministic -> score -> write out dir.
import { mkdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, basename, resolve } from 'node:path';
import { ingestRepo } from './ingest.mjs';
import { packRepo } from './pack.mjs';
import { CLAIM_LEDGER_SCHEMA } from './schema.mjs';
import { SYSTEM_PROMPT, buildUserPrompt } from './prompt.mjs';
import { callSavant, SavantError } from './savant.mjs';
import { groundClaims } from './ground.mjs';
import { runDeterministic } from './verify.mjs';
import { computeScore } from './score.mjs';
import { slugify, fmtInt, pct, DEFAULT_MODEL, sha256 } from './util.mjs';
import { renderSummary } from './report.mjs';

const TOOL_VERSION = '0.1.0';

export function salvageTruncatedClaims(content) {
  const marker = content.indexOf('"claims"');
  if (marker < 0) return null;
  const arrStart = content.indexOf('[', marker);
  if (arrStart < 0) return null;
  const claims = [];
  let i = arrStart + 1;
  while (i < content.length) {
    while (i < content.length && /[\s,]/.test(content[i])) i++;
    if (content[i] !== '{') break;
    let depth = 0, inStr = false, esc = false, start = i;
    let end = -1;
    for (; i < content.length; i++) {
      const ch = content[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
      } else if (ch === '"') inStr = true;
      else if (ch === '{') depth++;
      else if (ch === '}') { depth--; if (depth === 0) { end = i; break; } }
    }
    if (end < 0) break; // last object incomplete
    try { claims.push(JSON.parse(content.slice(start, end + 1))); } catch { break; }
    i = end + 1;
  }
  return claims.length ? { claims } : null;
}

export async function scanRepo(opts) {
  const root = resolve(opts.repoPath);
  if (!existsSync(root) || !statSync(root).isDirectory()) throw new Error(`Not a directory: ${root}`);
  const name = opts.name || basename(root);
  const slug = opts.slug || slugify(name);
  const outDir = resolve(opts.outDir || join('out', slug));
  const log = opts.log || ((...a) => console.log(...a));
  const t0 = Date.now();

  // 1. ingest
  const ing = ingestRepo(root);
  log(`[ingest] ${fmtInt(ing.totals.files)} files, ${fmtInt(ing.totals.lines)} lines, ~${fmtInt(ing.totals.estTokens)} tokens`);
  for (const [kind, v] of Object.entries(ing.totals.byKind)) log(`         ${kind.padEnd(7)} ${String(v.files).padStart(5)} files  ~${fmtInt(v.tokens).padStart(10)} tok  (${pct(v.tokens, ing.totals.estTokens, 0)})`);

  // 2. pack
  const packed = packRepo(ing, { budgetTokens: opts.budgetTokens ?? 3_200_000 });
  log(`[pack]   ${fmtInt(packed.included.length)}/${fmtInt(ing.files.length)} files included, ~${fmtInt(packed.estTokens)} est. input tokens${packed.truncated ? `, ${packed.excluded.filter((e) => e.reason === 'over-budget').length} files over budget` : ''}`);
  log(`[pack]   corpus hash ${packed.corpusHash.slice(0, 16)}...`);

  if (opts.dryRun) {
    return { dryRun: true, name, slug, corpus: { hash: packed.corpusHash, files_included: packed.included.length, files_total: ing.files.length, est_input_tokens: packed.estTokens }, included: packed.included, excluded: packed.excluded };
  }

  // 3. one request
  const model = opts.model || DEFAULT_MODEL;
  const effort = opts.effort || 'max';
  const maxTokens = Number(opts.maxTokens ?? 160000);
  const promptCacheKey = `attest:${slug}:${packed.corpusHash.slice(0, 24)}`;
  const userPrompt = buildUserPrompt(name, packed.prompt);
  log(`[savant] model=${model} effort=${effort} max_tokens=${fmtInt(maxTokens)} — one request over the whole repo...`);
  const res = await callSavant({
    system: SYSTEM_PROMPT,
    user: userPrompt,
    schema: CLAIM_LEDGER_SCHEMA,
    schemaName: 'claim_ledger',
    model,
    effort,
    maxTokens,
    promptCacheKey,
    onAttempt: (info) => log(`[savant] ${JSON.stringify(info)}`),
    onProgress: (info) => log(`[savant] streaming: ${info.events} events, content=${info.contentChars} chars, reasoning=${info.reasoningChars} chars after ${(info.elapsedMs / 1000).toFixed(0)}s`)
  });
  log(`[savant] done in ${(res.ms / 1000).toFixed(1)}s, finish_reason=${res.finishReason}, content=${res.content.length} chars, reasoning=${res.reasoning.length} chars, usage=${JSON.stringify(res.usage)}`);

  let json = res.json;
  let salvaged = false;
  if (json === undefined) {
    if (res.finishReason === 'length') {
      const s = salvageTruncatedClaims(res.content);
      if (s) { json = s; salvaged = true; log(`[savant] response truncated at max_tokens; salvaged ${s.claims.length} complete claims`); }
    }
    if (json === undefined) {
      mkdirSync(outDir, { recursive: true });
      writeFileSync(join(outDir, 'raw-response.txt'), res.content || '');
      writeFileSync(join(outDir, 'raw-failure.json'), JSON.stringify({ finish_reason: res.finishReason, refusal: res.refusal ?? null, content: res.content ?? null, reasoning: res.reasoning ?? null, usage: res.usage ?? null, raw: res.raw ?? null }, null, 1));
      if (res.reasoning) writeFileSync(join(outDir, 'raw-reasoning.txt'), res.reasoning);
      throw new Error(`Model response was not valid JSON (finish_reason=${res.finishReason}, content_chars=${(res.content || '').length}, refusal=${res.refusal ?? 'none'}). Raw content saved to ${join(outDir, 'raw-response.txt')}`);
    }
  }
  if (!Array.isArray(json.claims)) throw new Error('Model response JSON has no claims array');

  // 4. ground model claims
  const grounded = groundClaims(json.claims, ing);
  log(`[ground] ${fmtInt(grounded.stats.input)} claims -> ${fmtInt(grounded.stats.kept)} kept | dup=${grounded.stats.duplicates} bad_doc=${grounded.stats.invalidDocPath} missing_quote=${grounded.stats.missingDocQuote} downgraded=${grounded.stats.downgradedNoEvidence} evidence_dropped=${grounded.stats.evidenceDropped} loose=${grounded.stats.looseMatches}`);

  // 5. deterministic checks
  const det = runDeterministic(ing);
  log(`[verify] ${fmtInt(det.stats.brokenLinks)} broken relative links found (${det.stats.ms} ms)`);

  // 6. merge + order by documentation order in the pack, then line
  const docOrder = new Map();
  let di = 0;
  for (const f of packed.included) if (f.kind === 'doc') docOrder.set(f.path, di++);
  const all = [...grounded.claims, ...det.findings].map((c) => ({ ...c, grounded: true }));
  all.sort((a, b) => {
    const da = docOrder.get(a.doc_path) ?? 1e9, db = docOrder.get(b.doc_path) ?? 1e9;
    if (da !== db) return da - db;
    if (a.doc_path !== b.doc_path) return a.doc_path < b.doc_path ? -1 : 1;
    if (a.doc_line_start !== b.doc_line_start) return a.doc_line_start - b.doc_line_start;
    return 0;
  });
  all.forEach((c, i) => { c.id = 'c' + String(i + 1).padStart(4, '0'); });

  const score = computeScore(all);
  const durationMs = Date.now() - t0;
  const ledger = {
    tool: 'attest',
    version: TOOL_VERSION,
    name,
    slug,
    generated_at: new Date().toISOString(),
    model,
    effort,
    corpus: {
      hash: packed.corpusHash,
      files_total: ing.files.length,
      files_included: packed.included.length,
      lines_included: packed.included.reduce((s, f) => s + f.lines, 0),
      est_input_tokens: packed.estTokens,
      budget_tokens: packed.budgetTokens,
      truncated: packed.truncated,
      by_kind: ing.totals.byKind,
      requested_paths: opts.requestedPaths || null
    },
    request: {
      count: 1,
      prompt_cache_key: promptCacheKey,
      prompt_tokens: res.usage?.prompt_tokens ?? null,
      completion_tokens: res.usage?.completion_tokens ?? null,
      reasoning_tokens: res.usage?.completion_tokens_details?.reasoning_tokens ?? null,
      cached_tokens: res.usage?.prompt_tokens_details?.cached_tokens ?? null,
      total_tokens: res.usage?.total_tokens ?? null,
      finish_reason: res.finishReason,
      salvaged_truncated: salvaged,
      duration_ms: res.ms,
      attempts: res.attempts,
      response_model: res.model
    },
    grounding: grounded.stats,
    deterministic: det.stats,
    score,
    claims: all
  };

  // 7. write
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'ledger.json'), JSON.stringify(ledger, null, 1));
  writeFileSync(join(outDir, 'raw-response.txt'), res.content || '');
  writeFileSync(join(outDir, 'manifest.json'), JSON.stringify({
    tool: 'attest', version: TOOL_VERSION, name, slug, generated_at: ledger.generated_at, model, effort,
    source_root: opts.repoUrl ? undefined : root, source_url: opts.repoUrl || null,
    corpus: ledger.corpus, excluded: packed.excluded, included: packed.included,
    request: { ...ledger.request, prompt_sha256: sha256(userPrompt), system_sha256: sha256(SYSTEM_PROMPT) }
  }, null, 1));
  writeFileSync(join(outDir, 'summary.md'), renderSummary(ledger));
  log(`[score]  Truth Score ${pct(score.counts.supported, score.counts.decided)} (${score.counts.supported}/${score.counts.decided}) | contradicted ${score.counts.contradicted} (critical ${score.counts.contradicted_critical}) | unverifiable ${score.counts.unverifiable} | coverage ${pct(score.counts.decided, score.counts.total)}`);
  log(`[done]   wrote ${join(outDir, 'ledger.json')} in ${(durationMs / 1000).toFixed(1)}s`);
  return ledger;
}

export { SavantError };
