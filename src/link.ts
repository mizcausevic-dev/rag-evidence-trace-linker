import { checkIntegrity } from "./integrity.js";
import type {
  EvidenceEvent,
  LinkResult,
  RagRecord,
  RetrievedDoc
} from "./types.js";

function docEvent(
  traceId: string,
  spanId: string,
  doc: RetrievedDoc,
  rank: number,
  cited: boolean
): EvidenceEvent {
  const attributes: EvidenceEvent["attributes"] = [
    { key: "gen_ai.retrieval.document.id", value: { stringValue: doc.id } },
    { key: "gen_ai.retrieval.document.rank", value: { doubleValue: rank } },
    { key: "gen_ai.retrieval.document.cited", value: { boolValue: cited } }
  ];
  if (doc.source !== undefined) {
    attributes.push({
      key: "gen_ai.retrieval.document.source",
      value: { stringValue: doc.source }
    });
  }
  if (doc.score !== undefined) {
    attributes.push({
      key: "gen_ai.retrieval.document.score",
      value: { doubleValue: doc.score }
    });
  }
  if (doc.contentHash !== undefined) {
    attributes.push({
      key: "gen_ai.retrieval.document.content_hash",
      value: { stringValue: doc.contentHash }
    });
  }
  return { name: "gen_ai.retrieval.document", traceId, spanId, attributes };
}

/**
 * Produce one OTel-style span event per retrieved document (attached to the
 * generation span via shared trace/span ids), ordered by score desc, plus a
 * citation-integrity report.
 */
export function linkEvidence(record: RagRecord): LinkResult {
  if (!record.traceId || !record.spanId) {
    throw new Error("record needs traceId and spanId of the generation span");
  }
  if (!Array.isArray(record.retrieved)) {
    throw new Error("record.retrieved must be an array");
  }
  const cited = new Set(record.citations ?? []);
  const ranked = [...record.retrieved].sort(
    (a, b) => (b.score ?? 0) - (a.score ?? 0)
  );
  const events = ranked.map((doc, i) =>
    docEvent(record.traceId, record.spanId, doc, i + 1, cited.has(doc.id))
  );
  return { events, integrity: checkIntegrity(record) };
}

export interface LinkManyResult {
  results: LinkResult[];
  /** Records with at least one ungrounded (hallucinated) citation. */
  flagged: number;
}

export function linkMany(records: RagRecord[]): LinkManyResult {
  if (!Array.isArray(records)) throw new Error("expected an array of records");
  const results = records.map(linkEvidence);
  return {
    results,
    flagged: results.filter((r) => !r.integrity.ok).length
  };
}
