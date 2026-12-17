# Attest

**The truth score for repositories.**

Every repository makes promises about itself: in its README, its docs, its configuration reference. Attest reads the whole repository in **one request** to SubQ Savant (`subq-savant-1.4`, 4,000,000-token context), extracts concrete claims the documentation makes about the software into one ledger, and checks each claim against the code, config and tests. Extraction is model-limited, not a sentence-by-sentence census (see [Limits](#limits-stated-plainly)). The output is a ledger with a verbatim citation for every supported or contradicted verdict, and one number:

```
Truth Score = supported / (supported + contradicted)
```

- Live report: https://topmember-build.github.io/attest/
- Demo: [50-second captioned walkthrough with voiceover](media/attest-demo-vo.mp4) ([silent version](media/attest-demo.mp4); [voiceover cue sheet](media/voiceover-script.md))
- Built for SubQ's Contextmaxxing Competition (`#BuiltWithSavant #contest`)

## What it found

<!-- RESULTS:START -->
Attest scanned **4 repositories** at pinned snapshots, **1,709 files** and **3.81M input tokens** in total, one request each. It returned **478 grounded claims**: 455 supported, 13 contradicted by the code at that snapshot (0 critical), and 10 unverifiable (including one reclassified on review), ranked by Truth Score.

| Repository | Files | Input tokens | Claims | Supported | Contradicted | Unverifiable | Truth Score | Coverage | Retrieval recall (ablation) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| [click](https://github.com/pallets/click) | 155 | 348k | 177 | 176 | 1 | 0 | **99.4%** | 100% | 0/1 contradictions (0%) |
| [scrapy](https://github.com/scrapy/scrapy) | 665 | 1.45M | 62 | 59 | 1 | 2 | **98.3%** | 97% | 0/1 contradictions (0%) |
| [requests](https://github.com/psf/requests) | 92 | 164k | 147 | 138 | 3 | 6 | **97.9%** | 96% | 2/3 contradictions (67%) |
| [celery](https://github.com/celery/celery) | 797 | 1.85M | 92 | 82 | 8 | 2 | **91.1%** | 98% | 3/8 contradictions (38%) |

Every score is computed from grounded claims only: each doc quote and each evidence quote is re-checked verbatim against the named file before scoring (see [The evidence rule](#the-evidence-rule)). Claims whose evidence quotes could not be found are downgraded or dropped and counted in each `ledger.json` under `grounding`.

Claims are extracted by the model from documentation files. Truth Score and coverage are computed over the claims Attest extracted, not over every sentence in every doc file (see [Limits](#limits-stated-plainly)). Unverifiable claims are excluded from the Truth Score; if they were counted as unsupported, the scores would be click 99.4%, scrapy 95.2%, requests 93.9%, celery 89.1%.

### The ablation

- **click**: same model, same 150 claims (1 contradicted, 149 supported). BM25 retrieval over top 8 code chunks found **0 of 1** contradictions (0% recall); it called 0 of the missed ones "supported" and 1 "unverifiable". Supported-claim agreement 81%, false contradictions 3, missing answers 12.
- **scrapy**: same model, same 60 claims (1 contradicted, 59 supported). BM25 retrieval over top 8 code chunks found **0 of 1** contradictions (0% recall); it called 0 of the missed ones "supported" and 1 "unverifiable". Supported-claim agreement 58%, false contradictions 0, missing answers 4.
- **requests**: same model, same 141 claims (3 contradicted, 138 supported). BM25 retrieval over top 8 code chunks found **2 of 3** contradictions (67% recall); it called 1 of the missed ones "supported" and 0 "unverifiable". Supported-claim agreement 90%, false contradictions 0, missing answers 4.
- **celery**: same model, same 91 claims (8 contradicted, 82 supported). BM25 retrieval over top 8 code chunks found **3 of 8** contradictions (38% recall); it called 2 of the missed ones "supported" and 3 "unverifiable". Supported-claim agreement 66%, false contradictions 3, missing answers 0.

Across the 4 ablations, the full-context ledgers contain **13 contradicted claims** in their samples. BM25 retrieval, given the same claims and the same model, found **5 of 13** (38%). That is a lower bound on retrieval recall: the index excludes tests, and tests sometimes pin the contradiction. Click's only contradiction is established by `tests/test_options.py`, which retrieval never saw, so its 0/1 is partly an artifact of the index. Celery (3/8) and requests (2/3) are the cleanest single-repo comparisons because the decisive code sits in source or config.

### What celery gets wrong at this snapshot

- **major** `docs/includes/introduction.txt:42` claims "Celery 5.7 runs on Python 3.11 or newer." The code says `setup.py:151`: `python_requires=">=3.10",`
- **minor** `docs/getting-started/next-steps.rst:199` claims "celery multi creates its pid and log files in the current directory by default." The code says `celery/apps/multi.py:139`: `self._setdefaultopt(options, ['--pidfile', '-p'], '/var/run/celery/%n.pid')`
- **minor** `docs/internals/protocol.rst:326` claims "Event messages are always JSON serialized." The code says `celery/events/dispatcher.py:75`: `self.serializer = serializer or self.app.conf.event_serializer`
- **minor** `docs/userguide/canvas.rst:1182` claims "Only Redis, Memcached and DynamoDB use counter-based chord completion rather than chord_unlock." The code says `celery/backends/gcs.py:167`: `implements_incr = True`
- **minor** `docs/userguide/configuration.rst:3183` claims "A worker's direct queue is named <hostname>.dq." The code says `celery/utils/nodenames.py:17`: `WORKER_DIRECT_QUEUE_FORMAT = '{hostname}.dq2'`
- **minor** `docs/userguide/daemonizing.rst:521` claims "Workers refuse to run as root by default." The code says `celery/platforms.py:900`: `if pickle_or_serialize and not c_force_root:`
- **minor** `docs/userguide/debugging.rst:39` claims "The remote debugger starts looking for a port at 6900." The code says `celery/contrib/rdb.py:56`: `DEFAULT_PORT = 6899`
- **minor** `docs/userguide/monitoring.rst:836` claims "Worker heartbeats are sent every minute and expire after two." The code says `celery/worker/heartbeat.py:28`: `self.interval = float(interval or 2.0)`

All contradicted claims in the ledgers were reviewed against their documentation context and code. One celery claim that did not survive review (a version-scoped Django sentence) was reclassified as unverifiable. Review notes on findings whose model rationale was empty or whose citation was indirect are attached in the ledgers and shown on the site.

The full ledger, verbatim model output, manifest (every file with SHA-256) and ablation rows for each repository are in [`out/`](out/). The leaderboard and interactive ledger are at https://topmember-build.github.io/attest/.
<!-- RESULTS:END -->

### One scan we held back

All contradicted claims in the published ledgers were reviewed against their documentation context and code, and we used the same review on a fifth repository, Flask. It scored 98.0% (2 contradicted, 98 supported, 3 unverifiable; 100 decided), but neither of its two major findings survived review:

- `docs/config.rst:70` says `DEBUG` defaults to `False`. Attest called this contradicted and cited `src/flask/app.py:206`: `"DEBUG": None,`. It missed that `make_config()` overwrites that entry with `get_debug_flag()` (`src/flask/sansio/app.py:493`), which returns `False` unless `FLASK_DEBUG` is set. The effective default is `False`.
- `docs/config.rst:205` says enabling `SESSION_COOKIE_PARTITIONED` implicitly enables `SESSION_COOKIE_SECURE`. Attest cited `src/flask/sessions.py:206` and `221`, which read the two settings independently. But Flask passes both to Werkzeug's `dump_cookie`, and Werkzeug 3.1 sets `secure = True` whenever `partitioned` is true (`werkzeug/http.py:1488-1489`, documented at `1437-1439`). The cookie still goes out with `Secure`; only the config value is left alone.

The Flask ledger is in [`held-back/flask/`](held-back/flask/) so the misses can be inspected. It is not on the leaderboard, and the totals above do not include it. It is a useful example of the limit in [Limits, stated plainly](#limits-stated-plainly): grounding makes the citation real, not the verdict right.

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

**The question RAG cannot answer.** "Which of these promises are false?" has no good query. A false promise is settled by code that *disagrees* with it, often the text least similar to the doc sentence, and a repo-wide ledger of checkable claims has no query at all. A retriever can only return things that exist and are similar. Savant reads the docs, the tests (often half the repository) and the source together, in one pass.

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

The model extracts these claims; it does not enumerate every sentence in every doc file. In celery, 92 claims came from 31 of 257 doc files (30 of 216 excluding changelogs and history). The prompt asks for broad coverage of the doc files, but the result is a broad sample, not a census. Truth Score and coverage describe the extracted ledger.

Each claim is classified `behavior`, `api`, `cli`, `config`, `quant` or `meta`, given a verdict (`supported`, `contradicted`, `unverifiable`), a severity (`critical`, `major`, `minor`) and a confidence (`high`, `medium`, `low`).

- **Supported**: code, config or tests show the claim holds.
- **Contradicted**: code, config or tests show it is wrong (different default, different behavior, missing flag/key/endpoint/symbol/feature, different limit). Absence is evidence when the docs name something specific that appears nowhere in source, config or tests; the evidence then points to the code that would have implemented it.
- **Unverifiable**: concrete and checkable in principle, but the repository has no evidence either way; also the verdict when a review finds a claimed contradiction is not a real disagreement at the snapshot. Not counted as false, excluded from the Truth Score, reported as coverage.

## Scoring

- **Truth Score** = `supported / (supported + contradicted)`. Unverifiable claims leave the denominator.
- **Severity-weighted score** (secondary) = `sum(weight of supported) / sum(weight of decided)`, weights critical 3, major 2, minor 1.
- **Coverage** = `decided / all grounded (extracted) claims`. It measures how many extracted claims have a verdict, not how much of the documentation was extracted. A high score on a thin sample cannot hide.
- **Unverifiable claims are excluded, not counted as false.** Counting them as unsupported instead would give click 99.4%, scrapy 95.2%, requests 93.9% and celery 89.1%.
- **Severity rules**: critical for a wrong API name or signature, CLI command or flag, config key or default, security or data-loss claim, or a documented feature that does not exist; major for wrong behavior or limit; minor for a stale or imprecise detail.

## The ablation: retrieval baseline vs full context

To show the 4M context is load-bearing, `attest baseline` runs the same model on the same claims, with retrieval instead of the whole repository (at the same reasoning effort, except `requests`, where the baseline ran at `high` while the scan ran at `low`; that gives the baseline the advantage):

- The baseline is **given the claims for free** (they were extracted by the full-context run), so it never has to find them.
- It builds a BM25 index over 60-line chunks (12-line overlap) of source, config and other files. Docs and tests are excluded from the index.
- For each claim it receives the top `k = 8` chunks for the claim text and quote, roughly 480 lines of code. Each batch of 5 claims is one Savant call with the same grounding rules for evidence quotes.
- The sample is seeded (seed 42): up to 150 claims, every contradicted claim up to half the sample, filled with supported claims.
- **Contradiction recall** is the share of full-context contradicted claims that the baseline also calls contradicted. The metrics also report what it called the missed ones (`supported` or `unverifiable`), agreement on supported claims, false contradictions, and how often it was missing an answer.

The index excludes tests, and tests sometimes pin the behavior. Click's only contradiction is established by `tests/test_options.py`, which the baseline never saw, so its 0/1 is partly an artifact of the index. The 5/13 total is a lower bound on retrieval recall, not an upper bound. Celery (3/8) and requests (2/3) are the cleanest single-repo comparisons because the decisive code sits in source or config.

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
- **Extraction is model-limited, not a census.** The prompt asks the model to survey every doc file, but the model returns a subset of concrete claims. In celery, 92 claims came from 31 of 257 doc files (30 of 216 excluding changelogs and history). Truth Score and coverage describe the extracted ledger; a high score does not prove the unextracted docs are accurate.
- **A contradiction can be a simplification.** Documentation sometimes rounds a default or describes a recommended path. A finding is a disagreement between a documentation sentence and the code at one snapshot. It is not a claim about intent or honesty.
- **Verdicts are model judgments; quotes are facts.** Grounding guarantees the cited lines exist and say what is quoted. Whether a quote settles a claim is visible in the ledger. Every contradicted claim in the published ledgers was reviewed against its documentation context and code. One (celery c0003, a version-scoped Django sentence) was reclassified as unverifiable; the remaining 13 stand, with review notes where the model rationale was empty or the citation indirect. A fifth scan that failed the same review (Flask, two false positives) is kept in `held-back/` rather than published as a score.
- **The retrieval baseline cannot see tests.** The BM25 index excludes docs and tests. Tests often pin behavior, and click's only contradiction lives in a test, so the ablation totals are a lower bound on retrieval recall. The baseline also gets the claims for free and, on requests, a higher reasoning effort than the scan.
- **The corpus is a snapshot.** Sources are the default-branch tarballs at scan time, pinned by the corpus hash. Re-running on the same snapshot reproduces the hash and packing order. Model outputs are sampled at temperature 1, so individual verdicts can vary between runs.
- **Budget.** Input is capped near 3.2M estimated tokens to leave room for output under the 4M shared window.
- **Deterministic checks are narrow.** Only relative markdown links are checked mechanically.
- **Reasoning effort is recorded per scan and is not a controlled variable across repositories.**
- **Run scans one at a time.** The CLI retries network errors and stream resets with backoff. In practice, concurrent multi-minute streams on the preview API were reset mid-response while a single stream completed reliably, so the published scans were run sequentially. Reasoning is on by default and counts against `max_tokens`: set `--max-tokens 120000` or higher for a full ledger.

## Screenshots

| Leaderboard | Ledger |
|---|---|
| ![Leaderboard ranked by Truth Score](media/02-leaderboard.png) | ![Contradicted claim with doc quote and code quote](media/03-ledger-python.png) |
| **Ablation** | **Home** |
| ![Retrieval baseline versus full context on the same claims](media/04-ablation.png) | ![Attest home page with the celery audit certificate](media/01-home.png) |

## License

MIT. The repositories scanned are public open-source projects under their own licenses; their documentation is quoted only for the purpose of citing disagreements. Findings describe a snapshot of docs and code and are not statements about the maintainers.

Built with SubQ Savant. `#BuiltWithSavant #contest`
