# Knowledge graph rules

This project has a requirement-to-code-to-test knowledge graph (`knowledge/graph/graph.json`).
Use it instead of guessing or grepping through documents.

## When to consult it

- Before answering "what does X trace to", "what is affected if we change X", "is X tested".
- Before changing a requirement, an API, or a code file: run an impact check first and list the tests to re-run.
- Before generating code for a requirement ID (for example `LON-F10`): read the requirement, its upstream business requirement, and its linked API and screen IDs.
- When an ID is unknown or ambiguous: search first, then ask.

## How

Preferred: the MCP server `dev-team-knowledge-graph` (tools `graph_query`, `graph_explain`, `graph_path`, `graph_impact`, `graph_gaps`, `graph_hubs`, `graph_stats`).
Fallback (same results): `python3 tools/kg.py query|explain|path|impact|gaps|hubs <args>`. Add `--app <name>` when an ID exists in several apps.

If the graph looks stale, rebuild it: `python3 tools/build_graph.py`.

## Rules

- Cite requirement IDs in code comments and file headers, so the graph can link code to requirements.
- Edges tagged `declared` come from a document or source file; `inferred` come from a rule. Say which one you rely on.
- Impact is a traceability view along BRD, FSD, TSD, code, unit test. It is not a call graph. Say so when it matters.
- Do not edit generated files: `knowledge/graph/graph.json`, `graph.html`, `graph.md`, `wiki/`.
- Do not add new coverage gaps. `python3 tools/kg.py gaps --baseline knowledge/graph/gaps.baseline.json --check` must pass.
