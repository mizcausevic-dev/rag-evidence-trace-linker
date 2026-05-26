// Links RAG retrieval evidence to the generation span of an LLM call, and
// checks citation integrity. Trace/span model aligns with OpenTelemetry and
// composes with llm-cost-span-exporter / agent-trace-normalizer.

export interface RetrievedDoc {
  /** Stable id of the retrieved chunk/document. */
  id: string;
  /** Source URI or locator (file, url, doc id). */
  source?: string;
  /** Retrieval score (higher = more relevant). */
  score?: number;
  /** Optional content hash for evidence integrity, NOT the content itself. */
  contentHash?: string;
}

export interface RagRecord {
  /** Hex trace id of the surrounding request. */
  traceId: string;
  /** Hex span id of the generation (LLM) span the evidence attaches to. */
  spanId: string;
  /** The user/query text or its hash. Optional. */
  query?: string;
  /** Documents returned by retrieval. */
  retrieved: RetrievedDoc[];
  /** Document ids the generated answer claims to cite. */
  citations?: string[];
}

/** OTel-style span event attaching one retrieved document to the gen span. */
export interface EvidenceEvent {
  name: "gen_ai.retrieval.document";
  /** Same trace/span as the generation span being annotated. */
  traceId: string;
  spanId: string;
  attributes: Array<{
    key: string;
    value: { stringValue: string } | { doubleValue: number } | { boolValue: boolean };
  }>;
}

export interface CitationIntegrity {
  /** Cited ids that WERE in the retrieved set (good). */
  grounded: string[];
  /** Cited ids NOT in the retrieved set — likely hallucinated citations. */
  ungrounded: string[];
  /** Retrieved ids the answer never cited (unused context). */
  uncited: string[];
  /** grounded / total cited; 1 when nothing was cited. */
  groundingRate: number;
  /** True when every citation is grounded. */
  ok: boolean;
}

export interface LinkResult {
  events: EvidenceEvent[];
  integrity: CitationIntegrity;
}
