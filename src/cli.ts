#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { linkMany } from "./link.js";
import type { RagRecord } from "./types.js";

interface Args {
  source?: string;
  out?: string;
  strict: boolean;
  help: boolean;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { strict: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") args.help = true;
    else if (a === "--strict") args.strict = true;
    else if (a === "--out") args.out = argv[++i];
    else if (!a.startsWith("-")) args.source = a;
    else throw new Error(`Unknown option: ${a}`);
  }
  return args;
}

/** Parse a JSON array, single object, or JSONL of RAG records. */
export function parseRecords(raw: string): RagRecord[] {
  const t = raw.trim();
  if (t.startsWith("[")) return JSON.parse(t) as RagRecord[];
  if (t.startsWith("{") && !t.includes("\n")) return [JSON.parse(t) as RagRecord];
  return t
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l, i) => {
      try {
        return JSON.parse(l) as RagRecord;
      } catch {
        throw new Error(`invalid JSON on line ${i + 1}`);
      }
    });
}

const HELP = `rag-evidence-trace-linker — attach RAG evidence to generation spans + check citations

Usage:
  rag-evidence-link <records.json|.jsonl> [--strict] [--out <file>]

Input: a JSON array, single object, or JSONL of RAG records:
  { "traceId", "spanId", "retrieved": [{ "id", "source"?, "score"? }], "citations"?: ["id", ...] }

Options:
  --strict     Exit 1 if any record has an ungrounded (hallucinated) citation.
  --out <file> Write the OTLP-style events + integrity JSON to a file.
  -h, --help   Show this help.

Emits one span event per retrieved doc (attached to the generation span) plus a
citation-integrity report. Exit codes: 0 ok, 1 (with --strict) hallucinated
citations found, 2 usage/IO error.`;

export function run(argv: string[]): number {
  let args: Args;
  try {
    args = parseArgs(argv);
  } catch (e) {
    process.stderr.write(`${(e as Error).message}\n`);
    return 2;
  }
  if (args.help || !args.source) {
    process.stdout.write(`${HELP}\n`);
    return args.help ? 0 : 2;
  }
  let records: RagRecord[];
  try {
    records = parseRecords(readFileSync(args.source, "utf8"));
  } catch (e) {
    process.stderr.write(`error: ${(e as Error).message}\n`);
    return 2;
  }
  let out;
  try {
    out = linkMany(records);
  } catch (e) {
    process.stderr.write(`error: ${(e as Error).message}\n`);
    return 2;
  }
  const json = JSON.stringify(out.results, null, 2);
  if (args.out) {
    writeFileSync(args.out, `${json}\n`, "utf8");
    process.stdout.write(`wrote ${out.results.length} linked record(s) to ${args.out}\n`);
  } else {
    process.stdout.write(`${json}\n`);
  }
  if (out.flagged > 0) {
    process.stderr.write(
      `${out.flagged} of ${out.results.length} record(s) have ungrounded citations\n`
    );
  }
  return args.strict && out.flagged > 0 ? 1 : 0;
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (invokedDirectly) {
  process.exit(run(process.argv.slice(2)));
}
