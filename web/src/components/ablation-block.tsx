import Link from "next/link";
import type { Ablation, Ledger } from "@/lib/types";
import { pct } from "@/lib/format";

export function AblationBlock({ ablation, ledger, compact = false }: { ablation: Ablation; ledger: Ledger; compact?: boolean }) {
  const m = ablation.metrics;
  const total = m.sampled_contradicted || 0;
  const found = m.contradictions_found_by_baseline;
  const fullW = 100;
  const baseW = total ? Math.max(2, (found / total) * 100) : 0;
  const missed = ablation.rows.filter((r) => r.full_verdict === "contradicted" && r.baseline_verdict !== "contradicted");

  return (
    <section className="rounded-sm border border-line2 bg-panel p-5 sm:p-7 panel-shadow">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="eyebrow">The ablation · same model, same claims</div>
          <h2 className="display mt-1 text-3xl sm:text-4xl">Retrieval cannot find what has no query</h2>
        </div>
        <div className="font-mono text-[11px] text-faint">
          BM25 · top {ablation.config.k} chunks · {ablation.config.chunk_lines}-line chunks · docs and tests excluded from the index
        </div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-sm border border-line bg-paper/60 p-4">
          <div className="flex items-baseline justify-between">
            <span className="stamp text-good">Full context · one request</span>
            <span className="font-mono text-sm font-semibold text-good">{total} / {total}</span>
          </div>
          <div className="mt-3 h-3 w-full rounded-sm bg-line/60">
            <div className="h-3 rounded-sm bg-good" style={{ width: `${fullW}%` }} />
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Contradictions found when Savant reads all {ledger.corpus.files_included.toLocaleString()} files
            (~
            {ledger.corpus.est_input_tokens >= 1_000_000
              ? (ledger.corpus.est_input_tokens / 1_000_000).toFixed(2) + "M"
              : Math.round(ledger.corpus.est_input_tokens / 1000) + "k"}{" "}
            tokens) in a single request.
          </p>
        </div>
        <div className="rounded-sm border border-line bg-paper/60 p-4">
          <div className="flex items-baseline justify-between">
            <span className="stamp text-bad">Retrieval baseline · top {ablation.config.k} chunks per claim</span>
            <span className="font-mono text-sm font-semibold text-bad">{found} / {total}</span>
          </div>
          <div className="mt-3 h-3 w-full rounded-sm bg-line/60">
            <div className="h-3 rounded-sm bg-bad" style={{ width: `${baseW}%` }} />
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Contradictions found by the same model when it is given the claims for free and the best BM25 search
            results for each one: {pct(m.contradiction_recall, 0)} recall. It called {m.contradictions_called_supported}{" "}
            of them &ldquo;supported&rdquo; and {m.contradictions_called_unverifiable} &ldquo;unverifiable&rdquo;.
          </p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-line bg-line sm:grid-cols-4">
        <Metric label="Claims in sample" value={`${m.sample}`} sub={`${m.sampled_contradicted} contradicted · ${m.sampled_supported} supported`} />
        <Metric label="Retrieval recall on contradictions" value={pct(m.contradiction_recall, 0)} sub={`${found} of ${total} found`} bad />
        <Metric label="Agreement on supported claims" value={pct(m.supported_agreement, 0)} sub={`${m.baseline_false_contradictions} false contradictions`} />
        <Metric label="Overall agreement with full context" value={pct(m.overall_agreement, 0)} sub={`${m.baseline_missing} missing answers`} />
      </div>

      <p className="mt-4 text-sm leading-relaxed text-muted">
        Because tests are excluded from the index, these recall numbers are a lower bound on retrieval: tests often pin
        the behavior, and click&rsquo;s only contradiction is established by a test the baseline never saw.
      </p>

      {!compact && missed.length > 0 && (
        <details className="mt-6 group">
          <summary className="cursor-pointer select-none font-mono text-xs text-muted hover:text-ink">
            ▸ The {missed.length} contradiction{missed.length === 1 ? "" : "s"} retrieval missed (click to open)
          </summary>
          <div className="mt-3 space-y-3">
            {missed.map((r) => (
              <div key={r.id} className="rounded-sm border border-line bg-paper/60 p-3">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  <span className="rounded-sm bg-bad px-1.5 py-0.5 text-paper">retrieval: {r.baseline_verdict}</span>
                  <span className="rounded-sm bg-good-bg px-1.5 py-0.5 text-good">full context: contradicted</span>
                  <span className="break-all text-faint">{r.doc_path}:{r.doc_line_start}</span>
                </div>
                <p className="mt-2 text-sm leading-snug">{r.claim}</p>
                {r.retrieved.length > 0 && (
                  <div className="mt-2 font-mono text-[11px] text-faint">
                    Top chunks it saw: {r.retrieved.slice(0, 4).map((h) => `${h.path}:${h.lineStart}`).join(", ")}…
                  </div>
                )}
              </div>
            ))}
          </div>
        </details>
      )}

      {compact && (
        <div className="mt-4 text-right">
          <Link prefetch={false} href="/method/" className="font-mono text-xs text-muted underline decoration-line2 underline-offset-4 hover:text-ink">
            How the ablation works
          </Link>
        </div>
      )}
    </section>
  );
}

function Metric({ label, value, sub, bad = false }: { label: string; value: string; sub: string; bad?: boolean }) {
  return (
    <div className="bg-panel p-4">
      <div className="eyebrow text-[10px]">{label}</div>
      <div className={`mt-1.5 font-display text-4xl leading-none ${bad ? "text-bad" : "text-ink"}`}>{value}</div>
      <div className="mt-1.5 font-mono text-[11px] text-faint">{sub}</div>
    </div>
  );
}
