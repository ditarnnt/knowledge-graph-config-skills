---
name: poc-code-understanding-impact
description: Use when the user asks what existing code does, how programs or services call each other, what a change will affect, or wants refactoring or documentation reproduced from source ("jelaskan program", "impact analysis", "dampak perubahan", "flow antar program", "refactor", "dokumentasi dari source", "what breaks if").
---

# Code understanding, impact analysis, refactoring, documentation

## 1. Traced requirements (use the graph, do not grep documents)
- `python3 tools/kg.py impact <ID|file> [--app <name>]`, `explain`, `path`, `query`. Or the MCP server `dev-team-knowledge-graph`.
- The graph is a traceability view (BRD, FSD, TSD, code, test). It is NOT a call graph. Say so in the answer.
- Say whether each edge is `declared` (from a document or source) or `inferred` (from a rule).

## 2. Source that the graph does not parse
`tools/build_graph.py` (TEXT_EXT, CODE_SRC_EXT) reads `.go`, `.sql`, `.ts` and other text files for requirement IDs only.
Import edges are built only for `.ts/.tsx/.js/.jsx`. RPGLE, SQLRPGLE, DDS and CLLE extensions are not in the list, so
those sources are NOT in the graph until the list is extended (and then only ID links, not CALL edges).
For those sources build the call picture by reading:
- IBM i: `CALL`/`CALLP`, `/COPY`, `DCL-PR`, binding directories, files in F-specs or `DCL-F`, SQL tables.
- Go: package imports, interface implementations, handler registration.
- TypeScript: imports, route tables, the dependency container.
Use `FindReferencingSymbols` / `grep` for references. State what was read and what was not.

## 3. Impact answer format
Changed item -> directly affected (callers, files, fields, API payload) -> indirectly affected -> tests to re-run -> unknowns.
Stop at "unknown" rather than guessing.

## 4. Refactoring
Behaviour must not change. List the existing tests first; if there are none, write characterization tests before editing.
Small steps, one `git diff --stat` per step, rerun tests after each.

## 5. Documentation from source
Program spec, data dictionary, API spec (OpenAPI), ERD and sequence diagram (mermaid) from the code actually read.
Mark anything inferred as "inferred". Cite file and line.

## 6. Done checklist
Method stated (graph or reading), declared vs inferred stated, tests to re-run listed, unknowns listed.
