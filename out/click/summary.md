# click: truth score 99.4%

Scanned 2026-12-17T10:28:20.606Z at `a88577291e3ee8c5` with `subq-savant-1.4` (reasoning effort: high), one request, no chunking, no retrieval.

| Metric | Value |
|---|---|
| Truth Score | **99.4%** (176 supported / 177 decided) |
| Severity-weighted Truth Score | 98.9% |
| Contradicted claims | 1 (0 critical) |
| Unverifiable claims | 0 |
| Coverage | 100.0% (177 of 177 grounded claims) |
| Corpus | 155 files, 40,488 lines, ~384,287 est. input tokens |
| Actual input tokens | 348,263 |
| Output tokens | 100,112 (reasoning: 71,732) |
| Request time | 1429.7 s |

## Contradicted claims (1)

- **major** · docs/options.md:215 · _config_ · Setting a string as the default of a multiple option is interpreted as a list of characters.
  - evidence: tests/test_options.py:394 · `"Error: Invalid value for '-a': Value must be an iterable."`

## Breakdown by class

| Class | Supported | Contradicted | Unverifiable |
|---|---|---|---|
| behavior | 78 | 0 | 0 |
| api | 77 | 0 | 0 |
| config | 12 | 1 | 0 |
| cli | 6 | 0 | 0 |
| meta | 3 | 0 | 0 |
