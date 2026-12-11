# Dev Team Knowledge Graph

Reference documents (BRD, FSD, TSD, code, unit test, functional test script) are stored here as a traceable
graph. Bob reads the graph and the examples, then generates the same artifact set for a **different application**,
following `playbook/02_Bob_Role_Based_SDLC_Process_Playbook.docx`.

## Folder layout

```
knowledge/
├── README.md              <- this file
├── WORKFLOW.md            <- the 6-stage role/gate process Bob follows (summary of the playbook)
├── schema.md              <- node types, edge types, ID families
├── context-history.md     <- running log (append only)
├── playbook/              <- the Role-Based SDLC Process Playbook (.docx)
├── templates/             <- official blank templates: FSD, TSD, Unit Test (.docx), Functional Test Script (.xlsx)
├── examples/<app>/        <- reference app: brd/ fsd/ tsd/ code/ unit-test/ unit-review/
├── generated/<new-app>/   <- Bob's output (same structure + rtm/)
└── graph/                 <- generated: graph.json, graph.md, graph.html (open in a browser),
                              wiki/ (one overview per app), gaps.baseline.json (accepted gaps)
tools/
├── office_text.py         <- reads .docx/.xlsx (tables included) as text
├── build_graph.py         <- scans examples + generated, rebuilds the graph and the wiki
├── kg.py                  <- query / explain / path / impact / gaps / hubs / wiki (CLI)
├── kg_mcp.py              <- the same functions as an MCP server for Bob
├── set_client.py          <- brands generated output with the client name and logo
└── graph_template.html
.bob/
├── mcp.json               <- registers the MCP server (workspace scope)
└── rules/knowledge-graph.md  <- tells Bob when to consult the graph
.github/workflows/knowledge-graph.yml  <- CI: rebuild, fail on new gaps
```

## Can Bob read and write Word / Excel?

- **Read:** yes. `python3 tools/office_text.py <file>` returns paragraphs, tables and sheets as text.
  The built-in `office_read` tool shows paragraphs but only "[Table: N rows]" for tables, so use the script for content.
- **Write:** yes. Bob copies the official template into `knowledge/generated/<app>/...`, fills it per run so
  styles and tables are kept (via `office_edit` or python-docx), validates, and opens it for your review.
  Limits: no openpyxl installed, so Excel is edited via `office_edit`; `office_read mode:validate` shows
  schema warnings that already exist in the official templates.

## Steps

1. Put the reference documents in `knowledge/examples/<app>/{brd,fsd,tsd,code,unit-test,unit-review}/`.
2. Switch to mode **Dev Team Graph** and say: *"Prepare the documents in knowledge/examples/<app>/ for the graph."*
   Bob builds the graph, reports orphans, opens `graph.html`, logs it.
3. Generate a new app:
   > Follow `knowledge/WORKFLOW.md`. Reference app: `help-desk`. New app: `<new-app>`, <business description>.
   > Stack: same as reference. Run stages 1 to 6, pausing after each for approval.
4. After every stage Bob writes a handoff note and waits for your approval (Gate G1..G6).

Manual rebuild: `python3 tools/build_graph.py` then `open knowledge/graph/graph.html`.

## Ask the graph

Python 3 only, no install. Run after a rebuild. For machine output put `--json` before the command (e.g. `python3 tools/kg.py --json impact LON-F10`). Add `--app <name>` when an ID exists in several apps.

| Question                                         | Command                                              |
|--------------------------------------------------|------------------------------------------------------|
| Where is this? (IDs, files, code symbols)        | `python3 tools/kg.py query <text>`                   |
| What is it and what does it link to?             | `python3 tools/kg.py explain LON-F10`                |
| How does A connect to B?                         | `python3 tools/kg.py path BR-019 <test or file>`     |
| What does a change reach, which tests re-run?    | `python3 tools/kg.py impact LON-F10`                 |
| What is not covered?                             | `python3 tools/kg.py gaps`                           |
| Where is a change riskiest?                      | `python3 tools/kg.py hubs`                           |

In `graph.html`, click a node: blue ring = upstream, orange ring = downstream, details panel on the right.
"Show inferred links" is off by default (inferred edges are dashed).
Impact follows the artifact chain BRD, FSD, TSD, code, unit test. It is a traceability view, not a call graph.

## For Bob (MCP) and for the team (CI)

- **MCP:** `.bob/mcp.json` registers `dev-team-knowledge-graph` (tools `graph_query`, `graph_explain`, `graph_path`,
  `graph_impact`, `graph_gaps`, `graph_hubs`, `graph_stats`). `.bob/rules/knowledge-graph.md` makes Bob use it before
  answering traceability questions or generating code for a requirement. Both are shared through git.
- **CI:** `.github/workflows/knowledge-graph.yml` rebuilds the graph and fails when a change adds a coverage gap
  that is not in `knowledge/graph/gaps.baseline.json`. Accept existing gaps with
  `python3 tools/kg.py gaps --write-baseline knowledge/graph/gaps.baseline.json`.
- Commit `graph.json`, `graph.html`, `graph.md` and `wiki/` with the change that caused them, so reviewers see the diff.

## Reuse for a new client demo

All reference documents, templates and tools are client-neutral: the client name appears as the placeholder
`[Client]` and the logo as a grey "[Client] Logo" box.

1. Generate the new app as usual (steps 1-4 above). Keep `templates/`, `examples/` and `playbook/` neutral.
2. Edit `knowledge/client.config.yaml`: set `client_name` and, optionally, `logo` (png/jpg).
3. Brand the generated output only:
   `python3 tools/set_client.py knowledge/generated/<new-app>`
4. `generated/loan/` is a neutral sample output. Do not brand it; copy it first if you need a branded version.
5. Rebuild the graph (`python3 tools/build_graph.py`).

## Notes

- Files are the source of truth; the graph is rebuilt from them.
- `examples/help-desk/` has no BRD. The Retail Credit Loan Application BRD is the input of the `loan` app and
  lives in `generated/loan/brd/`. All other examples (FSD, TSD, code, unit test, functional test) are help-desk.
