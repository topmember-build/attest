// Scoring: Truth Score and Coverage, plus breakdowns.
import { round } from './util.mjs';

const SEV_WEIGHT = { critical: 3, major: 2, minor: 1 };

export function computeScore(claims) {
  const counts = { supported: 0, contradicted: 0, unverifiable: 0 };
  const grounded = claims.filter((c) => c.grounded !== false);
  const bySeverity = { critical: { supported: 0, contradicted: 0 }, major: { supported: 0, contradicted: 0 }, minor: { supported: 0, contradicted: 0 } };
  const byClass = {};
  const bySource = {};
  let wSupported = 0, wTotal = 0;

  for (const c of grounded) {
    counts[c.verdict] = (counts[c.verdict] || 0) + 1;
    bySource[c.source || 'model'] = (bySource[c.source || 'model'] || 0) + 1;
    if (c.verdict === 'supported' || c.verdict === 'contradicted') {
      const sev = bySeverity[c.severity] || (bySeverity[c.severity] = { supported: 0, contradicted: 0 });
      sev[c.verdict]++;
      const w = SEV_WEIGHT[c.severity] ?? 1;
      wTotal += w;
      if (c.verdict === 'supported') wSupported += w;
    }
    const cls = (byClass[c.class] ||= { supported: 0, contradicted: 0, unverifiable: 0 });
    cls[c.verdict] = (cls[c.verdict] || 0) + 1;
  }
  const decided = counts.supported + counts.contradicted;
  const total = grounded.length;
  const truthScore = decided ? counts.supported / decided : null;
  const weightedTruthScore = wTotal ? wSupported / wTotal : null;
  const coverage = total ? decided / total : null;
  return {
    truth_score: round(truthScore, 4),
    weighted_truth_score: round(weightedTruthScore, 4),
    coverage: round(coverage, 4),
    counts: {
      total,
      ...counts,
      decided,
      contradicted_critical: grounded.filter((c) => c.verdict === 'contradicted' && c.severity === 'critical').length
    },
    by_severity: bySeverity,
    by_class: byClass,
    by_source: bySource,
    ungrounded: claims.length - grounded.length
  };
}
