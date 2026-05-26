import type { CitationIntegrity, RagRecord } from "./types.js";

/**
 * Compare the answer's claimed citations against what retrieval actually
 * returned. Ungrounded citations (cited but never retrieved) are the key
 * hallucinated-citation signal.
 */
export function checkIntegrity(record: RagRecord): CitationIntegrity {
  const retrievedIds = new Set(record.retrieved.map((d) => d.id));
  const cited = [...new Set(record.citations ?? [])];

  const grounded: string[] = [];
  const ungrounded: string[] = [];
  for (const id of cited) {
    (retrievedIds.has(id) ? grounded : ungrounded).push(id);
  }

  const citedSet = new Set(cited);
  const uncited = record.retrieved
    .map((d) => d.id)
    .filter((id) => !citedSet.has(id));

  const groundingRate = cited.length === 0 ? 1 : grounded.length / cited.length;

  return {
    grounded,
    ungrounded,
    uncited,
    groundingRate: Math.round(groundingRate * 1e4) / 1e4,
    ok: ungrounded.length === 0
  };
}
