import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getReport, listReports } from "@/lib/data";
import { ScoreDial } from "@/components/score-dial";
import { LedgerExplorer } from "@/components/ledger-explorer";
import { AblationBlock } from "@/components/ablation-block";
import { asset, compactTokens, fmtDate, fmtDuration, fmtInt, pct } from "@/lib/format";

export const dynamicParams = false;

export function generateStaticParams() {
  return listReports().map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const rep = getReport(slug);
  if (!rep) return { title: "Attest" };
  const { ledger } = rep;
  const s = ledger.score;
  const title = `${ledger.name} truth score: ${pct(s.truth_score)} | Attest`;
  const description = `${fmtInt(s.counts.contradicted)} of ${fmtInt(s.counts.decided)} decided, extracted claims in ${ledger.name}'s documentation are contradicted by its code. Read ${fmtInt(ledger.corpus.files_included)} files in one request to SubQ Savant.`;
  return { title, description, openGraph: { title, description, type: "article" }, twitter: { card: "summary_large_image", title, description } };
}

export default async function ReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const rep = getReport(slug);
  if (!rep) notFound();
  const { ledger, ablation } = rep;
  const s = ledger.score;
  const c = s.counts;
  const claimWord = (n: number) => (n === 1 ? "claim" : "claims");

  return (
    <div>
      {/* Header */}
      <section className="border-b border-line">
        <div className="mx-auto max-w-6xl px-5 pt-8 pb-10 sm:px-8">
          <div className="font-mono text-[11.5px] text-faint">
            <Link prefetch={false} href="/" className="hover:text-ink">← Leaderboard</Link>
            <span className="mx-2">/</span>
            <span>{ledger.slug}</span>
          </div>

          <div className="mt-6 grid gap-10 lg:grid-cols-[1.25fr_0.75fr] lg:items-center">
            <div>
              <div className="eyebrow">
                Repo audit · {fmtDate(ledger.generated_at)} · corpus {ledger.corpus.hash.slice(0, 12)}
              </div>
              <h1 className="display mt-3 text-[64px] lowercase leading-[0.9] sm:text-[88px]">{ledger.name}</h1>
              <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-muted">
                Attest read all {fmtInt(ledger.corpus.files_included)} files ({fmtInt(ledger.corpus.lines_included)} lines,
                ~{compactTokens(ledger.request.prompt_tokens ?? ledger.corpus.est_input_tokens)} tokens) in one request
                to <span className="font-medium text-ink">{ledger.model}</span> and extracted concrete claims from the
                documentation to check against the code. Of {fmtInt(c.total)} grounded {claimWord(c.total)} it extracted,{" "}
                <span className="font-medium text-good">{fmtInt(c.supported)} hold</span> and{" "}
                <span className="font-medium text-bad">{fmtInt(c.contradicted)} are contradicted</span> by the code
                {c.contradicted_critical > 0 ? ` (${c.contradicted_critical} critical)` : ""}.{" "}
                {fmtInt(c.unverifiable)} are unverifiable and are not counted.
              </p>
              <div className="mt-5 flex flex-wrap gap-2 font-mono text-[11px] text-muted">
                <Tag>effort {ledger.effort}</Tag>
                <Tag>{ledger.request.count} request</Tag>
                <Tag>{fmtDuration(ledger.request.duration_ms)}</Tag>
                <Tag>finish: {ledger.request.finish_reason}</Tag>
                <Tag>{compactTokens(ledger.request.completion_tokens)} output tokens</Tag>
                {ledger.request.reasoning_tokens != null && <Tag>{compactTokens(ledger.request.reasoning_tokens)} reasoning</Tag>}
              </div>
            </div>
            <div className="flex justify-center lg:justify-end">
              <div className="panel-shadow rounded-sm border border-ink bg-panel px-8 py-6">
                <ScoreDial score={s.truth_score} size={208} label="Truth score" />
                <div className="mt-4 border-t border-line pt-3 text-center font-mono text-[11px] text-faint">
                  severity-weighted: <span className="text-ink">{pct(s.weighted_truth_score)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* stat tiles */}
          <div className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-line2 bg-line sm:grid-cols-3 lg:grid-cols-6">
            <Tile label="Supported" value={fmtInt(c.supported)} accent="good" sub="claims that hold" />
            <Tile label="Contradicted" value={fmtInt(c.contradicted)} accent="bad" sub={`${c.contradicted_critical} critical`} />
            <Tile label="Unverifiable" value={fmtInt(c.unverifiable)} accent="warn" sub="not counted" />
            <Tile label="Coverage" value={pct(s.coverage, 0)} sub="decided ÷ grounded" />
            <Tile label="Grounded claims" value={fmtInt(c.total)} sub={`${fmtInt(ledger.grounding.input)} returned by model`} />
            <Tile label="Input tokens" value={compactTokens(ledger.request.prompt_tokens)} sub={`~${compactTokens(ledger.corpus.est_input_tokens)} estimated`} />
          </div>
          <p className="mt-3 font-mono text-[11px] leading-relaxed text-faint">
            Claims are extracted by the model from doc files: a broad sample, not a sentence-by-sentence census.
            Coverage is the decided share of these extracted claims, not the share of all documentation checked.
          </p>

          {(ledger.request.salvaged_truncated || ledger.corpus.truncated) && (
            <div className="mt-4 rounded-sm border border-warn/40 bg-warn-bg px-4 py-3 text-sm text-warn">
              {ledger.request.salvaged_truncated && "The model response reached max_tokens. Only complete claims before the cutoff were kept, and the ledger is marked as truncated. "}
              {ledger.corpus.truncated && "The repository exceeded the packing budget; some files were excluded from context and listed in manifest.json."}
            </div>
          )}
        </div>
      </section>

      {/* Ablation */}
      {ablation && (
        <section id="ablation" className="scroll-mt-6 border-b border-line bg-panel/40">
          <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
            <AblationBlock ablation={ablation} ledger={ledger} />
          </div>
        </section>
      )}

      {/* Ledger */}
      <section className="border-b border-line">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
          <LedgerExplorer claims={ledger.claims} name={ledger.name} />
        </div>
      </section>

      {/* Provenance */}
      <section>
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 sm:px-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <div className="eyebrow">Manifest</div>
            <h2 className="display mt-1 text-3xl">What went into the context</h2>
            <div className="mt-4 overflow-hidden rounded-sm border border-line bg-panel">
              <Row k="Corpus hash" v={ledger.corpus.hash} mono />
              <Row k="Files read" v={`${fmtInt(ledger.corpus.files_included)} of ${fmtInt(ledger.corpus.files_total)} (${pct(ledger.corpus.files_included / Math.max(1, ledger.corpus.files_total), 0)})`} />
              <Row k="Lines read" v={fmtInt(ledger.corpus.lines_included)} />
              <Row k="Estimated input tokens" v={fmtInt(ledger.corpus.est_input_tokens)} />
              <Row k="Actual prompt tokens" v={`${fmtInt(ledger.request.prompt_tokens)} (cached: ${fmtInt(ledger.request.cached_tokens)})`} />
              <Row k="Output tokens" v={`${fmtInt(ledger.request.completion_tokens)} (reasoning: ${fmtInt(ledger.request.reasoning_tokens)})`} />
              <Row k="Model" v={`${ledger.request.response_model ?? ledger.model} · effort ${ledger.effort}`} />
              <Row k="Requests" v={`${ledger.request.count} (attempts: ${ledger.request.attempts})`} />
              <Row k="Request time" v={fmtDuration(ledger.request.duration_ms)} />
              <Row k="Finish reason" v={ledger.request.finish_reason} />
              <Row k="Grounding" v={`${fmtInt(ledger.grounding.kept)} claims kept · ${fmtInt(ledger.grounding.duplicates)} duplicates · ${fmtInt(ledger.grounding.missingDocQuote)} doc quotes not found · ${fmtInt(ledger.grounding.downgradedNoEvidence)} downgraded for missing evidence · ${fmtInt(ledger.grounding.evidenceDropped)} evidence items rejected`} />
              <Row k="Deterministic checks" v={`${fmtInt(ledger.deterministic.brokenLinks)} broken relative links`} />
            </div>
          </div>

          <div>
            <div className="eyebrow">Raw data</div>
            <h2 className="display mt-1 text-3xl">Nothing hidden</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Every verdict, surviving quote, line span, review note and rejected evidence item is in the ledger. The raw
              model response, the request manifest and the ablation rows sit beside it. Re-run the CLI on the same
              snapshot to reproduce the corpus hash.
            </p>
            <div className="mt-4 grid gap-2 font-mono text-[12.5px]">
              <RawLink href={asset(`/out/${ledger.slug}/ledger.json`)} label="ledger.json" note="every claim, grounded" />
              <RawLink href={asset(`/out/${ledger.slug}/manifest.json`)} label="manifest.json" note="corpus, packing order, prompt hashes" />
              {ablation && <RawLink href={asset(`/out/${ledger.slug}/ablation.json`)} label="ablation.json" note="retrieval baseline rows and metrics" />}
              {ablation && <RawLink href={asset(`/out/${ledger.slug}/ablation.md`)} label="ablation.md" note="readable ablation table" />}
              <RawLink href={asset(`/out/${ledger.slug}/summary.md`)} label="summary.md" note="markdown summary" />
              <RawLink href={asset(`/out/${ledger.slug}/raw-response.txt`)} label="raw-response.txt" note="model output verbatim" />
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link prefetch={false} href="/method/" className="rounded-sm border border-ink px-4 py-2 font-mono text-xs hover:bg-ink hover:text-paper">
                Method and scoring rules →
              </Link>
            </div>
            <p className="mt-4 font-mono text-[11px] leading-relaxed text-faint">
              Findings describe a snapshot of documentation and code. A contradiction is a disagreement between a doc
              quote and the code at this snapshot, not a claim about intent. Every top finding is a verbatim quote you
              can click and check.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="rounded-sm border border-line bg-panel px-2 py-1">{children}</span>;
}

function Tile({ label, value, sub, accent = "ink" }: { label: string; value: string; sub: string; accent?: "ink" | "good" | "bad" | "warn" }) {
  const color = accent === "good" ? "text-good" : accent === "bad" ? "text-bad" : accent === "warn" ? "text-warn" : "text-ink";
  return (
    <div className="bg-panel p-4">
      <div className="eyebrow text-[10px]">{label}</div>
      <div className={`mt-1.5 font-display text-4xl leading-none ${color}`}>{value}</div>
      <div className="mt-1.5 font-mono text-[11px] text-faint">{sub}</div>
    </div>
  );
}

function Row({ k, v, mono = false }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="grid gap-1 border-b border-line px-4 py-2.5 last:border-b-0 sm:grid-cols-[13rem_1fr] sm:gap-3">
      <span className="font-mono text-[11.5px] text-faint">{k}</span>
      <span className={`text-[13px] leading-relaxed text-ink ${mono ? "break-all font-mono text-[12px]" : ""}`}>{v}</span>
    </div>
  );
}

function RawLink({ href, label, note }: { href: string; label: string; note: string }) {
  return (
    <a href={href} className="flex items-baseline justify-between gap-3 rounded-sm border border-line bg-panel px-3 py-2 transition-colors hover:border-ink">
      <span className="text-ink">{label} ↗</span>
      <span className="text-right text-[11px] text-faint">{note}</span>
    </a>
  );
}
