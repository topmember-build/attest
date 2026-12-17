import Link from "next/link";
import { listReports, getReport } from "@/lib/data";
import { compactTokens, fmtDate, fmtDuration, fmtInt, pct } from "@/lib/format";
import { ScoreDial } from "@/components/score-dial";
import type { Claim, Ledger, ReportSummary } from "@/lib/types";

function pickFindings(ledger: Ledger): Claim[] {
  const withEvidence = ledger.claims.filter((c) => c.verdict === "contradicted" && c.source === "model" && c.evidence.length > 0 && c.evidence[0].quote.length >= 12);
  const rank = { critical: 0, major: 1, minor: 2 };
  // Among equal severity, prefer concrete numeric/config/API disagreements over prose-style meta remarks.
  const classRank: Record<string, number> = { quant: 0, config: 1, cli: 2, api: 3, behavior: 4, meta: 5 };
  withEvidence.sort(
    (a, b) =>
      (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9) ||
      (classRank[a.class] ?? 9) - (classRank[b.class] ?? 9) ||
      a.doc_path.localeCompare(b.doc_path),
  );
  // one finding per doc file for variety
  const seen = new Set<string>();
  const out: Claim[] = [];
  for (const c of withEvidence) {
    if (seen.has(c.doc_path)) continue;
    seen.add(c.doc_path);
    out.push(c);
    if (out.length >= 3) break;
  }
  for (const c of withEvidence) {
    if (out.length >= 3) break;
    if (!out.includes(c)) out.push(c);
  }
  return out;
}

export default function Home() {
  const reports = listReports();
  // Celery is the flagship audit (most findings, richest ablation); fall back to the first report with an ablation.
  const featured: ReportSummary | undefined =
    reports.find((r) => r.slug === "celery") ?? reports.find((r) => r.hasAblation) ?? reports[0];
  const featuredReport = featured ? getReport(featured.slug) : null;
  const ledger = featuredReport?.ledger ?? null;
  const findings = ledger ? pickFindings(ledger) : [];
  const totalFiles = reports.reduce((s, r) => s + r.corpus.files_included, 0);
  const totalClaims = reports.reduce((s, r) => s + r.counts.total, 0);
  const totalTokens = reports.reduce((s, r) => s + (r.request.prompt_tokens ?? r.corpus.est_input_tokens), 0);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1.12fr_0.88fr] lg:items-center">
          <div>
            <div className="eyebrow rise flex items-center gap-2">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-bad" />
              Built with SubQ Savant · 4,000,000-token context
            </div>
            <h1 className="display rise rise-1 mt-5 text-[52px] sm:text-[72px] lg:text-[84px]">
              Every repo makes promises.
              <br />
              <span className="italic text-bad">Attest checks them.</span>
            </h1>
            <p className="rise rise-2 mt-6 max-w-xl text-[17px] leading-relaxed text-muted">
              A README is a set of promises about software that may no longer exist. Attest reads an entire repository in
              one request to a 4M-token model, extracts concrete claims from its documentation, and checks each against
              the code. One number comes out: a <span className="font-medium text-ink">Truth Score</span>.
            </p>
            <div className="rise rise-3 mt-8 flex flex-wrap items-center gap-3">
              {featured && (
                <Link prefetch={false}
                  href={`/r/${featured.slug}/`}
                  className="rounded-sm bg-ink px-5 py-3 text-sm font-medium text-paper transition-colors hover:bg-bad"
                >
                  Read the {featured.name} audit →
                </Link>
              )}
              <Link prefetch={false}
                href="/method/"
                className="rounded-sm border border-ink px-5 py-3 text-sm font-medium text-ink transition-colors hover:bg-ink hover:text-paper"
              >
                Method and evidence
              </Link>
            </div>
            <div className="rise rise-4 mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11.5px] text-faint">
              <span>no chunking</span>
              <span className="text-line2">/</span>
              <span>no retrieval</span>
              <span className="text-line2">/</span>
              <span>no vector database</span>
              <span className="text-line2">/</span>
              <span>every supported and contradicted verdict cited</span>
            </div>
          </div>

          {/* Certificate card */}
          {featured && ledger && (
            <div className="rise rise-2">
              <div className="panel-shadow relative rounded-sm border border-ink bg-panel">
                <div className="flex items-center justify-between border-b border-ink px-5 py-3">
                  <span className="stamp">Certificate of audit</span>
                  <span className="font-mono text-[11px] text-faint">No. {ledger.corpus.hash.slice(0, 10).toUpperCase()}</span>
                </div>
                <div className="grid gap-6 p-6 sm:grid-cols-[auto_1fr] sm:items-center">
                  <ScoreDial score={ledger.score.truth_score} size={176} label="Truth score" />
                  <div>
                    <div className="eyebrow">Repository</div>
                    <div className="display mt-1 text-5xl lowercase">{ledger.name}</div>
                    <p className="mt-3 text-sm leading-relaxed text-muted">
                      {fmtInt(ledger.score.counts.supported)} claims hold. {fmtInt(ledger.score.counts.contradicted)} are
                      contradicted by the code
                      {ledger.score.counts.contradicted_critical > 0 ? `, ${ledger.score.counts.contradicted_critical} of them critical` : ""}.{" "}
                      {fmtInt(ledger.score.counts.unverifiable)} are unverifiable and not counted.
                    </p>
                    <div className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-sm border border-line bg-line font-mono text-[11px]">
                      <div className="bg-panel2 px-2.5 py-2">
                        <div className="text-faint">files read</div>
                        <div className="mt-0.5 text-[13px] font-semibold text-ink">{fmtInt(ledger.corpus.files_included)}</div>
                      </div>
                      <div className="bg-panel2 px-2.5 py-2">
                        <div className="text-faint">input tokens</div>
                        <div className="mt-0.5 text-[13px] font-semibold text-ink">{compactTokens(ledger.request.prompt_tokens ?? ledger.corpus.est_input_tokens)}</div>
                      </div>
                      <div className="bg-panel2 px-2.5 py-2">
                        <div className="text-faint">requests</div>
                        <div className="mt-0.5 text-[13px] font-semibold text-good">{ledger.request.count}</div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-paper/60 px-5 py-3 font-mono text-[11px] text-faint">
                  <span>{ledger.model} · effort {ledger.effort}</span>
                  <span>{fmtDuration(ledger.request.duration_ms)} · finish: {ledger.request.finish_reason}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Stats band */}
      <section className="border-b border-line bg-ink text-paper">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-px px-5 sm:px-8 md:grid-cols-4">
          <Stat value={String(reports.length)} label="repositories read whole" />
          <Stat value={fmtInt(totalFiles)} label="files in context, once each" />
          <Stat value={fmtInt(totalClaims)} label="extracted claims checked against code" />
          <Stat value="1" label="model request per repository" accent />
        </div>
      </section>

      {/* Leaderboard */}
      <section id="leaderboard" className="scroll-mt-8 border-b border-line">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="eyebrow">Leaderboard</div>
              <h2 className="display mt-2 text-4xl sm:text-5xl">How honest is the documentation?</h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-muted">
              Truth Score is the share of decided extracted claims that hold up against the code. Every repository is
              read in full, at one pinned snapshot, in a single request.
            </p>
          </div>

          {reports.length === 0 ? (
            <div className="mt-8 rounded-sm border border-dashed border-line2 bg-panel p-10 text-center text-sm text-muted">
              No scans yet. Run <code className="font-mono text-ink">attest scan &lt;repo&gt;</code> to add the first one.
            </div>
          ) : (
            <div className="panel-shadow mt-8 overflow-hidden rounded-sm border border-line2 bg-panel">
              <div className="hidden grid-cols-[2.5rem_1.3fr_9rem_5.5rem_5.5rem_5.5rem_6rem_5rem] items-center gap-3 border-b border-line bg-paper/70 px-4 py-2.5 font-mono text-[10.5px] uppercase tracking-wider text-faint md:grid">
                <span>#</span>
                <span>Repository</span>
                <span>Truth score</span>
                <span className="text-right">Supported</span>
                <span className="text-right">Contra.</span>
                <span className="text-right">Critical</span>
                <span className="text-right">Coverage</span>
                <span className="text-right">Files</span>
              </div>
              {reports.map((r, i) => (
                <Link prefetch={false}
                  key={r.slug}
                  href={`/r/${r.slug}/`}
                  className="grid grid-cols-2 items-center gap-x-3 gap-y-2 border-b border-line px-4 py-4 transition-colors last:border-b-0 hover:bg-paper/70 md:grid-cols-[2.5rem_1.3fr_9rem_5.5rem_5.5rem_5.5rem_6rem_5rem]"
                >
                  <span className="font-display text-2xl text-faint">{String(i + 1).padStart(2, "0")}</span>
                  <span className="col-span-1 min-w-0">
                    <span className="block truncate text-[16px] font-medium lowercase">{r.name}</span>
                    <span className="mt-0.5 block font-mono text-[11px] text-faint">
                      {compactTokens(r.request.prompt_tokens ?? r.corpus.est_input_tokens)} tokens · {fmtDuration(r.request.duration_ms)} · {fmtDate(r.generated_at)}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="h-1.5 w-14 overflow-hidden rounded-sm bg-line/70">
                      <span
                        className="block h-1.5 rounded-sm"
                        style={{ width: `${(r.truth_score ?? 0) * 100}%`, background: (r.truth_score ?? 0) >= 0.85 ? "var(--color-good)" : (r.truth_score ?? 0) >= 0.7 ? "var(--color-warn)" : "var(--color-bad)" }}
                      />
                    </span>
                    <span className="font-mono text-[15px] font-semibold tabular-nums">{pct(r.truth_score)}</span>
                  </span>
                  <span className="hidden text-right font-mono text-sm tabular-nums text-muted md:block">{fmtInt(r.counts.supported)}</span>
                  <span className="hidden text-right font-mono text-sm tabular-nums text-bad md:block">{fmtInt(r.counts.contradicted)}</span>
                  <span className="hidden text-right font-mono text-sm tabular-nums md:block">
                    {r.counts.contradicted_critical > 0 ? <span className="rounded-sm bg-bad px-1.5 py-0.5 text-[11px] text-paper">{r.counts.contradicted_critical}</span> : <span className="text-faint">0</span>}
                  </span>
                  <span className="hidden text-right font-mono text-sm tabular-nums text-muted md:block">{pct(r.coverage, 0)}</span>
                  <span className="hidden text-right font-mono text-sm tabular-nums text-muted md:block">{fmtInt(r.corpus.files_included)}</span>
                  <span className="col-span-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-muted md:hidden">
                    <span>{fmtInt(r.counts.supported)} supported</span>
                    <span className="text-bad">{fmtInt(r.counts.contradicted)} contradicted ({r.counts.contradicted_critical} critical)</span>
                    <span>{pct(r.coverage, 0)} coverage</span>
                  </span>
                </Link>
              ))}
            </div>
          )}
          <p className="mt-3 font-mono text-[11px] text-faint">
            Ranked by Truth Score. Snapshot hashes, request usage and every grounded claim are published in each audit and
            in the repository&rsquo;s <code>out/</code> folder. One scan (Flask) was{" "}
            <Link prefetch={false} href="/method/#held-back" className="underline decoration-line2 underline-offset-2 hover:text-ink">
              held back after review
            </Link>{" "}
            because both of its major findings were false positives; its ledger is in <code>held-back/flask/</code>.
          </p>
        </div>
      </section>

      {/* The question RAG can't answer */}
      <section className="border-b border-line">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <div className="max-w-3xl">
            <div className="eyebrow">Why this needs 4M tokens</div>
            <h2 className="display mt-2 text-4xl sm:text-5xl">The question you cannot retrieve your way to</h2>
            <p className="mt-4 text-[16px] leading-relaxed text-muted">
              Ask a search engine &ldquo;what does this repo do?&rdquo; and it returns the passages that look like the
              question. Ask &ldquo;which of these promises are false?&rdquo; and there is nothing to look up. A false
              promise is falsified by the code that <em className="text-ink">disagrees</em> with it, which is, by
              construction, the text least similar to it.
            </p>
          </div>
          <div className="mt-8 grid gap-px overflow-hidden rounded-sm border border-line2 bg-line md:grid-cols-3">
            {[
              {
                n: "01",
                title: "Absence",
                body: "Which documented flags, keys, environment variables or endpoints do not exist anywhere? A retriever can only return things that exist.",
              },
              {
                n: "02",
                title: "Contradiction",
                body: "The default timeout in the docs says 30. The constant in another module says 60. Similarity search ranks the constant low because it shares no words with the sentence.",
              },
              {
                n: "03",
                title: "Breadth",
                body: "A score needs a denominator. With the whole repository in view, Attest extracts concrete claims across the docs into one ledger instead of grading a handful of retrieved passages. Extraction is model-limited, not a sentence-by-sentence census.",
              },
            ].map((c) => (
              <div key={c.n} className="bg-panel p-6">
                <div className="font-display text-4xl text-bad">{c.n}</div>
                <h3 className="mt-3 text-lg font-medium tracking-tight">{c.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{c.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-2 rounded-sm border border-ink bg-ink px-5 py-4 font-mono text-[12.5px] text-paper">
            <span><span className="text-[#b9b09d]">Truth Score</span> = supported ÷ (supported + contradicted)</span>
            <span><span className="text-[#b9b09d]">Coverage</span> = decided ÷ all grounded claims</span>
            <span className="text-[#b9b09d]">unverifiable claims are shown, never counted as false</span>
          </div>
        </div>
      </section>

      {/* Top findings */}
      {ledger && findings.length > 0 && (
        <section className="border-b border-line">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="eyebrow">Receipts · {ledger.name}</div>
                <h2 className="display mt-2 text-4xl sm:text-5xl">Documentation says one thing. The code says another.</h2>
              </div>
              <Link prefetch={false} href={`/r/${ledger.slug}/`} className="rounded-sm border border-ink px-4 py-2 font-mono text-xs hover:bg-ink hover:text-paper">
                All {fmtInt(ledger.score.counts.contradicted)} contradicted claims →
              </Link>
            </div>
            <div className="mt-8 grid gap-5 lg:grid-cols-3">
              {findings.map((c) => {
                const ev = c.evidence[0];
                return (
                  <Link prefetch={false}
                    key={c.id}
                    href={`/r/${ledger.slug}/#ledger`}
                    className="panel-shadow group flex min-w-0 flex-col rounded-sm border border-line2 bg-panel transition-transform hover:-translate-y-0.5"
                  >
                    <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                      <span className="stamp rounded-sm bg-bad px-1.5 py-0.5 text-paper">{c.severity}</span>
                      <span className="font-mono text-[11px] text-faint">{c.class}</span>
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <div className="eyebrow break-all text-[10px]">Documentation · {c.doc_path}:{c.doc_line_start}</div>
                      <p className="mt-1.5 font-mono text-[12.5px] leading-relaxed text-ink">&ldquo;{c.claim_quote}&rdquo;</p>
                      <div className="my-4 flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-wider text-faint">
                        <span className="h-px flex-1 bg-line" />
                        vs code
                        <span className="h-px flex-1 bg-line" />
                      </div>
                      <div className="eyebrow break-all text-[10px] text-bad">{ev.path}:{ev.line_start}</div>
                      <pre className="mt-1.5 overflow-hidden rounded-sm bg-ink p-2.5 font-mono text-[11.5px] leading-relaxed text-[#efe9da] whitespace-pre-wrap break-words">{ev.quote}</pre>
                      <p className="mt-3 line-clamp-3 text-[13px] leading-relaxed text-muted">{c.rationale || c.review_note}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Ablation teaser */}
      {featured?.ablation && (
        <section className="border-b border-line bg-panel/50">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.05fr] lg:items-center">
            <div>
              <div className="eyebrow">The ablation</div>
              <h2 className="display mt-2 text-4xl sm:text-5xl">Same model. Same claims. Top search results instead of the whole repo.</h2>
              <p className="mt-4 text-[15px] leading-relaxed text-muted">
                To test whether the context is load-bearing, Attest gives the same model the claims for free and the best
                BM25 search results for each one (top {featured.ablation ? "8" : ""} code chunks, docs and tests excluded
                from the index), then compares verdicts against the full-context ledger. Because tests are excluded, the
                combined recall is a lower bound on retrieval: click&rsquo;s only contradiction is pinned by a test.
              </p>
              <Link prefetch={false} href={`/r/${featured.slug}/#ablation`} className="mt-5 inline-block rounded-sm border border-ink px-4 py-2 font-mono text-xs hover:bg-ink hover:text-paper">
                See the {featured.name} ablation →
              </Link>
            </div>
            <div className="panel-shadow rounded-sm border border-line2 bg-panel p-6">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <div className="eyebrow text-[10px]">Full context · 1 request</div>
                  <div className="mt-1 font-display text-5xl leading-none text-good sm:text-6xl">100%</div>
                  <div className="mt-2 font-mono text-[11.5px] text-muted">
                    {featured.ablation.sampled_contradicted} of {featured.ablation.sampled_contradicted} contradictions found
                  </div>
                </div>
                <div>
                  <div className="eyebrow text-[10px]">BM25 retrieval · top 8</div>
                  <div className="mt-1 font-display text-5xl leading-none text-bad sm:text-6xl">{pct(featured.ablation.contradiction_recall, 0)}</div>
                  <div className="mt-2 font-mono text-[11.5px] text-muted">
                    {featured.ablation.contradictions_found_by_baseline} of {featured.ablation.sampled_contradicted} found · called {featured.ablation.contradictions_called_supported} &ldquo;supported&rdquo;
                  </div>
                </div>
              </div>
              <div className="mt-5 space-y-2">
                <div className="h-2.5 w-full rounded-sm bg-line/60"><div className="h-2.5 rounded-sm bg-good" style={{ width: "100%" }} /></div>
                <div className="h-2.5 w-full rounded-sm bg-line/60">
                  <div className="h-2.5 rounded-sm bg-bad" style={{ width: `${Math.max(2, (featured.ablation.contradiction_recall ?? 0) * 100)}%` }} />
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* How it works */}
      <section className="border-b border-line">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <div className="eyebrow">How it works</div>
          <h2 className="display mt-2 text-4xl sm:text-5xl">Four steps, one request</h2>
          <div className="mt-8 grid gap-px overflow-hidden rounded-sm border border-line2 bg-line md:grid-cols-4">
            {[
              { n: "1", t: "Ingest", b: "Walk the repository. Classify every text file as doc, source, config, test or other. Estimate tokens." },
              { n: "2", t: "One request", b: "Pack every file, deterministically, into one prompt. Send it to SubQ Savant with a strict JSON schema for the ledger." },
              { n: "3", t: "Ground", b: "Re-check every doc quote and every code quote against the actual file, whitespace-normalized, and compute the line spans. Quotes that do not exist are discarded and the verdict is downgraded." },
              { n: "4", t: "Score", b: "Publish the ledger, the Truth Score, the coverage, and the ablation against a retrieval baseline." },
            ].map((s) => (
              <div key={s.n} className="bg-panel p-5">
                <div className="font-mono text-xs text-bad">STEP {s.n}</div>
                <h3 className="mt-2 text-lg font-medium tracking-tight">{s.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.b}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="min-w-0 overflow-hidden rounded-sm border border-ink">
              <div className="flex items-center justify-between border-b border-ink bg-ink px-4 py-2 font-mono text-[11px] text-[#b9b09d]">
                <span>attest scan ./your-repo</span>
                <span>terminal</span>
              </div>
              <pre className="overflow-x-auto bg-[#13120d] p-4 font-mono text-[12.5px] leading-relaxed text-[#e9e3d3]">
{ledger
  ? `[ingest] ${fmtInt(ledger.corpus.files_total)} files, ${fmtInt(ledger.corpus.lines_included)} lines, ~${fmtInt(ledger.corpus.est_input_tokens)} tokens
[pack]   ${fmtInt(ledger.corpus.files_included)}/${fmtInt(ledger.corpus.files_total)} files included, 1 request
[savant] model=${ledger.model} effort=${ledger.effort}
[ground] ${fmtInt(ledger.grounding.input)} claims returned, ${fmtInt(ledger.grounding.kept)} kept after quote checks
[verify] deterministic links: ${fmtInt(ledger.deterministic.brokenLinks)} broken relative links found
[score]  Truth Score ${pct(ledger.score.truth_score)} · coverage ${pct(ledger.score.coverage)} · 1 request`
  : `[ingest] walk, classify, estimate tokens
[pack]   docs, config, source, tests -> one request
[savant] model=subq-savant-1.4
[ground] every quote re-checked against the file
[verify] broken relative links checked deterministically
[score]  Truth Score = supported / (supported + contradicted)`}
              </pre>
            </div>
            <div className="min-w-0 rounded-sm border border-line bg-panel p-5">
              <div className="eyebrow">Run it on your repo</div>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Clone the repo, set <code className="font-mono text-ink">SUBQ_API_KEY</code>, and run one command. A scan
                of a 2M-token repository is one request and takes minutes, not hours. Output is a JSON ledger plus a
                markdown summary.
              </p>
              <pre className="mt-3 overflow-x-auto rounded-sm border border-line bg-paper p-3 font-mono text-[12px] leading-relaxed text-ink">
{`git clone https://github.com/topmember-build/attest
cd attest && npm install
export SUBQ_API_KEY=sk-...
node src/cli.mjs scan /path/to/repo --effort high --max-tokens 200000
node src/cli.mjs baseline out/<slug>`}
              </pre>
              <div className="mt-3 font-mono text-[11px] text-faint">
                Requirements: Node 20+. No vector database. No embedding model. No chunker.
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function Stat({ value, label, accent = false }: { value: string; label: string; accent?: boolean }) {
  return (
    <div className="px-1 py-7 sm:px-3">
      <div className={`font-display text-5xl leading-none sm:text-6xl ${accent ? "text-[#f0d69b]" : "text-paper"}`}>{value}</div>
      <div className="mt-2 font-mono text-[11px] leading-snug text-[#b9b09d]">{label}</div>
    </div>
  );
}
