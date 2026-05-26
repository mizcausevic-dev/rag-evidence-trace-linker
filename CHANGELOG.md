# Changelog

## v0.1.0 — 2026-05-25

- Initial release: link RAG retrieval evidence to an LLM generation span and check citation integrity.
- Emits one `gen_ai.retrieval.document` span event per retrieved doc (ranked by score, carrying the generation span's trace/span ids and id/rank/cited/source/score/content_hash attributes).
- Citation-integrity check: classifies citations as grounded / ungrounded (hallucinated) / uncited, with a grounding rate and pass flag.
- Library API (`linkEvidence`, `linkMany`, `checkIntegrity`) + CLI (`rag-evidence-link`) accepting JSON array / object / JSONL, with a `--strict` CI gate.
- Node 20/22 CI (lint, typecheck, coverage, build, demo, `npm audit`), AGPL-3.0-or-later, Dependabot.
