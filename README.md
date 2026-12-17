# Attest

**The truth score for repositories.**

Every repository makes promises about itself: in its README, its docs, its configuration reference. Attest reads the whole repository in **one request** to SubQ Savant (`subq-savant-1.4`, 4,000,000-token context), pulls out every concrete claim the documentation makes about the software, and checks each one against the code, config and tests. The output is a ledger with a verbatim citation for every verdict, and one number:

```
Truth Score = supported / (supported + contradicted)
```

- Live report: https://topmember-build.github.io/attest/
- Built for SubQ's Contextmaxxing Competition (`#BuiltWithSavant #contest`)

## What it found

<!--RESULTS-->

## How Attest uses SubQ Savant

Attest uses Savant for the thing retrieval cannot do: seeing an entire repository at once.

| | |
|---|---|
| Model | `subq-savant-1.4` (the exact model ID, not the alias, so it runs in its own rate-limit pool) |
| Endpoint | `POST https://api.subq.ai/v1/chat/completions` |
| Auth | `Authorization: Bearer $SUBQ_API_KEY` |
| Context | 4,000,000 tokens shared between input and output |
| Requests per repository | **1** |
| Reasoning | always on; `reasoning_effort` is `low`, `high` or `max` (recorded per scan; published scans used `high`, except `requests` at `low`) |
| Output | strict JSON via `response_format: { type: "json_schema", json_schema: { strict: true } }` |
| Prompt caching | a deterministic `prompt_cache_key` per corpus hash (`attest:<slug>:<hash>`) makes retries on the same snapshot cheap |

**Single-request packing.** `src/ingest.mjs` walks the repository, skips binaries and lockfiles, and classifies every text file as `doc`, `source`, `config`, `test` or `other`, estimating tokens per file. `src/pack.mjs` orders files deterministically (docs first, then config, source, tests, other, each alphabetical), wraps each in a `<<<<FILE path="..." kind="...">>>>` header, hashes the content into a corpus SHA-256, and packs everything into one user message under a 3.2M estimated-token budget. Nothing is chunked, embedded or retrieved at scan time. Files that do not fit are listed in `manifest.json` and flagged on the report.

**The question RAG cannot answer.** "Which of these promises are false?" has no good query. A false promise is settled by code that *disagrees* with it, which is the text least similar to the doc sentence, and "find every checkable claim" has no query at all. A retriever can only return things that exist and are similar. Savant reads the docs, the tests (often half the repository) and the source together, in one pass.

**Structured outputs.** Both the claim ledger and the baseline use strict JSON schemas (`src/schema.mjs`): every property required, `additionalProperties: false`, enum-typed verdicts and severities. The model's reasoning arrives separately in `choices[0].message.reasoning`; only `choices[0].message.content` is parsed. If reasoning or output hits `max_tokens`, the CLI salvages the complete claim objects that precede the cutoff and marks the ledger `salvaged_truncated: true`.

**Client details.** `src/savant.mjs` speaks HTTP with `node:https` (no undici timeout on multi-million-token requests), retries `429/5xx` and network errors with exponential backoff and jitter, and retries an empty `finish_reason: "stop"` completion, which is a transient failure mode of the preview.

## The evidence rule

A verdict from a model is not evidence. Attest treats the model as a candidate generator and the files as the source of truth. `src/ground.mjs` runs after the response and, before anything is scored:

1. **Claim quote check.** The `claim_quote` must be found in the named `kind="doc"` file (whitespace-normalized exact match, with a looser case/markdown-folded fallback that is recorded as `match: "loose"`). Line spans are computed from the file, not taken from the model. Claims whose doc path is not a documentation file, or whose quote is absent, are dropped.
2. **Evidence quote check.** Each evidence `path` must be a source, config, test or other file, never a doc file. Its `quote` must be found verbatim in that file. Quotes that fail are discarded and listed in `rejected_evidence`.
3. **Downgrade.** A `supported` or `contradicted` verdict with zero surviving evidence is downgraded to `unverifiable`, keeping `original_verdict` and `downgraded: "no grounded evidence"`.
4. **Dedupe.** Exact repeats of (doc file, quote, claim) are dropped.
5. **Deterministic checks.** `src/verify.mjs` resolves every relative markdown link outside fenced code blocks against the file list. Missing targets become `contradicted` meta claims with `source: "mechanical"` and `verifier: "broken-link"`.

The grounding counters for every scan are published in `ledger.json` (`grounding.*`). If the model hallucinates a citation, it shows up there as a dropped evidence item or a downgrade, not as a finding.

## What counts as a claim

Claims come only from documentation files (READMEs, `docs/`, `doc/`, `.md`, `.rst`, `.txt` documentation). A claim is a concrete, checkable statement about the software: behavior, API names and signatures, CLI commands and flags, config keys and defaults, numbers and limits, file paths, packaging, supported platforms. Excluded: marketing adjectives, opinions, roadmaps, credits, external links, historical changelog notes, and statements about third-party software.

Each claim is classified `behavior`, `api`, `cli`, `config`, `quant` or `meta`, given a verdict (`supported`, `contradicted`, `unverifiable`), a severity (`critical`, `major`, `minor`) and a confidence (`high`, `medium`, `low`).

- **Supported**: code, config or tests show the claim holds.
- **Contradicted**: code, config or tests show it is wrong (different default, different behavior, missing flag/key/endpoint/symbol/feature, different limit). Absence is evidence when the docs name something specific that appears nowhere in source, config or tests; the evidence then points to the code that would have implemented it.
- **Unverifiable**: concrete and checkable in principle, but the repository has no evidence either way. Not counted as false, excluded from the Truth Score, reported as coverage.

## Scoring

- **Truth Score** = `supported / (supported + contradicted)`. Unverifiable claims leave the denominator.
- **Severity-weighted score** (secondary) = `sum(weight of supported) / sum(weight of decided)`, weights critical 3, major 2, minor 1.
- **Coverage** = `decided / all grounded claims`. A high score on a thin sample cannot hide.
- **Severity rules**: critical for a wrong API name or signature, CLI command or flag, config key or default, security or data-loss claim, or a documented feature that does not exist; major for wrong behavior or limit; minor for a stale or imprecise detail.

## The ablation: retrieval baseline vs full context

To show the 4M context is load-bearing, `attest baseline` runs the same model, at the same reasoning effort, on the same claims, with retrieval instead of the whole repository:

- The baseline is **given the claims for free** (they were extracted by the full-context run), so it never has to find them.
- It builds a BM25 index over 60-line chunks (12-line overlap) of source, config and other files. Docs and tests are excluded from the index.
- For each claim it receives the top `k = 8` chunks for the claim text and quote, roughly 480 lines of code. Each batch of 5 claims is one Savant call with the same grounding rules for evidence quotes.
- The sample is seeded (seed 42): up to 150 claims, every contradicted claim up to half the sample, filled with supported claims.
- **Contradiction recall** is the share of full-context contradicted claims that the baseline also calls contradicted. The metrics also report what it called the missed ones (`supported` or `unverifiable`), agreement on supported claims, false contradictions, and how often it was missing an answer.

Output: `ablation.json` (every row, retrieved chunk spans, evidence, reasoning) and `ablation.md`.

## Quickstart

Requires Node 20 or newer. The CLI has no dependencies.

```bash
git clone https://github.com/topmember-build/attest
cd attest
npm test                       # unit tests: grounding, scoring, salvage, packing, links

export SUBQ_API_KEY=sk-...     # or save the key to ~/.config/opencode/subq-api-key

# 1. Read a whole repo in one request and write out/<slug>/
node src/cli.mjs scan /path/to/repo --name myrepo --effort high --max-tokens 200000

# 2. Retrieval ablation against the ledger
node src/cli.mjs baseline out/myrepo --repo /path/to/repo

# 3. Print the score and the top contradicted claims (exit 1 if below a threshold, for CI)
node src/cli.mjs report out/myrepo --fail-under 90

# 4. Optional: a shields-style SVG badge for your README
node src/cli.mjs badge out/myrepo --out truth-score.svg
```

Useful flags:

```
scan      --out <dir> --name <name> --slug <slug> --model <id> --effort low|high|max
          --max-tokens <n> --budget <est tokens> --dry-run --json --repo-url <url>
baseline  --repo <path> --sample <n> --k <n> --concurrency <n> --effort <level> --batch <n> --seed <n>
report    --json --fail-under <pct>
badge     --out <file>
```

A dry run needs no API key:

```bash
node src/cli.mjs scan /path/to/repo --dry-run
```

## Output files

Each scan writes to `out/<slug>/` (the published scans are committed in this repository):

| File | Contents |
|---|---|
| `ledger.json` | Score, counts, corpus and request stats, grounding counters, every claim with verdict, evidence quotes, line spans and rationale |
| `manifest.json` | Every included and excluded file with lines, chars, estimated tokens and SHA-256; corpus hash; request usage; prompt hashes |
| `raw-response.txt` | The model's `content` verbatim, before grounding |
| `summary.md` | Human-readable summary with the top findings |
| `ablation.json`, `ablation.md` | Retrieval baseline rows and metrics (after `attest baseline`) |

## The site

`web/` is a Next.js static export (Tailwind CSS 4). It reads `../out/*/ledger.json`, `ablation.json` and `manifest.json` at build time, so there is no server and no database:

```bash
cd web
npm install
npm run build        # writes web/out/
```

The GitHub Actions workflow in `.github/workflows/pages.yml` builds and deploys it to GitHub Pages at `/attest`. Pages: `/` (leaderboard and featured audit), `/r/<slug>/` (score, ablation, interactive ledger, raw data), `/method/` (rules, scoring, limits).

## Repository layout

```
src/
  cli.mjs        command line entry
  ingest.mjs     walk, classify, token estimate
  pack.mjs       deterministic single-prompt packing, corpus hash, budget
  prompt.mjs     auditor and baseline instructions
  schema.mjs     strict JSON schemas
  savant.mjs     SubQ Chat Completions client, retries, structured outputs
  scan.mjs       orchestrator and truncation salvage
  ground.mjs     quote verification, line spans, downgrade, dedupe
  verify.mjs     deterministic broken-link check
  score.mjs      Truth Score, weighted score, coverage
  baseline.mjs   BM25 index, seeded sample, ablation metrics
  report.mjs     console and markdown summaries
  util.mjs       args, key loading, formatting
test/            node:test unit tests
out/<slug>/      published scan and ablation artifacts
web/             static site
```

## Limits, stated plainly

- **Claims come from documentation files.** Docstrings and comments inside code are evidence, not claims. A lying docstring is missed by design.
- **A contradiction can be a simplification.** Documentation sometimes rounds a default or describes a recommended path. A finding is a disagreement between a documentation sentence and the code at one snapshot. It is not a claim about intent or honesty.
- **Verdicts are model judgments; quotes are facts.** Grounding guarantees the cited lines exist and say what is quoted. Whether a quote settles a claim is visible in the ledger, and the headline findings are read by a human before publication.
- **The corpus is a snapshot.** Sources are the default-branch tarballs at scan time, pinned by the corpus hash. Re-running on the same snapshot reproduces the hash and packing order. Model outputs are sampled at temperature 1, so individual verdicts can vary between runs.
- **Budget.** Input is capped near 3.2M estimated tokens to leave room for output under the 4M shared window.
- **Deterministic checks are narrow.** Only relative markdown links are checked mechanically.
- **Reasoning effort is recorded per scan and is not a controlled variable across repositories.**
- **Run scans one at a time.** The CLI retries network errors and stream resets with backoff. In practice, concurrent multi-minute streams on the preview API were reset mid-response while a single stream completed reliably, so the published scans were run sequentially. Reasoning is on by default and counts against `max_tokens`: set `--max-tokens 120000` or higher for a full ledger.

## License

MIT. The repositories scanned are public open-source projects under their own licenses; their documentation is quoted only for the purpose of citing disagreements. Findings describe a snapshot of docs and code and are not statements about the maintainers.

Built with SubQ Savant. `#BuiltWithSavant #contest`
