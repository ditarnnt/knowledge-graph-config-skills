#!/usr/bin/env python3
"""Stage 6 (G6) RTM workbook for the loan app: fills the FT column from the functional test script, closes RF-035/038 as far as
the script covers them, registers RF-042..RF-048, ASM-058/059, OQ-038..OQ-040 and adds the G6 handoff plus an end-to-end gap check.
Builds on the stage 5 data (runs the stage 5 script up to the workbook write call). Nothing is marked as executed."""
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
src = (HERE / "loan_rtm_stage5.py").read_text()
ns = {"__file__": str(HERE / "loan_rtm_stage5.py"), "__name__": "stage5"}
exec(compile(src[:src.index('write_workbook(ROOT / "rtm"')], "loan_rtm_stage5.py", "exec"), ns)

from xlsx_write import write_workbook          # noqa: E402
from loan_ft.build_cases import ordered, check  # noqa: E402

ROOT = ns["ROOT"]
rows, fr_rows, nf_rows, api_rows = ns["rows"], ns["fr_rows"], ns["nf_rows"], ns["api_rows"]
comp_rows2, asm, oq, dec, rf = ns["comp_rows2"], ns["asm"], ns["oq"], ns["dec"], ns["rf"]
int_rows, ent_rows = ns["int_rows"], ns["ent_rows"]
handoff_g2, handoff_g3, handoff_g4, handoff_g5 = ns["handoff_g2"], ns["handoff_g3"], ns["handoff_g4"], ns["handoff_g5"]
H = ns["H"]
assert not check(), check()

cases = ordered()
N = len(cases)
by_fr, by_api, by_brl = {}, {}, {}
for c in cases:
    for t in re.findall(r"LON-(?:NF|F)\d\d", c["fsd"]):
        by_fr.setdefault(t, []).append(c["tc"])
    for t in re.findall(r"API-\d\d", c["api"]):
        by_api.setdefault(t, []).append(c["tc"])
    for t in re.findall(r"BRL-\d\d", c["fsd"]):
        by_brl.setdefault(t, []).append(c["tc"])


def short(ids, n=5):
    ids = sorted(set(ids))
    return ", ".join(ids[:n]) + (" (+%d)" % (len(ids) - n) if len(ids) > n else "") if ids else ""


# ---- fill FT columns
for r in fr_rows:                      # [0]=FR [9]=FT [11]=Gap
    ids = by_fr.get(r[0], [])
    r[9] = short(ids)
    r[11] = "FT written, not executed" if ids else "NO FUNCTIONAL TEST - GAP"
for r in nf_rows:                      # [0]=NF [6]=FT [7]=Gap
    ids = by_fr.get(r[0], [])
    r[6] = short(ids)
    r[7] = "FT written, not executed" if ids else "NO FUNCTIONAL TEST - GAP"
for r in api_rows:                     # [0]=API [8]=FT
    ids = by_api.get(r[0], [])
    r[8] = short(ids, 4) if ids else "NO FUNCTIONAL TEST - GAP"
for r in rows:                         # BR rows: [5]=FR list [9]=Code [11]=FT [13]=Gap
    frs = [x.strip() for x in str(r[5]).replace("\n", ",").split(",") if x.strip().startswith("LON-")]
    ids = sorted({t for f in frs for t in by_fr.get(f, [])})
    r[11] = "%d cases" % len(ids) if ids else ""
    if r[9] and ids and r[10]:
        r[13] = "FT written, not executed"
    elif r[9] and not ids:
        r[13] = "NO FUNCTIONAL TEST - GAP"
fr_gaps = [r[0] for r in fr_rows if r[11] == "NO FUNCTIONAL TEST - GAP"]
api_gaps = [r[0] for r in api_rows if r[8] == "NO FUNCTIONAL TEST - GAP"]
nf_gaps = [r[0] for r in nf_rows if r[7] == "NO FUNCTIONAL TEST - GAP"]
brl_gaps = ["BRL-%02d" % i for i in range(1, 79) if "BRL-%02d" % i not in by_brl]

# ---- findings
for g in rf:
    if g[0] == "RF-035":
        g[5] = "Addressed by script: TS03-TC004, TS18-TC013 (NF10); open until executed"
    elif g[0] == "RF-038":
        g[5] = "Closed (stage 6) - all 116 pre-assigned TSxx-TCnnn ids are defined in the Functional Test Script"
    elif g[0] == "RF-040":
        g[5] = "Addressed by script (cases walk the screens); open until executed"
NEW_RF = [
    ("RF-042", "Low", "Parameters page shows \"Last change <time>\" only; the FSD criterion TS15-TC002 says \"Last changed ... by <user>\". The user (updated_by) is stored but not shown.",
     "ParameterRow.tsx; FSD F30; TS15-TC002", "Decide whether the user name must be shown (OQ-038); until then TS15-TC002 may fail on the \"by <user>\" part."),
    ("RF-043", "Low", "The search result shows the pager text \"1-N of N\"; the FSD criterion TS17-TC001 says \"N applications match\".",
     "Pagination.tsx; SearchPage.tsx; FSD F35", "Align wording with the FSD or the FSD with the screen (OQ-038)."),
    ("RF-044", "Medium", "The User Administrator is listed in the front-end route guard and menu for Search (ALL_ROLES) but the API refuses the call (search roles exclude USER_ADMIN, FSD F35).",
     "roles.ts NAV_ITEMS; App.tsx route search; search.routes.ts ROLES", "Remove USER_ADMIN from the Search menu and route, or add the role to the API. Test: TS01-TC006, TS17-TC014."),
    ("RF-045", "Low", "No cross-parameter check exists (for example TIER1_MAX above TIER2_MAX, AGE_MIN equal to AGE_MAX). FSD states bounds per parameter only.",
     "parameters.service.ts; BRL-64; TS15-TC010", "Decide in OQ-039; TS15-TC010 is expected to fail until a rule exists."),
    ("RF-046", "Medium", "Several cases need a clock or data shifted in time (TS14-TC004 recontest after 30 days, TS15-TC008 due time over a weekend, TS10-TC008 expiry) or a large data set (TS17-TC013 5,000 rows) that the running application cannot create.",
     "Functional Test Script; code has an injectable clock only in tests", "Provide a date-shifting or seed helper for the test environment (OQ-040), or run these cases by SQL on a copy of the database."),
    ("RF-047", "Low", "Cases TS09-TC006, TS10-TC004 and TS16-TC008 need a temporary role change by the User Administrator because the seed holds no user with two relevant roles.",
     "Functional Test Script", "Restore roles after the case; or add a dual-role demo user (not in scope of the POC)."),
    ("RF-048", "Info", "The script was not executed. All %d cases keep the status Belum Dijalankan; Hasil Aktual, Catatan, Tanggal, Bug ID and Diuji Oleh are empty. Expected results come from the FSD and are cross-checked with the code only for wording and role rules." % N,
     "Functional Test Script, sheet Ringkasan", "A tester runs the cases and records the real status and evidence."),
]
for g in NEW_RF:
    rf.append([g[0], g[1], g[2], g[3], g[4], "Open"])
asm.append(["ASM-058", "Test data for the Functional Test Script: fictitious 16-digit national IDs built from the ASM-045 tail rules (prefix 3171010150 to 3171010153), prepared applications J1-J13, P-xxx and R2 are created through the UI before the case; seed data APP-2026-000001..000010 is used where it fits.",
            "Functional Test Script, sheet Ringkasan", "QA / Tech Lead", "Functional Test Script (stage 6)", "Open - needs confirmation"])
asm.append(["ASM-059", "Expected results follow the FSD acceptance criteria and business rules; screen texts and button labels are taken from the delivered UI. Where code and FSD differ the FSD wins and the difference is a finding (RF-042..RF-045).",
            "Functional Test Script, columns Hasil yang Diharapkan and Note Dev", "BA / QA", "Functional Test Script (stage 6)", "Open - needs confirmation"])
oq.append(["OQ-038", "Must the Parameters page show the user who changed a value, and must the search result show \"N applications match\" as written in the FSD?", "TS15-TC002, TS17-TC001",
           "RF-042, RF-043", "BA", "Functional Test Script (stage 6)", "Open"])
oq.append(["OQ-039", "Is a cross-parameter check required (TIER1_MAX below TIER2_MAX, AGE_MIN below AGE_MAX, TENOR_MIN below TENOR_MAX, PRODUCT_MIN below PRODUCT_MAX)?", "TS15-TC010",
           "RF-045", "Business Administrator / BA", "Functional Test Script (stage 6)", "Open"])
oq.append(["OQ-040", "How does the test team shift time or load a large data set in the test environment (cases TS10-TC008, TS14-TC004, TS15-TC008, TS17-TC013)?", "Execution of four cases",
           "RF-046", "Tech Lead / QA", "Functional Test Script (stage 6)", "Open"])

per = {}
for c in cases:
    per[c["tc"][:4]] = per.get(c["tc"][:4], 0) + 1
npos = sum(c["type"] == "Positive" for c in cases)
handoff_g6 = [
    ["From", "QA / Functional Tester"],
    ["To", "End of chain (test execution by the bank's testers; end-to-end gate)"],
    ["Artifact / Version / Status", "Functional Test Script 04_Functional_Test_Script_Retail_Credit_Loan_Application.xlsx - v1.0 - Approved (G6, user approval)"],
    ["Ready to use", "%d cases in 18 scenarios (%d Positive, %d Negative); all 116 pre-assigned ids of the FSD used; all 38 functions, 12 non-functional items (LON-NF), 78 business rules, 14 SEC controls and 10 NFR items referenced; all 64 APIs referenced; each case has Ref FSD, Ref TSD (API), role, precondition, steps, expected result; Note Dev points to the stage 5 tests." % (N, npos, N - npos)],
    ["Use with care", "Nothing is executed: every Status is Belum Dijalankan (RF-048). Expected results come from the FSD and the delivered UI texts (ASM-059). Known code/FSD differences: RF-042, RF-043, RF-044, RF-045. Cases that need shifted time, a large data set or temporary role changes: RF-046, RF-047. TS03-TC018 is expected to fail until OQ-037 is decided."],
    ["Open items blocking", "None blocking approval of the script. To run all cases: OQ-040. Decisions: OQ-037, OQ-038, OQ-039."],
    ["Gate result", "G6: Pass with findings - evidence: workbook sheet Skenario Pengujian (%d rows, Status all Belum Dijalankan), sheet Ringkasan; coverage check in tools/loan_ft/build_cases.py (0 problems); schema validation passed. Approved by the user at G6." % N],
]
gap_rows = [
    ["FR without functional test", ", ".join(fr_gaps) or "none"],
    ["Non-functional items without functional test", ", ".join(nf_gaps) or "none"],
    ["Business rules without functional test", ", ".join(brl_gaps) or "none"],
    ["APIs without functional test", ", ".join(api_gaps) or "none"],
    ["Pre-assigned FSD test ids not defined", "none"],
    ["Functional cases executed", "0 of %d (by design, RF-048)" % N],
    ["Items not covered by any automated test (stage 5)", "LON-NF10 (covered by TS03-TC004, TS18-TC013); UI in real browser (covered by the script)"],
]

write_workbook(ROOT / "rtm" / "RTM_loan.xlsx", [
    ("RTM", H, rows, [9, 60, 18, 24, 34, 22, 20, 18, 30, 14, 12, 10, 40, 34]),
    ("FR", ["FR", "Function", "BR", "Screens", "Rules", "Acceptance criteria tests", "API", "Code (B=backend/src, F=frontend/src)", "UT / IT / CT", "FT", "TC / ENT", "Gap"], fr_rows, [10, 40, 24, 16, 36, 40, 24, 70, 60, 40, 40, 30]),
    ("NFR", ["NF", "Requirement", "TC (TSD)", "API", "Code", "UT / IT / CT", "FT", "Gap"], nf_rows, [10, 36, 18, 12, 70, 50, 40, 40]),
    ("API", ["API", "Method path", "Purpose", "Roles", "TC", "FR / NF", "Code", "IT (API tests)", "FT"], api_rows, [9, 46, 60, 36, 8, 22, 60, 44, 40]),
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
    ("Handoff G6", ["Field", "Value"], handoff_g6, [28, 110]),
    ("End-to-end gate", ["Check", "Result"], gap_rows, [48, 90]),
])
print("cases", N, "| FR gaps", fr_gaps, "| NF gaps", nf_gaps, "| BRL gaps", brl_gaps, "| API gaps", api_gaps,
      "| ASM", len(asm), "OQ", len(oq), "RF", len(rf), "| per scenario", per)
