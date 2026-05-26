# Security Policy

`rag-evidence-trace-linker` is an offline transformer. It reads RAG records you
supply (trace/span ids, document ids, sources, scores, optional content hashes)
and emits span events plus an integrity report. It performs no network calls and
invokes no LLM, retriever, or telemetry endpoint.

It does not store or require retrieved document content — only ids, sources,
scores, and optional content hashes. Avoid placing sensitive content in the
`source` field if records will be exported to a shared backend.

## Supported versions

Only the latest tagged release is supported.

## Reporting a vulnerability

Please use GitHub Security Advisories for private disclosure:

- [Open a security advisory](https://github.com/mizcausevic-dev/rag-evidence-trace-linker/security/advisories/new)

Do not file public issues for security reports.
