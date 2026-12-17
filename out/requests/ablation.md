# Ablation: full context vs retrieval (requests)

Same model (`subq-savant-1.4`, effort high), same claims, same verdict schema. Baseline: BM25 over 60-line code chunks, top 8 per claim (~480 lines of code), docs and tests excluded from the index.

| Metric | Value |
|---|---|
| Claims in sample | 141 (3 contradicted, 138 supported) |
| Contradictions found by retrieval | **2 / 3** (66.7%) |
| Contradictions retrieval called "supported" | 1 |
| Contradictions retrieval called "unverifiable" | 0 |
| Agreement on supported claims | 89.9% |
| Overall agreement | 89.4% |
| False contradictions from retrieval | 0 |

## Contradictions missed by retrieval

- docs/user/advanced.rst:441 — retrieval said **supported** — A hook callback receives a chunk of data as its first argument.
