import { scoreBand } from "@/lib/format";

export function ScoreDial({
  score,
  size = 168,
  showBand = true,
  label = "Truth score",
}: {
  score: number | null;
  size?: number;
  showBand?: boolean;
  label?: string;
}) {
  const pctVal = score == null ? 0 : Math.max(0, Math.min(1, score));
  const band = scoreBand(score);
  const stroke = size >= 150 ? 9 : 7;
  const r = (size - stroke) / 2 - 2;
  const c = 2 * Math.PI * r;
  const center = size / 2;
  const display = score == null ? "—" : (pctVal * 100).toFixed(1);

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle cx={center} cy={center} r={r} fill="none" stroke="var(--color-line)" strokeWidth={stroke} />
          <circle
            cx={center}
            cy={center}
            r={r}
            fill="none"
            stroke={band.color}
            strokeWidth={stroke}
            strokeLinecap="butt"
            strokeDasharray={`${c * pctVal} ${c}`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="font-display leading-none" style={{ fontSize: size * 0.3, color: "var(--color-ink)" }}>
            {display}
            <span className="font-sans font-medium text-muted" style={{ fontSize: size * 0.1, marginLeft: 2 }}>%</span>
          </div>
          {showBand && (
            <div className="stamp mt-1.5" style={{ color: band.color, fontSize: size >= 150 ? 10.5 : 9 }}>
              {band.label}
            </div>
          )}
        </div>
      </div>
      {label && <div className="eyebrow mt-2">{label}</div>}
    </div>
  );
}
