#!/usr/bin/env python3
"""Generates knowledge/generated/loan/code/docs/*.md from the approved FSD/TSD content modules
and from real API responses captured from the running application (/tmp/captured.json).
Plain ASCII output. Re-run after stage 5 to refresh the test columns (test ids come from the test sources)."""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CODE = ROOT / "knowledge/generated/loan/code"
DOCS = CODE / "docs"
sys.path.insert(0, str(ROOT / "tools/loan_fsd"))
sys.path.insert(0, str(ROOT / "tools/loan_tsd"))
import content_api as ap  # noqa: E402
import content_arch as ta  # noqa: E402
import content_core as fc  # noqa: E402

DOCS.mkdir(parents=True, exist_ok=True)
RULE_NO = {r[0]: i + 1 for i, r in enumerate(fc.RULES)}


def table(header, rows):
    out = ["| " + " | ".join(header) + " |", "|" + "|".join(["---"] * len(header)) + "|"]
    for r in rows:
        out.append("| " + " | ".join(str(c).replace("|", "/").replace("\n", " ") for c in r) + " |")
    return "\n".join(out)


def ascii_clean(text):
    return (text.replace("\u2013", "-").replace("\u2014", "-").replace("\u2192", "->").replace("\u2018", "'")
            .replace("\u2019", "'").replace("\u201c", '"').replace("\u201d", '"').replace("\u2026", "..."))


def write(name, text):
    (DOCS / name).write_text(ascii_clean(text) + "\n", encoding="utf-8")


# ---------------------------------------------------------------- test discovery
def discover_tests():
    """Test id -> (file, title) from the real test sources, if stage 5 has been done."""
    found = {}
    for base in (CODE / "backend/tests", CODE / "frontend/tests"):
        if not base.exists():
            continue
        for f in sorted(base.rglob("*.test.ts*")):
            for m in re.finditer(r"""\b(?:it|test)\(\s*(['"`])((?:UT|IT|CT)-LON-\d{3})\b[^'"`]*?\1""", f.read_text(encoding="utf-8")):
                pass
            for m in re.finditer(r"""\b(?:it|test)\(\s*(['"`])(.*?)\1\s*,""", f.read_text(encoding="utf-8")):
                t = re.match(r"((?:UT|IT|CT)-LON-\d{3})\b(.*)", m.group(2))
                if t:
                    found[t.group(1)] = (str(f.relative_to(CODE)), t.group(2).strip(" :-"))
    return found


TESTS = discover_tests()
FR_TESTS = {}
for tid, (_f, title) in TESTS.items():
    for fr in re.findall(r"LON-F\d{2}|LON-NF\d{2}", title):
        FR_TESTS.setdefault(fr, []).append(tid)


# ---------------------------------------------------------------- traceability.md
def traceability():
    api_by_fr = {}
    for a in ap.APIS:
        for f in a[6]:
            api_by_fr.setdefault(f if f.startswith("NF") else f, []).append(a)
    comp = {c[0]: c for c in ta.COMPONENTS}
    rows = []
    for f in fc.FUNCTIONS:
        fid = "LON-" + f[0]
        apis = [a for a in ap.APIS if f[0] in a[6]]
        tcs = sorted({a[5] for a in apis} | {c[0] for c in ta.COMPONENTS if f[0] in c[4]})
        rules = ", ".join(f"BRL-{RULE_NO[k]:02d}" for k in f[5] if k in RULE_NO)
        screens = ", ".join(f[4])
        tests = ", ".join(sorted(FR_TESTS.get(fid, []))) or "No automated test"
        rows.append((f"**{fid}** {f[1]}", f[2], ", ".join(f"`{a[1]} {a[2]}`" for a in apis) or "-",
                     ", ".join(tcs), screens, rules, tests))
    nrows = []
    for n in fc.NONFUNCTIONAL:
        nid = "LON-" + n[0]
        nrows.append((f"**{nid}**", n[1] + ": " + n[2], ", ".join(sorted(FR_TESTS.get(nid, []))) or "No automated test (CSS only, RF-035)"))
    srows = [(s, ap.SECURITY_RESPONSE[s]) for s in ap.SECURITY_RESPONSE]
    text = f"""# Traceability - Retail Credit Loan POC (Fleksi Aktif)

Function ids (`LON-F..`) and cross-cutting requirements (`LON-NF..`) mapped to endpoints, technical components,
screens, business rules and tests. Source documents: FSD 01 v1.0 and TSD 02 v1.0 (both Approved). Every source
file starts with an `Implements:` header that lists the same ids, so `tools/build_graph.py` links code to the FSD/TSD.

Test id prefixes (stage 5): `UT-LON` backend unit, `IT-LON` backend integration, `CT-LON` frontend component.
The Tests column lists the tests whose title cites the function (stage 5, all passed in the evidence run); "No automated test" is stated where there is none.
Paths: `B/` = `backend/src/`, `F/` = `frontend/src/`.

## 1. Functional requirements

{table(["Function", "Description", "Endpoints", "Components", "Screens", "Business rules", "Tests"], rows)}

## 2. Cross-cutting requirements

{table(["ID", "Requirement", "Tests"], nrows)}

## 3. Security requirements (TSD section 9)

{table(["ID", "Implementation"], srows)}

## 4. Component to file map (TSD section 4)

{table(["Component", "Name", "Files", "Responsibility"], [(c[0], c[1], c[2], c[3]) for c in ta.COMPONENTS])}

## 5. Screen to file map (FSD section 7, TSD UI map)

{table(["Screen", "Name", "Route", "Files"], [(s["id"], s["name"], s["route"], ap.UI_MAP[s["id"]]) for s in __import__("content_screens").SCREENS])}

## 6. Known gaps against the TSD

See `test-report.md` sections 5 and 6 and the RTM sheet "Review findings".
"""
    write("traceability.md", text)


# ---------------------------------------------------------------- architecture.md
def architecture():
    text = f"""# Architecture - Retail Credit Loan POC (Fleksi Aktif)

Source: TSD 02 v1.0 sections 3-5. The stack is a POC design decision (DEC-007), not a [Client] standard.

## 1. Layers

```mermaid
flowchart LR
  UI[React 18 + Vite UI] -->|/api/v1 JSON| API[Express 4 API]
  API --> MW[middleware: requestId, log, authenticate, requireRole, validate]
  MW --> CTRL[controllers]
  CTRL --> SVC[services: business rules]
  SVC --> REPO[repositories: SQL]
  REPO --> DB[(SQLite via node:sqlite)]
  SVC --> PORTS[adapter ports]
  PORTS --> MOCK[mock adapters: INT-01..INT-16]
  SCH[scheduler: daily job] --> SVC
```

| Layer | Folder | Rule |
|-------|--------|------|
| Routes | `backend/src/modules/<m>/<m>.routes.ts` | Mount path, `authenticate`, `requireRole`, `validate`. No logic. |
| Controllers | `<m>.controller.ts` | Read only `req.validated`, call one service method, wrap with `ok` / `created`. |
| Services | `<m>.service.ts` | Business rules, transactions, audit rows. No SQL, no `req`/`res`. |
| Repositories | `<m>.repository.ts` | Parameterised SQL only. No business rules. |
| Adapters | `backend/src/adapters/ports.ts`, `mock/*.ts` | One port per external system; the service never knows it is a mock (LON-NF11). |
| Common | `backend/src/common/*` | Errors, http envelope, middleware, clock and generators, csv, file types. |

Dependency injection is manual in `backend/src/container.ts` (the same pattern as the reference application).
The clock (`Clock`) and the random sources (`Generators`) are injected so rules that depend on time and tokens are testable.

## 2. Application workflow

Defined once in `B/modules/applications/applications.workflow.ts`; the UI never re-implements it. The API returns
`allowedActions` in the application detail and the UI shows buttons from that list only.

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> SUBMITTED
  SUBMITTED --> DATA_CHECK: supervisor forward
  SUBMITTED --> RETURNED: supervisor return
  RETURNED --> SUBMITTED
  DATA_CHECK --> VERIFICATION
  DATA_CHECK --> REJECTED
  VERIFICATION --> CREDIT
  VERIFICATION --> REJECTED
  CREDIT --> APPROVAL
  CREDIT --> REJECTED
  APPROVAL --> SKK_REVIEW: approve
  APPROVAL --> CREDIT: return
  APPROVAL --> REJECTED
  SKK_REVIEW --> OFFER_SENT: team leader approves SKK
  OFFER_SENT --> PK_REVIEW: applicant accepts
  OFFER_SENT --> DECLINED
  OFFER_SENT --> EXPIRED
  PK_REVIEW --> PRE_DISB
  PRE_DISB --> DISBURSED
  REJECTED --> RECONTEST
  RECONTEST --> REJECTED: decline
  RECONTEST --> DATA_CHECK: accept
  RECONTEST --> VERIFICATION: accept
  RECONTEST --> CREDIT: accept
```

Transition table (FSD section 6 / TSD section 5.3.1):

{table(["From", "To", "Actor", "Remarks", "API", "Function"], ap.WORKFLOW)}

## 3. Mock adapters

{table(["Id", "System", "Direction", "Port / method", "Behaviour", "Component", "Requirement"], ta.INTEGRATIONS)}

Mock outcomes are driven by the national ID (ASM-045):

{table(["Pattern", "Outcome", "Meaning"], ta.MOCK_RULES)}

Units digit to check:

{table(["Units digit", "Check"], ta.MOCK_UNITS)}

## 4. Configuration

{table(["Variable", "Default", "Meaning"], ta.ENV_VARS)}

## 5. Request flow and cross-cutting behaviour

* `X-Request-Id` is accepted or generated, echoed in the response and written in every log line (LON-NF03).
* Errors always use `{{ error: {{ code, message, details }}, requestId }}`; no stack traces (LON-NF01).
* A business change and its audit row are written in one transaction (LON-NF05).
* National ID and phone are masked in lists, exports and logs (LON-NF08, SEC-10).
* The scheduler (`B/scheduler/dailyJob.ts`) expires offers and writes report snapshots; `POST /admin/jobs/daily` runs it on demand.
"""
    write("architecture.md", text)


# ---------------------------------------------------------------- data-model.md
def data_model():
    parts = ["# Data model - Retail Credit Loan POC (Fleksi Aktif)",
             "",
             "Source: TSD 02 v1.0 section 5.2 and `database/migrations/001_init.sql` (forward-only). SQLite via `node:sqlite`; "
             "the design is PostgreSQL-ready (no engine-specific features; dates as ISO text, money as whole rupiah integers).",
             "",
             "## 1. Entities", ""]
    for e in ta.ENTITIES:
        parts.append(f"### {e[0]} `{e[1]}` - {e[2]}")
        parts.append("")
        parts.append(table(["Column", "Type", "Description", "Example"], e[3]))
        parts.append("")
    parts += ["## 2. Code tables", "", table(["Table", "Meaning", "Values"], ta.CODE_TABLES), "",
              "## 3. Parameters (seeded in `parameters`)", "",
              table(["Key", "Type", "Default", "Allowed range", "Description"], ta.PARAMETERS), "",
              "## 4. Seed users", "",
              "All users share the demo password documented in the root `README.md`.", "",
              table(["User id", "Name", "Role", "Tier"], ta.SEED_USERS), "",
              "## 5. Formulas", ""]
    parts += [f"* {f}" for f in ap.FORMULAS]
    write("data-model.md", "\n".join(parts))


# ---------------------------------------------------------------- api.md
def api_doc():
    cap = json.loads(Path("/tmp/captured.json").read_text(encoding="utf-8"))

    def ex(key, title, request):
        status, body = cap[key]
        return f"{title}\n\n```\n{request}\n-> {status}\n```\n\n```json\n{body}\n```\n"

    groups = {}
    for a in ap.APIS:
        groups.setdefault(a[5], []).append(a)
    comp_name = {c[0]: c[1] for c in ta.COMPONENTS}
    parts = ["""# API reference - Retail Credit Loan POC `/api/v1`

Base URL (local): `http://localhost:4000/api/v1` (the UI calls the same paths through the Vite proxy).
The examples in section 3 were captured from the running application with the synthetic seed data; ids, timestamps
and request ids differ on every machine. Source: TSD 02 v1.0 section 6 (API-01..API-64).

## 1. Conventions that apply to every endpoint

| Topic | Rule |
|-------|------|
| Auth | `Authorization: Bearer <JWT>` on every endpoint except API-01 (health), API-02 (login), API-39 and API-40 (offer link). Missing, invalid or expired token gives `401 UNAUTHENTICATED`. |
| Roles | Each endpoint lists its allowed roles; others get `403 FORBIDDEN`. Ownership and segregation-of-duties rules are checked in the service and also return `403`. |
| Request id | Send `X-Request-Id` (8-64 chars) to correlate; otherwise the API generates a UUID. It is echoed in the header and in every error body. |
| Success envelope | `{ "data": <payload> }`; lists add `"meta": { "page", "pageSize", "total" }`. |
| Error envelope | `{ "error": { "code", "message", "details": [{ "field", "issue" }] }, "requestId" }` - never a stack trace. |
| Pagination | `page` (default 1), `pageSize` (default 20, max 100). |
| Sorting | `sort=<field>` or `sort=-<field>`; only allow-listed fields, otherwise `400`. |
| Dates | ISO-8601 UTC strings; date-only filters use `YYYY-MM-DD`. |
| Exceptions to the envelope | CSV downloads (API-08, API-59, API-62) and document download (API-19). Their errors still use the error envelope. |

### Error codes

""", table(["Code", "Typical cause"], ta.ERROR_CODES), "", "## 2. Endpoints", ""]
    for tc in sorted(groups):
        parts.append(f"### {tc} {comp_name[tc]}")
        parts.append("")
        parts.append(table(["API", "Method", "Path", "Purpose", "Roles", "Functions"],
                           [(a[0], a[1], f"`{a[2]}`", a[3], a[4], ", ".join("LON-" + x for x in a[6])) for a in groups[tc]]))
        parts.append("")
    parts.append("## 3. Captured examples\n")
    parts.append(ex("health", "### Health (API-01)", "GET /api/v1/health"))
    parts.append(ex("login", "### Sign in (API-02)", 'POST /api/v1/auth/login  { "userId": "sales.01", "password": "<demo password>" }'))
    parts.append(ex("login_bad", "### Sign in with a wrong password (API-02)", 'POST /api/v1/auth/login  { "userId": "sales.01", "password": "wrong" }'))
    parts.append(ex("forbidden", "### Role not allowed (API-04 as Sales Officer)", "GET /api/v1/users"))
    parts.append(ex("put_invalid", "### Field validation on save (API-12)", 'PUT /api/v1/applications/10  { "nationalId": "123", "monthlyIncome": -1 }'))
    parts.append(ex("submit_invalid", "### Completeness check on submit (API-13)", "POST /api/v1/applications/10/submit"))
    parts.append(ex("detail", "### Application detail with allowedActions (API-11, Disbursement Officer, status PRE_DISB)", "GET /api/v1/applications/19"))
    parts.append(ex("checks", "### Check results (API-20)", "GET /api/v1/applications/22/checks"))
    parts.append(ex("retry_limit", "### Retry a check in Error (API-21)", "POST /api/v1/applications/22/checks/SLIK_RULES/retry"))
    parts.append(ex("credit", "### Credit assessment (API-30)", "GET /api/v1/applications/16/credit"))
    parts.append(ex("letters", "### Letters with two-step reviews (API-37)", "GET /api/v1/applications/19/letters"))
    parts.append(ex("offer_bad", "### Offer link no longer valid (API-39)", "GET /api/v1/offers/abc"))
    parts.append(ex("disb", "### Disbursement view (API-41)", "GET /api/v1/applications/1/disbursement"))
    parts.append(ex("sim", "### Simulation (API-45)", "GET /api/v1/simulation?amount=20000000&tenor=24"))
    parts.append(ex("sim_bad", "### Simulation outside the product range (API-45)", "GET /api/v1/simulation?amount=1&tenor=2"))
    parts.append(ex("tasks_next", "### Get next work with an empty pool (API-49)", "POST /api/v1/tasks/next"))
    parts.append(ex("search", "### Search (API-58)", "GET /api/v1/applications?status=DISBURSED&pageSize=1"))
    parts.append(ex("bad_sort", "### Sort field not on the allow-list (API-58)", "GET /api/v1/applications?sort=password"))
    parts.append(ex("rpt", "### Report snapshot (API-60)", "GET /api/v1/reports/RPT-03?from=2026-01-01&to=2026-12-31"))
    parts.append(ex("param_bad", "### Invalid parameter value (API-52)", 'PUT /api/v1/parameters/AGE_MAX  { "value": "abc" }'))
    write("api.md", "\n".join(parts))


if __name__ == "__main__":
    which = sys.argv[1:] or ["traceability", "architecture", "data", "api"]
    if "traceability" in which:
        traceability()
    if "architecture" in which:
        architecture()
    if "data" in which:
        data_model()
    if "api" in which:
        api_doc()
    print("docs written:", sorted(p.name for p in DOCS.glob("*.md")), "tests found:", len(TESTS))
