// Shields-style SVG badge for a ledger's Truth Score. No dependencies, no network.
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function bandColor(score) {
  if (score == null) return '#6b6558';
  if (score >= 0.85) return '#1c6543';
  if (score >= 0.7) return '#855610';
  return '#ac331c';
}

export function renderBadge(ledger) {
  const score = ledger.score.truth_score;
  const value = score == null ? 'not scored' : `${(score * 100).toFixed(1)}%`;
  const left = 'attest';
  const right = `truth score ${value}`;
  const pad = 6;
  const charW = 6.6;
  const leftW = Math.round(left.length * charW + pad * 2 + 12);
  const rightW = Math.round(right.length * charW + pad * 2);
  const w = leftW + rightW;
  const color = bandColor(score);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="${esc(left)}: ${esc(right)}">
  <title>${esc(left)}: ${esc(right)}</title>
  <clipPath id="r"><rect width="${w}" height="20" rx="3"/></clipPath>
  <g clip-path="url(#r)">
    <rect width="${leftW}" height="20" fill="#18160f"/>
    <rect x="${leftW}" width="${rightW}" height="20" fill="${color}"/>
  </g>
  <g fill="#fbf9f3" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11">
    <text x="${leftW / 2}" y="14">${esc(left)}</text>
    <text x="${leftW + rightW / 2}" y="14" font-weight="600">${esc(right)}</text>
  </g>
</svg>
`;
}
