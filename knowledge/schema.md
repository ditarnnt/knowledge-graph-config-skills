# Graph Schema

Aligned with `playbook/02_Bob_Role_Based_SDLC_Process_Playbook.docx`. `tools/build_graph.py` is the
executable definition of the ID families; keep both in sync.

## Document types (node kind = `document`)

| `type` value  | Meaning                                         | Folder         | Format            |
|---------------|-------------------------------------------------|----------------|-------------------|
| `brd`         | Business Requirement Document                   | `brd/`         | .docx             |
| `fsd`         | Functional Specification Document               | `fsd/`         | .docx (template)  |
| `tsd`         | Technical Specification Document                | `tsd/`         | .docx (template)  |
| `code`        | Source code (whole app, incl. `docs/`)          | `code/`        | source files      |
| `unit-test`   | Unit test files and the Unit Test document      | `unit-test/`   | tests + .docx     |
| `unit-review` | Functional Test Script + review findings        | `unit-review/` | .xlsx             |
| `rtm`         | Requirements Traceability Matrix workbook       | `rtm/`         | .xlsx             |

Word and Excel files are read through `tools/office_text.py` (tables included). `app` and `type` are
inferred from the folder path; front matter is only needed for markdown / code files.

## Item IDs (node kind = `item`)

IDs link the documents. Families seen in the reference app and the playbook:

| Family                         | Item                              | Defined in        |
|--------------------------------|-----------------------------------|-------------------|
| `BR-nnn`                       | Business requirement              | BRD               |
| `HD-Fnn` / `FR-nnn`, `HD-NFnn` | Feature / functional requirement  | FSD               |
| `US-nn`                        | User story                        | FSD               |
| `BRL-nn(n)`                    | Business rule                     | FSD               |
| `SC-nn`                        | Scenario                          | FSD               |
| `TC-nn`                        | Technical component               | TSD               |
| `API-nn(n)`                    | API endpoint                      | TSD               |
| `ENT-nn`, `INT-nn`             | Entity, integration               | TSD               |
| `UT-HD-nnn` / `UT-nnn`         | Unit test                         | unit-test         |
| `IT-HD-nnn`, `CT-HD-nnn`       | Integration / component test      | unit-test         |
| `TSnn-TCnnn`                   | Functional test case              | unit-review       |
| `ASM-nnn`, `OQ-nnn`            | Assumption, open question         | any               |
| `DEC-nnn`, `RF-nnn`            | Decision, review finding          | RTM workbook      |
| `BUG-HD-nnn`                   | Defect                            | unit-test / review|

For a new app replace `HD` with the app code (e.g. `FLX-F01`, `UT-FLX-001`). IDs are stable: never reused,
never renumbered.

An ID is **defined** where it starts a heading, list item or table row. Anywhere else it is a **reference**.
In a register table (ASM, OQ, DEC, RF) the row's own register ID is its definition, even if the row also
contains test IDs. A `BUG-` ID is defined where a defect is recorded.

## Node fields

| Field     | Nodes    | Meaning                                                                 |
|-----------|----------|-------------------------------------------------------------------------|
| `src`     | item     | file where the item is defined                                          |
| `snippet` | item     | the defining text (shortened)                                           |
| `symbols` | code doc | exported symbols of the file (functions, classes, constants)            |
| `path`    | document | file path relative to the workspace                                     |

## Edges

| Edge           | From -> To            | How it is created                              |
|----------------|-----------------------|------------------------------------------------|
| `defines`      | document -> item      | ID in defining position                        |
| `references`   | document -> item      | ID mentioned elsewhere in the document         |
| `derives_from` | document -> document  | front matter, or inferred through the chain    |
| `belongs_to`   | document -> app       | folder name                                    |
| `traces_to`    | item -> item          | defining line also mentions another ID         |
| `imports`      | code doc -> code doc  | import / require statement resolved to a file under `code/` |

Every edge carries `prov` and `conf`:

- `prov = declared`: read from a document or source file (front matter, ID in text, import statement).
- `prov = inferred`: derived by a rule (for example the artifact chain). `conf` is 0..1; treat low values as hints.

The code graph is **file-level**: `imports` edges and an exported-symbol list, for `.ts/.tsx/.js/.jsx` files under
`code/` (not `*.config.*` or `.d.ts`). It is not a function-level call graph. A code file is linked to a requirement
when it cites the ID (header comment, test name).

Expected chain: `BR -> FR/HD-F -> BRL/SC -> TC/API/ENT -> code -> UT/IT -> TSnn-TCnnn`.

## Coverage gaps (`tools/kg.py gaps`)

| Kind           | Meaning                                                              |
|----------------|----------------------------------------------------------------------|
| `undefined-id` | ID referenced but never defined in any scanned document              |
| `br-no-fr`     | business requirement with no functional requirement                  |
| `fr-no-test`   | functional requirement with no unit test or functional test case     |
| `api-no-code`  | API in the TSD that no code file cites                               |

Each gap has a stable key `kind:app:ID`. `knowledge/graph/gaps.baseline.json` lists accepted gaps; CI fails on any gap not in it.

## Reuse rule for generation

Bob keeps the **structure, section order, ID families, depth and tone** of the reference documents and
replaces only the **domain content** for the new application. No reference domain terms in the new app.
