#!/usr/bin/env python3
"""Stage 1 (G1) RTM workbook for the loan app, built from the BRD. Downstream columns stay empty until their stage."""
import re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from office_text import office_text
from xlsx_write import write_workbook

ROOT = Path(__file__).resolve().parent.parent / "knowledge" / "generated" / "loan"
brd = office_text(ROOT / "brd" / "01_BRD_Retail_Credit_Loan_Application.docx")
section = {"BR-001": "Initiation", "BR-022": "Verification", "BR-035": "Approval & Disbursement", "BR-046": "Other Features"}
cur, rows, asm, oq = "", [], [], []
for line in brd.splitlines():
    c = [x.strip() for x in line.strip().strip("|").split("|")]
    if re.match(r"^BR-\d{3}$", c[0]):
        cur = section.get(c[0], cur)
        status, _, ref = c[3].partition(" / ")
        rows.append([c[0], c[1], cur, status, ref.strip("()"), "", "", "", "", "", "", "", "No FR yet (stage 2)"])
    elif re.match(r"^ASM-\d{3}$", c[0]):
        asm.append([c[0], c[1], c[2], c[3], "BRD s.10", "Open - needs business confirmation"])
    elif re.match(r"^OQ-\d{3}$", c[0]):
        oq.append([c[0], c[1], c[2], c[3], c[4], "BRD s.11", "Open"])
assert len(rows) == 58 and len(asm) == 23 and len(oq) == 26, (len(rows), len(asm), len(oq))

dec = [
    ["DEC-001", "2026-11-10", "App name 'loan', ID code LON (e.g. LON-F01, UT-LON-001).", "User prompt", "Approved by user"],
    ["DEC-002", "2026-11-10", "Input BRD is registered as supplied (v0.1). Not rewritten; BR/ASM/OQ IDs kept.", "User prompt", "Approved by user"],
    ["DEC-003", "2026-11-10", "Reference app = help-desk (FSD, TSD, code, unit test, functional test). Stack = reference stack as a POC design decision, not a [Client] standard. All external systems are mock adapters.", "User prompt, playbook", "Approved by user"],
]
rf = [
    ["RF-001", "Medium", "29 of 58 BRs are 'Source - details to confirm' and 6 are 'POC assumption'. FSD rules for these depend on ASM-001..ASM-023 until the business answers.", "BRD s.8 status column", "Carry the matching ASM id into every dependent FR/BRL; keep ASMs visible in the RTM.", "Open"],
    ["RF-002", "Medium", "26 open questions; most are on the critical path for rules (OQ-006 check handling, OQ-009 verification, OQ-011 limit, OQ-013 approval tiers).", "BRD s.11", "FSD uses ASM defaults and labels them; business to confirm before FSD approval where possible.", "Open"],
    ["RF-003", "Medium", "OQ-025 (as-is process) and OQ-026 (UI language) are unanswered. FSD sections for current process and UI wording are affected.", "BRD s.11", "FSD marks current process as N/A pending OQ-025. UI language decision needed (see handoff).", "Open"],
    ["RF-004", "Low", "12 BRs are not cited by any OQ (BR-001/002/003/010/011/012/014/015/016/055/057/058). Acceptable if the rule is clear; BR-057 and BR-058 are POC assumptions.", "BRD s.8 vs s.11", "No action; FSD to derive rules from the BR text and ASM-005 / ASM-022.", "Open"],
    ["RF-005", "Low", "Document status is 0.1 Draft, business owner 'TBC', project code 'TBC'. Approval pending.", "BRD s.1 / cover", "On user approval set version 1.0 Approved in the versioning table.", "Open"],
    ["RF-006", "Low", "Scope is large for a POC: 58 BRs, 13 roles, 5 process areas. Code and test volume in stages 4-6 will be high.", "BRD s.6, s.8", "Confirm at stage 4 whether to build every FR or a prioritised subset (record as DEC).", "Open"],
    ["RF-007", "Info", "Language check: no technical terms found (no API/database/server/endpoint wording in body). System names (DHN, AML, SLIK, CEMTEX, AD) are bank business terms from the source.", "grep on BRD text", "None.", "Closed"],
    ["RF-008", "Info", "Traceability check: BR-001..BR-058 all defined once, all 58 appear in the source mapping appendix; 23 ASM and 26 OQ defined.", "tools/office_text.py scan", "None.", "Closed"],
]
handoff = [["From", "Business User (BRD) -> BA / Scrum Master (FSD)"],
           ["Artifact / Version / Status", "01_BRD_Retail_Credit_Loan_Application.docx / 0.1 / In Review (Draft until user approves)"],
           ["Ready to use", "BR-001..BR-058, source mapping, roles R01-R13, scope in/out, ASM-001..ASM-023, OQ-001..OQ-026"],
           ["Use with care", "29 BRs need detail confirmation; 6 BRs are POC assumptions; all ASM are unconfirmed POC values (RF-001, RF-002)"],
           ["Open items blocking", "None blocking start of FSD. OQ-025 and OQ-026 affect FSD wording (RF-003)"],
           ["Gate result", "G1: Pass with findings - evidence: sheet 'Review Findings' (RF-001..RF-008) and counts above. Final approval is the user's."]]

H = ["BR", "Business requirement", "Process area", "BR status", "BRD source ref", "FR", "BRL / SC", "TC", "API", "Code", "UT", "FT", "Gap"]
write_workbook(ROOT / "rtm" / "RTM_loan.xlsx", [
    ("RTM", H, rows, [9, 60, 18, 24, 40, 12, 12, 10, 10, 14, 10, 10, 22]),
    ("Assumptions", ["ID", "Assumption", "Why needed", "Confirm with", "Source", "Status"], asm, [10, 70, 40, 28, 10, 30]),
    ("Open Questions", ["ID", "Question", "Affects", "Related BR", "Owner", "Source", "Status"], oq, [10, 70, 36, 22, 24, 10, 10]),
    ("Decision Log", ["ID", "Date", "Decision", "Basis", "Status"], dec, [10, 12, 80, 22, 18]),
    ("Review Findings", ["ID", "Severity", "Finding", "Evidence", "Recommendation", "Status"], rf, [10, 10, 70, 24, 60, 10]),
    ("Handoff G1", ["Field", "Value"], handoff, [28, 110]),
])
print("rows", len(rows), "asm", len(asm), "oq", len(oq))
