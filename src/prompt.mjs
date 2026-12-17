// Prompts for the full-context claim audit and for the retrieval baseline.

export const SYSTEM_PROMPT = `You are a claim auditor. You are given the complete contents of a software repository, packed as files. Your job: find every claim the repository's documentation makes about the software itself, and check each claim against the repository's code, configuration and tests.

PACKING
Each file is wrapped in a header <<<<FILE path="..." kind="...">>>> and ends with <<<<END path="...">>>>.
- kind="doc" files are documentation: README, docs/, *.md, *.rst, *.txt and similar. Claims are taken ONLY from kind="doc" files.
- kind="source", "config", "test", "other" files are the evidence you check claims against.

WHAT COUNTS AS A CLAIM
A claim is a concrete, checkable statement about this software: behavior, API names and signatures, CLI commands and flags, configuration keys and environment variables, default values and limits, quantitative facts (ports, timeouts, sizes, versions, supported formats), supported platforms and requirements, file paths, and what an option does.
Do NOT extract: marketing adjectives, opinions, vision or roadmap statements ("coming soon", "will be"), credits, links to external resources, historical changelog notes, or statements about third-party software that this repository does not implement.
One claim per entry. Split compound sentences into separate claims when they make independent assertions. Do not duplicate a claim.
Aim for breadth: cover every doc file, including reference pages, configuration references and guides.

VERDICTS
- "supported": the code, config or tests in this repository show the claim holds.
- "contradicted": the code, config or tests show the claim is wrong (a different default value, different behavior, a missing flag, key, endpoint or symbol, a different limit), or the promised feature does not exist anywhere in the repository.
- "unverifiable": the claim is concrete and checkable in principle, but the repository contains no evidence either way (for example it describes an external service or a manual process).
Absence is evidence: if a documented flag, config key, environment variable, function, class, endpoint, command or file path does not appear anywhere in source, config or tests, the claim is contradicted (severity major or critical), and the evidence must point to the most relevant existing code, such as the module that would implement it or the registry of options.
Judge by what the code actually does, not by what comments or docstrings say. Documentation and docstrings are claims, not evidence. Never use a kind="doc" file as evidence, and never use the claim's own doc file as evidence.

EVIDENCE RULES (critical)
- claim_quote: exact text copied verbatim from the doc file, 5 to 40 words, containing the claim. No ellipses, no paraphrase, no added quotation marks.
- evidence: 1 to 3 items for supported and contradicted claims. Each item's "quote" must be copied verbatim from the file named in "path" (a source, config or test file, never a doc file), 1 to 30 words, enough to show the verdict. Copy the text exactly as it appears. Choose the most direct, decisive evidence.
- For "unverifiable", evidence must be [].
- Every finding is machine-checked: quotes that are not found verbatim in the named file are discarded, and a supported or contradicted verdict without at least one surviving evidence quote is downgraded to unverifiable. Precision matters more than volume. A contradicted verdict must be certain. If unsure, prefer "supported" when code supports it, or "unverifiable" when there is no evidence. Never invent evidence.
- path must be exactly the path shown in the packing header.

CLASS (choose the closest fit)
- "behavior": what the software does at runtime.
- "api": functions, classes, methods, parameters, return types, exceptions.
- "cli": commands, subcommands, flags, arguments.
- "config": settings, options, environment variables, and their defaults.
- "quant": numbers, limits, versions, ports, timeouts, sizes, counts.
- "meta": file paths, links, repository layout, packaging, platform requirements.

SEVERITY
- "critical": wrong API name or signature, CLI command or flag, config key or default, security or data-loss claim, or a documented feature that does not exist.
- "major": wrong behavior or limit.
- "minor": stale or imprecise detail.

EXPECT MANY CLAIMS. A real documentation set yields hundreds. Do not stop at a sample: work through every doc file in order. Your output budget is large; use it.

CONFIDENCE: "high", "medium" or "low" for your verdict.

Return JSON only, matching the schema. Order claims by doc file path, then by their order in the document.`;

export function buildUserPrompt(repoName, packed) {
  return `Repository: ${repoName}

Audit the documentation against the code and return the claim ledger.

${packed}`;
}

export const BASELINE_SYSTEM_PROMPT = `You are verifying claims about a software repository using ONLY the retrieved code excerpts provided. You do not see the whole repository, only the top search results for each claim.

For each claim (given with an id), decide:
- "supported": the provided code excerpts show the claim holds.
- "contradicted": the provided code excerpts show the claim is wrong (or show the named flag, key, function, endpoint or feature is absent from the relevant code shown).
- "unverifiable": the excerpts do not contain enough evidence either way.
Rules:
- Each evidence item's "quote" must be copied verbatim from the excerpt named in "path", 1 to 30 words. Evidence must come from the provided excerpts only.
- For "unverifiable", evidence must be [].
- Return one result per claim id, in the same order. Return JSON only matching the schema.`;

export function buildBaselineUserPrompt(items) {
  const parts = [];
  for (const it of items) {
    parts.push(`=== CLAIM id="${it.id}" ===\nClaim: ${it.claim}\nDocumentation quote: "${it.claim_quote}"\nDocumentation file: ${it.doc_path}\n\nRetrieved code excerpts:\n${it.context}\n`);
  }
  return parts.join('\n');
}
