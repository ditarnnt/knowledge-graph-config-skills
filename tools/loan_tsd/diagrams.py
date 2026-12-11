"""TSD figures (PIL): architecture, request lifecycle, service dependencies, flow logic, ERD, deployment."""
import os
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))

from loan_fsd.diagrams import (TEAL, LIGHT, GREY, LINE, RED, WHITE, INK, _font, _wrap, box, line_arrow)  # noqa: E402

GREEN_BG = (225, 240, 228)
RED_BG = (253, 236, 236)
AMBER_BG = (255, 244, 214)


def canvas(W, H, title):
    img = Image.new("RGB", (W, H), WHITE)
    d = ImageDraw.Draw(img)
    d.text((30, 16), title, font=_font(26, True), fill=TEAL)
    return img, d


def group(d, x, y, w, h, label, fill=LIGHT):
    d.rounded_rectangle([x, y, x + w, y + h], 14, fill=fill, outline=LINE, width=2)
    d.text((x + 14, y + 8), label, font=_font(17, True), fill=TEAL)


def dashed(d, p1, p2, col=GREY, dash=10, gap=7):
    (x1, y1), (x2, y2) = p1, p2
    n = max(abs(x2 - x1), abs(y2 - y1))
    if n == 0:
        return
    steps = int(n // (dash + gap)) + 1
    for i in range(steps):
        a, b = i * (dash + gap) / n, min(1.0, (i * (dash + gap) + dash) / n)
        d.line([(x1 + (x2 - x1) * a, y1 + (y2 - y1) * a), (x1 + (x2 - x1) * b, y1 + (y2 - y1) * b)], fill=col, width=2)


def label(d, xy, text, col=GREY, sz=15, bold=False):
    d.text(xy, text, font=_font(sz, bold), fill=col)


# ------------------------------------------------------------------ Figure 1 architecture
def draw_architecture(W=1800, H=1010):
    img, d = canvas(W, H, "Retail Credit Loan POC - architecture")
    group(d, 30, 70, 400, 840, "Browser - React 18 SPA (TC-01..TC-07)")
    for i, t in enumerate(["Pages and routes with role guards (TC-01..TC-06)", "Features: forms, panels, tables (TC-02..TC-06)",
                           "Auth and session in sessionStorage (TC-01)", "API client - the only caller of fetch (TC-07)"]):
        box(d, 55, 120 + i * 120, 350, 90, t, fill=WHITE, sz=17)
    group(d, 520, 70, 780, 840, "Node.js + Express 4 API /api/v1 (TC-08..TC-24)")
    box(d, 545, 120, 730, 80, "Middleware (TC-08): helmet, CORS, request id, logger, authenticate, requireRole, validate (zod), error handler", fill=WHITE, sz=17)
    xs = [545, 745, 945, 1145]
    names = ["Routes", "Controllers", "Services (rules, transactions, audit)", "Repositories (all SQL)"]
    for x, n in zip(xs, names):
        box(d, x, 270, 130, 120, n, fill=WHITE, sz=16, bold=True)
    for a, b in zip(xs, xs[1:]):
        line_arrow(d, [(a + 130, 330), (b, 330)])
    box(d, 745, 450, 330, 100, "Pure logic: workflow map, TOB / limit / annuity, working time, masking (TC-12, TC-16, TC-21)", fill=AMBER_BG, sz=15)
    line_arrow(d, [(1010, 450), (1010, 390)])
    box(d, 545, 450, 160, 100, "Audit service (TC-24), same transaction", fill=WHITE, sz=15)
    line_arrow(d, [(705, 500), (745, 500)])
    box(d, 1115, 450, 160, 100, "Config env.ts (TC-09)", fill=WHITE, sz=15)
    box(d, 545, 620, 730, 80, "Feature modules (TC-10..TC-23): auth, users, leads, applications, documents, checks, verification, credit, approval,\nletters, offers, disbursement, notifications, simulation, recontest, tasks, parameters, search, reports", fill=WHITE, sz=15)
    box(d, 545, 760, 360, 90, "Scheduler (TC-27): daily 01:00 job, also API-64", fill=WHITE, sz=16)
    box(d, 915, 760, 360, 90, "Container (container.ts): wires services, ports, clock, id and token generators", fill=WHITE, sz=15)
    group(d, 1400, 70, 370, 840, "Data and external (all mock)", fill=(244, 246, 247))
    box(d, 1425, 280, 320, 100, "SQLite via node:sqlite (TC-26), PostgreSQL-ready SQL; 24 tables", fill=WHITE, sz=16)
    box(d, 1425, 430, 320, 100, "File storage INT-16: local disk, random file names", fill=WHITE, sz=16)
    box(d, 1425, 610, 320, 150, "Mock adapters (TC-25): ports + deterministic mocks INT-01..INT-15 (staff directory, 9 checks, scoring, core banking, CEMTEX, insurance, notification)", fill=AMBER_BG, sz=15)
    box(d, 1425, 810, 320, 70, "Real bank systems - NOT connected in the POC", fill=WHITE, outline=GREY, sz=15)
    line_arrow(d, [(405, 645), (545, 645)], TEAL)
    label(d, (418, 600), "JSON/HTTP", TEAL)
    line_arrow(d, [(1275, 330), (1425, 330)])
    line_arrow(d, [(1275, 645), (1350, 645), (1350, 480), (1425, 480)])
    line_arrow(d, [(1275, 685), (1425, 685)])
    dashed(d, (1585, 760), (1585, 810))
    label(d, (1595, 776), "future", GREY)
    return img


# ------------------------------------------------------------------ Figure 2 request lifecycle
def draw_lifecycle(W=1900, H=640):
    img, d = canvas(W, H, "Request lifecycle - example: Supervisor forwards an application (API-14)")
    row1 = ["User clicks Forward in the browser", "api/client.ts adds /api/v1 and the Bearer token", "requestId, logger, helmet, CORS",
            "authenticate: verify JWT, load user", "requireRole: SALES_SUPERVISOR"]
    row2 = ["validate: zod schema (body, path)", "Controller: call service, return envelope", "Service transaction: assertTransition, SoD check, update, history, tasks, audit, checks",
            "Repositories run SQL (parameterised)", "Response { data } or error envelope; UI refreshes"]
    bw, bh, gap = 320, 130, 62
    xs = [40 + i * (bw + gap) for i in range(5)]
    for x, t in zip(xs, row1):
        box(d, x, 100, bw, bh, t, fill=WHITE, sz=19)
    for x, t in zip(xs, row2):
        box(d, x, 380, bw, bh + (20 if "transaction" in t else 0), t, fill=AMBER_BG if "transaction" in t else WHITE, sz=19)
    for a, b in zip(xs, xs[1:]):
        line_arrow(d, [(a + bw, 165), (b, 165)])
        line_arrow(d, [(a + bw, 445), (b, 445)])
    line_arrow(d, [(xs[4] + bw // 2, 230), (xs[4] + bw // 2, 300), (xs[0] + bw // 2, 300), (xs[0] + bw // 2, 380)])
    label(d, (xs[2], 308), "authorised: continue", GREY)
    box(d, xs[0], 540, 1500, 60, "Any failure is thrown as AppError and rendered once by the error handler: 400 / 401 / 403 / 404 / 409 / 410 / 413 / 415 / 422 / 500 / 502 with requestId", fill=RED_BG, outline=RED, sz=19)
    return img


# ------------------------------------------------------------------ Figure 3 service dependencies
def draw_dependencies(W=1900, H=1110):
    img, d = canvas(W, H, "Service dependencies (constructor injection in container.ts)")
    group(d, 30, 70, 1840, 130, "Shared services used by every feature service (arrow down = uses)")
    for i, t in enumerate(["AuditService", "TasksService (assign, due time)", "ParametersService", "Workflow map (applications.workflow.ts)", "Clock, id and token generators", "Database transaction runner"]):
        box(d, 55 + i * 300, 115, 280, 65, t, fill=WHITE, sz=16)
    svc = ["AuthService", "LeadsService", "ApplicationsService", "DocumentsService", "ChecksService", "VerificationService",
           "CreditService + ApprovalService", "LettersService", "OffersService", "DisbursementService", "Simulation, Recontest, Search, Reports"]
    ports = {0: ("DirectoryPort (INT-01)", 0), 3: ("FileStore (INT-16)", 3), 4: ("CheckPort (INT-02..INT-10)", 4), 6: ("ScoringPort (INT-11)", 6),
             7: ("InsurancePort (INT-14)", 7), 8: ("NotificationPort (INT-15)", 8), 9: ("CoreBankingPort (INT-12)", 9), 10: ("CemtexPort (INT-13)", 10)}
    top, step, bh = 270, 70, 54
    line_arrow(d, [(260, 200), (260, 255)])
    label(d, (270, 218), "all feature services below", GREY)
    for i, t in enumerate(svc):
        box(d, 60, top + i * step, 400, bh, t, fill=LIGHT, sz=17)
    for i, (t, r) in ports.items():
        box(d, 1300, top + r * step, 480, bh, t, fill=AMBER_BG, sz=17)
    for i in (0, 3, 4, 6, 7, 8):
        y = top + i * step + bh // 2
        line_arrow(d, [(460, y), (1300, y)])
    y9 = top + 9 * step + bh // 2
    line_arrow(d, [(460, y9), (1300, y9)])
    line_arrow(d, [(460, y9 - 10), (1000, y9 - 10), (1000, top + 10 * step + bh // 2), (1300, top + 10 * step + bh // 2)])
    line_arrow(d, [(460, y9 + 10), (1100, y9 + 10), (1100, top + 8 * step + bh // 2 + 10), (1300, top + 8 * step + bh // 2 + 10)])
    label(d, (700, 235), "Ports (interfaces); each has one deterministic mock in adapters/mock/", GREY)
    label(d, (60, H - 40), "Rule: services depend on other services or ports, never on another module's controller; all SQL stays in repositories.", GREY)
    return img


# ------------------------------------------------------------------ generic flow engine
CW, CH, GX, GY, X0, Y0 = 330, 70, 90, 38, 40, 80


def _pos(col, row, span=1):
    x = X0 + col * (CW + GX)
    y = Y0 + row * (CH + GY)
    return x, y


def _anchor(n, side):
    x, y, w, h = n
    return {"l": (x, y + h // 2), "r": (x + w, y + h // 2), "t": (x + w // 2, y), "b": (x + w // 2, y + h)}[side]


def _diamond(d, x, y, w, h, text, sz=15):
    cx, cy = x + w // 2, y + h // 2
    d.polygon([(cx, y), (x + w, cy), (cx, y + h), (x, cy)], fill=AMBER_BG, outline=TEAL)
    d.line([(cx, y), (x + w, cy), (cx, y + h), (x, cy), (cx, y)], fill=TEAL, width=2)
    f = _font(sz)
    lines = _wrap(d, text, f, w - 90)
    yy = cy - len(lines) * (sz + 3) // 2
    for ln in lines:
        d.text((cx - d.textlength(ln, font=f) // 2, yy), ln, font=f, fill=INK)
        yy += sz + 3


def flow(title, nodes, edges, cols, rows, note=None):
    W = X0 * 2 + cols * CW + (cols - 1) * GX
    H = Y0 + rows * (CH + GY) + (50 if note else 10)
    img, d = canvas(W, H, title)
    geo = {}
    for key, (col, row, text, kind) in nodes.items():
        x, y = _pos(col, row)
        h = CH + (14 if kind == "d" else 0)
        geo[key] = (x, y, CW, h)
        if kind == "d":
            _diamond(d, x, y, CW, h, text)
        else:
            fill, outline = {"n": (WHITE, TEAL), "s": (GREEN_BG, TEAL), "e": (RED_BG, RED), "t": (LIGHT, TEAL)}[kind]
            box(d, x, y, CW, h, text, fill=fill, outline=outline, sz=16, bold=(kind == "s"))
    for a, sa, b, sb, lab in edges:
        p1, p2 = _anchor(geo[a], sa), _anchor(geo[b], sb)
        if sa in "lr" and sb in "lr":
            if abs(p1[1] - p2[1]) < 2:
                pts = [p1, p2]
            else:
                xm = (p1[0] + p2[0]) // 2
                pts = [p1, (xm, p1[1]), (xm, p2[1]), p2]
        elif sa in "tb" and sb in "tb":
            if abs(p1[0] - p2[0]) < 2:
                pts = [p1, p2]
            else:
                ym = (p1[1] + p2[1]) // 2
                pts = [p1, (p1[0], ym), (p2[0], ym), p2]
        elif sa in "lr":
            pts = [p1, (p2[0], p1[1]), p2]
        else:
            pts = [p1, (p1[0], p2[1]), p2]
        line_arrow(d, pts, RED if lab.startswith("!") else TEAL)
        if lab:
            lab = lab.lstrip("!")
            d.text((p1[0] + 8, p1[1] + 3) if sa in "tb" else (p1[0] + 6, p1[1] - 20), lab, font=_font(15, True), fill=RED if lab in ("No", "Yes") and False else GREY)
    if note:
        d.text((30, H - 34), note, font=_font(15), fill=GREY)
    return img


def draw_flow_transition():
    nodes = {
        "a": (0, 0, "Request: action and reason on an application", "t"),
        "b": (0, 1, "Load the application and the allowed actions", "n"),
        "c": (0, 2, "Role allowed, and segregation rule met?", "d"),
        "d": (0, 3, "Transition in the workflow map?", "d"),
        "e": (0, 4, "Reason required and present?", "d"),
        "f": (0, 5, "BEGIN: update status, status_history, close and open tasks, audit", "n"),
        "g": (0, 6, "COMMIT; 200 with new status and allowedActions", "s"),
        "x0": (1, 1, "404 NOT_FOUND", "e"),
        "x1": (1, 2, "403 FORBIDDEN", "e"),
        "x2": (1, 3, "409 INVALID_STATE_TRANSITION", "e"),
        "x3": (1, 4, "400 VALIDATION_ERROR", "e"),
    }
    edges = [("a", "b", "b", "t", ""), ("b", "b", "c", "t", ""), ("c", "b", "d", "t", "Yes"), ("d", "b", "e", "t", "Yes"), ("e", "b", "f", "t", "Yes"),
             ("f", "b", "g", "t", ""), ("b", "r", "x0", "l", "Not found"), ("c", "r", "x1", "l", "No"), ("d", "r", "x2", "l", "No"), ("e", "r", "x3", "l", "No")]
    return flow("Flow logic - workflow transition", nodes, edges, 2, 7,
                "Any error inside the transaction rolls back every write of the request.")


def draw_flow_next():
    nodes = {
        "a": (0, 0, "POST /tasks/next (Get next work)", "t"),
        "b": (0, 1, "User already has MAX_OPEN_TASKS open tasks?", "d"),
        "c": (0, 2, "Own open task exists?", "d"),
        "d": (0, 3, "Pool task of my role (tier ok, not excluded)?", "d"),
        "e": (0, 4, "200 'No work available'", "n"),
        "x0": (1, 1, "409 CONFLICT", "e"),
        "y0": (1, 2, "Take own task with earliest due_at", "n"),
        "y1": (1, 3, "Assign pool task with earliest due_at to me; audit TASK_CLAIMED", "n"),
        "z": (1, 4, "Set IN_PROGRESS; return task and application link", "s"),
    }
    edges = [("a", "b", "b", "t", ""), ("b", "b", "c", "t", "No"), ("c", "b", "d", "t", "No"), ("d", "b", "e", "t", "No"),
             ("b", "r", "x0", "l", "Yes"), ("c", "r", "y0", "l", "Yes"), ("d", "r", "y1", "l", "Yes"), ("y0", "b", "y1", "t", ""), ("y1", "b", "z", "t", "")]
    return flow("Flow logic - Get next work", nodes, edges, 2, 5,
                "Order inside a pool is earliest due_at first; for APPROVAL tasks tier_required <= user tier.")


def draw_flow_assign():
    nodes = {
        "a": (0, 0, "Task created for a role (and tier)", "t"),
        "b": (0, 1, "Candidates: active users of the role, tier ok, open tasks < MAX_OPEN_TASKS, not excluded by a segregation rule", "n"),
        "c": (0, 2, "Any candidate?", "d"),
        "d": (0, 3, "Order: fewest open tasks, oldest last assigned_at (never first), lowest id", "n"),
        "e": (0, 4, "Assign the first; audit TASK_ASSIGNED", "s"),
        "x": (1, 2, "Task stays in the role pool (assignee NULL) until someone uses Get next work", "n"),
    }
    edges = [("a", "b", "b", "t", ""), ("b", "b", "c", "t", ""), ("c", "b", "d", "t", "Yes"), ("d", "b", "e", "t", ""), ("c", "r", "x", "l", "No")]
    return flow("Flow logic - automatic task assignment", nodes, edges, 2, 5)


def draw_flow_upload():
    nodes = {
        "a": (0, 0, "Upload (docType, file)", "t"),
        "b": (0, 1, "Owner of the application, status DRAFT or RETURNED?", "d"),
        "c": (0, 2, "Size <= MAX_UPLOAD_MB?", "d"),
        "d": (0, 3, "Extension pdf / png / jpg / jpeg and MIME type match?", "d"),
        "e": (0, 4, "File signature (magic number) matches?", "d"),
        "f": (0, 5, "Save under a random name; older version becomes not current", "n"),
        "g": (0, 6, "Audit UPLOADED / REPLACED; 201 with document list", "s"),
        "x1": (1, 1, "403 FORBIDDEN or 409 CONFLICT", "e"),
        "x2": (1, 2, "413 FILE_TOO_LARGE", "e"),
        "x3": (1, 3, "415 UNSUPPORTED_FILE_TYPE", "e"),
        "x4": (1, 4, "415 UNSUPPORTED_FILE_TYPE; temporary file deleted", "e"),
    }
    edges = [("a", "b", "b", "t", ""), ("b", "b", "c", "t", "Yes"), ("c", "b", "d", "t", "Yes"), ("d", "b", "e", "t", "Yes"), ("e", "b", "f", "t", "Yes"), ("f", "b", "g", "t", ""),
             ("b", "r", "x1", "l", "No"), ("c", "r", "x2", "l", "No"), ("d", "r", "x3", "l", "No"), ("e", "r", "x4", "l", "No")]
    return flow("Flow logic - document upload checks", nodes, edges, 2, 7)


def draw_flow_disburse():
    nodes = {
        "a": (0, 0, "POST /applications/:id/disbursement", "t"),
        "b": (0, 1, "Status PRE_DISB and role Disbursement Officer?", "d"),
        "c": (0, 2, "Four requirements Met and every COP item ticked?", "d"),
        "d": (0, 3, "BEGIN transaction; CoreBankingPort.createLoanAccount", "n"),
        "e": (0, 4, "Core banking Error?", "d"),
        "f": (0, 5, "CemtexPort.writeRecord", "n"),
        "g": (0, 6, "CEMTEX Error?", "d"),
        "h": (0, 7, "Insert disbursement, status DISBURSED, history, audit, close task, notification", "n"),
        "i": (0, 8, "COMMIT; 201 with loan account and CEMTEX reference", "s"),
        "x1": (1, 1, "403 FORBIDDEN or 409 INVALID_STATE_TRANSITION", "e"),
        "x2": (1, 2, "422 BUSINESS_RULE_VIOLATION with the unmet items", "e"),
        "x3": (1, 5, "ROLLBACK; 502 ADAPTER_ERROR; nothing stored; status stays PRE_DISB", "e"),
    }
    edges = [("a", "b", "b", "t", ""), ("b", "b", "c", "t", "Yes"), ("c", "b", "d", "t", "Yes"), ("d", "b", "e", "t", ""), ("e", "b", "f", "t", "No"), ("f", "b", "g", "t", ""),
             ("g", "b", "h", "t", "No"), ("h", "b", "i", "t", ""), ("b", "r", "x1", "l", "No"), ("c", "r", "x2", "l", "No"),
             ("e", "r", "x3", "l", "Yes"), ("g", "r", "x3", "b", "Yes")]
    return flow("Flow logic - Disburse as one transaction", nodes, edges, 2, 9,
                "Mock outcomes: national ID ending 10 = core banking Error; ending 20 = CEMTEX Error (section 5.2).")


# ------------------------------------------------------------------ Figure 8 ERD
def _table_box(d, x, y, w, name, cols, hl=False):
    lh = 21
    h = 34 + lh * len(cols)
    d.rectangle([x, y, x + w, y + h], fill=WHITE, outline=TEAL, width=2)
    d.rectangle([x, y, x + w, y + 30], fill=TEAL if not hl else (0, 110, 120))
    d.text((x + 8, y + 5), name, font=_font(16, True), fill=WHITE)
    for i, c in enumerate(cols):
        d.text((x + 8, y + 36 + i * lh), c, font=_font(14), fill=INK)
    return (x, y, w, h)


def draw_erd(W=1900, H=1180):
    img, d = canvas(W, H, "ERD - Retail Credit Loan POC (key columns; lines are foreign keys to applications)")
    T = {}
    top = [("applicants", ["PK id", "FK application_id (1:1)", "national_id, date_of_birth", "monthly_income, obligations", "requested_amount, tenor"]),
           ("application_documents", ["PK id", "FK application_id", "doc_type, stored_name", "is_current"]),
           ("status_history", ["PK id", "FK application_id", "from_status, to_status", "actor_id, remarks"]),
           ("check_results", ["PK id", "FK application_id", "check_type, result", "retry_count", "hit_decision"]),
           ("verification_results", ["PK id", "FK application_id", "verification_type", "requirement, result"])]
    xs = [40 + i * 372 for i in range(5)]
    for x, (n, c) in zip(xs, top):
        T[n] = _table_box(d, x, 80, 300, n, c)
    T["applications"] = _table_box(d, 780, 440, 340, "applications", ["PK id", "UK application_no (APP-YYYY-NNNNNN)", "UK app_year + app_seq", "FK lead_id, FK owner_id", "status, adverse_flag, tier", "verification_result", "rejected_from_status, rejected_at"], True)
    bot = [("credit_assessments", ["PK id", "FK application_id (1:1)", "tob_result, calculated_limit", "adjusted_limit", "structure_amount, tenor", "score, risk_band"]),
           ("approvals", ["PK id", "FK application_id", "tier, decision", "approver_id"]),
           ("tasks", ["PK id", "FK application_id", "task_type, role", "assignee_id, status", "due_at"]),
           ("disbursements", ["PK id", "FK application_id (1:1)", "loan_account_no", "cemtex_ref, amount"]),
           ("notifications", ["PK id", "FK application_id", "event, channel", "text"]),
           ("recontests", ["PK id", "FK application_id (once)", "reason, from_status", "outcome"])]
    bxs = [40 + i * 308 for i in range(6)]
    for x, (n, c) in zip(bxs, bot):
        T[n] = _table_box(d, x, 960, 285, n, c)
    T["lead_uploads"] = _table_box(d, 40, 440, 210, "lead_uploads", ["PK id", "FK uploaded_by", "counts", "rejected_detail"])
    T["leads"] = _table_box(d, 330, 440, 250, "leads", ["PK id", "FK upload_id, owner_id", "national_id", "status", "FK application_id"])
    rx, rx2 = 1250, 1580
    T["offers"] = _table_box(d, rx, 300, 300, "offers", ["PK id", "FK application_id", "token_hash (SHA-256)", "expires_at, answer"])
    T["letters"] = _table_box(d, rx, 470, 300, "letters", ["PK id", "FK application_id", "letter_type, version", "status"])
    T["letter_reviews"] = _table_box(d, rx2, 470, 290, "letter_reviews", ["PK id", "FK letter_id", "step, decision", "reviewer_id"])
    T["cop_ticks"] = _table_box(d, rx, 640, 300, "cop_ticks", ["PK application_id + cop_item_id", "FK application_id", "FK cop_item_id", "ticked_by"])
    T["cop_items"] = _table_box(d, rx2, 640, 290, "cop_items", ["PK id", "label, sort_order", "is_active"])
    group(d, 40, 680, 560, 190, "Support tables (no lines drawn)", fill=(244, 246, 247))
    for i, t in enumerate(["users: referenced by owner / actor / assignee columns", "parameters: key, value, bounds (30 rows)",
                           "verification_strategy: segment + type -> requirement", "audit_events: append-only, application_id optional",
                           "report_snapshots: payload per report and range"]):
        d.text((60, 715 + i * 29), t, font=_font(16), fill=INK)

    app = T["applications"]
    ax = app[0] + app[2] // 2
    # top bus
    ybus = 270
    for n in ("applicants", "application_documents", "status_history", "check_results", "verification_results"):
        x, y, w, h = T[n]
        d.line([(x + w // 2, y + h), (x + w // 2, ybus)], fill=LINE, width=3)
    d.line([(T["applicants"][0] + 150, ybus), (T["verification_results"][0] + 150, ybus)], fill=LINE, width=3)
    line_arrow(d, [(ax, ybus), (ax, app[1])], LINE)
    # bottom bus
    ybot = 915
    for n in ("credit_assessments", "approvals", "tasks", "disbursements", "notifications", "recontests"):
        x, y, w, h = T[n]
        d.line([(x + w // 2, y), (x + w // 2, ybot)], fill=LINE, width=3)
    d.line([(T["credit_assessments"][0] + 142, ybot), (T["recontests"][0] + 142, ybot)], fill=LINE, width=3)
    line_arrow(d, [(ax, ybot), (ax, app[1] + app[3])], LINE)
    # right bus
    xbus = 1190
    d.line([(xbus, 360), (xbus, 700)], fill=LINE, width=3)
    for n in ("offers", "letters", "cop_ticks"):
        x, y, w, h = T[n]
        d.line([(x, y + 59), (xbus, y + 59)], fill=LINE, width=3)
    line_arrow(d, [(xbus, 560), (app[0] + app[2], 560)], LINE)
    # left
    line_arrow(d, [(T["leads"][0] + T["leads"][2], 560), (app[0], 560)], LINE)
    line_arrow(d, [(T["lead_uploads"][0] + T["lead_uploads"][2], 500), (T["leads"][0], 500)], LINE)
    line_arrow(d, [(rx + 300, 530), (rx2, 530)], LINE)
    line_arrow(d, [(rx + 300, 700), (rx2, 700)], LINE)
    label(d, (30, H - 36), "Conventions: snake_case plural tables, INTEGER surrogate keys, ISO-8601 UTC text timestamps, CHECK constraints on enumerations, foreign keys enforced.", GREY)
    return img


# ------------------------------------------------------------------ Figure 10 deployment
def draw_deployment(W=1800, H=800):
    img, d = canvas(W, H, "Deployment view - POC")
    group(d, 30, 70, 360, 330, "User workstation")
    box(d, 55, 120, 310, 90, "Browser: Chrome, Edge or Safari", fill=WHITE, sz=18)
    box(d, 55, 240, 310, 120, "Development: Vite dev server :5173 serves the SPA and proxies /api to :4000", fill=WHITE, sz=16)
    group(d, 500, 70, 760, 330, "Application host (laptop or VM; Node.js 22+)")
    box(d, 525, 120, 340, 110, "Express API :4000 /api/v1 (backend/dist/server.js)", fill=WHITE, sz=18)
    box(d, 525, 260, 340, 110, "Scheduler: daily 01:00 job (SCHEDULER_ENABLED)", fill=WHITE, sz=17)
    box(d, 895, 120, 340, 110, "Mock adapters in the same process (no network calls)", fill=AMBER_BG, sz=17)
    box(d, 895, 260, 340, 110, "Static files frontend/dist behind any web server (production-like)", fill=WHITE, sz=16)
    group(d, 1380, 70, 390, 330, "Local storage")
    box(d, 1405, 120, 340, 110, "SQLite file ./data/loan.db (PostgreSQL-ready SQL)", fill=WHITE, sz=17)
    box(d, 1405, 260, 340, 110, "Upload folder ./data/uploads (random file names)", fill=WHITE, sz=17)
    line_arrow(d, [(390, 165), (525, 165)])
    label(d, (400, 130), "HTTP JSON", TEAL)
    line_arrow(d, [(865, 175), (895, 175)])
    line_arrow(d, [(1235, 165), (1405, 165)])
    line_arrow(d, [(1235, 315), (1300, 315), (1300, 215), (1405, 215)], LINE)
    line_arrow(d, [(1235, 200), (1330, 200), (1330, 290), (1405, 290)], LINE)
    group(d, 30, 450, 1740, 300, "Not part of the POC (future, see OQ-034 and OQ-035)", fill=(244, 246, 247))
    for i, t in enumerate(["Bank staff directory / SSO (INT-01)", "Check services: DHN, AML, Dukcapil, NPWP, SLIK, ICR (INT-02..INT-10)", "Scoring system (INT-11)",
                           "Core banking and CEMTEX (INT-12, INT-13)", "Insurance partner, SMS / e-mail gateway (INT-14, INT-15)", "PostgreSQL, object storage, HA, monitoring"]):
        box(d, 55 + (i % 3) * 575, 500 + (i // 3) * 120, 540, 90, t, fill=WHITE, outline=GREY, sz=17)
    return img


def build_all(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    figs = {
        "tsd_architecture": draw_architecture, "tsd_lifecycle": draw_lifecycle, "tsd_dependencies": draw_dependencies,
        "tsd_flow_transition": draw_flow_transition, "tsd_flow_next": draw_flow_next, "tsd_flow_assign": draw_flow_assign,
        "tsd_flow_upload": draw_flow_upload, "tsd_flow_disburse": draw_flow_disburse, "tsd_erd": draw_erd, "tsd_deployment": draw_deployment,
    }
    paths = {}
    for k, fn in figs.items():
        p = os.path.join(out_dir, k + ".png")
        fn().save(p)
        paths[k] = p
    return paths


if __name__ == "__main__":
    print(build_all(os.path.join(HERE, "..", "..", ".bob", "tmp", "loan_img")))
