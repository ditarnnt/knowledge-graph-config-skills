"""Build the Loan TSD (Template_TSD.docx -> knowledge/generated/loan/tsd/...).

Mirrors the structure of the reference TSD (02_TSD_HelpDesk_Lite.docx); only domain content differs.
Run from repo root:  python3 tools/loan_tsd/build_tsd.py
"""
import os
import re
import shutil
import sys
import zipfile
from xml.sax.saxutils import escape

from docx import Document
from lxml import etree

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "tools"))

from loan_fsd import build_fsd as B                      # noqa: E402  (reuse low-level XML helpers)
from loan_fsd import content_core as C                   # noqa: E402
from loan_fsd import content_screens as S                # noqa: E402
from loan_tsd import content_arch as A                   # noqa: E402
from loan_tsd import content_api as P                    # noqa: E402
from loan_tsd import content_gate as G                   # noqa: E402
from loan_tsd import diagrams                            # noqa: E402

TEMPLATE = os.path.join(ROOT, "knowledge/templates/Template_TSD.docx")
OUT = os.path.join(ROOT, "knowledge/generated/loan/tsd/02_TSD_Retail_Credit_Loan_Application.docx")
IMG_DIR = os.path.join(ROOT, ".bob/tmp/loan_img")

DATE = "10 November 2026"
VERSION = "1.0"
STATUS = "Approved (G3)"
W_NS = B.W_NS
NS = B.NS
FONT = B.FONT
TEAL = B.TEAL

para, runs, run, table, kvtable, callout, spacer = B.para, B.runs, B.run, B.table, B.kvtable, B.callout, B.spacer

FUNC = {f[0]: f for f in C.FUNCTIONS}
NFUNC = {f[0]: f for f in C.NONFUNCTIONAL}
COMP = {c[0]: c for c in A.COMPONENTS}
API_BY_F, TC_BY_F = {}, {}
for _a in P.APIS:
    for _f in _a[6]:
        API_BY_F.setdefault(_f, []).append(_a[0])
for _c in A.COMPONENTS:
    for _f in _c[4]:
        TC_BY_F.setdefault(_f, []).append(_c[0])

ENT_FR = {
    "ENT-01": ["F01", "F31"], "ENT-02": ["F02"], "ENT-03": ["F02", "F03"], "ENT-04": ["F03", "F04", "F06", "F07", "F37"],
    "ENT-05": ["F04"], "ENT-06": ["F05", "F11"], "ENT-07": ["F37"], "ENT-08": ["F08", "F09", "F10"], "ENT-09": ["F12", "F13", "F14"],
    "ENT-10": ["F15", "F16", "F17", "F18"], "ENT-11": ["F20"], "ENT-12": ["F21", "F23", "F24"], "ENT-13": ["F21", "F23"],
    "ENT-14": ["F22"], "ENT-15": ["F26"], "ENT-16": ["F25", "F30"], "ENT-17": ["F25"], "ENT-18": ["F27"], "ENT-19": ["F29"],
    "ENT-20": ["F32", "F33", "F34"], "ENT-21": ["F30", "F34"], "ENT-22": ["F12", "F30"], "ENT-23": ["F38"], "ENT-24": ["F36"],
}


def fx(code):
    return "LON-" + code


def fxs(codes):
    return ", ".join(fx(c) for c in codes)


# ---------------------------------------------------------------- XML helpers specific to the TSD
_bm = [7000]
HEADINGS = []
_cnt = [0, 0, 0]


def heading(level, text):
    _bm[0] += 1
    n = _bm[0]
    _cnt[level - 1] += 1
    for k in range(level, 3):
        _cnt[k] = 0
    num = ".".join(str(c) for c in _cnt[:level])
    num = num + "." if level == 1 else num
    anchor = "_Toc_bob_%d" % n
    HEADINGS.append((level, num, text, anchor))
    sz = {1: 26, 2: 22, 3: 21}[level]
    spc = {1: ("240", "120"), 2: ("200", "100"), 3: ("160", "80")}[level]
    ind = 270 if level == 1 else 360
    rpr = FONT + '<w:b/><w:bCs/><w:sz w:val="%d"/><w:szCs w:val="%d"/>' % (sz, sz)
    first = '<w:r><w:rPr>%s</w:rPr><w:t xml:space="preserve">%s</w:t>%s</w:r>' % (rpr, escape(num + ("" if level == 1 else " ")), "<w:tab/>" if level == 1 else "")
    return ('<w:p><w:pPr><w:pStyle w:val="Heading%d"/><w:keepNext/><w:spacing w:before="%s" w:after="%s"/><w:ind w:left="%d"/></w:pPr>'
            '<w:bookmarkStart w:id="%d" w:name="%s"/>%s<w:r><w:rPr>%s</w:rPr><w:t xml:space="preserve">%s</w:t></w:r><w:bookmarkEnd w:id="%d"/></w:p>'
            ) % (level, spc[0], spc[1], ind, n, anchor, first, rpr, escape(text), n)


def bullets(items):
    return "".join('<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="30"/></w:numPr><w:spacing w:after="40" w:line="252" w:lineRule="auto"/>'
                   '<w:ind w:left="720" w:hanging="360"/></w:pPr>%s</w:p>' % runs(t) for t in items)


def label(text):
    return ('<w:p><w:pPr><w:keepNext/><w:spacing w:before="120" w:after="60"/><w:ind w:left="270"/></w:pPr>%s</w:p>'
            % run(text, b=True, sz=20))


def code(lines):
    ps = "".join('<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>'
                 '<w:r><w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/><w:sz w:val="16"/><w:szCs w:val="16"/></w:rPr>'
                 '<w:t xml:space="preserve">%s</w:t></w:r></w:p>' % escape(ln) for ln in lines)
    return ('<w:tbl><w:tblPr><w:tblW w:w="8750" w:type="dxa"/><w:tblInd w:w="270" w:type="dxa"/><w:tblBorders>'
            '<w:top w:val="single" w:sz="4" w:space="0" w:color="%s"/><w:left w:val="single" w:sz="4" w:space="0" w:color="%s"/>'
            '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="%s"/><w:right w:val="single" w:sz="4" w:space="0" w:color="%s"/></w:tblBorders>'
            '<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/>'
            '<w:right w:w="120" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="8750"/></w:tblGrid><w:tr><w:tc><w:tcPr>'
            '<w:tcW w:w="8750" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="F3F6F7"/></w:tcPr>%s</w:tc></w:tr></w:tbl>'
            ) % (B.BORDER, B.BORDER, B.BORDER, B.BORDER, ps) + spacer()


def fig(doc, key, caption):
    path = os.path.join(IMG_DIR, key + ".png")
    from PIL import Image
    w, _ = Image.open(path).size
    return B.figure(doc, path, caption, cx_emu=5700000 if w >= 1500 else 3700000)


# ---------------------------------------------------------------- sections
def s1(doc):
    x = heading(1, "EXECUTIVE SUMMARY")
    x += para("This Technical Specifications Document (TSD) describes how **%s** is to be built. It covers the architecture, %d technical components (TC-xx), %d integrations (INT-xx, all mock), "
              "%d REST endpoints (API-xx), %d database tables (ENT-xx), configuration, error codes, security controls and operating requirements. "
              "Every element traces back to the FSD functions LON-F01..LON-F%02d and LON-NF01..LON-NF%02d (section 10.1)."
              % (A.TITLE, len(A.COMPONENTS), len(A.INTEGRATIONS), len(P.APIS), len(A.ENTITIES), len(C.FUNCTIONS), len(C.NONFUNCTIONAL)))
    x += para("The TSD is derived from the **approved FSD v1.0 (Gate G2)**. The application does not exist yet: this is the design the code stage (stage 4) must follow. "
              "No test has been run; the automated tests are planned at stage 5 and the functional test script at stage 6. All external systems are **mock adapters** (ASM-024) with exact, deterministic outcomes (section 5.2).")
    lines = ["%s: %s" % (d[0], d[1]) for d in P.DECISIONS[:3]]
    lines.append("%s: %s" % (P.DECISIONS[8][0], "Build all 38 functions in four waves (approved at G3; section 10.2)."))
    lines.append("Engineering conventions (layering, error envelope, validation, logging, audit, workflow map, test naming) will be documented in docs/conventions.md of the application.")
    x += callout("Design decisions - POC choices, not bank standards", lines)
    return x


def s2():
    x = heading(1, "TECHNICAL ATTRIBUTE")
    x += label("TABLE 1. TECHNICAL ATTRIBUTE RETAIL CREDIT LOAN APPLICATION POC")
    mods = "auth, users, leads, applications, documents, checks, verification, credit, approval, letters, offers, disbursement, notifications, simulation, recontest, tasks, parameters, settings, search, reports, audit"
    x += table([2400, 6350], ["ATTRIBUTE", "DESCRIPTION"], [
        ["Program/Module Name", "Front end: frontend/ (React SPA). Back end: backend/ modules %s (TC-01..TC-%02d)." % (mods, len(A.COMPONENTS))],
        ["Program/Module Title", "Retail Credit Loan POC (loan-api, loan-web)"],
        ["Program Type", "New web application: single-page application + REST API (JSON over HTTPS), with a public offer landing page"],
        ["Transaction Code", "Not applicable - no core-banking transaction codes (core banking and CEMTEX are mock adapters). API operations API-01..API-%02d (section 5.4)" % len(P.APIS)],
        ["Development Status", "Designed (this TSD, version %s %s). Not implemented; code is generated at stage 4. No automated test has been run." % (VERSION, STATUS)],
        ["Application", "Retail Credit Tools - Loan Application POC (product Fleksi Aktif, New Booking, Corporate Client)"],
        ["Application Component refers to Block Application Architecture", "None. Stand-alone POC; no bank application is changed. Staff directory, checks, scoring, core banking, CEMTEX, insurance partner and notification channel are mock adapters (INT-01..INT-15)."],
    ], bold_first=True)
    return x


def s3(doc):
    x = heading(1, "TECHNICAL ARCHITECTURE")
    x += para("Two tiers: a React single-page application calls a layered Express REST API (/api/v1) backed by SQLite. Documents are stored on disk; their metadata is in the database. "
              "Every external system sits behind a port (interface) with a deterministic mock, so a real service can replace it without changing business logic (LON-NF11).")
    x += fig(doc, "tsd_architecture", "Architecture Retail Credit Loan POC")
    x += para("**Layering rules.** Routes declare path, role and validation. Controllers handle HTTP only. Services hold business rules, ownership and segregation checks, transactions and audit. "
              "Repositories hold all SQL. The workflow map and the calculation functions are pure logic. All errors are thrown as AppError and rendered only by the error handler. "
              "Configuration is read only in config/env.ts. The clock and the id / token generators are injected (DEC-013).")
    x += table([650, 1400, 2500, 2900, 1300], ["ID", "Component", "Code location", "Responsibility", "Functions"],
               [[c[0], c[1], c[2], c[3], fxs(c[4])] for c in A.COMPONENTS], sz=15)
    x += heading(2, "Integrations (all mock adapters)")
    x += para("Each integration is a port in backend/src/adapters/ports.ts and one mock in adapters/mock/. The mock never calls a network. Outcomes are defined exactly in section 5.2.")
    x += table([600, 1150, 780, 1850, 2500, 650, 1220], ["ID", "System", "Direction", "Port", "Mock behaviour", "Used by", "FSD basis"],
               [list(i) for i in A.INTEGRATIONS], sz=15)
    return x


def s4(doc):
    x = heading(1, "TECHNICAL FLOW DIAGRAM")
    x += para("Every request follows the same path. The example below is a workflow transition (Supervisor forwards an application, API-14):")
    x += fig(doc, "tsd_lifecycle", "Technical Flow Retail Credit Loan POC (request lifecycle)")
    x += heading(2, "Service Dependencies")
    x += para("Services depend on other services and on ports, never on another module's controller. Dependencies are wired by constructor injection in backend/src/container.ts.")
    x += fig(doc, "tsd_dependencies", "Service dependencies")
    return x


def s51(doc):
    x = heading(2, "Flow Logic")
    x += para("**Workflow.** The allowed status changes are one constant map in backend/src/modules/applications/applications.workflow.ts: { FROM: [{ to, roles, requiresReason }] }. "
              "The service calls assertTransition inside a transaction, then writes the status, the status-history row, the task changes and the audit row together. "
              "Application detail returns allowedActions so the UI never re-implements the map (DEC-010). Statuses and transitions follow FSD 3.2; the map has %d transitions:" % len(P.WORKFLOW))
    x += table([1000, 1100, 1700, 800, 2850, 1300], ["From", "To", "Who", "Reason required", "Triggered by", "Functions"],
               [[w[0], w[1], w[2], w[3], w[4], fxs(w[5].replace(" ", "").split(","))] for w in P.WORKFLOW], sz=15)
    x += fig(doc, "tsd_flow_transition", "Flow Logic - workflow transition (LON-F07, F10, F14, F19, F20, F21, F23)")
    x += fig(doc, "tsd_flow_next", "Flow Logic - Get next work (LON-F32)")
    x += fig(doc, "tsd_flow_assign", "Flow Logic - automatic task assignment (LON-F32, F34)")
    x += fig(doc, "tsd_flow_upload", "Flow Logic - document upload checks (LON-F05)")
    x += fig(doc, "tsd_flow_disburse", "Flow Logic - Disburse as one transaction (LON-F26, F27)")
    x += label("Task creation (backend/src/modules/tasks):")
    x += table([1400, 2500, 1500, 1500, 1850], ["Task type", "Created when", "Role", "Target hours parameter", "Closed by"],
               [[t[0], t[1], t[2], t[3], t[4]] for t in P.TASKS], sz=15)
    x += label("Formulas and rules in code:")
    x += "".join(para(f) for f in P.FORMULAS)
    x += label("Implementation of the FSD business rules (BRL-nn -> component -> code):")
    rows = []
    for r in C.RULES:
        impl = P.RULE_IMPL[r[0]]
        txt = r[1] if len(r[1]) <= 120 else r[1][:117].rsplit(" ", 1)[0] + " ..."
        rows.append([B.RULE_NO[r[0]], txt, impl[0], impl[1]])
    x += table([700, 3300, 900, 3850], ["Rule", "Rule (FSD 4)", "TC", "Implementation"], rows, sz=15)
    return x


def s52():
    x = heading(2, "Configuration")
    x += label("PARAMETER SETTING")
    x += table([450, 2700, 3400, 1200, 1000], ["NO", "FILE NAME", "DESCRIPTION", "PLATFORM", "ESTIMATED VOLUME"],
               [[str(i + 1), c[0], c[1], c[2], c[3]] for i, c in enumerate(A.CONFIG_FILES)])
    x += label("Environment variables (backend/.env.example - no real secrets):")
    x += table([2200, 2500, 4050], ["Variable", "Default", "Purpose"], [list(v) for v in A.ENV_VARS])
    x += label("Business parameters (table parameters; maintained on SC-14; audited; values are synthetic, OQ-029):")
    x += table([2300, 900, 1500, 1500, 2550], ["Key", "Type", "Default", "Allowed", "Description"], [list(p) for p in A.PARAMETERS], sz=15)
    x += label("TABLE DATABASE")
    rows = [[str(i + 1), e[1], e[2]] for i, e in enumerate(A.ENTITIES)]
    rows.append([str(len(rows) + 1), "schema_migrations", "Applied migration files (technical)"])
    x += table([450, 2800, 5500], ["NO", "TABLES NAME", "DESCRIPTION"], rows)
    x += label("DOKUMENTASI ERROR SYSTEM")
    x += table([2700, 6050], ["CODE", "DESCRIPTION"], [list(e) for e in A.ERROR_CODES])
    x += para("Error envelope (every non-2xx response): { \"error\": { \"code\", \"message\", \"details\": [ { \"field\", \"issue\" } ] }, \"requestId\" }. Success envelope: { \"data\", \"meta\"? }. No stack traces in responses (LON-NF01).")
    x += label("Mock adapter outcome rules (refines ASM-029 as ASM-045; used by every test):")
    x += para("The check adapters read the applicant's 16-digit national ID. The **units digit** selects the check and the **tens digit** gives the outcome.")
    x += table([1000, 3500], ["Units digit", "Check"], [[u, n] for u, n in A.MOCK_UNITS])
    x += table([2300, 1700, 4750], ["Pattern", "Outcome", "Behaviour"], [list(m) for m in A.MOCK_RULES])
    x += label("Role codes and seed users (synthetic; shared demo password documented in the application README):")
    x += table([2100, 700, 2400, 2000], ["Role code", "FSD role", "Name", "Home page"], [list(r) for r in A.ROLE_CODES])
    x += table([1600, 2600, 2900, 800], ["User ID", "Name", "Role code", "Tier"], [[u[0], u[1], u[2], str(u[3]) if u[3] else "-"] for u in A.SEED_USERS])
    return x


def s53(doc):
    x = heading(2, "Data Dictionary")
    x += label("DATA LIST")
    rows, miss = [], []
    for sc in S.SCREENS:
        for k, f in enumerate(sc["fields"]):
            m = G.DATA_MAP.get((sc["id"], f[0]))
            if not m:
                miss.append((sc["id"], f[0]))
                m = ("?", "?")
            menu = "%s (%s)" % (sc["name"], sc["id"]) if k == 0 else ""
            rows.append([menu, f[0], "%s -> %s" % (f[1], m[0]), "%s; %s" % (f[2], f[4]) if f[4] != "-" else f[2], m[1]])
    if miss:
        B.ERRORS.append("DATA_MAP missing: %s" % miss)
    x += table([1500, 1500, 2850, 1600, 1300], ["Nama Menu", "Nama Field", "Description", "Data Type + Length", "Sample (value)"], rows, sz=15, bold_first=False)
    x += heading(3, "Data Model")
    x += fig(doc, "tsd_erd", "ERD Retail Credit Loan POC (key columns)")
    x += para("Conventions: snake_case plural tables; INTEGER surrogate keys; ISO-8601 UTC timestamps set by the application clock; enumerations guarded by CHECK constraints; foreign keys enforced; "
              "audit_events and status_history are append-only; amounts are whole rupiah (ASM-051).")
    x += heading(3, "Data Entity and Key Elements Definition")
    rows = []
    for e in A.ENTITIES:
        for k, c in enumerate(e[3]):
            head = "%s %s (%s)" % (e[0], e[1], fxs(ENT_FR[e[0]])) if k == 0 else ""
            rows.append([head, c[0], c[1], c[2], c[3]])
    x += table([1700, 1700, 1000, 2850, 1500], ["Table", "Column", "Type", "Description", "Sample"], rows, sz=15, bold_first=False)
    x += heading(3, "Reference Code Table Definition")
    x += table([1700, 2200, 4850], ["Code table", "Meaning", "Values"], [list(c) for c in A.CODE_TABLES])
    return x


def s54():
    x = heading(2, "API Specification")
    x += para("Base path /api/v1, JSON, Bearer token (except health, login and the two offer-link endpoints). Lists accept page (>= 1), pageSize (1-100), sort (allow-listed fields, \"-\" for descending) and q (max 100). "
              "Every response carries X-Request-Id (8-64 chars, echoed when sent by the client). National ID and phone are masked in every list (LON-NF08).")
    x += table([620, 600, 1900, 2380, 1400, 550, 1300], ["ID", "Method", "Path", "Purpose", "Roles", "TC", "Functions"],
               [[a[0], a[1], a[2], a[3], a[4], a[5], fxs(a[6])] for a in P.APIS], sz=15)
    x += label("Request / response examples (illustrative; ids and times differ per run; final examples are captured from the running application at stage 4)")
    x += label("API-02 POST /api/v1/auth/login")
    x += code(['Request:  { "userId": "credit.01", "password": "<demo password from README>" }', "HTTP/1.1 200",
               '{ "data": { "token": "<jwt-bearer-token-example>", "tokenType": "Bearer", "expiresIn": "8h",',
               '  "user": { "id": 9, "name": "Citra Credit", "role": "CREDIT_ANALYST", "approverTier": null } } }'])
    x += label("API-13 POST /api/v1/applications/42/submit - missing items")
    x += code(["HTTP/1.1 400   X-Request-Id: 7d0c2a52-3a52-4a4e-9a51-0d1c1c4b3f10",
               '{ "error": { "code": "VALIDATION_ERROR", "message": "Application is incomplete",',
               '    "details": [ { "field": "payslip", "issue": "Document missing" }, { "field": "npwp", "issue": "Required" } ] },',
               '  "requestId": "7d0c2a52-3a52-4a4e-9a51-0d1c1c4b3f10" }'])
    x += label("API-14 POST /api/v1/applications/42/review { \"decision\": \"FORWARD\" } on a Draft application")
    x += code(["HTTP/1.1 409",
               '{ "error": { "code": "INVALID_STATE_TRANSITION", "message": "Action FORWARD is not allowed in status DRAFT",',
               '    "details": [ { "field": "decision", "issue": "Allowed in DRAFT: none (submit first)" } ] }, "requestId": "5b0e6f0e-..." }'])
    x += label("API-49 POST /api/v1/tasks/next (user at capacity)")
    x += code(["HTTP/1.1 409",
               '{ "error": { "code": "CONFLICT", "message": "You already have 10 open tasks (limit 10)",',
               '    "details": [ { "field": "MAX_OPEN_TASKS", "issue": "Limit reached" } ] }, "requestId": "..." }'])
    x += label("API-40 POST /api/v1/offers/<token>/answer - used or expired link")
    x += code(["HTTP/1.1 410",
               '{ "error": { "code": "LINK_INVALID", "message": "This link is no longer valid", "details": [] }, "requestId": "..." }'])
    x += label("API-43 POST /api/v1/applications/42/disbursement - core banking Error (national ID ends 10)")
    x += code(["HTTP/1.1 502",
               '{ "error": { "code": "ADAPTER_ERROR", "message": "Core banking did not create the loan account",',
               '    "details": [ { "field": "INT-12", "issue": "Error" } ] }, "requestId": "..." }',
               "Nothing is stored; the application stays in PRE_DISB and the request may be repeated."])
    x += label("API-58 GET /api/v1/applications?status=DATA_CHECK&page=1&pageSize=1")
    x += code(["HTTP/1.1 200",
               '{ "data": [ { "id": 42, "applicationNo": "APP-2026-000042", "applicantName": "Budi Santoso", "nationalId": "************2050",',
               '    "status": "DATA_CHECK", "requestedAmount": 50000000, "assignee": "Credit Analyst", "createdAt": "2026-11-10T02:15:00.000Z" } ],',
               '  "meta": { "page": 1, "pageSize": 1, "total": 3 } }'])
    return x


def s5(doc):
    return heading(1, "LOGIC AND CONFIGURATION") + s51(doc) + s52() + s53(doc) + s54()


def s6():
    x = heading(1, "SECURITY AND CONTROL DESIGN")
    x += heading(2, "Security Requirement Response")
    rows = [[s[0], s[1], P.SECURITY_RESPONSE[s[0]]] for s in S.SECURITY]
    x += table([700, 3700, 4350], ["ID", "Requirement (FSD 6.2)", "Technical response"], rows, sz=16)
    x += heading(2, "Preventive Controls")
    x += bullets(["Authentication on every route except health, login and the two offer-link endpoints; JWT signature and expiry are checked on each request.",
                  "Role checks per route (requireRole) and ownership / segregation checks per application in the service layer (owner cannot review; analyst and owner cannot approve; team leader differs from officer).",
                  "Strict input validation with field-level errors (zod); sort fields allow-listed; search text escaped.",
                  "Upload allow-list with extension, MIME and file-signature checks; size limit; random file names; rejected files deleted.",
                  "Workflow map prevents illegal status changes; reasons are mandatory for sensitive transitions.",
                  "One-time offer link: random 32-byte token, only its SHA-256 stored, expiry, single use.",
                  "National ID and phone masked in lists, exports, logs and notification recipients; CSV cells neutralised against spreadsheet formulas.",
                  "HTTP security headers (helmet); CORS restricted to the configured origin."])
    x += heading(2, "Detective Controls")
    x += bullets(["Append-only audit trail (actor, time, action, changes, remarks) for every business change, with the per-application audit tab and the global audit log (LON-F38).",
                  "Status timeline per application (status_history).",
                  "Overdue flag on tasks and the turnaround report (RPT-02).",
                  "Structured access log line per request with request id, user id, status and duration; no personal data.",
                  "Parameter snapshot stored with each credit result so a decision can be explained later."])
    x += heading(2, "Corrective Controls")
    x += bullets(["Every write and its audit row run in one transaction; any error rolls back the whole change (Disburse rolls back both adapter steps).",
                  "Return and Recontest paths let a wrong decision be corrected within the rules; Sales Supervisor can reassign stuck tasks.",
                  "Retry of failed checks and of the scoring request (up to MAX_CHECK_RETRIES).",
                  "Errors return a request id that support can find in the server log.",
                  "db:reset restores the synthetic seed data in the POC."])
    return x


def s7(doc):
    x = heading(1, "USER INTERFACE")
    x += para("The screens are shown as wireframes in FSD section 4 (SC-01..SC-19); real screen captures are produced after the code stage. Implementation mapping:")
    rows = [[s["id"], s["name"], s["route"], s["actors"], P.UI_MAP[s["id"]]] for s in S.SCREENS]
    x += table([650, 1700, 1900, 1700, 2800], ["Screen", "Name", "Route", "Roles", "Source files (frontend/src/)"], rows, sz=15)
    x += para("Shared components: Table, Pagination, StatusBadge, FormField, Toast, Alert (shows the request id), Layout, PageHeader, ConfirmDialog. The api/client.ts module is the only place that calls fetch. "
              "The UI shows only the actions returned by the server (allowedActions, permissions). The layout adapts from 360 px to desktop widths (LON-NF10).")
    x += B.figure(doc, os.path.join(IMG_DIR, "SC-05.png"), "Example screen SC-05 Application detail, checks and EDD (wireframe from FSD 4.2)", cx_emu=5000000)
    return x


def s8(doc):
    x = heading(1, "OPERATING SPECIFICATION")
    x += label("Konfigurasi Hardware")
    x += table([2300, 500, 1300, 1200, 1500, 600, 700, 650], ["Name", "Qty", "Machine Type", "HW Type", "OS", "Cores", "Memory (GB)", "Storage (GB)"], [
        ["Web + API server (POC)", "1", "Laptop or VM", "x86-64 or ARM64", "macOS / Linux / Windows", "2", "4", "20"],
        ["Build workstation (this project)", "1", "Developer laptop", "Apple silicon (arm64)", "macOS (Darwin arm64)", "-", "-", "-"],
        ["Production", "TBC", "TBC", "TBC", "TBC", "TBC", "TBC", "TBC"]], sz=15)
    x += label("Konfigurasi Software (planned versions; confirmed at stage 4)")
    x += table([1700, 4400, 2650], ["Name", "System / Application", "Database"], [
        ["Web server", "Static host / reverse proxy serving frontend/dist (any); Vite dev server :5173 for development", "-"],
        ["App server", "Node.js 22 or later, Express 4.22, TypeScript 5.9, zod 3.25, pino, multer 2, jsonwebtoken, bcryptjs, helmet, cors", "SQLite via node:sqlite (PostgreSQL-ready SQL)"],
        ["Client", "Latest Chrome, Edge, Safari; responsive from 360 px", "-"],
        ["Test tooling", "Vitest 3.2, supertest, Testing Library React, jsdom 26 (stage 5)", "In-memory SQLite (tests)"]], sz=15)
    x += fig(doc, "tsd_deployment", "Deployment view")
    x += para("Run from a clean environment (to be verified at stage 4): npm install -> npm run db:reset -> npm run dev (API :4000, UI :5173) -> npm test. "
              "Production-like: npm run build, serve frontend/dist, run node backend/dist/server.js with a real JWT_SECRET and route /api to it.")
    return x


def s9():
    x = heading(1, "REPORTING (IF ANY)")
    x += heading(2, "Inventory of Reports")
    x += table([700, 1700, 2850, 1400, 2100], ["ID", "Report", "Content", "Schedule", "Audience"], [list(r) for r in S.REPORTS], sz=16)
    x += para("Other downloads that are not reports: advanced-search CSV (API-59, LON-F35) and rejected lead rows CSV (API-08, LON-F02).")
    x += heading(2, "Report Layout and Definition")
    x += table([700, 3900, 4150], ["ID", "Layout / columns", "Source / logic"], [list(r) for r in P.REPORT_DEF], sz=16)
    x += para("Each report is stored as a snapshot (report_snapshots) by the daily job (01:00, ASM-043) and can be refreshed on demand (API-61). The default range is the current calendar month to date (ASM-055). "
              "CSV export (API-62) is UTF-8, RFC 4180 quoting, formula-safe, at most 5,000 rows, national ID and phone masked.")
    return x


def checks():
    """Evidence for the quality gate, computed from the content files."""
    f_total = len(C.FUNCTIONS)
    f_ok = sum(1 for f in C.FUNCTIONS if f[0] in TC_BY_F and f[0] in API_BY_F)
    api_ok = sum(1 for a in P.APIS if a[6] and a[5] in COMP and all(c in FUNC or c in NFUNC for c in a[6]))
    rules_ok = sum(1 for r in C.RULES if r[0] in P.RULE_IMPL)
    sec_ok = sum(1 for s in S.SECURITY if s[0] in P.SECURITY_RESPONSE)
    scr_ok = sum(1 for s in S.SCREENS if s["id"] in P.UI_MAP)
    nf_ok = sum(1 for n in C.NONFUNCTIONAL if n[0] in TC_BY_F)
    return f_total, f_ok, api_ok, rules_ok, sec_ok, scr_ok, nf_ok


def s10():
    x = heading(1, "OTHER")
    x += heading(2, "FSD to TSD Traceability")
    rows = []
    for f in list(C.FUNCTIONS) + list(C.NONFUNCTIONAL):
        rows.append([fx(f[0]), f[1], ", ".join(TC_BY_F.get(f[0], [])), ", ".join(API_BY_F.get(f[0], [])) or "-", "Planned at stage 5 (UT-LON / IT-LON)"])
    x += table([800, 2500, 1800, 1850, 1800], ["Function", "Name", "Components", "API", "Automated tests"], rows, sz=15)
    x += heading(2, "Design Decisions")
    x += para("TSD decisions start at DEC-007 because the first six decision numbers are already used in the RTM (FSD stage).")
    x += table([800, 4300, 2100, 1550], ["ID", "Decision", "Alternative considered", "Status"], [list(d) for d in P.DECISIONS], sz=16)
    x += heading(2, "Technical Assumptions and Open Questions")
    x += label("New assumptions (TSD)")
    x += table([800, 5000, 1700, 1250], ["ID", "Assumption", "Impact", "Owner"], [list(a) for a in P.NEW_ASM], sz=16)
    x += label("New open questions (TSD)")
    x += table([800, 3500, 1300, 1200, 1100, 850], ["ID", "Question", "Impact", "Related", "Owner", "Status"], [list(q) for q in P.NEW_OQ], sz=16)
    x += para("Earlier open questions OQ-001..OQ-032 (BRD and FSD) stay open and visible in the RTM. Those with a technical effect: OQ-005 (meaning of ICR), OQ-021 (production access model), OQ-029 (parameter values), OQ-032 (letter wording).")
    f_total, f_ok, api_ok, rules_ok, sec_ok, scr_ok, nf_ok = checks()
    x += heading(2, "TSD Quality Gate")
    x += table([3000, 1100, 4650], ["Check", "Result", "Evidence"], [
        ["All FSD functions have a technical treatment", "Met" if f_ok == f_total else "Not met", "%d / %d functions mapped to a component and an API (10.1); %d / %d non-functional requirements mapped to a component" % (f_ok, f_total, nf_ok, len(C.NONFUNCTIONAL))],
        ["Every API cites an FSD function and a component", "Met" if api_ok == len(P.APIS) else "Not met", "%d / %d APIs (5.4)" % (api_ok, len(P.APIS))],
        ["Every FSD business rule has an implementation point", "Met" if rules_ok == len(C.RULES) else "Not met", "%d / %d rules (5.1)" % (rules_ok, len(C.RULES))],
        ["Every FSD screen is mapped to source files", "Met" if scr_ok == len(S.SCREENS) else "Not met", "%d / %d screens (7)" % (scr_ok, len(S.SCREENS))],
        ["Every FSD security control has a technical response", "Met" if sec_ok == len(S.SECURITY) else "Not met", "%d / %d controls (6.1)" % (sec_ok, len(S.SECURITY))],
        ["Data / API / error / mock definitions sufficient for coding", "Met", "%d tables, %d endpoints, %d error codes, exact mock outcome rules, %d business parameters (5.2-5.4)" % (len(A.ENTITIES), len(P.APIS), len(A.ERROR_CODES), len(A.PARAMETERS))],
        ["External systems isolated as mock adapters", "Met", "%d integrations INT-01..INT-%02d (3)" % (len(A.INTEGRATIONS), len(A.INTEGRATIONS))],
        ["Decisions and assumptions visible", "Met", "%d decisions (DEC-007..DEC-015), %d new assumptions, %d new open questions (10.2, 10.3)" % (len(P.DECISIONS), len(P.NEW_ASM), len(P.NEW_OQ))],
        ["Design verified by running code", "Not met", "No code exists yet; verification happens at stages 4 to 6"],
        ["Technical review by STA / CISO", "Not met", "Pending (RF-023)"],
    ], sz=16)
    x += heading(2, "Review Findings (stage 3)")
    x += table([700, 700, 3000, 1450, 1900, 1000], ["ID", "Severity", "Finding", "Evidence", "Proposed action", "Owner"], [list(r) for r in G.FINDINGS], sz=15)
    x += heading(2, "Handoff Note")
    x += kvtable(G.handoff(len(A.COMPONENTS), len(P.APIS), len(A.ENTITIES), len(A.INTEGRATIONS), VERSION, STATUS) + [
        ("Gate result", "G3: Pass with findings - evidence: sections 10.4 and 10.5 and RTM_loan.xlsx (Review Findings). Approved by the user at G3.")],
        widths=(2100, 6650))
    return x


# ---------------------------------------------------------------- template filling
def set_texts(p, text):
    """Set text in every mc:Choice / mc:Fallback copy (cover text boxes keep two copies)."""
    groups = {}
    for t in p.iter("{%s}t" % W_NS):
        key = None
        for anc in t.iterancestors():
            if anc.tag.endswith("}Choice") or anc.tag.endswith("}Fallback"):
                key = anc
                break
        groups.setdefault(key, []).append(t)
    for ts in groups.values():
        ts[0].text = text
        ts[0].set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
        for t in ts[1:]:
            t.text = ""


def build_toc():
    ps, first = [], True
    for level, num, text, anchor in HEADINGS:
        if level == 3:
            continue
        ind = {1: 200, 2: 500}[level]
        spacing = '<w:spacing w:before="60" w:after="50"/>' if level == 1 else '<w:spacing w:before="0" w:after="30"/>'
        sz = 19 if level == 1 else 18
        b = "<w:b/><w:bCs/>" if level == 1 else ""
        lab = "%s %s" % (num, text.upper() if level < 3 else text)
        field = ('<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-2" \\h \\z \\u </w:instrText></w:r>'
                 '<w:r><w:fldChar w:fldCharType="separate"/></w:r>') if first else ""
        first = False
        ps.append('<w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="9000" w:leader="dot"/></w:tabs>%s<w:ind w:left="%d"/></w:pPr>%s'
                  '<w:hyperlink w:anchor="%s" w:history="1"><w:r><w:rPr>%s%s<w:sz w:val="%d"/><w:szCs w:val="%d"/></w:rPr><w:t xml:space="preserve">%s</w:t></w:r>'
                  '<w:r><w:rPr>%s<w:sz w:val="%d"/><w:szCs w:val="%d"/></w:rPr><w:tab/></w:r></w:hyperlink></w:p>'
                  % (spacing, ind, field, anchor, FONT, b, sz, sz, escape(lab), FONT, sz, sz))
    ps[-1] = ps[-1].replace("</w:p>", '<w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>')
    title = ('<w:p %s><w:pPr><w:spacing w:before="0" w:after="120"/><w:jc w:val="center"/></w:pPr>%s</w:p>' % (NS, run("TABLE OF CONTENTS", b=True, sz=24)))
    brk = '<w:p %s><w:r><w:br w:type="page"/></w:r></w:p>' % NS
    toc = ('<w:sdt %s><w:sdtPr><w:id w:val="1080711057"/><w:docPartObj><w:docPartGallery w:val="Table of Contents"/><w:docPartUnique w:val="1"/></w:docPartObj></w:sdtPr>'
           '<w:sdtContent>%s</w:sdtContent></w:sdt>') % (NS, "".join(ps))
    return title, toc, brk


def center_y(p):
    pr = p.find("{%s}pPr" % W_NS)
    if pr is None:
        pr = etree.Element("{%s}pPr" % W_NS)
        p.insert(0, pr)
    for old in pr.findall("{%s}jc" % W_NS):
        pr.remove(old)
    jc = etree.Element("{%s}jc" % W_NS)
    jc.set("{%s}val" % W_NS, "center")
    rpr_old = pr.find("{%s}rPr" % W_NS)
    if rpr_old is not None:
        rpr_old.addprevious(jc)
    else:
        pr.append(jc)


def main():
    diagrams.build_all(IMG_DIR)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    shutil.copyfile(TEMPLATE, OUT)
    doc = Document(OUT)
    body = doc.element.body
    kids = list(body)
    start = next(i for i, e in enumerate(kids) if e.tag.endswith("}p") and "EXECUTIVE SUMMARY" in "".join(e.itertext()))
    for e in kids[start:-1]:
        body.remove(e)
    sect = kids[-1]
    # cover
    set_texts(kids[10], "Project Code: TBC (to be assigned by STA-PMO)")
    set_texts(kids[17], A.TITLE)
    set_texts(kids[23], "Version %s - %s" % (VERSION, STATUS))
    set_texts(kids[27], DATE)
    tabs = doc.tables
    for c, t in zip(B.tcs(tabs[0]._tbl.findall("{%s}tr" % W_NS)[1]),
                    [VERSION, DATE, "Initial TSD generated from the approved FSD v1.0 (Gate G2); approved by the user at Gate G3 (DEC-015 included)", "IBM Bob (AI) - reviewer TBC"]):
        B.set_cell(c, t)
    rows = tabs[1]._tbl.findall("{%s}tr" % W_NS)
    c0, c1, c2 = B.tcs(rows[0]), B.tcs(rows[1]), B.tcs(rows[2])
    B.set_cell(c0[1], A.TITLE)
    B.set_cell(c0[-1], "TBC")
    B.set_cell(c1[1], "Web application (SPA + REST API), mock external systems")
    B.set_cell(c1[-1], DATE)
    B.set_cell(c2[1], "Technical design of the Fleksi Aktif loan application POC (New Booking, Corporate Client), derived from the approved FSD v1.0. All external systems are mock adapters; all data is synthetic.")
    chk = ["Section 1 (design decisions)", "Section 2", "Section 3 (%d components, %d integrations)" % (len(A.COMPONENTS), len(A.INTEGRATIONS)), "Section 4",
           "Section 5 (logic, configuration, data dictionary, %d APIs)" % len(P.APIS), "Section 6 (%d controls); CISO review pending" % len(S.SECURITY),
           "Section 7 (wireframes in FSD 4; no captures yet)", "Section 8", "Section 9 (%d reports)" % len(S.REPORTS), "Section 10 (traceability, decisions, gate, handoff)"]
    for tr, t in zip(tabs[2]._tbl.findall("{%s}tr" % W_NS)[1:], chk):
        c = B.tcs(tr)
        center_y(B.set_cell(c[2], "Y"))
        B.set_cell(c[3], t, sz=18)
    vals = ["TBC - to be assigned by STA-PMO", "Technical specification of the Fleksi Aktif loan application POC, derived from the approved FSD v1.0.",
            "TBC ([Client] Retail Credit business owner)", "TBC", "TBC", "TBC", "IBM Bob (AI-generated draft) / Bob SDLC POC team", "TBC",
            "Reviewer: System Analyst / STA-ISA (TBC)", "TBC", "-", "-"]
    for tr, t in zip(tabs[3]._tbl.findall("{%s}tr" % W_NS), vals):
        B.set_cell(B.tcs(tr)[-1], t, sz=18)

    parts = [s1(doc), s2(), s3(doc), s4(doc), s5(doc), s6(), s7(doc), s8(doc), s9(), s10()]
    wrapper = etree.fromstring("<w:body %s>%s</w:body>" % (NS, "".join(parts)))
    for el in list(wrapper):
        sect.addprevious(el)
    # table of contents replaces the empty paragraph block of the template (before the TSD info table)
    ttl, toc, brk = build_toc()
    anchor = kids[61]
    for e in kids[62:77]:
        body.remove(e)
    for xml in (ttl, toc, brk):
        anchor.addprevious(etree.fromstring(xml))
    body.remove(anchor)
    doc.core_properties.title = "TSD - " + A.TITLE
    doc.core_properties.author = "IBM Bob (AI)"
    doc.save(OUT)
    tmp = OUT + ".tmp"
    with zipfile.ZipFile(OUT) as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            data = zin.read(item.filename)
            if item.filename == "word/settings.xml":
                s = data.decode("utf8")
                if "updateFields" not in s:
                    s = s.replace("<w:hdrShapeDefaults", '<w:updateFields w:val="true"/><w:hdrShapeDefaults', 1)
                data = s.encode("utf8")
            zout.writestr(item, data)
    os.replace(tmp, OUT)
    print("written", OUT)
    print("errors:", B.ERRORS)
    print("headings:", len(HEADINGS), "figures:", B._fig[0], "checks:", checks())


if __name__ == "__main__":
    main()
