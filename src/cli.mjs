#!/usr/bin/env node
// attest CLI: scan a repository, run the retrieval ablation, print a report.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs, fmtInt, pct, DEFAULT_MODEL } from './util.mjs';
import { scanRepo } from './scan.mjs';
import { runBaseline, renderAblationMd } from './baseline.mjs';
import { printReport } from './report.mjs';
import { renderBadge } from './badge.mjs';
import { listModels, SavantError } from './savant.mjs';

const HELP = `attest — repo truth score, powered by SubQ Savant

Usage:
  attest scan <repoPath> [options]       Read the whole repo in one request; verify every doc claim; write out/<slug>/
  attest baseline <outDir> [options]     Retrieval ablation: BM25 top-k code chunks vs full context, same model and claims
  attest report <outDir> [--fail-under N] Print the score and top contradicted claims; exit 1 if Truth Score % < N
  attest badge <outDir> [--out file]     Write a shields-style SVG badge for the Truth Score
  attest models                          List models available to the configured SubQ key

Scan options:
  --out <dir>          output directory (default out/<slug>)
  --name <name>        display name
  --slug <slug>        slug for the output directory
  --model <id>         SubQ model (default ${DEFAULT_MODEL})
  --effort <level>     low | high | max (default max)
  --max-tokens <n>     output cap for the ledger request (default 160000)
  --budget <tokens>    max estimated input tokens to pack (default 3200000)
  --dry-run            ingest and pack only; print what would be sent
  --json               print the score object as JSON

Baseline options:
  --repo <path>        repository root (default: manifest.source_root)
  --sample <n>         claims to test (default 150)
  --k <n>              chunks retrieved per claim (default 8)
  --concurrency <n>    parallel baseline requests (default 3)
  --batch <n>          claims per baseline request (default 5)
  --max-tokens <n>     output cap per baseline request (default 120000, includes reasoning)
  --effort <level>     override reasoning effort (default: same as the scan)
`;

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0];
  try {
    if (!cmd || cmd === 'help' || args.help) { console.log(HELP); return; }
    if (cmd === 'models') {
      const ids = await listModels();
      console.log(ids.join('\n'));
      return;
    }
    if (cmd === 'scan') {
      const repoPath = args._[1];
      if (!repoPath) { console.error('Missing <repoPath>'); process.exitCode = 2; return; }
      const ledger = await scanRepo({
        repoPath,
        outDir: args.out,
        name: args.name,
        slug: args.slug,
        repoUrl: args['repo-url'],
        model: args.model,
        effort: args.effort,
        maxTokens: args['max-tokens'],
        budgetTokens: args.budget,
        dryRun: !!args['dry-run']
      });
      if (args['dry-run']) {
        console.log(JSON.stringify({ ...ledger, included: undefined, excluded: undefined }, null, 1));
        console.log(`included files: ${ledger.included.length}; excluded: ${ledger.excluded.length}`);
      } else if (args.json) {
        console.log(JSON.stringify(ledger.score, null, 1));
      } else {
        console.log('');
        printReport(ledger);
      }
      return;
    }
    if (cmd === 'baseline') {
      const outDir = args._[1];
      if (!outDir) { console.error('Missing <outDir>'); process.exitCode = 2; return; }
      await runBaseline(outDir, {
        repo: args.repo, sample: args.sample, k: args.k, concurrency: args.concurrency, batch: args.batch,
        effort: args.effort, model: args.model, seed: args.seed, maxTokens: args['max-tokens']
      });
      return;
    }
    if (cmd === 'badge') {
      const outDir = resolve(args._[1] || 'out');
      const p = join(outDir, 'ledger.json');
      if (!existsSync(p)) { console.error(`No ledger at ${p}`); process.exitCode = 2; return; }
      const ledger = JSON.parse(readFileSync(p, 'utf8'));
      const target = resolve(args.out || join(outDir, 'badge.svg'));
      writeFileSync(target, renderBadge(ledger));
      console.log(`wrote ${target}`);
      return;
    }
    if (cmd === 'report') {
      const outDir = resolve(args._[1] || 'out');
      const p = join(outDir, 'ledger.json');
      if (!existsSync(p)) { console.error(`No ledger at ${p}`); process.exitCode = 2; return; }
      const ledger = JSON.parse(readFileSync(p, 'utf8'));
      if (args.json) { console.log(JSON.stringify(ledger.score, null, 1)); return; }
      printReport(ledger);
      if (args['fail-under'] != null) {
        const min = Number(args['fail-under']);
        const scorePct = ledger.score.truth_score == null ? 0 : ledger.score.truth_score * 100;
        if (scorePct < min) {
          console.error(`\nTruth Score ${scorePct.toFixed(1)}% is below --fail-under ${min}%`);
          process.exitCode = 1;
        }
      }
      const ap = join(outDir, 'ablation.json');
      if (existsSync(ap)) {
        const ab = JSON.parse(readFileSync(ap, 'utf8'));
        const m = ab.metrics;
        console.log(`\nAblation: retrieval found ${m.contradictions_found_by_baseline}/${m.sampled_contradicted} contradictions (${pct(m.contradictions_found_by_baseline, m.sampled_contradicted)}); called supported ${m.contradictions_called_supported}, unverifiable ${m.contradictions_called_unverifiable}`);
      }
      return;
    }
    console.error(`Unknown command: ${cmd}\n`);
    console.log(HELP);
    process.exitCode = 2;
  } catch (e) {
    if (e instanceof SavantError) {
      console.error(`Savant API error: ${e.message}`);
      if (e.code === 'context_length_exceeded') console.error('Hint: lower --budget or --max-tokens so input + max_tokens fits under 4,000,000.');
    } else {
      console.error(e?.stack || e?.message || String(e));
    }
    process.exitCode = 1;
  }
}

main();
