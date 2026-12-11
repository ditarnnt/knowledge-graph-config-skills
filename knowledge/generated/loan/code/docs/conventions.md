# Engineering conventions - Retail Credit Loan POC (Fleksi Aktif)

This application was generated from the approved TSD and follows the conventions of the reference application
(help-desk). The structure is the same; the business domain is different. Paths are relative to `loan-poc/`.

## 1. Repository layout and module anatomy

* npm workspaces: `backend/`, `frontend/`; shared SQL in `database/`; documentation in `docs/`.
* The backend is organised by business module, not by technical layer:

```
backend/src/modules/<module>/
  <module>.routes.ts       # path + authenticate + requireRole + validate + controller handler, no logic
  <module>.controller.ts   # HTTP adapter only: read req.validated, call one service method, wrap the result
  <module>.service.ts      # business rules, ownership and segregation-of-duties checks, transactions, audit
  <module>.repository.ts   # parameterised SQL only
  <module>.schema.ts       # zod schemas (body, query, params)
  <module>.types.ts        # row and view types
```

* Application workflow rules live in one file: `modules/applications/applications.workflow.ts`.
  `applications.actions.ts` turns the workflow into `allowedActions` per user.
* Every source file starts with a header comment `Implements: TC-.., LON-F.., BRL-.., API-..` so code is linked
  to the FSD/TSD by `tools/build_graph.py`.

## 2. Naming

| Item | Convention | Example |
|------|-----------|---------|
| Files | `<module>.<role>.ts`; React components PascalCase | `credit.service.ts`, `CreditPage.tsx` |
| Database | snake_case tables (plural) and columns | `credit_assessments.effective_limit` |
| JSON | camelCase | `effectiveLimit` |
| Status and code values | UPPER_SNAKE_CASE | `SKK_REVIEW` |
| Ids | `LON-F..` functions, `BRL-nn` rules, `TC-nn` components, `API-nn` endpoints | `API-36` |
| Tests | the title starts with the test id and the function | `UT-LON-001 LON-F20: ...` |

## 3. Layering (most important rule)

Routes -> controllers -> services -> repositories -> database. A layer may call only the layer below it.
Services never import `express`; repositories never contain business rules; the UI never re-implements a workflow
rule - it shows buttons from `allowedActions`. External systems are reached only through ports in
`adapters/ports.ts` (LON-NF11).

## 4. Input validation

Every body, query and path parameter has a zod schema applied by `middleware/validate.ts`. Controllers read only
`req.validated.*`. Failures return `VALIDATION_ERROR` with one `details` entry per invalid field. Rules that depend on
parameters (age range, amount range, tenor range) are applied in the service so a partial save returns one detail per
invalid field. Unknown keys in the applicant body are rejected (`.strict()`).

## 5. Error handling

`common/errors.ts` defines `AppError` and the `Errors` factory. The error handler maps codes to HTTP status and
never returns a stack trace.

| Code | HTTP |
|------|------|
| VALIDATION_ERROR | 400 |
| UNAUTHENTICATED | 401 |
| FORBIDDEN | 403 |
| NOT_FOUND | 404 |
| CONFLICT | 409 |
| INVALID_STATE_TRANSITION | 409 |
| LINK_INVALID | 410 |
| FILE_TOO_LARGE | 413 |
| UNSUPPORTED_FILE_TYPE | 415 |
| BUSINESS_RULE_VIOLATION | 422 |
| ADAPTER_ERROR | 502 |
| INTERNAL_ERROR | 500 |

## 6. Response envelope, pagination, sorting, search

Success `{ data, meta? }`; error `{ error: { code, message, details }, requestId }`. `page` (default 1), `pageSize`
(default 20, max 100). `sort=<field>` or `sort=-<field>` accepts only an allow-list; anything else is a 400. Free
text `q` is limited to 100 characters and LIKE wildcards are matched literally (`db/sql.ts`).

## 7. Configuration

`config/env.ts` validates all variables at start-up and stops on an invalid value. Production refuses a missing or
placeholder `JWT_SECRET`. `backend/.env` is never committed. Business parameters (`parameters` table) are typed,
bounded, audited and editable by the Business Administrator; stored results keep the values used at the time (BRL-65).

## 8. Logging

pino structured JSON. Logs never contain passwords, tokens, national IDs or phone numbers (LON-NF08). One access-log
line per request: method, route path without query string, status, duration, user id.

## 9. Request correlation

`middleware/requestId.ts` accepts a well-formed `X-Request-Id` or generates a UUID; it is echoed in the response
header, in every log line and in every error body.

## 10. Authentication and authorization

Mock sign-in through the staff-directory adapter (INT-01): HS256 JWT, lifetime `SESSION_HOURS`. The user is re-read
from `users` on every call, so a role change or deactivation applies from the next call (BRL-66). `requireRole`
guards the route; ownership and segregation-of-duties rules are checked in the service:

* the owner of an application cannot review it, analyse it or approve it;
* an approver needs a tier greater than or equal to the application tier;
* the Team Leader of a letter must differ from the Officer who reviewed it (four-eyes);
* a user cannot change their own role, tier or active flag.

This is a POC mock, not a production identity solution (OQ-035).

## 11. State machine

One transition table in `applications.workflow.ts` is used by the API (`assertTransition`) and, through
`allowedActions`, by the UI. Every transition writes a `status_history` row and an `audit_events` row in the same
transaction (LON-NF05).

## 12. Audit trail

`AuditService.record(...)` is called by services inside the same transaction as the business change. The table is
append-only (no update or delete route exists). `GET /applications/:id/audit` and `GET /audit-events` read it.

## 13. Persistence and transactions

SQLite through `node:sqlite` (`DatabaseSync`). All SQL is inside repository classes; dates are ISO text, money is whole
rupiah integers, so the design moves to PostgreSQL without changing services. Migrations are forward-only
(`database/migrations/NNN_name.sql`); never edit an applied migration. `createTransactionRunner` wraps multi-step
business operations (for example Disburse: loan account, CEMTEX record, status, audit, notifications).

## 14. File uploads

`middleware/upload.ts` limits size while streaming (`MAX_UPLOAD_MB` parameter) and accepts only PDF, JPG, PNG.
`common/fileTypes.ts` also checks the file signature (a fake PDF is refused with 415). Files are stored under random
names; the original name is metadata only. A replaced document keeps its earlier version (`is_current = 0`).

## 15. Exports

CSV is written by `common/csv.ts` with formula-injection protection (cells starting with `=`, `+`, `-`, `@` get a
leading quote). National ID and phone are masked in exports. Search export is capped at 5,000 rows.

## 16. Security checklist

| Item | Where |
|------|-------|
| Passwords stored as bcrypt hashes only | `database/seed/seed-data.json`, `mockDirectory.ts` |
| Offer token stored as SHA-256 hash, one-time use, expiry | `modules/offers/*` |
| Parameterised SQL only | all repositories |
| Role check on every route | `requireRole`, `*.routes.ts` |
| No stack traces or SQL in responses | `middleware/errorHandler.ts` |
| Personal data masked in lists, exports, logs | `common/mask.ts` |
| Synthetic data only | seed, README |

## 17. Frontend conventions

* `api/client.ts` is the only place that calls `fetch`; it unwraps the envelope and throws a typed `ApiError`.
* Session in `auth/AuthContext.tsx` (sessionStorage); a 401 anywhere returns the user to the login page.
* `auth/roles.ts` holds the role menu (`navItemsFor(role)`); `ProtectedRoute` guards routes (the API enforces the same rules).
* Pages are route-level screens (SC-01..SC-19); `features/<area>/` holds API calls and panels; `components/` holds shared UI.
* `hooks/useAsync.ts` loads data; `hooks/useAction.ts` runs a user action with busy state and toasts.
* Buttons for workflow actions come from the application's `allowedActions`; the UI never decides a rule.
* The offer page `/offer/:token` is public and has no menu.

## 18. Testing conventions (stage 5)

* Backend unit tests in `backend/tests/unit`, integration tests in `backend/tests/integration` (supertest against
  `createApp` with an in-memory database), frontend component tests in `frontend/tests/components`.
* Each test title starts with its id (`UT-LON-nnn`, `IT-LON-nnn`, `CT-LON-nnn`) and names the function it covers.
* Tests are independent and deterministic: injected `Clock` and `Generators`, a fresh in-memory database per file, and
  national-ID endings that drive the mock outcomes (see README).

## 19. Adding a new module (recipe)

1. Add a table in a new migration `NNN_*.sql`. 2. Write `types`, `schema`, `repository`, `service`, `controller`,
`routes`. 3. Register it in `container.ts` and mount the router in `app.ts` (specific paths before `/:id`).
4. Add the `Implements:` header to every file. 5. Add the endpoint to the TSD and `docs/api.md`.

## 20. Reusing these patterns without copying domain logic

Copy the structure (layers, envelopes, validation, audit, workflow table, adapters), not the loan rules. A different
domain replaces `modules/*`, the workflow table, the seed data and the mock adapters.
