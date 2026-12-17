"use client";

import { useMemo, useRef, useState } from "react";
import type { Claim, Verdict } from "@/lib/types";

type Filter = "all" | Verdict;

const VERDICT_META: Record<Verdict, { label: string; glyph: string; text: string; chip: string }> = {
  contradicted: { label: "Contradicted", glyph: "×", text: "text-bad", chip: "bg-bad text-paper" },
  supported: { label: "Supported", glyph: "✓", text: "text-good", chip: "bg-good-bg text-good" },
  unverifiable: { label: "Unverifiable", glyph: "?", text: "text-warn", chip: "bg-warn-bg text-warn" },
};

const SEV_CHIP: Record<string, string> = {
  critical: "bg-bad text-paper",
  major: "bg-bad-bg text-bad",
  minor: "border border-line2 text-muted",
};

const SEV_TEXT: Record<string, string> = {
  critical: "text-bad font-semibold",
  major: "text-bad",
  minor: "text-muted",
};

function glyphStyle(c: Claim): string {
  if (c.verdict === "contradicted") return "border-bad bg-bad text-paper";
  if (c.verdict === "supported") return "border-good/50 bg-good-bg text-good";
  return "border-warn/40 bg-warn-bg text-warn";
}

function lineRange(start: number, end: number): string {
  return start === end ? `${start}` : `${start}–${end}`;
}

export function LedgerExplorer({ claims, name }: { claims: Claim[]; name: string }) {
  const [verdict, setVerdict] = useState<Filter>("all");
  const [severity, setSeverity] = useState<string>("all");
  const [cls, setCls] = useState<string>("all");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(120);
  const detailRef = useRef<HTMLDivElement>(null);

  const counts = useMemo(() => {
    const c = { all: claims.length, contradicted: 0, supported: 0, unverifiable: 0 };
    for (const x of claims) c[x.verdict]++;
    return c;
  }, [claims]);

  const classes = useMemo(() => Array.from(new Set(claims.map((c) => c.class))).sort(), [claims]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return claims.filter((c) => {
      if (verdict !== "all" && c.verdict !== verdict) return false;
      if (severity !== "all" && c.severity !== severity) return false;
      if (cls !== "all" && c.class !== cls) return false;
      if (!needle) return true;
      const hay = `${c.claim} ${c.claim_quote} ${c.doc_path} ${c.rationale} ${c.review_note ?? ""} ${c.evidence.map((e) => `${e.path} ${e.quote}`).join(" ")}`.toLowerCase();
      return hay.includes(needle);
    });
  }, [claims, verdict, severity, cls, q]);

  const defaultClaim = useMemo(
    () =>
      claims.find((c) => c.verdict === "contradicted" && c.severity === "critical") ??
      claims.find((c) => c.verdict === "contradicted") ??
      claims[0],
    [claims]
  );
  const [selectedId, setSelectedId] = useState<string | null>(defaultClaim?.id ?? null);
  const selected = useMemo(
    () => claims.find((c) => c.id === selectedId) ?? filtered[0] ?? defaultClaim ?? null,
    [claims, selectedId, filtered, defaultClaim]
  );

  const select = (c: Claim) => {
    setSelectedId(c.id);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  };

  const resetLimit = () => setLimit(120);

  return (
    <section id="ledger">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="eyebrow">The ledger</div>
          <h2 className="display mt-1 text-4xl sm:text-5xl">Every extracted claim, one row each</h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-muted">
          Click a claim to see the documentation quote beside the code that confirms or contradicts it. Every quote is
          re-checked against the file before it is scored.
        </p>
      </div>

      <div className="panel-shadow overflow-hidden rounded-sm border border-line2 bg-panel">
        {/* filter bar */}
        <div className="flex flex-col gap-3 border-b border-line p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1 rounded-sm border border-line bg-paper p-1">
              {(["all", "contradicted", "supported", "unverifiable"] as Filter[]).map((f) => {
                const active = verdict === f;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => { setVerdict(f); resetLimit(); }}
                    className={`rounded-sm px-2.5 py-1.5 font-mono text-[11.5px] transition-colors ${
                      active ? (f === "contradicted" ? "bg-bad text-paper" : f === "supported" ? "bg-good text-paper" : f === "unverifiable" ? "bg-warn text-paper" : "bg-ink text-paper") : "text-muted hover:bg-panel hover:text-ink"
                    }`}
                  >
                    {f === "all" ? "All" : VERDICT_META[f].label} <span className="opacity-70">{counts[f]}</span>
                  </button>
                );
              })}
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <select
                aria-label="Severity"
                value={severity}
                onChange={(e) => { setSeverity(e.target.value); resetLimit(); }}
                className="h-9 rounded-sm border border-line bg-paper px-2 font-mono text-[11.5px] text-ink outline-none focus:border-ink"
              >
                <option value="all">Any severity</option>
                <option value="critical">Critical</option>
                <option value="major">Major</option>
                <option value="minor">Minor</option>
              </select>
              <select
                aria-label="Class"
                value={cls}
                onChange={(e) => { setCls(e.target.value); resetLimit(); }}
                className="h-9 rounded-sm border border-line bg-paper px-2 font-mono text-[11.5px] text-ink outline-none focus:border-ink"
              >
                <option value="all">Any class</option>
                {classes.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                type="search"
                value={q}
                onChange={(e) => { setQ(e.target.value); resetLimit(); }}
                placeholder="Search claims, files, code…"
                className="h-9 w-full min-w-0 rounded-sm border border-line bg-paper px-3 text-sm text-ink outline-none placeholder:text-faint focus:border-ink sm:w-56"
              />
            </div>
          </div>
          <div className="font-mono text-[11px] text-faint">
            Showing {Math.min(limit, filtered.length).toLocaleString()} of {filtered.length.toLocaleString()} claims
            {filtered.length !== claims.length ? ` (filtered from ${claims.length.toLocaleString()})` : ""}
          </div>
        </div>

        <div className="grid lg:grid-cols-12">
          {/* list */}
          <div className="max-h-none overflow-y-auto border-line lg:col-span-6 lg:max-h-[760px] lg:border-r">
            {filtered.length === 0 && (
              <div className="p-10 text-center text-sm text-muted">No claims match these filters.</div>
            )}
            {filtered.slice(0, limit).map((c) => {
              const active = selected?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => select(c)}
                  className={`flex w-full items-start gap-3 border-b border-line px-3 py-3 text-left transition-colors sm:px-4 ${
                    active ? "bg-ink/[0.045] shadow-[inset_3px_0_0_var(--color-ink)]" : "hover:bg-paper/70"
                  }`}
                >
                  <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-sm border font-mono text-[11px] font-bold ${glyphStyle(c)}`}>
                    {VERDICT_META[c.verdict].glyph}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] leading-snug text-ink">{c.claim}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[11px] text-faint">
                      <span className="break-all">{c.doc_path}:{c.doc_line_start}</span>
                      <span>·</span>
                      <span>{c.class}</span>
                      {c.verdict === "contradicted" && <><span>·</span><span className={SEV_TEXT[c.severity]}>{c.severity}</span></>}
                      {c.source === "mechanical" && <><span>·</span><span>deterministic</span></>}
                    </span>
                  </span>
                  {c.verdict === "contradicted" && (
                    <span className={`stamp mt-0.5 shrink-0 rounded-sm px-1.5 py-0.5 ${SEV_CHIP[c.severity] ?? SEV_CHIP.minor}`}>{c.severity}</span>
                  )}
                </button>
              );
            })}
            {filtered.length > limit && (
              <div className="p-4 text-center">
                <button
                  type="button"
                  onClick={() => setLimit((l) => l + 200)}
                  className="rounded-sm border border-ink px-4 py-2 font-mono text-xs hover:bg-ink hover:text-paper"
                >
                  Show 200 more ({(filtered.length - limit).toLocaleString()} left)
                </button>
              </div>
            )}
          </div>

          {/* detail */}
          <div className="order-first border-b border-line bg-panel lg:order-none lg:col-span-6 lg:max-h-[760px] lg:overflow-y-auto lg:border-b-0" ref={detailRef}>
            {selected ? <ClaimDetail c={selected} name={name} /> : <div className="p-8 text-sm text-muted">Nothing selected.</div>}
          </div>
        </div>
      </div>
    </section>
  );
}

function ClaimDetail({ c, name }: { c: Claim; name: string }) {
  const meta = VERDICT_META[c.verdict];
  const evLabel = c.verdict === "contradicted" ? "The code says otherwise" : c.verdict === "supported" ? "The code confirms it" : "Evidence";
  return (
    <article className="p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <span className={`stamp rounded-sm px-2 py-1 ${meta.chip}`}>{meta.label}</span>
          <span className={`stamp rounded-sm px-2 py-1 ${SEV_CHIP[c.severity] ?? SEV_CHIP.minor}`}>{c.severity}</span>
        </div>
        <span className="font-mono text-[11px] text-faint">
          {c.id} · {c.confidence} confidence{c.source === "mechanical" ? " · deterministic check" : ""}
        </span>
      </div>

      <h3 className="mt-4 text-[19px] font-medium leading-snug tracking-tight text-ink">{c.claim}</h3>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-muted">
        <span className="rounded-sm border border-line px-1.5 py-0.5">{c.class}</span>
        <span className="break-all">{c.doc_path}:{lineRange(c.doc_line_start, c.doc_line_end)}</span>
        <span>in {name}</span>
      </div>

      <div className="mt-5">
        <div className="eyebrow mb-1.5">Documentation says</div>
        <blockquote className="rounded-sm border border-line border-l-[3px] border-l-line2 bg-paper/70 p-3 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap text-ink">
          {c.claim_quote}
        </blockquote>
        <div className="mt-1.5 font-mono text-[11px] text-faint">
          {c.doc_path}, line{lineRange(c.doc_line_start, c.doc_line_end).includes("–") ? "s" : ""} {lineRange(c.doc_line_start, c.doc_line_end)}
          {c.quote_match === "loose" ? " · matched after whitespace and emphasis normalization" : " · verbatim, whitespace-normalized match"}
        </div>
      </div>

      <div className="mt-5">
        <div className="eyebrow mb-1.5">{evLabel}</div>
        {c.verdict === "unverifiable" ? (
          <div className="rounded-sm border border-warn/30 bg-warn-bg/60 p-3 text-sm leading-relaxed text-warn">
            Not counted in the Truth Score.{" "}
            {c.downgraded
              ? "The model returned a verdict, but no verbatim evidence quote survived grounding, so it was downgraded to unverifiable."
              : c.review_outcome === "reclassified_unverifiable"
                ? "Reclassified from the model's contradicted verdict on review; see the review note below."
                : "The repository contains no code, config or test evidence either way."}
          </div>
        ) : c.evidence.length === 0 ? (
          <div className="rounded-sm border border-line bg-paper/70 p-3 text-sm text-muted">
            {c.verifier === "broken-link"
              ? `Deterministic check: the relative link target "${c.link_target}" resolves to "${c.link_resolved}", which is not present in the corpus. No quote is needed for an exact check.`
              : "Deterministic finding."}
          </div>
        ) : (
          <div className="space-y-3">
            {c.evidence.map((e, i) => (
              <div key={i}>
                <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 font-mono text-[11px]">
                  <span className="break-all text-ink">{e.path}</span>
                  <span className="text-faint">line{e.line_start === e.line_end ? "" : "s"} {lineRange(e.line_start, e.line_end)}</span>
                </div>
                <pre className="overflow-x-auto rounded-sm border border-line bg-ink p-3 font-mono text-[12px] leading-relaxed text-[#efe9da] whitespace-pre-wrap break-words">
                  {e.quote}
                </pre>
              </div>
            ))}
          </div>
        )}
      </div>

      {c.review_note && (
        <div className="mt-5 rounded-sm border border-line border-l-[3px] border-l-good bg-good-bg/40 p-3">
          <div className="eyebrow mb-1.5">Review note</div>
          <p className="text-sm leading-relaxed text-ink/90">{c.review_note}</p>
        </div>
      )}

      {c.rationale && (
        <div className="mt-5">
          <div className="eyebrow mb-1.5">{c.review_note ? "Model rationale (original)" : "Why"}</div>
          <p className="text-sm leading-relaxed text-muted">{c.rationale}</p>
        </div>
      )}

      {c.rejected_evidence && c.rejected_evidence.length > 0 && (
        <div className="mt-4 border-t border-dashed border-line pt-3 font-mono text-[11px] text-faint">
          Grounding rejected {c.rejected_evidence.length} evidence item{c.rejected_evidence.length === 1 ? "" : "s"}:{" "}
          {c.rejected_evidence.map((r, i) => `${r.path} (${r.reason})`).join(", ")}
        </div>
      )}
    </article>
  );
}
