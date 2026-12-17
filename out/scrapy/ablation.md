# Ablation: full context vs retrieval (scrapy)

Same model (`subq-savant-1.4`, effort high), same claims, same verdict schema. Baseline: BM25 over 60-line code chunks, top 8 per claim (~480 lines of code), docs and tests excluded from the index.

| Metric | Value |
|---|---|
| Claims in sample | 60 (1 contradicted, 59 supported) |
| Contradictions found by retrieval | **0 / 1** (0.0%) |
| Contradictions retrieval called "supported" | 0 |
| Contradictions retrieval called "unverifiable" | 1 |
| Agreement on supported claims | 57.6% |
| Overall agreement | 56.7% |
| False contradictions from retrieval | 0 |

## Contradictions missed by retrieval

- docs/topics/request-response.rst:1393 — retrieval said **unverifiable** — Response.protocol is only populated by HTTP handlers
