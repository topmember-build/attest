import Link from "next/link";
import { SITE } from "@/lib/site";

export function Footer() {
  return (
    <footer className="mt-24 border-t-2 border-ink bg-panel/60">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="font-display text-3xl">Attest</div>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
            Reads a whole repository in one request, extracts concrete claims from its docs, checks each against the
            code, and puts a number on the gap.
          </p>
        </div>
        <div className="text-sm">
          <div className="eyebrow mb-3">Pages</div>
          <ul className="space-y-2 text-muted">
            <li><Link prefetch={false} className="hover:text-ink" href="/">Leaderboard</Link></li>
            <li><Link prefetch={false} className="hover:text-ink" href="/method/">Method and evidence</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <div className="eyebrow mb-3">Links</div>
          <ul className="space-y-2 text-muted">
            <li><a className="hover:text-ink" href={SITE.repo} target="_blank" rel="noreferrer">Source on GitHub</a></li>
            <li><a className="hover:text-ink" href={SITE.subq} target="_blank" rel="noreferrer">SubQ Savant</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-5 py-4 font-mono text-[11px] text-faint sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>Built with SubQ Savant · 4M-token context · one request per repository</span>
          <span>Findings are corpus-pinned. Disagreement is not dishonesty.</span>
        </div>
      </div>
    </footer>
  );
}
