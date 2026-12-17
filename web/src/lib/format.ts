export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

export function asset(path: string): string {
  return `${BASE_PATH}${path.startsWith("/") ? path : "/" + path}`;
}

export function fmtInt(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  return Math.round(n).toLocaleString("en-US");
}

export function pct(frac: number | null | undefined, digits = 1): string {
  if (frac == null || Number.isNaN(frac)) return "—";
  return (frac * 100).toFixed(digits) + "%";
}

export function compactTokens(n: number | null | undefined): string {
  if (n == null) return "—";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(2).replace(/\.?0+$/, "") + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "k";
  return String(n);
}

export function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
  } catch {
    return iso;
  }
}

export function fmtDuration(ms: number): string {
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)} s`;
  return `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
}

export function scoreBand(score: number | null): { label: string; color: string } {
  if (score == null) return { label: "Not scored", color: "var(--color-muted)" };
  if (score >= 0.95) return { label: "Trustworthy", color: "var(--color-good)" };
  if (score >= 0.85) return { label: "Mostly sound", color: "var(--color-good)" };
  if (score >= 0.7) return { label: "Drifting", color: "var(--color-warn)" };
  return { label: "Docs out of step", color: "var(--color-bad)" };
}
