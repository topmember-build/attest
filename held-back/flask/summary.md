# flask: truth score 98.0%

Scanned 2026-12-17T10:32:00.288Z at `b37dab1cb3f44a8f` with `subq-savant-1.4` (reasoning effort: high), one request, no chunking, no retrieval.

| Metric | Value |
|---|---|
| Truth Score | **98.0%** (98 supported / 100 decided) |
| Severity-weighted Truth Score | 97.9% |
| Contradicted claims | 2 (0 critical) |
| Unverifiable claims | 3 |
| Coverage | 97.1% (100 of 103 grounded claims) |
| Corpus | 212 files, 34,546 lines, ~317,372 est. input tokens |
| Actual input tokens | 289,571 |
| Output tokens | 17,107 (reasoning: 0) |
| Request time | 183.4 s |

## Contradicted claims (2)

- **major** · docs/config.rst:70 · _config_ · DEBUG defaults to False.
  - evidence: src/flask/app.py:206 · `"DEBUG": None,`
- **major** · docs/config.rst:205 · _config_ · Enabling SESSION_COOKIE_PARTITIONED implicitly enables SESSION_COOKIE_SECURE.
  - evidence: src/flask/sessions.py:343 · `secure = self.get_cookie_secure(app)`
  - evidence: src/flask/sessions.py:344 · `partitioned = self.get_cookie_partitioned(app)`

## Breakdown by class

| Class | Supported | Contradicted | Unverifiable |
|---|---|---|---|
| behavior | 35 | 0 | 2 |
| api | 17 | 0 | 0 |
| config | 31 | 2 | 0 |
| cli | 10 | 0 | 0 |
| quant | 1 | 0 | 0 |
| meta | 4 | 0 | 1 |
