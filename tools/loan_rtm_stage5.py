#!/usr/bin/env python3
"""Stage 5 (G5) RTM workbook for the loan app: fills the UT column (UT-LON / IT-LON / CT-LON) from the real test sources and Vitest evidence,
closes RF-021/024/025/032, registers RF-033 result and RF-034..RF-041, ASM-057, OQ-037 and adds the G5 handoff.
Builds on the stage 4 data (runs the stage 4 script up to the workbook definition). FT column stays empty until stage 6."""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
src = (HERE / "loan_rtm_stage4.py").read_text()
ns = {"__file__": str(HERE / "loan_rtm_stage4.py"), "__name__": "stage4"}
exec(compile(src[:src.index('H = ["BR"')], "loan_rtm_stage4.py", "exec"), ns)

from xlsx_write import write_workbook   # noqa: E402

ROOT, CODE = ns["ROOT"], ns["CODE"]
rows, fr_rows, nf_rows, api_rows = ns["rows"], ns["fr_rows"], ns["nf_rows"], ns["api_rows"]
comp_rows2, asm, oq, dec, rf = ns["comp_rows2"], ns["asm"], ns["oq"], ns["dec"], ns["rf"]
int_rows, ent_rows = ns["int_rows"], ns["ent_rows"]
handoff_g2, handoff_g3, handoff_g4 = ns["handoff_g2"], ns["handoff_g3"], ns["handoff_g4"]
H = ["BR", "Business requirement", "Process area", "BR status", "BRD source ref", "FR (FSD)", "SC (FSD)", "Planned FSD tests", "API (TSD)", "Code", "UT", "FT", "TC / ENT (TSD)", "Gap"]

# ---- tests, from the real sources (titles) and the run evidence (status)
EV = CODE / "evidence/unit-test"
status = {}
for jf in ("vitest-backend.json", "vitest-frontend.json"):
    d = json.loads((EV / jf).read_text())
    for tr in d["testResults"]:
        for a in tr["assertionResults"]:
            m = re.match(r"((?:UT|IT|CT)-LON-\d{3})\b", a["title"])
            if m:
                status[m.group(1)] = (a["status"], " > ".join(a["ancestorTitles"]), a["title"])
assert len(status) == 315 and all(v[0] == "passed" for v in status.values())

by_tag, by_api = {}, {}
for tid, (_s, suite, title) in status.items():
    for t in set(re.findall(r"LON-(?:NF|F)\d\d", title)):
        by_tag.setdefault("LON-" + t[4:] if not t.startswith("LON-") else t, []).append(tid)
    if tid.startswith("IT-"):
        for part in re.findall(r"API-\d\d(?:\.\.API-\d\d)?", suite + " " + title):
            a, _, b = part.partition("..")
            lo = int(a[4:]); hi = int(b[4:]) if b else lo
            for n in range(lo, hi + 1):
                by_api.setdefault("API-%02d" % n, set()).add(tid)


def ids_text(ids, n=6):
    ids = sorted(set(ids))
    if not ids:
        return ""
    return ", ".join(ids[:n]) + (" (+%d)" % (len(ids) - n) if len(ids) > n else "")


fr_tests = {}
for r in fr_rows:                                   # [0]=FR [8]=UT [11]=Gap
    ids = by_tag.get(r[0], [])
    fr_tests[r[0]] = ids
    r[8] = ids_text(ids)
    r[11] = "FT pending (stage 6)" if ids else "NO TEST - GAP"
for r in nf_rows:                                   # [0]=NF [5]=UT [7]=Gap
    ids = by_tag.get(r[0], [])
    r[5] = ids_text(ids)
    r[7] = "FT pending (stage 6)" if ids else "No automated test (CSS only, RF-035); FT planned at stage 6"
for r in api_rows:                                  # [0]=API [7]=UT / IT
    ids = by_api.get(r[0], set())
    r[7] = ids_text(ids, 4) if ids else "NO TEST - GAP"
for r in rows:                                      # BR rows [5]=FR list [10]=UT [13]=Gap
    frs = [x.strip() for x in str(r[5]).replace("\n", ",").split(",") if x.strip().startswith("LON-")]
    ids = sorted({t for f in frs for t in fr_tests.get(f, [])})
    r[10] = "%d tests" % len(ids) if ids else ""
    if r[9] and ids:
        r[13] = "FT pending (stage 6)"
    elif r[9]:
        r[13] = "NO TEST - GAP"
api_gaps = [r[0] for r in api_rows if r[7] == "NO TEST - GAP"]
fr_gaps = [r[0] for r in fr_rows if r[11] == "NO TEST - GAP"]

# ---- findings: update statuses, add new ones
for g in rf:
    if g[0] in ("RF-025", "RF-032"):
        g[5] = "Closed (stage 5)"
    elif g[0] == "RF-024":
        g[5] = "Partly addressed (82 jsdom tests); see RF-040"
    elif g[0] == "RF-033":
        g[5] = "Closed - IT-LON-088 and IT-LON-141 pass, no guard needed"
    elif g[0] == "RF-021":
        g[5] = "Closed - UT / IT / CT ids per function are in RTM sheet FR (column UT) and the Unit Test coverage matrix"
NEW_RF = [
    ("RF-034", "Low", "Report and search dates use Date.parse, so an impossible date such as 2026-02-30 is accepted while 2026-13-01 is rejected.", "reports.service.ts isoDate; applications.rules.ts isIsoDate", "Decide in OQ-037 whether to tighten."),
    ("RF-035", "Medium", "LON-NF10 (responsive layout, 360 px to desktop) has no automated test; it is CSS only.", "Unit Test document, Coverage Matrix", "Cover it with functional test cases at stage 6."),
    ("RF-036", "Low", "IT-LON-075 and IT-LON-081 set analyst_id / reviewer_id directly in the test database to reach the segregation state.", "credit-approval-recontest.test.ts, letters-offers-disbursement.test.ts", "Service rule tested; the full path is for the functional test script."),
    ("RF-037", "Low", "Positive / Negative in Testing Type is derived from title keywords (ASM-057).", "tools/loan_ut_docx.py", "Tech Lead may relabel."),
    ("RF-038", "Info", "The 78 pre-assigned TSxx-TCnnn ids of the FSD acceptance criteria are not defined until the Functional Test Script exists.", "graph warnings", "Defined at stage 6."),
    ("RF-039", "Low", "No code-coverage tool was run; coverage means requirement tags in test titles.", "docs/test-report.md s.3.2", "Add a coverage run if the bank wants a percentage."),
    ("RF-040", "Medium", "The UI is tested only in jsdom with mocked API modules; no real browser, proxy or layout check.", "docs/test-report.md s.5", "Functional test script (stage 6) walks the screens."),
    ("RF-041", "Info", "Result pictures are cards rendered from the Vitest JSON of this run, not terminal screenshots.", "tools/loan_ut_cards.py", "Same approach as the reference document."),
]
for g in NEW_RF:
    rf.append([g[0], g[1], g[2], g[3], g[4], "Open"])
asm.append(["ASM-057", "Testing Type Positive / Negative in the Unit Test document is assigned from keywords in the test title; Unit / Integration (API) / Component (UI) follow the id prefix.",
            "Unit Test document, Testing Type column", "Tech Lead", "Unit Test s.Short Description (stage 5)", "Open - needs confirmation"])
oq.append(["OQ-037", "Should an impossible calendar date (2026-02-30) be rejected with 400 in report ranges and application dates?", "Report and application date validation",
           "RF-034", "BA / Tech Lead", "Unit Test (stage 5)", "Open"])

n_un = sum(1 for k in status if k.startswith("UT-")); n_it = sum(1 for k in status if k.startswith("IT-")); n_ct = sum(1 for k in status if k.startswith("CT-"))
handoff_g5 = [
    ["From", "Developer / Unit Tester"],
    ["To", "QA / Functional Tester"],
    ["Artifact / Version / Status", "Unit Test document 03_Unit_Test_Retail_Credit_Loan_Application.docx - v1.0 - Approved (G5, user approval)"],
    ["Ready to use", f"{len(status)} automated tests, {len(status)} passed, 0 failed (UT-LON {n_un}, IT-LON {n_it}, CT-LON {n_ct}); every FR and NFR cited by at least one test except LON-NF10; evidence in code/evidence/unit-test/; coverage matrix and docs/test-report.md; typecheck clean"],
    ["Use with care", "LON-NF10 has no automated test (RF-035). UI tested in jsdom only (RF-040). Segregation tests set DB state directly (RF-036). Impossible dates accepted (RF-034, OQ-037). Positive / Negative labels are keyword-derived (ASM-057). Test ids TSxx-TCnnn still undefined (RF-038)"],
    ["Open items blocking", "None blocking stage 6. OQ-037 and earlier OQs remain open"],
    ["Gate result", "G5: Pass with findings (recommendation) - evidence: Unit Test document sections Execution Report and Coverage Matrix; code/evidence/unit-test/*.json; docs/test-report.md s.2, s.3, s.6c. Approved by the user at G5."],
]

write_workbook(ROOT / "rtm" / "RTM_loan.xlsx", [
    ("RTM", H, rows, [9, 60, 18, 24, 34, 22, 20, 18, 30, 14, 12, 10, 40, 34]),
    ("FR", ["FR", "Function", "BR", "Screens", "Rules", "Acceptance criteria tests", "API", "Code (B=backend/src, F=frontend/src)", "UT / IT / CT", "FT", "TC / ENT", "Gap"], fr_rows, [10, 40, 24, 16, 36, 40, 24, 70, 60, 10, 40, 30]),
    ("NFR", ["NF", "Requirement", "TC (TSD)", "API", "Code", "UT / IT / CT", "FT", "Gap"], nf_rows, [10, 36, 18, 12, 70, 50, 10, 40]),
    ("API", ["API", "Method path", "Purpose", "Roles", "TC", "FR / NF", "Code", "IT (API tests)", "FT"], api_rows, [9, 46, 60, 36, 8, 22, 60, 44, 10]),
    ("TC", ["TC", "Component", "Code location (TSD plan)", "Functions", "Files with Implements header"], comp_rows2, [8, 40, 80, 40, 14]),
    ("ENT", ["ENT", "Table", "Description", "Functions"], ent_rows, [8, 26, 50, 30]),
    ("INT", ["INT", "System", "Direction", "Port", "Used by", "FSD basis"], int_rows, [8, 32, 12, 50, 10, 24]),
    ("Assumptions", ["ID", "Assumption", "Why needed / used in", "Confirm with", "Source", "Status"], asm, [10, 70, 40, 28, 12, 30]),
    ("Open Questions", ["ID", "Question", "Affects", "Related", "Owner", "Source", "Status"], oq, [10, 70, 36, 22, 24, 12, 10]),
    ("Decision Log", ["ID", "Date", "Decision", "Basis", "Status"], dec, [10, 12, 80, 22, 30]),
    ("Review Findings", ["ID", "Severity", "Finding", "Evidence", "Recommendation", "Status"], rf, [10, 10, 70, 24, 60, 30]),
    ("Handoff G2", ["Field", "Value"], handoff_g2, [28, 110]),
    ("Handoff G3", ["Field", "Value"], handoff_g3, [28, 110]),
    ("Handoff G4", ["Field", "Value"], handoff_g4, [28, 110]),
    ("Handoff G5", ["Field", "Value"], handoff_g5, [28, 110]),
])
print("tests", len(status), "| FR without test:", fr_gaps, "| API without IT:", api_gaps,
      "| NF without test:", [r[0] for r in nf_rows if not r[5]], "| ASM", len(asm), "OQ", len(oq), "RF", len(rf))
