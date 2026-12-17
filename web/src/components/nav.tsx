import Link from "next/link";
import { SITE } from "@/lib/site";

export function Nav() {
  return (
    <header className="border-b border-line bg-paper/80 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link prefetch={false} href="/" className="group flex items-center gap-3">
          <span className="grid h-8 w-8 place-items-center border-2 border-ink bg-ink font-display text-lg leading-none text-paper transition-colors group-hover:bg-bad group-hover:border-bad">
            A
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-2xl tracking-tight">Attest</span>
            <span className="eyebrow mt-0.5 hidden text-[9.5px] sm:block">Truth score for repos</span>
          </span>
        </Link>
        <nav className="flex items-center gap-1 text-sm sm:gap-2">
          <Link prefetch={false} href="/" className="rounded-sm px-3 py-2 text-muted transition-colors hover:bg-panel hover:text-ink">
            Leaderboard
          </Link>
          <Link prefetch={false} href="/method/" className="rounded-sm px-3 py-2 text-muted transition-colors hover:bg-panel hover:text-ink">
            Method
          </Link>
          <a
            href={SITE.repo}
            target="_blank"
            rel="noreferrer"
            className="ml-1 rounded-sm border border-ink px-3 py-1.5 font-mono text-xs font-medium text-ink transition-colors hover:bg-ink hover:text-paper"
          >
            GitHub
          </a>
        </nav>
      </div>
    </header>
  );
}
