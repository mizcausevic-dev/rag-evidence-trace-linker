import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { describe, it, expect } from "vitest";

import { linkEvidence, linkMany } from "../src/link.js";
import { checkIntegrity } from "../src/integrity.js";
import { parseRecords } from "../src/cli.js";
import * as api from "../src/index.js";
import type { RagRecord } from "../src/types.js";

const here = dirname(fileURLToPath(import.meta.url));
const records = (): RagRecord[] =>
  parseRecords(readFileSync(join(here, "..", "fixtures", "rag.jsonl"), "utf8"));

const base: RagRecord = {
  traceId: "trace1",
  spanId: "span1",
  retrieved: [
    { id: "a", source: "s/a", score: 0.4 },
    { id: "b", source: "s/b", score: 0.9 },
    { id: "c", score: 0.7 }
  ],
  citations: ["b", "c"]
};

describe("checkIntegrity", () => {
  it("classifies grounded, ungrounded, and uncited", () => {
    const i = checkIntegrity(base);
    expect(i.grounded.sort()).toEqual(["b", "c"]);
    expect(i.ungrounded).toEqual([]);
    expect(i.uncited).toEqual(["a"]);
    expect(i.ok).toBe(true);
    expect(i.groundingRate).toBe(1);
  });

  it("flags a hallucinated citation", () => {
    const i = checkIntegrity({ ...base, citations: ["b", "zzz"] });
    expect(i.ungrounded).toEqual(["zzz"]);
    expect(i.grounded).toEqual(["b"]);
    expect(i.ok).toBe(false);
    expect(i.groundingRate).toBe(0.5);
  });

  it("treats no citations as ok with rate 1", () => {
    const i = checkIntegrity({ ...base, citations: [] });
    expect(i.ok).toBe(true);
    expect(i.groundingRate).toBe(1);
    expect(i.uncited.sort()).toEqual(["a", "b", "c"]);
  });

  it("dedupes repeated citations", () => {
    const i = checkIntegrity({ ...base, citations: ["b", "b", "b"] });
    expect(i.grounded).toEqual(["b"]);
  });
});

describe("linkEvidence", () => {
  const result = linkEvidence(base);

  it("emits one event per retrieved doc, ranked by score desc", () => {
    expect(result.events).toHaveLength(3);
    const ids = result.events.map(
      (e) => e.attributes.find((a) => a.key === "gen_ai.retrieval.document.id")!.value
    );
    expect(ids).toEqual([{ stringValue: "b" }, { stringValue: "c" }, { stringValue: "a" }]);
  });

  it("carries the generation span's trace/span ids on every event", () => {
    for (const e of result.events) {
      expect(e.traceId).toBe("trace1");
      expect(e.spanId).toBe("span1");
      expect(e.name).toBe("gen_ai.retrieval.document");
    }
  });

  it("marks cited docs and includes rank", () => {
    const top = result.events[0]!; // doc b, cited
    expect(top.attributes).toContainEqual({ key: "gen_ai.retrieval.document.cited", value: { boolValue: true } });
    expect(top.attributes).toContainEqual({ key: "gen_ai.retrieval.document.rank", value: { doubleValue: 1 } });
    const aEvent = result.events[2]!; // doc a, not cited
    expect(aEvent.attributes).toContainEqual({ key: "gen_ai.retrieval.document.cited", value: { boolValue: false } });
  });

  it("omits score/source attributes when absent", () => {
    const r = linkEvidence({ traceId: "t", spanId: "s", retrieved: [{ id: "x" }], citations: [] });
    const keys = r.events[0]!.attributes.map((a) => a.key);
    expect(keys).not.toContain("gen_ai.retrieval.document.score");
    expect(keys).not.toContain("gen_ai.retrieval.document.source");
  });

  it("throws without trace/span ids", () => {
    expect(() => linkEvidence({ traceId: "", spanId: "s", retrieved: [] })).toThrow(/traceId and spanId/);
  });

  it("throws when retrieved is not an array", () => {
    expect(() => linkEvidence({ traceId: "t", spanId: "s", retrieved: undefined as unknown as [] })).toThrow(/array/);
  });
});

describe("linkMany", () => {
  const out = linkMany(records());
  it("processes a batch and counts flagged records", () => {
    expect(out.results).toHaveLength(2);
    // second fixture record cites doc-99 which was not retrieved
    expect(out.flagged).toBe(1);
  });
  it("throws on non-array input", () => {
    expect(() => linkMany({} as unknown as RagRecord[])).toThrow(/array/);
  });
});

describe("parseRecords + API", () => {
  it("parses array / object / jsonl", () => {
    expect(parseRecords('[{"traceId":"t","spanId":"s","retrieved":[]}]')).toHaveLength(1);
    expect(parseRecords('{"traceId":"t","spanId":"s","retrieved":[]}')).toHaveLength(1);
  });
  it("throws on bad jsonl", () => {
    expect(() => parseRecords('{"a":1}\n{bad')).toThrow(/line 2/);
  });
  it("re-exports the surface", () => {
    expect(typeof api.linkEvidence).toBe("function");
    expect(typeof api.checkIntegrity).toBe("function");
    expect(typeof api.linkMany).toBe("function");
  });
});
