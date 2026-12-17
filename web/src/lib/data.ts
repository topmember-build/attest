import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Ablation, Ledger, ReportSummary } from "./types";

const OUT_DIR = process.env.ATTEST_OUT_DIR
  ? resolve(process.env.ATTEST_OUT_DIR)
  : resolve(process.cwd(), "..", "out");

function readJson<T>(path: string): T | null {
  try {
    if (!existsSync(path)) return null;
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return null;
  }
}

export function outDir(): string {
  return OUT_DIR;
}

export function listReports(): ReportSummary[] {
  if (!existsSync(OUT_DIR)) return [];
  const out: ReportSummary[] = [];
  for (const entry of readdirSync(OUT_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = join(OUT_DIR, entry.name);
    if (!existsSync(join(dir, "ledger.json"))) continue;
    const ledger = readJson<Ledger>(join(dir, "ledger.json"));
    if (!ledger) continue;
    const ablation = readJson<Ablation>(join(dir, "ablation.json"));
    out.push({
      slug: ledger.slug,
      name: ledger.name,
      generated_at: ledger.generated_at,
      model: ledger.model,
      effort: ledger.effort,
      truth_score: ledger.score.truth_score,
      weighted_truth_score: ledger.score.weighted_truth_score,
      coverage: ledger.score.coverage,
      counts: ledger.score.counts,
      corpus: ledger.corpus,
      request: ledger.request,
      hasAblation: !!ablation,
      ablation: ablation?.metrics,
    });
  }
  out.sort((a, b) => (b.truth_score ?? -1) - (a.truth_score ?? -1) || a.name.localeCompare(b.name));
  return out;
}

export function getReport(slug: string): { ledger: Ledger; ablation: Ablation | null } | null {
  const dir = join(OUT_DIR, slug);
  const ledger = readJson<Ledger>(join(dir, "ledger.json"));
  if (!ledger) return null;
  const ablation = readJson<Ablation>(join(dir, "ablation.json"));
  return { ledger, ablation };
}

export function reportSlugs(): string[] {
  return listReports().map((r) => r.slug);
}

export function reportSizeKb(slug: string): number | null {
  try {
    return Math.round(statSync(join(OUT_DIR, slug, "ledger.json")).size / 1024);
  } catch {
    return null;
  }
}
