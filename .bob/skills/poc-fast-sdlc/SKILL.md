---
name: poc-fast-sdlc
description: Use when generating a new app through the BRD, FSD, TSD, code, unit test and functional test stages and the user wants it faster, or says "fast mode", "too slow", "speed up", "generate from BRD to code", "SDLC support", "pembuatan dokumen spek". Cuts time without skipping gates, and logs time per stage.
---

# POC fast SDLC

This does NOT relax `knowledge/WORKFLOW.md`: stable IDs, no invented test results and mock adapters all stay.
It removes waste inside each stage.

Gates: in the normal flow Bob pauses at each gate. In AUTORUN (the user points at `knowledge/generated/<app>/brd/` and asks
for stages) Bob asks nothing and does not pause; gate results are recommendations, documents stay Draft, and the user
approves once at the end. See AUTORUN in `.bob/custom_modes.yaml`.
A full BRD-to-code run took 1 h 25 m to 2 h 5 m in earlier runs, almost all of it model-written content. Measure it again with the log below.

## 1. Time every stage
- Before a stage: `python3 tools/poc_log.py start <app> <stage>`
- After the gate summary: `python3 tools/poc_log.py end <app> <stage> --note "<what ran>"`
- Add `--tokens` / `--bobcoins` only with a number read from the Bob usage display. Never estimate.
- Add one `Timing:` line to the `knowledge/context-history.md` entry for the stage.

## 2. Read once, then grep
- Convert each reference or input document once: `python3 tools/office_text.py <file> > .bob/tmp/<app>_<type>.txt`
  and search that text. Do not re-open the same docx each stage.
- The FSD content modules (`tools/<app>_fsd/content_*.py`) are the source of truth for IDs. The TSD builder
  already imports them. Import, do not retype, functions, rules, screens and APIs.

## 3. Write each fact once
- Keep one compact ID list per app (functions, BRL, APIs, entities, screens, integrations). Later stages
  and `docs/traceability.md` are produced from it by script. Do not re-derive it in prose per stage.
- Prefer a script that renders a table from the data over typing the table.

## 4. Parallel work inside a stage (never across a gate)
Use `spawn_subagent` only for work with disjoint files and a fixed contract:
| Stage | Split | Contract the subagents share |
|---|---|---|
| 3 TSD | content_arch, content_api, content_gate, diagrams | IDs from the approved FSD |
| 4 code | one subagent per build wave or backend module; one for the frontend | TSD API list and `ports.ts`-style adapter interfaces |
| 5 and 6 | unit tests and the Functional Test Script | both depend only on approved FSD, TSD and code |
Rules: one owner per file. The parent writes the shared files (app wiring, route index, container, package.json)
after the subagents return, then runs one typecheck, build and test pass.

## 5. Scaffold, then write logic
For each backend module generate `routes, controller, schema, types, repository` from the TSD API and entity
rows with a script, and hand-write only `*.service.ts` and rule files. Check `git diff --stat` after.

## 6. Build once
Fix content first, then run the docx builder once. Do not rebuild after each small edit.
Promote to Approved with the builder flag (`FSD_APPROVED=1`, `TSD_APPROVED=1`), nothing else changes.

## 7. Verify once, at the end of the stage
One command for typecheck, build and tests. Report real output only.

## 8. Short output
Gate summary as tables, no recap of what the user just approved.
If the user says "approve G2 and G3 together", proceed. Never assume it.
