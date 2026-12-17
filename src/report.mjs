// Human-readable summary (markdown) from a ledger.
import { fmtInt, pct } from './util.mjs';

export function renderSummary(ledger) {
  const s = ledger.score;
  const c = s.counts;
  const lines = [];
  lines.push(`# ${ledger.name}: truth score ${pct(c.supported, c.decided)}`);
  lines.push('');
  lines.push(`Scanned ${ledger.generated_at} at \`${ledger.corpus.hash.slice(0, 16)}\` with \`${ledger.model}\` (reasoning effort: ${ledger.effort}), one request, no chunking, no retrieval.`);
  lines.push('');
  lines.push('| Metric | Value |');
  lines.push('|---|---|');
  lines.push(`| Truth Score | **${pct(c.supported, c.decided)}** (${fmtInt(c.supported)} supported / ${fmtInt(c.decided)} decided) |`);
  lines.push(`| Severity-weighted Truth Score | ${pct(Math.round(s.weighted_truth_score * 10000), 10000)} |`);
  lines.push(`| Contradicted claims | ${fmtInt(c.contradicted)} (${c.contradicted_critical} critical) |`);
  lines.push(`| Unverifiable claims | ${fmtInt(c.unverifiable)} |`);
  lines.push(`| Coverage | ${pct(c.decided, c.total)} (${fmtInt(c.decided)} of ${fmtInt(c.total)} grounded claims) |`);
  lines.push(`| Corpus | ${fmtInt(ledger.corpus.files_included)} files, ${fmtInt(ledger.corpus.lines_included)} lines, ~${fmtInt(ledger.corpus.est_input_tokens)} est. input tokens |`);
  lines.push(`| Actual input tokens | ${fmtInt(ledger.request.prompt_tokens)} |`);
  lines.push(`| Output tokens | ${fmtInt(ledger.request.completion_tokens)} (reasoning: ${fmtInt(ledger.request.reasoning_tokens)}) |`);
  lines.push(`| Request time | ${(ledger.request.duration_ms / 1000).toFixed(1)} s |`);
  lines.push('');

  const contradicted = ledger.claims.filter((x) => x.verdict === 'contradicted');
  const order = { critical: 0, major: 1, minor: 2 };
  contradicted.sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9));
  lines.push(`## Contradicted claims (${contradicted.length})`);
  lines.push('');
  if (!contradicted.length) lines.push('_None._');
  for (const x of contradicted.slice(0, 40)) {
    lines.push(`- **${x.severity}** · ${x.doc_path}:${x.doc_line_start} · _${x.class}_ · ${String(x.claim).replace(/\n/g, ' ')}`);
    if (x.verifier) lines.push(`  - verifier: ${x.verifier}`);
    for (const ev of x.evidence) lines.push(`  - evidence: ${ev.path}:${ev.line_start} · \`${String(ev.quote).replace(/\n/g, ' ').slice(0, 140)}\``);
  }
  if (contradicted.length > 40) lines.push(`- …and ${contradicted.length - 40} more in ledger.json`);
  lines.push('');

  lines.push('## Breakdown by class');
  lines.push('');
  lines.push('| Class | Supported | Contradicted | Unverifiable |');
  lines.push('|---|---|---|---|');
  for (const [cls, v] of Object.entries(s.by_class)) lines.push(`| ${cls} | ${v.supported || 0} | ${v.contradicted || 0} | ${v.unverifiable || 0} |`);
  lines.push('');

  const notes = ledger.claims.filter((x) => x.review_note);
  if (notes.length) {
    lines.push('## Review notes');
    lines.push('');
    for (const x of notes) {
      lines.push(`- **${x.id}** · ${x.doc_path}:${x.doc_line_start} · verdict now **${x.verdict}**${x.original_verdict && x.original_verdict !== x.verdict ? ` (model verdict: ${x.original_verdict})` : ''}`);
      lines.push(`  - ${String(x.review_note).replace(/\n/g, ' ')}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function printReport(ledger) {
  const s = ledger.score, c = s.counts;
  console.log(`${ledger.name}: Truth Score ${pct(c.supported, c.decided)} (${c.supported}/${c.decided}) | contradicted ${c.contradicted} (critical ${c.contradicted_critical}) | unverifiable ${c.unverifiable} | coverage ${pct(c.decided, c.total)}`);
  const contradicted = ledger.claims.filter((x) => x.verdict === 'contradicted');
  const order = { critical: 0, major: 1, minor: 2 };
  contradicted.sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9));
  for (const x of contradicted.slice(0, 25)) {
    console.log(`\n[${x.severity.toUpperCase()}] ${x.doc_path}:${x.doc_line_start} (${x.class}${x.verifier ? ', ' + x.verifier : ''})`);
    console.log(`  claim: ${x.claim}`);
    for (const ev of x.evidence) console.log(`  code:  ${ev.path}:${ev.line_start} | ${String(ev.quote).replace(/\n/g, ' ').slice(0, 160)}`);
  }
}
