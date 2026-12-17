# Ablation: full context vs retrieval (click)

Same model (`subq-savant-1.4`, effort high), same claims, same verdict schema. Baseline: BM25 over 60-line code chunks, top 8 per claim (~480 lines of code), docs and tests excluded from the index.

| Metric | Value |
|---|---|
| Claims in sample | 150 (1 contradicted, 149 supported) |
| Contradictions found by retrieval | **0 / 1** (0.0%) |
| Contradictions retrieval called "supported" | 0 |
| Contradictions retrieval called "unverifiable" | 1 |
| Agreement on supported claims | 81.2% |
| Overall agreement | 80.7% |
| False contradictions from retrieval | 3 |

## Contradictions missed by retrieval

- docs/options.md:215 — retrieval said **unverifiable** — Setting a string as the default of a multiple option is interpreted as a list of characters.
