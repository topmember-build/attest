# requests: truth score 97.9%

Scanned 2026-12-17T10:00:29.543Z at `1ccf4ad8eeb3efed` with `subq-savant-1.4` (reasoning effort: low), one request, no chunking, no retrieval.

| Metric | Value |
|---|---|
| Truth Score | **97.9%** (138 supported / 141 decided) |
| Severity-weighted Truth Score | 98.2% |
| Contradicted claims | 3 (0 critical) |
| Unverifiable claims | 6 |
| Coverage | 95.9% (141 of 147 grounded claims) |
| Corpus | 92 files, 18,536 lines, ~177,002 est. input tokens |
| Actual input tokens | 164,138 |
| Output tokens | 41,572 (reasoning: 19,288) |
| Request time | 566.8 s |

## Contradicted claims (3)

- **major** · docs/user/advanced.rst:269 · _behavior_ · A wrong certificate path or invalid certificate produces SSLError.
  - evidence: src/requests/adapters.py:332 · `raise OSError(`
  - evidence: tests/test_requests.py:971 · `with pytest.raises(IOError) as e:`
- **major** · docs/user/advanced.rst:651 · _config_ · Proxy URLs must include a scheme.
  - evidence: src/requests/adapters.py:493 · `proxy = prepend_scheme_if_needed(proxy, "http")`
  - evidence: tests/test_requests.py:601 · `proxies={"http": "non-resolvable-address"}`
- **minor** · docs/user/advanced.rst:441 · _behavior_ · A hook callback receives a chunk of data as its first argument.
  - evidence: src/requests/hooks.py:35 · `hook_data: Response,`
  - evidence: src/requests/hooks.py:45 · `_hook_data = hook(hook_data, **kwargs)`

## Breakdown by class

| Class | Supported | Contradicted | Unverifiable |
|---|---|---|---|
| meta | 9 | 0 | 0 |
| behavior | 78 | 2 | 6 |
| api | 35 | 0 | 0 |
| config | 16 | 1 | 0 |
