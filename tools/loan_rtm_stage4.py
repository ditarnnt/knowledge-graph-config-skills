#!/usr/bin/env python3
"""Stage 4 (G4) RTM workbook for the loan app: fills the Code column from the real 'Implements:' headers of the source files,
registers ASM-056 and findings RF-024..RF-033, and adds the G4 handoff. UT / FT columns stay empty until their stage.
Builds on the stage 3 data (runs the stage 3 script up to the workbook definition)."""
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
src = (HERE / "loan_rtm_stage3.py").read_text()
ns = {"__file__": str(HERE / "loan_rtm_stage3.py"), "__name__": "stage3"}
exec(compile(src[:src.index("H = [\"BR\"")], "loan_rtm_stage3.py", "exec"), ns)

from xlsx_write import write_workbook   # noqa: E402

ROOT = ns["ROOT"]
CODE = ROOT / "code"
rows, fr_rows, nf_rows, api_rows = ns["rows"], ns["fr_rows"], ns["nf_rows"], ns["api_rows"]
comp_rows, asm, oq, dec, rf = ns["comp_rows"], ns["asm"], ns["oq"], ns["dec"], ns["rf"]
int_rows, ent_rows = ns["int_rows"], ns["ent_rows"]
handoff_g2, handoff_g3 = ns["handoff_g2"], ns["handoff_g3"]

# ---- ID -> source files, from the Implements headers (the same source tools/build_graph.py reads)
IDS = {}
n_files = 0
for base in (CODE / "backend/src", CODE / "frontend/src"):
    for f in sorted(base.rglob("*")):
        if f.suffix not in (".ts", ".tsx"):
            continue
        n_files += 1
        head = f.read_text(encoding="utf-8").split("*/", 1)[0]
        m = re.search(r"Implements:(.*)", head, re.S)
        if not m:
            continue
        rel = str(f.relative_to(CODE)).replace("backend/src/", "B/").replace("frontend/src/", "F/")
        for i in set(re.findall(r"\b(?:LON-N?F\d{2}|TC-\d{2}|API-\d{2}|BRL-\d{2}|ENT-\d{2}|INT-\d{2})\b", m.group(1))):
            IDS.setdefault(i, []).append(rel)


def files(ids):
    out = set()
    for i in ids:
        out.update(IDS.get(i, []))
    return sorted(out)


def short(fs, n=4):
    return ", ".join(fs[:n]) + (f" (+{len(fs) - n})" if len(fs) > n else "")


# ---- Code column
for r in fr_rows:                                  # [0]=FR  [7]=Code  [11]=Gap
    fs = files([r[0]])
    r[7] = short(fs) if fs else ""
    r[11] = "UT / FT pending (stages 5-6)" if fs else "NO CODE - GAP"
for r in nf_rows:                                  # [0]=NF  [4]=Code  [7]=Gap
    fs = files([r[0]])
    r[4] = short(fs) if fs else ""
    r[7] = "UT / FT pending (stages 5-6)" if fs else "NO CODE - GAP"
for r in api_rows:                                 # [0]=API [6]=Code
    fs = files([r[0]])
    r[6] = short(fs, 3) if fs else ""
fr_files = {r[0]: files([r[0]]) for r in fr_rows}
for r in rows:                                     # BR rows: [5]=FR list  [9]=Code  [13]=Gap
    frs = [x.strip() for x in str(r[5]).replace("\n", ",").split(",") if x.strip().startswith("LON-")]
    fs = sorted({f for x in frs for f in fr_files.get(x, [])})
    r[9] = f"{len(fs)} files" if fs else ""
    if not fs:
        r[13] = "NO CODE - GAP"
    elif "pending" in str(r[13]):
        r[13] = "UT / FT pending (stages 5-6)"
comp_rows2 = []
for c in comp_rows:                                # [0]=TC [1]=component [2]=planned location [3]=functions
    fs = files([c[0]])
    comp_rows2.append(c + [str(len(fs)) + " files"])

# ---- assumption, findings, decisions
asm.append(["ASM-056", "A recontest accepted back into DATA_CHECK clears the previous check results and runs the nine checks again.",
            "Code: checks.service.ts reopen(); needed so stale results do not decide the re-assessment", "Credit Risk / BA", "Code s.4 (stage 4)",
            "Open - needs confirmation"])

RF = [
    ("RF-024", "Medium", "The 77 frontend files are verified by type checking and a production build only; no page has been opened in a browser.", "docs/test-report.md s.2, s.5", "Stage 5 component tests and a browser walk-through at stage 6."),
    ("RF-025", "Medium", "Manual API verification used scratch scripts that are not delivered, so a reviewer cannot repeat it.", "docs/test-report.md s.4", "Stage 5 replaces it with committed Vitest tests."),
    ("RF-026", "Low", "ASM-056 was cited in code but not registered.", "checks.service.ts reopen()", "Registered in this RTM (sheet Assumptions); confirm with Credit Risk."),
    ("RF-027", "Info", "GET /settings and GET /settings/checks return 404; they are not in the approved TSD.", "TSD s.6", "As designed. No action."),
    ("RF-028", "Info", "No POST /applications/:id/verification/reject route; a FAILED verification result rejects automatically.", "TSD s.6, BRL-34..36", "As designed. No action."),
    ("RF-029", "Low", "Credit reject is allowed only on a TOB fail or when there is no lending capacity.", "credit.service.ts", "Confirm with the business that this matches BRL-38 and BRL-44."),
    ("RF-030", "Low", "The demo password is written in README and seed data.", "README.md", "Acceptable for a synthetic POC; never reuse."),
    ("RF-031", "Low", "node:sqlite prints an experimental warning on every start.", "docs/test-report.md s.2 row 1", "POC decision; the data layer is PostgreSQL-ready."),
    ("RF-033", "Info", "LON-NF12 (idempotent generation) is implemented for the loan account and CEMTEX record by an explicit 409 guard. For letters it relies on the status guard (SKK is generated only on the Approve transition; PK only on offer acceptance); Return creates a new version by design. No explicit duplicate guard in generateReviewed().", "disbursement.service.ts, letters.service.ts", "Stage 5 adds a test that repeats Approve and offer acceptance; add a guard if it fails."),
    ("RF-032", "Low", "npm test exits 1 until stage 5 adds test files (Vitest fails on an empty set).", "docs/test-report.md s.2 row 4", "Resolved by stage 5."),
]
for g in RF:
    rf.append([g[0], g[1], g[2], g[3], g[4], "Open"])

n_be = len(list((CODE / "backend/src").rglob("*.ts")))
n_fe = len(list((CODE / "frontend/src").rglob("*.ts*")))
no_code = [r[0] for r in fr_rows if not r[7]]
handoff_g4 = [
    ["From", "Software Developer"],
    ["To", "Developer / Unit Tester"],
    ["Artifact / Version / Status", "Code, folder knowledge/generated/loan/code - v1.0 - Approved (G4, user approval)"],
    ["Ready to use", f"{n_be} backend and {n_fe} frontend source files, each with an 'Implements:' header; 64/64 APIs answer; typecheck and build clean; docs/ has traceability, architecture, api, data-model, conventions, test-report; seed and reset scripts"],
    ["Use with care", "No automated test exists (RF-032). UI not seen in a browser (RF-024). Manual API checks used scratch scripts (RF-025). ASM-056 unconfirmed. node:sqlite is experimental (RF-031)"],
    ["Open items blocking", "None blocking stage 5. OQ-033..036 and earlier OQs remain open"],
    ["Gate result", "G4: Pass with findings (recommendation) - evidence: docs/test-report.md s.2, s.4, s.6; sheet 'Review Findings' (RF-024..RF-033). Approved by the user at G4."],
]

H = ["BR", "Business requirement", "Process area", "BR status", "BRD source ref", "FR (FSD)", "SC (FSD)", "Planned FSD tests", "API (TSD)", "Code", "UT", "FT", "TC / ENT (TSD)", "Gap"]
write_workbook(ROOT / "rtm" / "RTM_loan.xlsx", [
    ("RTM", H, rows, [9, 60, 18, 24, 34, 22, 20, 18, 30, 14, 10, 10, 40, 34]),
    ("FR", ["FR", "Function", "BR", "Screens", "Rules", "Acceptance criteria tests", "API", "Code (B=backend/src, F=frontend/src)", "UT", "FT", "TC / ENT", "Gap"], fr_rows, [10, 40, 24, 16, 36, 40, 24, 70, 10, 10, 40, 30]),
    ("NFR", ["NF", "Requirement", "TC (TSD)", "API", "Code", "UT", "FT", "Gap"], nf_rows, [10, 36, 18, 12, 70, 10, 10, 30]),
    ("API", ["API", "Method path", "Purpose", "Roles", "TC", "FR / NF", "Code", "UT / IT", "FT"], api_rows, [9, 46, 60, 36, 8, 22, 60, 10, 10]),
    ("TC", ["TC", "Component", "Code location (TSD plan)", "Functions", "Files with Implements header"], comp_rows2, [8, 40, 80, 40, 14]),
    ("ENT", ["ENT", "Table", "Description", "Functions"], ent_rows, [8, 26, 50, 30]),
    ("INT", ["INT", "System", "Direction", "Port", "Used by", "FSD basis"], int_rows, [8, 32, 12, 50, 10, 24]),
    ("Assumptions", ["ID", "Assumption", "Why needed / used in", "Confirm with", "Source", "Status"], asm, [10, 70, 40, 28, 12, 30]),
    ("Open Questions", ["ID", "Question", "Affects", "Related", "Owner", "Source", "Status"], oq, [10, 70, 36, 22, 24, 12, 10]),
    ("Decision Log", ["ID", "Date", "Decision", "Basis", "Status"], dec, [10, 12, 80, 22, 30]),
    ("Review Findings", ["ID", "Severity", "Finding", "Evidence", "Recommendation", "Status"], rf, [10, 10, 70, 24, 60, 14]),
    ("Handoff G2", ["Field", "Value"], handoff_g2, [28, 110]),
    ("Handoff G3", ["Field", "Value"], handoff_g3, [28, 110]),
    ("Handoff G4", ["Field", "Value"], handoff_g4, [28, 110]),
])
miss_api = [r[0] for r in api_rows if not r[6]]
print("files", n_files, "ids with code", len(IDS), "| FR without code:", no_code, "| API without code:", miss_api,
      "| NF without code:", [r[0] for r in nf_rows if not r[4]], "| BR without code:", [r[0] for r in rows if not r[9]],
      "| TC without file:", [c[0] for c in comp_rows2 if c[4].startswith("0")], "| ASM", len(asm), "RF", len(rf))
