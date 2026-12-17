# Ablation: full context vs retrieval (celery)

Same model (`subq-savant-1.4`, effort high), same claims, same verdict schema. Baseline: BM25 over 60-line code chunks, top 8 per claim (~480 lines of code), docs and tests excluded from the index.

| Metric | Value |
|---|---|
| Claims in sample | 91 (8 contradicted, 82 supported) |
| Contradictions found by retrieval | **3 / 8** (37.5%) |
| Contradictions retrieval called "supported" | 2 |
| Contradictions retrieval called "unverifiable" | 3 |
| Agreement on supported claims | 65.8% |
| Overall agreement | 63.7% |
| False contradictions from retrieval | 3 |

## Contradictions missed by retrieval

- docs/getting-started/next-steps.rst:199 — retrieval said **supported** — celery multi creates its pid and log files in the current directory by default.
- docs/internals/protocol.rst:326 — retrieval said **supported** — Event messages are always JSON serialized.
- docs/userguide/canvas.rst:1182 — retrieval said **unverifiable** — Only Redis, Memcached and DynamoDB use counter-based chord completion rather than chord_unlock.
- docs/userguide/daemonizing.rst:521 — retrieval said **unverifiable** — Workers refuse to run as root by default.
- docs/userguide/monitoring.rst:836 — retrieval said **unverifiable** — Worker heartbeats are sent every minute and expire after two.
