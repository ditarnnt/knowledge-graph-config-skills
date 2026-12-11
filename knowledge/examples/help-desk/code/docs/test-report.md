# Test report — HelpDesk Lite

This report records results that were **actually observed** when the suites were run. Nothing here is
projected or estimated.

## 1. Run context

| Item | Value |
|------|-------|
| Date (UTC) | 2026-11-06, clean run started 06:49:25Z |
| Machine | macOS, Darwin arm64 (developer workstation) |
| Node.js / npm | v26.13.0 / 11.20.0 |
| Test runner | Vitest 3.2.7 (backend: node environment; frontend: jsdom 26.1.0) |
| Key libraries | TypeScript 5.9.3, Express 4.22.3, zod 3.25.76, pino 9.14.0, multer 2.5.0, supertest 7.3.1, React 18.3.1, Vite 6.4.5, Testing Library React 16.3.3 |
| Starting state | `node_modules`, `package-lock.json`, `backend/dist`, `frontend/dist` and `backend/data` (DB + uploads) deleted before the run |

## 2. Commands and outcomes (clean environment)

Executed from `reference-helpdesk-app/` in this order:

| # | Command | Exit code | Observed result |
|---|---------|-----------|-----------------|
| 1 | `npm install` | 0 | Dependencies installed. npm 11 printed an `allowScripts` notice that the `esbuild` post-install scripts were not run; builds and tests worked without them (esbuild uses its prebuilt platform package). |
| 2 | `npm run db:reset` | 0 | `migration applied 001_init.sql`; `seed completed` users=6, categories=5, tickets=12 |
| 3 | `npm run typecheck` | 0 | `tsc --noEmit` clean in `backend` (src + tests) and `frontend` (src + tests) |
| 4 | `npm run build` | 0 | Backend compiled to `backend/dist`; Vite: 73 modules transformed, bundle built in ~0.5 s |
| 5 | `npm test` | 0 | All suites passed (details below) |

## 3. Automated test results (`npm test`)

| Workspace | Test files | Tests | Passed | Failed | Skipped | Duration (Vitest) |
|-----------|-----------:|------:|-------:|-------:|--------:|------------------:|
| backend — unit (`tests/unit`) | 10 | 45 | 45 | 0 | 0 | — |
| backend — integration (`tests/integration`) | 6 | 43 | 43 | 0 | 0 | — |
| **backend total** | **16** | **88** | **88** | **0** | **0** | 3.79 s |
| **frontend — component** (`tests/components`) | **6** | **13** | **13** | **0** | **0** | 1.01 s |
| **Grand total** | **22** | **101** | **101** | **0** | **0** | |

Per file (as printed by Vitest):

| File | Tests | Result |
|------|------:|--------|
| backend/tests/unit/tickets.workflow.test.ts | 16 | ✓ passed |
| backend/tests/unit/middleware.test.ts | 4 | ✓ passed |
| backend/tests/unit/http.test.ts | 5 | ✓ passed |
| backend/tests/unit/tickets.service.test.ts | 4 | ✓ passed |
| backend/tests/unit/tickets.assignment.test.ts | 4 | ✓ passed |
| backend/tests/unit/env.test.ts | 3 | ✓ passed |
| backend/tests/unit/errors.test.ts | 2 | ✓ passed |
| backend/tests/unit/fileTypes.test.ts | 3 | ✓ passed |
| backend/tests/unit/parameters.test.ts | 2 | ✓ passed |
| backend/tests/unit/csv.test.ts | 2 | ✓ passed |
| backend/tests/integration/auth.test.ts | 8 | ✓ passed |
| backend/tests/integration/tickets.test.ts | 9 | ✓ passed |
| backend/tests/integration/workflow.test.ts | 12 | ✓ passed |
| backend/tests/integration/comments-attachments.test.ts | 7 | ✓ passed |
| backend/tests/integration/supervisor.test.ts | 3 | ✓ passed |
| backend/tests/integration/admin.test.ts | 4 | ✓ passed |
| frontend/tests/components/apiClient.test.ts | 3 | ✓ passed |
| frontend/tests/components/StatusBadge.test.tsx | 1 | ✓ passed |
| frontend/tests/components/ProtectedRoute.test.tsx | 3 | ✓ passed |
| frontend/tests/components/Pagination.test.tsx | 2 | ✓ passed |
| frontend/tests/components/TransitionPanel.test.tsx | 1 | ✓ passed |
| frontend/tests/components/TicketForm.test.tsx | 3 | ✓ passed |

Individual test IDs and titles: see the catalogue in [`traceability.md`](traceability.md#3-test-catalogue).

## 4. Manual smoke test against the running API

The compiled API (`node backend/dist/server.js`, fresh seeded DB, default config: `MAX_UPLOAD_MB=5`,
`ALLOWED_UPLOAD_TYPES=pdf,png,jpg,jpeg`) was exercised with `curl`. Observed results:

| Scenario | Expected | Observed |
|----------|----------|----------|
| Login as requester, agent, supervisor, admin | 200 + token | 200 for all four |
| Login with wrong password | 401 | 401 |
| Requester creates ticket | 201, NEW, ticket no | 201, `HD-000013`, NEW |
| Create with short title/description | 400 + details | 400 `VALIDATION_ERROR`, details on `title`, `description` |
| Agent "Get next ticket" | 200 | 200 — served the agent's waiting seeded ticket `HD-000002` (REOPENED), `claimed: false` |
| Agent REOPENED → RESOLVED (not in transition map) | 409 | 409 `INVALID_STATE_TRANSITION` |
| Agent → IN_PROGRESS → ON_HOLD (no remarks) | 400 | 400 `VALIDATION_ERROR` |
| ON_HOLD with remarks → IN_PROGRESS → RESOLVED with remarks | 200s | 200, statuses ON_HOLD, IN_PROGRESS, RESOLVED |
| Supervisor rejects NEW ticket without remarks | 400 | 400, `details: [{field: "remarks", issue: "Required"}]` |
| Supervisor rejects with remarks | 200 | 200 REJECTED |
| Supervisor rejects the same ticket again | 409 | 409 `INVALID_STATE_TRANSITION` |
| Requester tries to reject | 409 | 409 `INVALID_STATE_TRANSITION` |
| Supervisor assigns NEW ticket to an agent | 200 | 200 ASSIGNED, "Ayu Agent" |
| Agent tries to assign | 403 | 403 `FORBIDDEN` |
| Upload valid PDF | 201 | 201 (21 bytes) |
| Upload 6 MB PDF (limit 5 MB) | 413 | 413 `FILE_TOO_LARGE` |
| Upload `.sh` / `text/plain` | 415 | 415 `UNSUPPORTED_FILE_TYPE` |
| Upload `.png` whose content is not a PNG | 415 | 415 `UNSUPPORTED_FILE_TYPE` |
| Download the uploaded attachment | identical bytes | 200, byte-identical |
| Add comment | 201 | 201 |
| Requester (owner) closes a RESOLVED ticket | 200 CLOSED | 200 CLOSED* |
| Requester reopens RESOLVED without / with remarks | 400 / 200 | 400 / 200 REOPENED* |
| CSV export (supervisor, `status=NEW,ASSIGNED,IN_PROGRESS&sort=-priority`) | 200 text/csv | 200 `text/csv; charset=utf-8`, header + 8 rows |
| CSV export as requester | 403 | 403 `FORBIDDEN` |
| Dashboard summary | 200 | 200 `{"all":14,"active":9,"overdue":4,"unassigned":5}` |
| List with `pageSize=500` | 400 | 400 `VALIDATION_ERROR` |
| Admin sets `AUTO_ASSIGN_ENABLED=true`, requester creates ticket | ASSIGNED automatically | 200 / 201 ASSIGNED to "Andi Agent" |
| Admin sets invalid `MAX_OPEN_TICKETS_PER_AGENT` | 400 | 400 `VALIDATION_ERROR` |
| Admin creates duplicate category code | 409 | 409 `CONFLICT` |
| Audit events for SYSTEM_PARAMETER | 2 events | 2 events |
| Ticket history | full chain | CREATED → ASSIGNED → … → RESOLVED (9 events) |
| Request without token | 401 | 401 |
| `X-Request-Id: smoke-test-0001` | echoed | echoed in response header |
| API log scan for `Passw0rd`, `Bearer `, `eyJ`, `password` | 0 matches | 0 matches |

\* Close/reopen were run in an earlier smoke pass in the same session against the same backend code; all other
rows are from the final run on the clean build.

## 5. Frontend runtime check

* `npm run dev` (API :4000 + Vite :5173): `GET /` → 200 (`<title>HelpDesk Lite</title>`), `/src/main.tsx` and
  `/src/App.tsx` transformed (200), `GET /api/v1/health` through the Vite proxy → 200, login through the proxy → 200,
  SPA deep link `/tickets/1` → 200.
* A headless Chromium session logged in as the supervisor, loaded the dashboard, the all-tickets list (15 rows)
  and a ticket detail page with its audit-trail tab; no page errors were reported.
* `vite preview` of the production bundle (:4173): `/` → 200, `/dashboard` deep link → 200, proxied health → 200.
* All servers were stopped after the checks.

## 6. Deliverable archive check

The delivery zip (`04_Reference_Application_Source_Code.zip`, which excludes `node_modules`, build output,
databases, uploads and `.env`) was extracted into an empty temporary directory and the same sequence was run:
`npm install` (exit 0), `npm run db:reset` (0), `npm run typecheck` (0), `npm run build` (0), `npm test` (0) —
backend 16 files / 88 tests passed, frontend 6 files / 13 tests passed.

## 7. Known gaps / not covered by automated tests

* Log content (no secrets / personal data) is verified by the manual log scan above, not by an automated test.
* No end-to-end browser test suite (Playwright/Cypress) is included; the UI is covered by component tests and
  the manual checks in section 5.
* Browser-side logout and the browser CSV/attachment download (blob save) were not exercised in this run; the
  underlying API endpoints were verified by integration tests and the smoke test.
* No load or security penetration testing was performed (out of scope for a reference application).
