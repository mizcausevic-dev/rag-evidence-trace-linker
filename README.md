# rag-evidence-trace-linker

Attach RAG retrieval evidence to an LLM **generation span** as OpenTelemetry span events, and check **citation integrity** — so a trace shows not just *what* the model answered, but *which sources it actually had* and *whether its citations are real*.

Part of the [Kinetic Gain](https://suite.kineticgain.com) GenAI observability lane — composes with [`agent-trace-normalizer`](https://github.com/mizcausevic-dev/agent-trace-normalizer) and [`llm-cost-span-exporter`](https://github.com/mizcausevic-dev/llm-cost-span-exporter) (shared trace/span model), and feeds the Kinetic Gain AI Evidence Format spec.

## Why

In a RAG system the interesting failures are invisible in a normal trace: the model cited a document that retrieval never returned (a hallucinated citation), or retrieval surfaced the right chunk and the answer ignored it. This library turns each retrieved document into a span event attached to the generation span, and runs a set comparison between *cited* ids and *retrieved* ids:

- **grounded** — cited and retrieved (good)
- **ungrounded** — cited but never retrieved (hallucinated-citation risk)
- **uncited** — retrieved but never used (wasted context)

`ungrounded.length > 0` is the signal worth alerting on. Everything is pure id-set logic — deterministic, no network, no model calls, no document content stored (only ids, sources, scores, and optional content hashes).

## Install

```bash
npm install -g rag-evidence-trace-linker   # CLI
npm install rag-evidence-trace-linker      # library
```

Requires Node ≥ 20.

## CLI

```bash
# emit span events + integrity report
rag-evidence-link records.jsonl

# fail CI when any record has a hallucinated citation
rag-evidence-link records.jsonl --strict
```

Input is a JSON array, single object, or JSONL of RAG records:

```json
{ "traceId": "…", "spanId": "…", "retrieved": [{ "id": "doc-12", "source": "policies/refunds.md", "score": 0.91 }], "citations": ["doc-12"] }
```

Exit codes: `0` ok, `1` (with `--strict`) ungrounded citations found, `2` usage/IO error.

## Library

```ts
import { linkEvidence } from "rag-evidence-trace-linker";

const { events, integrity } = linkEvidence(ragRecord);
if (!integrity.ok) alert(`hallucinated citations: ${integrity.ungrounded}`);
// attach `events` to the generation span in your OTel pipeline
```

## Span events

One `gen_ai.retrieval.document` event per retrieved doc (ordered by score desc), carrying the generation span's `traceId`/`spanId` plus attributes: `gen_ai.retrieval.document.id`, `.rank`, `.cited`, and (when present) `.source`, `.score`, `.content_hash`. The per-document event shape is a pragmatic extension in the spirit of the evolving OTel GenAI retrieval conventions.

## License

AGPL-3.0-or-later — see [LICENSE](LICENSE).
