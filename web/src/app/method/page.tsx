import Link from "next/link";
import type { Metadata } from "next";
import { listReports } from "@/lib/data";
import { fmtInt, pct } from "@/lib/format";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Method and evidence | Attest",
  description:
    "How Attest turns a repository into a Truth Score: what counts as a claim, the evidence rule, deterministic checks, scoring, and the retrieval ablation.",
};

export default function MethodPage() {
  const reports = listReports();
  const withAblation = reports.filter((r) => r.hasAblation && r.ablation);
  const totalSample = withAblation.reduce((s, r) => s + (r.ablation?.sample ?? 0), 0);
  const totalContra = withAblation.reduce((s, r) => s + (r.ablation?.sampled_contradicted ?? 0), 0);
  const totalFound = withAblation.reduce((s, r) => s + (r.ablation?.contradictions_found_by_baseline ?? 0), 0);

  return (
    <div>
      <section className="border-b border-line">
        <div className="mx-auto max-w-4xl px-5 pt-14 pb-12 sm:px-8">
          <div className="eyebrow">Method</div>
          <h1 className="display mt-3 text-5xl sm:text-7xl">
            Rules, evidence, and what would make a finding <span className="italic text-bad">wrong</span>.
          </h1>
          <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-muted">
            A truth score is only worth as much as the checking behind it. This page states exactly what Attest counts
            as a claim, how a verdict is reached, what is machine-verified, how the number is computed, and what the
            method cannot see.
          </p>
          <div className="mt-6 flex flex-wrap gap-2 font-mono text-[11px] text-muted">
            <span className="rounded-sm border border-line bg-panel px-2 py-1">model: {SITE.name === "Attest" ? "subq-savant-1.4" : ""} · reasoning always on</span>
            <span className="rounded-sm border border-line bg-panel px-2 py-1">4,000,000-token shared context</span>
            <span className="rounded-sm border border-line bg-panel px-2 py-1">one request per repository</span>
            <span className="rounded-sm border border-line bg-panel px-2 py-1">no retrieval at scan time</span>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-4xl gap-14 px-5 py-14 sm:px-8">
        <Section n="01" title="What counts as a claim">
          <p>
            Attest extracts claims only from documentation files: READMEs, everything under <Code>docs/</Code> or{" "}
            <Code>doc/</Code>, markdown, reStructuredText and text documentation in the repository. In the prompt these
            files carry <Code>kind=&quot;doc&quot;</Code>; source, config, test and other files are the evidence a claim is
            checked against.
          </p>
          <p>A claim is a concrete, checkable statement about the software itself:</p>
          <div className="mt-4 grid gap-px overflow-hidden rounded-sm border border-line bg-line sm:grid-cols-2">
            {[
              ["behavior", "what the software does at runtime"],
              ["api", "functions, classes, methods, parameters, return types, exceptions"],
              ["cli", "commands, subcommands, flags, arguments"],
              ["config", "settings, options, environment variables, and their defaults"],
              ["quant", "numbers, limits, versions, ports, timeouts, sizes, counts"],
              ["meta", "file paths, links, repository layout, packaging, platform requirements"],
            ].map(([k, v]) => (
              <div key={k} className="bg-panel px-4 py-3">
                <div className="font-mono text-[12px] text-ink">{k}</div>
                <div className="mt-1 text-sm leading-relaxed text-muted">{v}</div>
              </div>
            ))}
          </div>
          <p className="mt-4">
            Not extracted: marketing adjectives, opinions, vision and roadmap statements, credits, links to external
            resources, historical changelog notes, and statements about third-party software the repository does not
            implement. Compound sentences are split into one claim per entry.
          </p>
          <p className="mt-4">
            <strong className="text-ink">Extraction is model-limited, not a census.</strong> The prompt asks for broad
            coverage of the doc files, but the model returns a subset of concrete claims. In the celery scan, 92 claims
            came from 31 of 257 doc files (30 of 216 excluding changelogs and history). Truth Score and coverage are
            computed over the extracted ledger, not over every sentence in the documentation.
          </p>
        </Section>

        <Section n="02" title="Three verdicts, one of which does not count">
          <div className="grid gap-4 sm:grid-cols-3">
            <VerdictCard tone="good" label="Supported" def="Code, config or tests in the repository show the claim holds." count="Counts in the Truth Score numerator and denominator." />
            <VerdictCard tone="bad" label="Contradicted" def="Code, config or tests show the claim is wrong: a different default, different behavior, a missing flag, key, endpoint or symbol, a different limit, or a promised feature that is absent." count="Counts in the denominator only. Weighted by severity for the secondary score." />
            <VerdictCard tone="warn" label="Unverifiable" def="The claim is concrete and checkable in principle, but the repository contains no evidence either way. It is also the verdict forced when the model's evidence does not survive grounding, or when review finds a claimed contradiction is not a real disagreement at the snapshot." count="Shown in the ledger. Never counted as false, excluded from the Truth Score." />
          </div>
          <p className="mt-4">
            Absence is treated as evidence when the documentation names something specific (a flag, key, environment
            variable, function, class, endpoint, command or path) that appears nowhere in source, config or tests. In
            that case the claim is contradicted and the evidence points to the code that would have implemented it, such
            as the options registry.
          </p>
        </Section>

        <Section n="03" title="The evidence rule">
          <p>
            The model is instructed to back every supported or contradicted verdict with verbatim quotes and exact file
            paths. The server then does not take its word for anything:
          </p>
          <ol className="mt-4 space-y-3">
            {[
              "The documentation quote must be found in the named doc file, and the line span is computed from the file itself, not from the model.",
              "Each evidence quote must be found in the named source, config or test file. Evidence drawn from a documentation file is rejected: docs are claims, not evidence.",
              "Matching is exact after whitespace normalization. A loose fallback folds case, markdown emphasis and smart punctuation; the ledger records which matcher was used.",
              "Quotes that are not found are discarded. A supported or contradicted verdict with no surviving evidence is downgraded to unverifiable, and the ledger keeps the original verdict and the rejected items.",
              "Duplicate claims (same doc file and normalized quote) are dropped. Claims whose doc path is not a documentation file are dropped.",
            ].map((t, i) => (
              <li key={i} className="flex gap-4 rounded-sm border border-line bg-panel p-4">
                <span className="font-display text-3xl leading-none text-bad">{i + 1}</span>
                <span className="text-[15px] leading-relaxed text-ink/90">{t}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4">
            Grounding guarantees that a citation exists in the code at the stated lines. It does not by itself guarantee
            that a contradiction is material, which is why every extracted claim is public and clickable, and why the contradicted
            claims were reviewed against their documentation context and code before publication. One celery claim (a
            version-scoped Django sentence) did not survive that review and was reclassified as unverifiable; its original
            verdict and the review note stay in the ledger.
          </p>
        </Section>

        <Section n="04" title="Deterministic checks that override the model">
          <p>
            Some claims can be checked exactly, without a model. Those checks run on the corpus and are merged into the
            ledger as <Code>source: &quot;mechanical&quot;</Code>:
          </p>
          <div className="mt-4 rounded-sm border border-line bg-panel p-4">
            <div className="font-mono text-[12.5px] text-ink">broken-link</div>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Every relative markdown link in documentation (outside fenced code blocks) is resolved against the file
              list of the repository. A target that is not a file or directory in the corpus is a contradicted meta
              claim, exact and requiring no quote. Absolute, external and anchor-only links are ignored.
            </p>
          </div>
          <p className="mt-4">
            Deterministic findings are labelled in the ledger so a reader can tell an exact check from a model judgment.
          </p>
        </Section>

        <Section n="05" title="Scoring">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-sm border border-ink bg-ink p-5 font-mono text-[13px] leading-relaxed text-paper">
              <div className="text-[#b9b09d]">primary</div>
              <div className="mt-1 text-lg">Truth Score = supported ÷ (supported + contradicted)</div>
              <div className="mt-4 text-[#b9b09d]">secondary</div>
              <div className="mt-1">weighted = Σw(supported) ÷ Σw(decided), w = critical 3, major 2, minor 1</div>
              <div className="mt-4 text-[#b9b09d]">coverage</div>
              <div className="mt-1">decided ÷ all grounded claims</div>
            </div>
            <div className="space-y-3 text-[15px] leading-relaxed text-muted">
              <p>
                The Truth Score answers: among the concrete claims Attest extracted and decided, how many hold up?
                Unverifiable claims leave the score and are reported as coverage so a high score on a tiny sample cannot
                hide. If unverifiable claims were counted as unsupported instead, the four scores would be celery 89.1%,
                scrapy 95.2%, requests 93.9% and click 99.4%.
              </p>
              <p>
                Severity comes from the model under explicit rules: <strong className="text-ink">critical</strong> for a
                wrong API name or signature, CLI command or flag, config key or default, security or data-loss claim, or a
                feature that does not exist; <strong className="text-ink">major</strong> for wrong behavior or a wrong
                limit; <strong className="text-ink">minor</strong> for a stale detail.
              </p>
            </div>
          </div>
        </Section>

        <Section n="06" title="The ablation: why the whole repo, not the top results">
          <p>
            A repo-wide claim ledger looks like a retrieval task until you try it on contradictions. Attest tests the
            point on each scanned repository with a baseline that gets a generous head start:
          </p>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-muted">
            <li>The baseline starts from the <em className="text-ink">same claims, verbatim</em>, extracted by the full-context run. It never has to find the claims.</li>
            <li>
              It receives the top <Code>k = 8</Code> code chunks for each claim from a BM25 index over 60-line chunks of
              source, config and other non-doc files. Documentation and tests are excluded from the index. That is roughly
              480 lines of code per claim versus millions of tokens in the full-context request.
            </li>
            <li>It uses the same model and the same verdict schema, and its evidence quotes are grounded the same way. Reasoning effort matches the scan except on <Code>requests</Code>, where the scan ran at <Code>low</Code> and the baseline at <Code>high</Code>; that gives the baseline the advantage.</li>
            <li>The sample is fixed and seeded: every contradicted claim up to half the sample, filled with random supported claims.</li>
          </ul>
          <p className="mt-4">
            <strong className="text-ink">Contradiction recall</strong> is the share of full-context contradicted claims
            that the retrieval baseline also calls contradicted. The interesting part is not only that it misses them,
            but what it says instead: usually &ldquo;supported&rdquo; or &ldquo;unverifiable&rdquo;. The contradicting
            code often shares little vocabulary with the documentation sentence, so similarity search ranks it low.
          </p>
          <p>
            <strong className="text-ink">The index excludes tests, so this is a lower bound.</strong> Tests often pin the
            behavior. Click&rsquo;s only contradiction is established by <Code>tests/test_options.py</Code>, which the
            baseline never saw. Celery (3 of 8) and requests (2 of 3) are the cleanest single-repo comparisons because the
            decisive code sits in source or config.
          </p>

          {withAblation.length > 0 && (
            <div className="panel-shadow mt-6 overflow-hidden rounded-sm border border-line2 bg-panel">
              <div className="grid grid-cols-[1.2fr_4.5rem_4.5rem_6rem_5rem] gap-2 border-b border-line bg-paper/70 px-4 py-2.5 font-mono text-[10.5px] uppercase tracking-wider text-faint sm:grid-cols-[1.6fr_5rem_5rem_7rem_5.5rem_5.5rem]">
                <span>Repository</span>
                <span className="text-right">Sample</span>
                <span className="text-right">Contra.</span>
                <span className="text-right">Retrieval found</span>
                <span className="text-right">Recall</span>
                <span className="hidden text-right sm:block">Support agree</span>
              </div>
              {withAblation.map((r) => (
                <Link prefetch={false} key={r.slug} href={`/r/${r.slug}/#ablation`} className="grid grid-cols-[1.2fr_4.5rem_4.5rem_6rem_5rem] items-center gap-2 border-b border-line px-4 py-3 font-mono text-[12.5px] last:border-b-0 hover:bg-paper/70 sm:grid-cols-[1.6fr_5rem_5rem_7rem_5.5rem_5.5rem]">
                  <span className="truncate text-[14px] lowercase text-ink">{r.name}</span>
                  <span className="text-right tabular-nums text-muted">{r.ablation?.sample}</span>
                  <span className="text-right tabular-nums text-muted">{r.ablation?.sampled_contradicted}</span>
                  <span className="text-right tabular-nums text-bad">{r.ablation?.contradictions_found_by_baseline} / {r.ablation?.sampled_contradicted}</span>
                  <span className="text-right font-semibold tabular-nums text-bad">{pct(r.ablation?.contradiction_recall, 0)}</span>
                  <span className="hidden text-right tabular-nums text-good sm:block">{pct(r.ablation?.supported_agreement, 0)}</span>
                </Link>
              ))}
              <div className="bg-ink px-4 py-3 font-mono text-[12px] text-paper">
                Total: retrieval found {fmtInt(totalFound)} of {fmtInt(totalContra)} contradictions across {fmtInt(totalSample)} sampled claims ({pct(totalContra ? totalFound / totalContra : null, 0)}), with the claims handed to it.
              </div>
            </div>
          )}
        </Section>

        <Section n="07" title="Limits: what this method cannot see">
          <ul className="space-y-3 text-[15px] leading-relaxed text-muted">
            <li><strong className="text-ink">Claims come from documentation files.</strong> Docstrings, inline comments and CLI help text are treated as evidence or ignored, not extracted as claims, because they live inside the code and would multiply the ledger by thousands of low-value entries. A docstring that lies is missed by design and named here.</li>
            <li><strong className="text-ink">Extraction is model-limited, not a census.</strong> The prompt asks for broad coverage of doc files, but the model returns a subset of concrete claims. In celery, 92 claims came from 31 of 257 doc files (30 of 216 excluding changelogs and history). Coverage measures how many extracted claims have a verdict, not how much of the documentation was extracted.</li>
            <li><strong className="text-ink">A contradiction can be a simplification.</strong> Documentation sometimes rounds a default or describes a recommended path. That is a disagreement at the snapshot, not proof of intent. Findings are phrased as disagreements.</li>
            <li><strong className="text-ink">The verdict is a model judgment, the quotes are facts.</strong> Grounding ensures a cited line exists and appears where claimed. Whether the citation actually settles the claim is visible in every ledger. Every contradicted claim in the published ledgers was reviewed against its documentation context and code. One celery claim (c0003, a version-scoped Django sentence) was reclassified as unverifiable; the remaining 13 stand, with review notes where the model rationale was empty or the citation indirect.</li>
            <li id="held-back" className="scroll-mt-24"><strong className="text-ink">One scan was held back after review.</strong> A fifth scan, Flask, scored 98.0% (2 contradicted of 100 decided), but review found both of its major findings were false positives. The docs say <Code>DEBUG</Code> defaults to <Code>False</Code>; Attest cited <Code>default_config[&quot;DEBUG&quot;] = None</Code> and missed <Code>make_config()</Code>, which overwrites it with <Code>get_debug_flag()</Code> (<Code>False</Code> unless <Code>FLASK_DEBUG</Code> is set). The docs also say enabling <Code>SESSION_COOKIE_PARTITIONED</Code> implicitly enables <Code>SESSION_COOKIE_SECURE</Code>; Attest cited the two independent getters, but Flask passes both to Werkzeug, which sets <Code>secure = True</Code> whenever <Code>partitioned</Code> is true (<Code>werkzeug/http.py:1488</Code>). The ledger is in the repository under <Code>held-back/flask/</Code>; it is not on the leaderboard.</li>
            <li><strong className="text-ink">The retrieval baseline cannot see tests.</strong> The BM25 index excludes docs and tests. Tests often pin behavior, and click&rsquo;s only contradiction lives in a test, so the ablation totals are a lower bound on retrieval recall. The baseline also gets the claims for free and, on requests, a higher reasoning effort than the scan.</li>
            <li><strong className="text-ink">The corpus is a snapshot.</strong> Tarball snapshots of the default branch at scan time, pinned by a SHA-256 corpus hash over every packed file and its length. Re-running on the same snapshot reproduces the hash and the packing order.</li>
            <li><strong className="text-ink">Budget.</strong> Input is packed deterministically (docs first, then config, source, tests, other) into about 3.2M estimated tokens, leaving room for output under the 4M shared window. Files excluded for budget are listed in the manifest and flagged on the report.</li>
            <li><strong className="text-ink">Deterministic checks are narrow.</strong> The exact check covers broken relative markdown links only. reStructuredText links, dynamic includes and site-relative routes are not checked mechanically.</li>
            <li><strong className="text-ink">One model, one effort.</strong> Published scans use <Code>subq-savant-1.4</Code>. Reasoning effort is recorded per scan; it is not a controlled variable across repositories.</li>
          </ul>
        </Section>

        <Section n="08" title="Reproduce it">
          <pre className="overflow-x-auto rounded-sm border border-ink bg-[#13120d] p-4 font-mono text-[12.5px] leading-relaxed text-[#e9e3d3]">
{`# 1. clone (Node 20+, no dependencies)
git clone ${SITE.repo}
cd attest

# 2. set your SubQ API key (or save it to ~/.config/opencode/subq-api-key)
export SUBQ_API_KEY=sk-...

# 3. read a whole repo in one request
node src/cli.mjs scan /path/to/repo --effort high --max-tokens 200000 --out out/my-repo

# 4. retrieval ablation against the ledger
node src/cli.mjs baseline out/my-repo --repo /path/to/repo --effort high --max-tokens 120000

# 5. report
node src/cli.mjs report out/my-repo`}
          </pre>
          <div className="mt-4 grid gap-3 text-sm leading-relaxed text-muted sm:grid-cols-2">
            {[
              ["src/ingest.mjs", "walk, classify, estimate tokens"],
              ["src/pack.mjs", "deterministic single-prompt packing and budget"],
              ["src/prompt.mjs", "auditor instructions and evidence rules"],
              ["src/schema.mjs", "strict JSON schemas for the ledger and baseline"],
              ["src/savant.mjs", "Chat Completions client, retries, structured outputs"],
              ["src/ground.mjs", "quote re-check, line spans, downgrades, dedupe"],
              ["src/verify.mjs", "deterministic broken-link check"],
              ["src/score.mjs", "Truth Score, weighted score, coverage"],
              ["src/baseline.mjs", "BM25 index, seeded sample, ablation metrics"],
            ].map(([f, d]) => (
              <div key={f} className="rounded-sm border border-line bg-panel px-3 py-2">
                <span className="font-mono text-[12px] text-ink">{f}</span>
                <span className="ml-2 text-[13px]">{d}</span>
              </div>
            ))}
          </div>
          <div className="mt-6 rounded-sm border border-line bg-panel p-4 text-sm leading-relaxed text-muted">
            <strong className="text-ink">Scope of this site.</strong> The leaderboard is a static snapshot of scans run
            with the CLI; the engine is the product. Any repository can be scanned locally in one command, and each
            audit links its raw JSON so every number on this site can be recomputed from the ledger.
          </div>
          <div className="mt-6">
            <Link prefetch={false} href="/" className="rounded-sm bg-ink px-5 py-3 text-sm font-medium text-paper hover:bg-bad">
              ← Back to the leaderboard
            </Link>
          </div>
        </Section>
      </div>
    </div>
  );
}

function Section({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="flex items-baseline gap-3 border-b border-line pb-3">
        <span className="font-mono text-[12px] text-bad">{n}</span>
        <h2 className="display text-3xl sm:text-4xl">{title}</h2>
      </div>
      <div className="mt-5 space-y-4 text-[15px] leading-relaxed text-ink/90">{children}</div>
    </section>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded-sm border border-line bg-panel px-1.5 py-0.5 font-mono text-[12.5px] text-ink">{children}</code>;
}

function VerdictCard({ tone, label, def, count }: { tone: "good" | "bad" | "warn"; label: string; def: string; count: string }) {
  const cls = tone === "good" ? "border-good/40" : tone === "bad" ? "border-bad/40" : "border-warn/40";
  const chip = tone === "good" ? "bg-good text-paper" : tone === "bad" ? "bg-bad text-paper" : "bg-warn text-paper";
  return (
    <div className={`rounded-sm border ${cls} bg-panel p-4`}>
      <span className={`stamp rounded-sm px-2 py-1 ${chip}`}>{label}</span>
      <p className="mt-3 text-sm leading-relaxed text-ink/90">{def}</p>
      <p className="mt-3 border-t border-line pt-2 text-[13px] leading-relaxed text-muted">{count}</p>
    </div>
  );
}
