#!/usr/bin/env python3
"""Stage 2 (G2) RTM workbook for the loan app: BR -> FR -> BRL/SC, plus FSD assumptions, questions, decisions, findings.
TC / API / Code / UT / FT columns stay empty until their stage so that gaps stay visible."""
import re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from office_text import office_text
from xlsx_write import write_workbook
from loan_fsd import content_core as C, content_screens as S

ROOT = Path(__file__).resolve().parent.parent / "knowledge" / "generated" / "loan"
brd = office_text(ROOT / "brd" / "01_BRD_Retail_Credit_Loan_Application.docx")
section = {"BR-001": "Initiation", "BR-022": "Verification", "BR-035": "Approval & Disbursement", "BR-046": "Other Features"}

rule_no = {r[0]: "BRL-%02d" % (i + 1) for i, r in enumerate(C.RULES)}
test_ids = {}
cnt = {}
for f in C.FUNCTIONS:
    ts = f[7][0]
    for k in range(len(f[8])):
        cnt[ts] = cnt.get(ts, 0) + 1
        test_ids[(f[0], k)] = "%s-TC%03d" % (ts, cnt[ts])

by_br = {}
for f in C.FUNCTIONS:
    for b in f[6]:
        by_br.setdefault(b, []).append(f)

cur, rows, asm, oq = "", [], [], []
for line in brd.splitlines():
    c = [x.strip() for x in line.strip().strip("|").split("|")]
    if re.match(r"^BR-\d{3}$", c[0]):
        cur = section.get(c[0], cur)
        status, _, ref = c[3].partition(" / ")
        fs = by_br.get(c[0], [])
        fr = ", ".join("LON-" + f[0] for f in fs)
        rules = sorted({rule_no[k] for f in fs for k in f[5]})
        scr = sorted({s for f in fs for s in f[4]})
        ts = sorted({f[7][0] for f in fs})
        gap = "No API/TC/code/UT/FT yet (stages 3-6)" if fs else "NO FR - GAP"
        rows.append([c[0], c[1], cur, status, ref.strip("()"), fr, ", ".join(scr), ", ".join(ts), "", "", "", "", "", gap])
    elif re.match(r"^ASM-\d{3}$", c[0]):
        asm.append([c[0], c[1], c[2], c[3], "BRD s.10", "Open - needs business confirmation"])
    elif re.match(r"^OQ-\d{3}$", c[0]):
        oq.append([c[0], c[1], c[2], c[3], c[4], "BRD s.11", "Open"])
assert len(rows) == 58 and len(asm) == 23 and len(oq) == 26, (len(rows), len(asm), len(oq))
uncovered = [r[0] for r in rows if not r[5]]
assert not uncovered, uncovered

for a in S.NEW_ASM:
    asm.append([a[0], a[1], a[2], a[3], "FSD s.9.3", "Open - needs business confirmation"])
for q in S.NEW_OQ:
    oq.append([q[0], q[1], q[2], q[3], q[4], "FSD s.9.4", "Open"])

fr_rows = []
for f in C.FUNCTIONS:
    fr_rows.append(["LON-" + f[0], f[1], ", ".join(f[6]), ", ".join(f[4]), ", ".join(rule_no[k] for k in f[5]),
                    ", ".join(test_ids[(f[0], k)] for k in range(len(f[8]))), "", "", "", "", "", "TSD/code/UT/FT pending"])

dec = [
    ["DEC-001", "2026-11-10", "App name 'loan', ID code LON (e.g. LON-F01, UT-LON-001).", "User prompt", "Approved by user"],
    ["DEC-002", "2026-11-10", "Input BRD is registered as supplied (v0.1 -> approved as v1.0). Not rewritten; BR/ASM/OQ IDs kept.", "User prompt", "Approved by user"],
    ["DEC-003", "2026-11-10", "Reference app = help-desk (FSD, TSD, code, unit test, functional test). Stack = reference stack as a POC design decision, not a [Client] standard. All external systems are mock adapters.", "User prompt, playbook", "Approved by user"],
    ["DEC-004", "2026-11-10", "Scope: the FSD specifies all 38 functions and 19 screens. Proposal for stage 4: build all of them in priority waves (1 originate+checks, 2 verify+credit+approve, 3 offer+agreement+disburse, 4 admin+search+reports); if effort is too high, drop wave 4 first and record it as a gap.", "RF-009", "Proposed - confirm at G3 (TSD scope)"],
    ["DEC-005", "2026-11-10", "UI language for the POC is English (ASM-026) until OQ-026 is answered.", "OQ-026", "Approved by user at G2"],
    ["DEC-006", "2026-11-10", "FSD figures are wireframes drawn with a script, not screenshots, because the application does not exist yet. Real screenshots replace them after stage 4 if wanted.", "RF-011", "Approved by user at G2"],
]

n_ac = sum(len(f[8]) for f in C.FUNCTIONS)
rf = [
    ["RF-001", "Medium", "29 of 58 BRs are 'Source - details to confirm' and 6 are 'POC assumption'. FSD rules for these depend on ASM-001..ASM-023 until the business answers.", "BRD s.8 status column", "Every dependent rule carries its ASM id in the 'Basis' column of the FSD rules table.", "Mitigated in FSD"],
    ["RF-002", "Medium", "26 open questions; most are on the critical path for rules (OQ-006, OQ-009, OQ-011, OQ-013).", "BRD s.11", "FSD uses labelled ASM defaults; business to confirm before or at G2.", "Open"],
    ["RF-003", "Medium", "OQ-025 (as-is process) and OQ-026 (UI language) unanswered.", "BRD s.11", "FSD marks current process as 'not described' (sections 3.1, 4.1, 6.1, 7.1); UI is English (ASM-026, DEC-005).", "Open"],
    ["RF-004", "Low", "12 BRs are not cited by any OQ (BR-001/002/003/010/011/012/014/015/016/055/057/058).", "BRD s.8 vs s.11", "FSD derives rules from the BR text and ASM-005 / ASM-022; no action.", "Closed"],
    ["RF-005", "Low", "BRD status 0.1 Draft.", "BRD cover", "BRD set to 1.0 Approved (G1) after user approval on 10 Nov 2026.", "Closed"],
    ["RF-006", "Low", "Scope is large for a POC.", "BRD s.6, s.8", "See RF-009 and DEC-004.", "Open"],
    ["RF-007", "Info", "BRD language check: no technical terms.", "grep on BRD text", "None.", "Closed"],
    ["RF-008", "Info", "BRD traceability: BR-001..BR-058 defined once.", "tools/office_text.py scan", "None.", "Closed"],
    ["RF-009", "Medium", "FSD scope is 38 functions, 19 screens, %d business rules and %d acceptance criteria. Stage 4-6 effort and test volume will be high." % (len(C.RULES), n_ac), "FSD s.4; this RTM", "Decide scope for stage 4 (DEC-004). Heaviest screen: SC-05 (7 functions).", "Open"],
    ["RF-010", "Medium", "Parameter defaults (DSR 40 %, age 21-55, tiers 25M/75M, limit adjustment 20 %, income 3M, employment 12 months, rate 12 %) are synthetic, not bank policy.", "FSD s.5.4; OQ-029", "Keep as editable parameters (LON-F30); business to supply real values before any use beyond the POC.", "Open"],
    ["RF-011", "Low", "Screens in the FSD are wireframes drawn by script, not screenshots of a running application.", "FSD s.4 figure captions", "Captions say 'wireframe'. Replace with real screenshots after stage 4 if required (DEC-006).", "Open"],
    ["RF-012", "Low", "Mock check outcomes (ASM-029) are only outlined in the FSD; tests need exact deterministic values.", "FSD ASM-029", "TSD (stage 3) must define the exact mapping from test data to Clear/Hit/Error per adapter.", "Open"],
    ["RF-013", "Low", "Letters (SKK, PK, insurance order letter) use placeholder wording; legal text is not available.", "ASM-036, OQ-032", "Template text only; legal owner to supply wording.", "Open"],
    ["RF-014", "Info", "Self-check cross-references: after generation 8 rule-to-function links and 1 function-to-screen link were found unmirrored; corrected in the source data and rebuilt. Now 0 unmirrored.", "tools/loan_fsd consistency check", "None.", "Closed"],
    ["RF-015", "Info", "BRD coverage: 58 / 58 BRs are cited by at least one function; 38 / 38 functions cite a BR; %d / %d acceptance criteria have a pre-assigned TSxx-TCnnn." % (n_ac, n_ac), "FSD s.9.6, s.9.7", "None.", "Closed"],
    ["RF-016", "Info", "Document validation: Word schema check reports only warnings that already exist in the blank template (table-style numbers such as 108.0, editId 7777777, duplicated style ids). No new warning type from added content.", "office_read validate", "None.", "Closed"],
]

handoff = [
    ["From -> To", "BA / Scrum Master (FSD) -> Technical / System Analyst (TSD)"],
    ["Artifact / Version / Status", "01_FSD_Retail_Credit_Loan_Application.docx / 1.0 / Approved (G2, user approval 10 Nov 2026)"],
    ["Ready to use", "LON-F01..LON-F38, BRL-01..BRL-%02d, SC-01..SC-19, SEC-01..SEC-14, parameters, statuses/transitions, interface list (all mock), TS01..TS18 with %d pre-assigned test IDs" % (len(C.RULES), n_ac)],
    ["Use with care", "Synthetic parameter values (OQ-029); mock outcomes need exact definition in the TSD (RF-012); letter wording is a placeholder (OQ-032); wireframes are not screenshots (RF-011)"],
    ["Open items blocking", "None blocking the TSD. Open: OQ-001..OQ-032, ASM-001..ASM-044 (all labelled); DEC-004..DEC-006 proposed"],
    ["Gate result", "G2: Pass with findings - evidence: sheet 'Review Findings' (RF-009..RF-016), FSD s.9.7. Final approval is the user's."],
]

H = ["BR", "Business requirement", "Process area", "BR status", "BRD source ref", "FR (FSD)", "SC (FSD)", "Planned FSD tests", "API (TSD)", "Code", "UT", "FT", "TC / ENT", "Gap"]
write_workbook(ROOT / "rtm" / "RTM_loan.xlsx", [
    ("RTM", H, rows, [9, 60, 18, 24, 34, 22, 20, 18, 10, 12, 10, 10, 10, 34]),
    ("FR", ["FR", "Function", "BR", "Screens", "Rules", "Acceptance criteria tests", "API", "Code", "UT", "FT", "TC / ENT", "Gap"], fr_rows, [10, 40, 24, 16, 36, 40, 10, 10, 10, 10, 10, 24]),
    ("Assumptions", ["ID", "Assumption", "Why needed / used in", "Confirm with", "Source", "Status"], asm, [10, 70, 40, 28, 10, 30]),
    ("Open Questions", ["ID", "Question", "Affects", "Related", "Owner", "Source", "Status"], oq, [10, 70, 36, 22, 24, 10, 10]),
    ("Decision Log", ["ID", "Date", "Decision", "Basis", "Status"], dec, [10, 12, 80, 22, 30]),
    ("Review Findings", ["ID", "Severity", "Finding", "Evidence", "Recommendation", "Status"], rf, [10, 10, 70, 24, 60, 14]),
    ("Handoff G2", ["Field", "Value"], handoff, [28, 110]),
])
print("BR rows", len(rows), "FR rows", len(fr_rows), "ASM", len(asm), "OQ", len(oq), "RF", len(rf))
