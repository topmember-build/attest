# celery: truth score 91.1%

Scanned 2026-12-17T08:11:44.693Z at `e1e49e1ea6a8012f` with `subq-savant-1.4` (reasoning effort: high), one request, no chunking, no retrieval.

| Metric | Value |
|---|---|
| Truth Score | **91.1%** (82 supported / 90 decided) |
| Severity-weighted Truth Score | 90.1% |
| Contradicted claims | 8 (0 critical) |
| Unverifiable claims | 2 |
| Coverage | 97.8% (90 of 92 grounded claims) |
| Corpus | 797 files, 204,301 lines, ~2,042,010 est. input tokens |
| Actual input tokens | 1,845,735 |
| Output tokens | 108,550 (reasoning: 92,725) |
| Request time | 1191.0 s |

## Contradicted claims (8)

- **major** · docs/includes/introduction.txt:42 · _meta_ · Celery 5.7 runs on Python 3.11 or newer.
  - evidence: setup.py:151 · `python_requires=">=3.10",`
- **minor** · docs/getting-started/next-steps.rst:199 · _meta_ · celery multi creates its pid and log files in the current directory by default.
  - evidence: celery/apps/multi.py:139 · `self._setdefaultopt(options, ['--pidfile', '-p'], '/var/run/celery/%n.pid')`
  - evidence: celery/apps/multi.py:140 · `self._setdefaultopt(options, ['--logfile', '-f'], '/var/log/celery/%n%I.log')`
- **minor** · docs/internals/protocol.rst:326 · _behavior_ · Event messages are always JSON serialized.
  - evidence: celery/events/dispatcher.py:75 · `self.serializer = serializer or self.app.conf.event_serializer`
  - evidence: celery/app/defaults.py:189 · `serializer=Option('json'),`
- **minor** · docs/userguide/canvas.rst:1182 · _behavior_ · Only Redis, Memcached and DynamoDB use counter-based chord completion rather than chord_unlock.
  - evidence: celery/backends/gcs.py:167 · `implements_incr = True`
  - evidence: celery/backends/gcs.py:168 · `implements_add = True`
- **minor** · docs/userguide/configuration.rst:3183 · _meta_ · A worker's direct queue is named <hostname>.dq.
  - evidence: celery/utils/nodenames.py:17 · `WORKER_DIRECT_QUEUE_FORMAT = '{hostname}.dq2'`
- **minor** · docs/userguide/daemonizing.rst:521 · _behavior_ · Workers refuse to run as root by default.
  - evidence: celery/platforms.py:900 · `if pickle_or_serialize and not c_force_root:`
  - evidence: celery/platforms.py:905 · `warnings.warn(SecurityWarning(ROOT_DISCOURAGED.format(`
- **minor** · docs/userguide/debugging.rst:39 · _quant_ · The remote debugger starts looking for a port at 6900.
  - evidence: celery/contrib/rdb.py:56 · `DEFAULT_PORT = 6899`
- **minor** · docs/userguide/monitoring.rst:836 · _behavior_ · Worker heartbeats are sent every minute and expire after two.
  - evidence: celery/worker/heartbeat.py:28 · `self.interval = float(interval or 2.0)`

## Breakdown by class

| Class | Supported | Contradicted | Unverifiable |
|---|---|---|---|
| config | 44 | 0 | 0 |
| meta | 4 | 3 | 1 |
| api | 10 | 0 | 0 |
| behavior | 17 | 4 | 1 |
| cli | 3 | 0 | 0 |
| quant | 4 | 1 | 0 |

## Review notes

- **c0003** · docs/django/first-steps-with-django.rst:22 · verdict now **unverifiable** (model verdict: contradicted)
  - Reclassified from contradicted to unverifiable on review. The sentence is scoped to Celery 5.5.x. The v5.5.0 tree's requirements/extras/django.txt read Django>=2.2.28, so the statement was true for that release. The scanned 5.7 tree requires Django>=3.2.1; the sentence is stale version guidance in the 5.7 docs, not a code contradiction at this snapshot. The model's cited evidence (requirements/extras/django.txt:1, Django>=3.2.1) is kept on this claim as review_original_evidence.
