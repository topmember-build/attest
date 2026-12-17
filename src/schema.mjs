// Structured output schema for the claim ledger (Chat Completions response_format: json_schema).
export const CLAIM_LEDGER_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['claims'],
  properties: {
    claims: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['doc_path', 'claim_quote', 'claim', 'class', 'verdict', 'severity', 'confidence', 'evidence', 'rationale'],
        properties: {
          doc_path: { type: 'string' },
          claim_quote: { type: 'string' },
          claim: { type: 'string' },
          class: { type: 'string', enum: ['behavior', 'api', 'cli', 'config', 'quant', 'meta'] },
          verdict: { type: 'string', enum: ['supported', 'contradicted', 'unverifiable'] },
          severity: { type: 'string', enum: ['critical', 'major', 'minor'] },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          evidence: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['path', 'quote'],
              properties: {
                path: { type: 'string' },
                quote: { type: 'string' }
              }
            }
          },
          rationale: { type: 'string' }
        }
      }
    }
  }
};

// Structured output schema for the retrieval baseline: verdicts for a batch of given claims.
export const BASELINE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['results'],
  properties: {
    results: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'verdict', 'evidence', 'rationale'],
        properties: {
          id: { type: 'string' },
          verdict: { type: 'string', enum: ['supported', 'contradicted', 'unverifiable'] },
          evidence: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['path', 'quote'],
              properties: {
                path: { type: 'string' },
                quote: { type: 'string' }
              }
            }
          },
          rationale: { type: 'string' }
        }
      }
    }
  }
};
