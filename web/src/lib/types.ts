export type Verdict = "supported" | "contradicted" | "unverifiable";
export type Severity = "critical" | "major" | "minor";

export interface Evidence {
  path: string;
  kind?: string;
  quote: string;
  line_start: number;
  line_end: number;
  match?: string;
}

export interface Claim {
  id: string;
  doc_path: string;
  doc_line_start: number;
  doc_line_end: number;
  claim_quote: string;
  claim: string;
  class: string;
  verdict: Verdict;
  original_verdict?: Verdict;
  downgraded?: string | null;
  severity: Severity;
  confidence: string;
  evidence: Evidence[];
  rejected_evidence?: { path: string; reason: string }[];
  rationale: string;
  quote_match?: string;
  source: "model" | "mechanical";
  verifier?: string | null;
  link_target?: string;
  link_resolved?: string;
  review_note?: string;
  review_outcome?: string;
  reviewed_at?: string;
  review_original_evidence?: Evidence[];
}

export interface Score {
  truth_score: number | null;
  weighted_truth_score: number | null;
  coverage: number | null;
  counts: {
    total: number;
    supported: number;
    contradicted: number;
    unverifiable: number;
    decided: number;
    contradicted_critical: number;
  };
  by_severity: Record<string, { supported: number; contradicted: number }>;
  by_class: Record<string, { supported?: number; contradicted?: number; unverifiable?: number }>;
  by_source: Record<string, number>;
  ungrounded: number;
}

export interface Ledger {
  tool: string;
  version: string;
  name: string;
  slug: string;
  generated_at: string;
  model: string;
  effort: string;
  corpus: {
    hash: string;
    files_total: number;
    files_included: number;
    lines_included: number;
    est_input_tokens: number;
    budget_tokens: number;
    truncated: boolean;
    by_kind?: Record<string, { files: number; chars: number; tokens: number; lines: number }>;
  };
  request: {
    count: number;
    prompt_tokens: number | null;
    completion_tokens: number | null;
    reasoning_tokens: number | null;
    cached_tokens: number | null;
    total_tokens: number | null;
    finish_reason: string;
    salvaged_truncated: boolean;
    duration_ms: number;
    attempts: number;
    response_model: string;
  };
  grounding: {
    input: number;
    kept: number;
    duplicates: number;
    invalidDocPath: number;
    missingDocQuote: number;
    downgradedNoEvidence: number;
    evidenceItems: number;
    evidenceDropped: number;
    looseMatches: number;
  };
  deterministic: { brokenLinks: number; ms: number };
  score: Score;
  claims: Claim[];
}

export interface AblationRow {
  id: string;
  doc_path: string;
  doc_line_start: number;
  claim: string;
  claim_quote: string;
  class: string;
  severity: Severity;
  full_verdict: Verdict;
  baseline_verdict: Verdict | "missing";
  raw_baseline_verdict: Verdict | null;
  agreement: boolean;
  baseline_evidence: { path: string; quote: string; line_start: number; line_end: number }[];
  baseline_rationale: string | null;
  retrieved: { path: string; lineStart: number; lineEnd: number; score: number }[];
}

export interface Ablation {
  tool: string;
  generated_at: string;
  config: {
    model: string;
    effort: string;
    k: number;
    chunk_lines: number;
    overlap: number;
    batch: number;
    concurrency?: number;
    sample_size: number;
    seed: number;
    index: string;
  };
  metrics: {
    sample: number;
    sampled_contradicted: number;
    sampled_supported: number;
    contradictions_found_by_baseline: number;
    contradiction_recall: number | null;
    contradictions_called_supported: number;
    contradictions_called_unverifiable: number;
    supported_agreement: number | null;
    overall_agreement: number;
    baseline_false_contradictions: number;
    baseline_missing: number;
  };
  errors: string[];
  rows: AblationRow[];
}

export interface ReportSummary {
  slug: string;
  name: string;
  generated_at: string;
  model: string;
  effort: string;
  truth_score: number | null;
  weighted_truth_score: number | null;
  coverage: number | null;
  counts: Score["counts"];
  corpus: Ledger["corpus"];
  request: Ledger["request"];
  hasAblation: boolean;
  ablation?: Ablation["metrics"];
}
