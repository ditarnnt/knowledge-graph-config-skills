# Dev Team Workflow (Bob Role-Based SDLC)

Source: `knowledge/playbook/02_Bob_Role_Based_SDLC_Process_Playbook.docx` (v0.1 Draft). This file is the
working summary Bob follows. If the two differ, the playbook wins; tell the user.

## Central rules

1. Every artifact is generated from the previous APPROVED artifact. If the input is not approved, stop.
   Exception, AUTORUN (user points at `knowledge/generated/<app>/brd/` and asks for stages): the user's request counts as
   approval of the BRD only. Later stages use the previous Draft as input, recorded as an ASM. No document is marked
   Approved until the user approves at the end. Details: AUTORUN in `.bob/custom_modes.yaml`. This is a POC deviation from
   the playbook; the playbook wins if the two are in conflict, so tell the user.
2. Every development activity traces to a business requirement (BR).
3. Every generated application must run and be testable. External systems are MOCK adapters.
4. Bob never self-certifies. Gate results name the evidence (file, section, test output).
5. Never fabricate test results. A test is not "Passed" until it was really run.
6. Ambiguity is never resolved silently: ask the user, or record a labelled assumption (ASM-nnn).
7. Do not copy the reference domain (HelpDesk Lite entities, rules, wording) into the new app.
8. Before changing a requirement, API or code file, check the graph: `python3 tools/kg.py impact <ID|file>`. Do not add new coverage gaps (`python3 tools/kg.py gaps --baseline knowledge/graph/gaps.baseline.json --check`).

## Stages, roles and gates

| # | Role                          | Input (approved)             | Output                                   | Template / format                              | Gate |
|---|-------------------------------|------------------------------|------------------------------------------|------------------------------------------------|------|
| 1 | Business User                 | user description             | BRD (.docx)                              | reference BRD                                  | G1   |
| 2 | BA / Scrum Master             | BRD                          | FSD (.docx)                              | `templates/Template_FSD.docx`                  | G2   |
| 3 | Technical / System Analyst    | FSD                          | TSD (.docx)                              | `templates/Template_TSD.docx`                  | G3   |
| 4 | Software Developer            | TSD                          | source code (runnable app)               | reference app layout                           | G4   |
| 5 | Developer / Unit Tester       | code                         | unit tests + Unit Test doc (.docx)       | `templates/Template_Unit_Test.docx`            | G5   |
| 6 | QA / Functional Tester        | FSD, TSD, code               | Functional Test Script (.xlsx)           | `templates/Template_Functional_Test_Script.xlsx`| G6   |

Stage 6 is the folder `unit-review/` in the knowledge graph (Functional Test Script plus review findings RF-nnn).

## Common loop (every stage, 8 steps)

1. Confirm input: is the previous artifact approved? If not, stop.
2. Extract and analyse the input and the reference artifact of the same type.
3. Summarise and map: build the mapping table (BRD->FSD, FSD->TSD, TSD->Code, ...), raise ASM / OQ entries.
4. Generate on the official template (or reference structure), same headings, tables and ID style.
5. Self-check against the checklist for that stage.
6. Quality gate: record findings as RF-nnn with severity and the evidence.
7. Escalate ambiguity (ask or labelled ASM). Never guess silently.
8. Handoff note (format below), then STOP for user approval.

## Handoff note format

```
From: <role> -> To: <next role>
Artifact: <name>  Version: <x.y>  Status: Draft | In Review | Approved | Baselined
Ready to use: <what the next role can rely on>
Use with care: <assumptions, soft spots>
Open items blocking: <OQ-nnn list or "none">
Gate result: <G#: Pass | Pass with findings | Fail> - evidence: <where>
```

## IDs (stable, never reused or renumbered)

BR-nnn (BRD); FR-nnn, US-nn, BRL-nnn, SC-nn (FSD); TC-nn, API-nnn, ENT-nn, INT-nn (TSD);
UT-nnn (in the unit test title); TSnn-TCnnn (functional test); ASM-nnn, OQ-nnn, DEC-nnn, RF-nnn (registers).
The reference app (HelpDesk Lite) uses prefixed forms such as HD-Fnn, UT-HD-nnn, IT-HD-nnn, BRL-nn, SC-nn.
For a new app use the playbook form with the app code, e.g. `FLX-F01`, `UT-FLX-001`, and keep the same families.
See `schema.md`.

## Registers and mappings (one workbook per project: `RTM_<project>.xlsx`)

BRD->FSD mapping, FSD->TSD mapping, TSD->Code mapping, RTM (BR -> FR -> TC -> API -> code -> UT -> FT),
Assumptions and Open Questions, Decision Log, Review Findings Log, Change Impact Assessment.
The RTM must make gaps visible (a BR with no FR, an FR with no test).

## Lifecycle and naming

Draft -> In Review -> Approved -> Baselined. Version 0.x until first approval, 1.0 on approval, +0.1 per approved change.
File names: `<nn>_<Artifact>_<Project>.<ext>`, e.g. `01_BRD_Fleksi_Aktif.docx`.

## Output location

`knowledge/generated/<new-app>/{brd,fsd,tsd,code,unit-test,unit-review}/` plus `rtm/RTM_<new-app>.xlsx`.

## Stage checklists

- BRD: business language only, no technical terms; each BR testable; scope in/out; ASM/OQ listed.
- FSD: every FR cites a BR; user stories, business rules (BRL), scenarios (SC), screens, API list; official template sections all filled or marked N/A.
- TSD: every TC/API/ENT/INT cites an FR; stack = reference stack as a POC design decision (React+TS+Vite, Node+Express+TS, SQLite/PostgreSQL-ready, Vitest), not a [Client] standard; mock adapters for every external system.
- Code: follows TSD layering and naming; builds and starts; every endpoint in the TSD exists; docs/ with traceability.md, architecture.md, api.md, data-model.md, conventions.md.
- Unit test: happy path, validation, boundary, failure; test title carries the UT id and FR; tests run and the real result goes in the Unit Test doc and docs/test-report.md.
- Functional Test Script: columns as in the template (Ref FSD, Ref TSD API, role, steps, expected); Status stays `Belum Dijalankan` until really executed; cover every FR and BRL.
- End-to-end consistency gate: RTM shows no unexplained gaps.

## POC scorecard (0-3 each, filled with the user, not by Bob alone)

usable-as-next-input, fidelity to reference, traceability, template compliance, executability, effort saved.

## Pitfalls

- No technical terms in the BRD.
- Do not copy the reference domain.
- Title text in Word templates is often split across runs: edit per run, do not overwrite paragraph text.
- Template schema warnings from `office_read mode:validate` pre-exist in the official templates; they are not caused by Bob.

## Prompt template

```
Follow knowledge/WORKFLOW.md.
Reference app: help-desk
New app: <new-app-name>
Description: <business description>
Stack: same as reference
Run stages: 1 to 6 (pause after each for approval)
```
