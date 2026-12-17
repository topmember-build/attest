# scrapy: truth score 98.3%

Scanned 2026-12-17T08:09:36.930Z at `ba03c9eeddf95a5e` with `subq-savant-1.4` (reasoning effort: high), one request, no chunking, no retrieval.

| Metric | Value |
|---|---|
| Truth Score | **98.3%** (59 supported / 60 decided) |
| Severity-weighted Truth Score | 98.3% |
| Contradicted claims | 1 (0 critical) |
| Unverifiable claims | 2 |
| Coverage | 96.8% (60 of 62 grounded claims) |
| Corpus | 665 files, 158,422 lines, ~1,592,895 est. input tokens |
| Actual input tokens | 1,451,034 |
| Output tokens | 58,825 (reasoning: 49,625) |
| Request time | 946.2 s |

## Contradicted claims (1)

- **minor** · docs/topics/request-response.rst:1393 · _api_ · Response.protocol is only populated by HTTP handlers
  - evidence: scrapy/core/downloader/handlers/_aioftp.py:256 · `"protocol": "FTP",`
  - evidence: tests/test_downloader_handler_aioftp.py:97 · `assert response.protocol == "FTP"`

## Breakdown by class

| Class | Supported | Contradicted | Unverifiable |
|---|---|---|---|
| meta | 3 | 0 | 2 |
| behavior | 16 | 0 | 0 |
| config | 24 | 0 | 0 |
| cli | 3 | 0 | 0 |
| api | 13 | 1 | 0 |
