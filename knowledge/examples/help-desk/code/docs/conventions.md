# Engineering conventions (read this first)

This document lists the conventions demonstrated by HelpDesk Lite. Each convention names the files that show
it. When you generate code for **a different business domain**, apply these conventions and copy the
**structure**, but write your own domain logic (see section 20).

All paths are relative to `reference-helpdesk-app/`.

---

## 1. Repository layout and module anatomy

* Monorepo with npm workspaces: `backend/`, `frontend/`; shared SQL in `database/`; docs in `docs/`.
* Backend code is organised **by business module**, not by technical layer:

```
backend/src/modules/<module>/
  <module>.routes.ts       # route table: path + requireRole + validate + controller handler
  <module>.controller.ts   # HTTP adapter only
  <module>.service.ts      # business rules, ownership checks, transactions, audit
  <module>.repository.ts   # SQL only, row <-> domain mapping
  <module>.schema.ts       # zod schemas for body/query/params (+ inferred types)
  <module>.types.ts        # domain types and `as const` enumerations
  <module>.workflow.ts     # only when the entity has a state machine
```

* A module may omit a file it does not need — `auth` has no repository (it uses `UsersRepository`),
  `dashboard` has no schema (no input). Never add an empty file.
* Cross-cutting code lives in `backend/src/common/` (errors, HTTP helpers, logger, middleware, CSV, file types).
* Reference: `backend/src/modules/tickets/*` is the most complete module; `backend/src/modules/categories/*` is
  the simplest CRUD module.

## 2. Naming

| Item | Convention | Example |
|------|-----------|---------|
| Files | `<module>.<layer>.ts`, lower camel module name | `tickets.service.ts`, `parameters.repository.ts` |
| Classes | `PascalCase` + layer suffix | `TicketsService`, `CategoriesRepository`, `AuditController` |
| Router factories | `create<Module>Router(controller, authenticate, …)` | `createTicketsRouter` |
| Schemas | camelCase + `Body` / `Query` / `Params` | `createTicketBody`, `listTicketsQuery`, `idParams` |
| Inferred types | PascalCase of the schema | `CreateTicketBody`, `ListTicketsQuery` |
| Enumerations | `UPPER_SNAKE` `as const` array + derived union type | `TICKET_STATUSES` / `TicketStatus`, `ROLES` / `Role` |
| Enum values | `UPPER_SNAKE` strings | `IN_PROGRESS`, `AUTO_ASSIGNED` |
| DB tables / columns | `snake_case`, plural tables | `ticket_attachments.stored_name` |
| API JSON | `camelCase` | `assigneeName`, `allowedTransitions` |
| Routes | plural nouns, kebab-case, sub-resources nested, actions as sub-resource verbs | `/tickets/:id/transitions`, `/tickets/:id/assign`, `/tickets/next`, `/audit-events`, `/system-parameters` |
| Business reference numbers | prefix + zero-padded id, separate from the technical id | `HD-000042` (`formatTicketNo` in `tickets.service.ts`) |
| Test titles | `[<KIND>-HD-<nnn>] <behaviour in plain English>` | `[UT-HD-012] rejects transition RESOLVED → NEW for AGENT` |

## 3. Layering (the most important rule)

`routes → controller → service → repository`. Each layer only calls the next one.

| Layer | Responsibilities | Forbidden | Example |
|-------|------------------|-----------|---------|
| routes | path, HTTP verb, `requireRole(...)`, `validate(...)`, `asyncHandler(controller.x)` | logic | `backend/src/modules/tickets/tickets.routes.ts` |
| controller | read `req.validated.*` and `currentUser(req)`, call **one** service method, respond with `ok`/`created`/`okPage`/`noContent` | SQL, business rules, building error JSON | `backend/src/modules/tickets/tickets.controller.ts` |
| service | business rules, ownership checks, workflow, transactions, audit, orchestration of repositories/other services | `req`/`res`, SQL | `backend/src/modules/tickets/tickets.service.ts` |
| repository | parameterised SQL, row ↔ domain mapping, dynamic WHERE from allow-listed fields | business rules (e.g. *which* statuses are "open" is passed in by the service) | `backend/src/modules/tickets/tickets.repository.ts` (`countByAssigneeAndStatus(id, OPEN_STATUSES)`) |

* Services may call other **services** (`CommentsService` → `TicketsService.getAccessibleTicket`) but never
  another module's controller or routes.
* Wiring is explicit constructor injection in the **composition root** `backend/src/container.ts`. No globals,
  no service locator, no DI framework.
* `createApp(deps)` in `backend/src/app.ts` builds the Express app without listening; `server.ts` is the only
  file that calls `listen()`.

## 4. Input validation

* Every route that accepts input declares a zod schema in `<module>.schema.ts` and uses
  `validate({ body?, query?, params? })` from `backend/src/common/middleware/validate.ts`.
* Validated, coerced and defaulted values are stored on `req.validated.{body,query,params}`; controllers read
  only from there (never from `req.body` directly).
* Validation messages are user-facing and stable: `"Required"`, `"Must be at least 5 characters"`.
* Strings are trimmed in the schema; limits come from a single rules object (`TICKET_RULES` in
  `tickets.schema.ts`) which the UI mirrors (`frontend/src/features/tickets/rules.ts`).
* Partial updates use `.strict()` so unknown/immutable fields are rejected (`updateCategoryBody` rejects `code`).
* Business validation that needs data (e.g. "category must be active", "assignee must be an active agent",
  "remarks required for this transition") lives in the **service** and throws `Errors.validation(...)` with
  `details`.
* Server-side validation is the source of truth; client-side validation is a convenience.

## 5. Error handling

* One error type: `AppError(code, httpStatus, message, details?)` — `backend/src/common/errors.ts`.
* Use the factories, never raw status codes: `Errors.validation`, `Errors.unauthenticated`, `Errors.forbidden`,
  `Errors.notFound(entity, id)`, `Errors.conflict`, `Errors.invalidTransition`, `Errors.fileTooLarge`,
  `Errors.unsupportedFileType`, `Errors.internal`.
* Code ↔ HTTP mapping is fixed in `HTTP_STATUS_BY_CODE`:

| Code | HTTP |
|------|------|
| `VALIDATION_ERROR` | 400 |
| `UNAUTHENTICATED` | 401 |
| `FORBIDDEN` | 403 |
| `NOT_FOUND` | 404 |
| `CONFLICT` | 409 |
| `INVALID_STATE_TRANSITION` | 409 |
| `FILE_TOO_LARGE` | 413 |
| `UNSUPPORTED_FILE_TYPE` | 415 |
| `INTERNAL_ERROR` | 500 |

* Only `backend/src/common/middleware/errorHandler.ts` writes error responses:
  `{ "error": { "code", "message", "details"? }, "requestId" }`. It maps `AppError`, `ZodError` and body-parser
  errors; anything else is logged with its stack and returned as a generic `INTERNAL_ERROR` (no stack trace,
  no internal message). Unknown routes go through `notFound.ts`.
* Async handlers are wrapped in `asyncHandler` (`common/http.ts`) so rejections reach the error handler.
* Database constraint violations are translated in the service (`isUniqueViolation` → `CONFLICT`) as defence in
  depth behind explicit pre-checks (`categories.service.ts`).

## 6. Response envelope, pagination, sorting, search

* Success: `ok(res, data)` → `{ "data": … }`; lists: `okPage(res, pageResult)` →
  `{ "data": [...], "meta": { "page", "pageSize", "total" } }`; create: `created(res, data)` (201);
  delete: `noContent(res)` (204). File: `backend/src/common/http.ts`.
* Query parameters for lists (shared zod fragments in `common/http.ts`):
  * `page` (default 1) and `pageSize` (default 20, max 100) → `paginationQuery`
  * `sort` = `field` or `-field`, **allow-listed** → `sortQuery(['createdAt', …], '-createdAt')`
  * `q` free text (trimmed, ≤ 100) → `searchQuery`
  * explicit filters (`status=NEW,ASSIGNED` via `csvEnumQuery`, `categoryId`, `unassigned=true`, …)
* Repositories map sort fields to SQL through a fixed `SORT_COLUMNS` record and always add `id` as a
  tie-breaker for stable paging; LIKE input is escaped with `likePattern` (`backend/src/db/sql.ts`).
* Services return `PageResult<T>` via `toPageResult(items, total, page)`.
* File downloads (CSV, attachments) are the only non-envelope responses; their errors still use the envelope.

## 7. Configuration

* `backend/src/config/env.ts` is the only file that reads `process.env`. It validates with zod, applies
  defaults, converts units (`MAX_UPLOAD_MB` → `maxUploadBytes`), and returns a frozen, typed `AppConfig`.
* `loadConfig(source)` is a pure function (tests pass their own map). Invalid config throws `ConfigError`
  listing every bad variable; the process exits.
* Secrets: placeholder only in `.env.example`; a production start with a missing/placeholder `JWT_SECRET` is
  refused. `.env` is git-ignored.
* Runtime-tunable **business** parameters are not env vars; they live in `system_parameters`, are typed and
  bounded in code (`PARAMETER_DEFINITIONS` in `parameters.service.ts`), editable by ADMIN and audited.

| Env var | Purpose |
|---------|---------|
| `NODE_ENV`, `PORT`, `DB_FILE`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `UPLOAD_DIR`, `MAX_UPLOAD_MB`, `ALLOWED_UPLOAD_TYPES`, `LOG_LEVEL`, `CORS_ORIGIN` | see `backend/.env.example` |

## 8. Logging

* pino JSON to stdout, created once in `backend/src/common/logger.ts`; level from `LOG_LEVEL`.
* Each request gets `req.log = logger.child({ requestId })` (`common/middleware/requestId.ts`). Always log via
  `req.log` inside a request so lines correlate.
* One access-log line per request on finish (`common/middleware/requestLogger.ts`): method, path **without query
  string**, status, durationMs, userId. Level: info < 400 ≤ warn < 500 ≤ error.
* **Never log** passwords, tokens, request bodies, file contents, e-mail addresses or free-text descriptions.
  Log ids and outcomes instead (`{ event: 'login_failed', userId }` in `auth.service.ts`). `REDACTED_PATHS`
  is a safety net, not a licence.
* Errors: unexpected errors are logged once by the error handler with `{ err }` (stack in logs only).

## 9. Request correlation

* `X-Request-Id`: accept an incoming id if it matches `^[A-Za-z0-9._-]{8,64}$`, otherwise generate a UUID;
  echo it in the response header; include it in every log line and every error body
  (`common/middleware/requestId.ts`, `errorHandler.ts`). The UI shows it as "Reference: …" in `ErrorAlert`.

## 10. Authentication and authorization

* Authentication (`common/middleware/authenticate.ts`): Bearer JWT verified by an **injected** verifier
  (`AuthService.verifyToken`, HS256 only, claims `sub`, `role`, `name`) → `req.user: AuthUser`.
* The login is a documented **POC mock** (`modules/auth/auth.service.ts`): bcrypt hashes, identical error message
  for unknown user and wrong password, dummy-hash comparison to equalise timing. Replace the module, keep the
  `authenticate` / `requireRole` contract.
* Authorization has two levels — always apply both:
  1. **Route level** — `requireRole('SUPERVISOR', 'ADMIN')` in `*.routes.ts` → `403 FORBIDDEN`.
  2. **Data level (ownership)** in the service — e.g. `TicketsService.getAccessibleTicket` (requester → own
     tickets, agent → assigned tickets, supervisor/admin → all) and `assertOwnsForWorkflow` → `403 FORBIDDEN`.
* List endpoints **scope** data by role in the service (`scopedFilter` in `tickets.service.ts`): a requester
  cannot widen the scope by passing `requesterId` of somebody else.
* The UI mirrors the rules (`frontend/src/auth/ProtectedRoute.tsx`, `auth/roles.ts`) but never relies on them;
  buttons are driven by server-computed `allowedTransitions` and `permissions`.

## 11. State machine (workflow)

* The legal transitions are a **const transition map** in `backend/src/modules/tickets/tickets.workflow.ts`:

```ts
export const TICKET_TRANSITIONS: Readonly<Record<TicketStatus, readonly TransitionRule[]>> = {
  NEW: [
    { to: 'ASSIGNED', roles: ['SUPERVISOR', 'AGENT', 'SYSTEM'], requiresRemarks: false },
    { to: 'REJECTED', roles: ['SUPERVISOR'], requiresRemarks: true },
  ],
  ASSIGNED: [{ to: 'IN_PROGRESS', roles: ['AGENT'], requiresRemarks: false }],
  // ...
};
```

* Services call `assertTransition(from, to, actorRole)` → returns the rule or throws
  `INVALID_STATE_TRANSITION` (409); then `assertRemarks(rule, from, remarks)` → `VALIDATION_ERROR` (400).
* Status groups are named constants in the same file (`OPEN_STATUSES`, `ACTIVE_STATUSES`, `TERMINAL_STATUSES`,
  `REASSIGNABLE_STATUSES`, `WAITING_FOR_AGENT_STATUSES`) — never repeat status lists elsewhere.
* Automatic actions use the pseudo-role `SYSTEM` so they pass through the same map.
* Time-based guards (reopen window) and ownership are checked in the service next to the transition.
* `getAllowedTransitions(status, role)` feeds the API's `allowedTransitions`, so the UI never duplicates the map.
* Unit tests cover every edge and every illegal combination (`backend/tests/unit/tickets.workflow.test.ts`).

## 12. Audit trail

* Table `audit_events` (append-only): `id, entity_type, entity_id, action, from_status, to_status, actor_id,
  remarks, created_at`.
* `AuditService.record(...)` is called **inside the same transaction** as the change it describes, by the
  service that makes the change: create, every status change, assignment (manual, get-next, automatic),
  reassignment, comment, attachment, category create/update/delete, parameter change.
* `actor_id = NULL` means "system". Remarks hold user remarks or a short system description — never copies of
  comment text or file contents.
* Read-only API: `GET /audit-events` (filters + paging) and `GET /tickets/:id/history`.
* Files: `backend/src/modules/audit/*`, calls in `tickets.service.ts`, `categories.service.ts`,
  `parameters.service.ts`, `comments.service.ts`, `attachments.service.ts`.

## 13. Persistence and transactions

* SQL lives **only** in `*.repository.ts`. Always parameterised (`:name` placeholders); identifiers that vary
  (sort column, updatable column) come from allow-list records (`SORT_COLUMNS`, `UPDATABLE_COLUMNS`).
* Repositories return domain objects (camelCase) via a `toX(row)` mapper; internal fields are stripped before
  leaving the service (`toPublicAttachment`, `UserCredentials` vs `User`).
* `createTransactionRunner(db)` (`backend/src/db/connection.ts`) wraps a unit of work in
  `BEGIN IMMEDIATE … COMMIT/ROLLBACK`; nested calls join the outer transaction. With the synchronous driver the
  callback must not `await`.
* Timestamps come from the injected `Clock` (`now: () => Date`) — never `new Date()` inside business logic — so
  tests can freeze or advance time (`tests/helpers/testApp.ts` `clock.advanceHours`).
* Schema changes are forward-only numbered SQL files in `database/migrations/` applied by `db/migrate.ts`.
* Seed data is synthetic and replayed through services (`backend/src/db/seed.ts`) so it obeys the same rules.

## 14. File uploads

* `singleFileUpload(options)` (`backend/src/common/middleware/upload.ts`) — multer disk storage with a random
  `uuid.ext` file name, size limit from config (`FILE_TOO_LARGE` 413), extension + declared MIME allow-list
  (`UNSUPPORTED_FILE_TYPE` 415).
* The service re-verifies the **content signature** (`common/fileTypes.ts` `matchesSignature`) and deletes the
  stored file on any failure (`attachments.service.ts`).
* The original file name is metadata only; download paths are resolved inside `UPLOAD_DIR` from the stored name.

## 15. Exports

* CSV built by `toCsv` (`backend/src/common/csv.ts`): RFC 4180 quoting + formula-injection protection; same
  filters and visibility as the list; row cap (`MAX_EXPORT_ROWS`) with a clear `VALIDATION_ERROR` when exceeded.

## 16. Security checklist (applied throughout)

`helmet` headers, explicit CORS origin, JSON body size limit (100 kb), no `x-powered-by`, bcrypt password
hashes, HS256-only JWT verification, generic login failure message, role + ownership checks, allow-listed
sort/filter columns, parameterised SQL, escaped LIKE, upload type/size/signature checks, random stored file
names, no stack traces in responses, no secrets or personal data in logs, synthetic seed data only.

## 17. Frontend conventions

| Concern | Convention | File |
|---------|-----------|------|
| HTTP | One client: prefixes `/api/v1`, adds Bearer token, unwraps `{data, meta}`, throws `ApiError(status, code, message, details, requestId)`, notifies auth on 401 | `frontend/src/api/client.ts` |
| DTOs | Types mirroring the API | `frontend/src/api/types.ts` |
| Endpoint functions | One function per endpoint per feature; components never build URLs | `frontend/src/features/tickets/api.ts`, `features/admin/api.ts` |
| Session | `AuthProvider` + `useAuth()`; token in sessionStorage | `frontend/src/auth/AuthContext.tsx` |
| Route guards | `<ProtectedRoute roles={[...]}>` → `/login` or 403 | `frontend/src/auth/ProtectedRoute.tsx`, `App.tsx` |
| Role navigation | `NAV_ITEMS` with roles, `HOME_BY_ROLE` | `frontend/src/auth/roles.ts` |
| Shared UI | `Table`, `Pagination` (driven by `meta`), `StatusBadge`/`PriorityBadge`, `FormField`, `Toast` (`useToast().notifyError`), `Alert`/`ErrorAlert` | `frontend/src/components/*` |
| Data loading | `useAsync(loader, deps)` → `{data, error, loading, reload}` | `frontend/src/hooks/useAsync.ts` |
| Forms | Client validation mirrors server rules; on `VALIDATION_ERROR` map `error.fieldErrors()` onto fields | `features/tickets/TicketForm.tsx`, `features/admin/CategoryForm.tsx` |
| Server-driven UI | Buttons from `allowedTransitions` / `permissions`; remarks prompt when `requiresRemarks` | `features/tickets/TransitionPanel.tsx`, `pages/TicketDetailPage.tsx` |
| Shareable filters | List filters stored in the URL query string | `pages/AllTicketsPage.tsx` |
| Styling | One stylesheet with CSS custom properties (tokens) and BEM class names; no UI framework | `frontend/src/styles/global.css` |
| Folders | `pages/` = route screens (thin), `features/<feature>/` = feature components + API, `components/` = generic UI | `frontend/src/*` |

## 18. Testing conventions

* Runner: Vitest everywhere. Backend `backend/vitest.config.ts` (`LOG_LEVEL=silent`), frontend
  `frontend/vite.config.ts` (`jsdom`, setup `tests/setup.ts`).
* **Every test title starts with a stable ID** used by `docs/traceability.md`:
  `[UT-HD-nnn]` backend unit, `[IT-HD-nnn]` backend integration (HTTP), `[CT-HD-nnn]` frontend component.
  IDs are never reused or renumbered; new tests take the next free number.
* Unit tests (`backend/tests/unit/`): pure functions and policies (workflow map, auto-assign policy, config,
  CSV, file signatures, middleware with a mini Express app) plus service tests against an in-memory DB.
* Integration tests (`backend/tests/integration/`): `supertest` against `createAppWithContainer(...)` with a
  **fresh in-memory database**, migrations, synthetic reference data, a temp upload dir and a controllable clock
  — all from `backend/tests/helpers/testApp.ts` (`createTestContext`, `ctx.as('agent')`, `ctx.createTicket()`).
* Assert the **contract**: status code, `error.code`, `details[].field`, envelope shape, audit rows — not
  implementation details.
* Every error code and every role restriction has at least one test; every workflow edge has a unit test.
* Frontend component tests use Testing Library queries by role/label (accessibility-first) and mock `fetch` at
  the boundary (`frontend/tests/helpers.ts`).

## 19. Adding a new module (recipe)

1. Migration: add `database/migrations/00N_<name>.sql` (never edit an applied one).
2. `<m>.types.ts`: domain types + `as const` enums.
3. `<m>.schema.ts`: zod schemas for body/query/params (reuse `paginationQuery`, `sortQuery`, `searchQuery`, `idParams`).
4. `<m>.repository.ts`: SQL + mapper; allow-listed sort/update columns.
5. `<m>.workflow.ts` if the entity has statuses: transition map + `assert*` helpers.
6. `<m>.service.ts`: rules, ownership, `transaction(...)`, `audit.record(...)`, `Errors.*`.
7. `<m>.controller.ts`: arrow-function handlers using `req.validated` and `ok/created/okPage/noContent`.
8. `<m>.routes.ts`: `create<M>Router(controller, authenticate)` with `requireRole` + `validate` per route.
9. Wire in `container.ts` and mount in `app.ts` under `/api/v1/<plural-kebab-name>`.
10. Tests with new `[UT-…]` / `[IT-…]` IDs; update `docs/api.md` and `docs/traceability.md`.
11. Frontend: `features/<m>/api.ts`, feature components, a page, a guarded route, a nav item.

## 20. How to reuse these patterns in a different domain without copying domain logic

The ticket domain is only a carrier for the patterns. When building another business domain:

* **Copy structure, not content.** Recreate the folder/module anatomy, `common/` utilities, middleware chain,
  envelope, error codes, config loader, logger, transaction runner, audit service, test harness and frontend
  shell. Do **not** copy ticket-specific names, statuses, roles, rules, SLA logic, seed data or texts.
* **Derive every domain rule from the new requirements document**, then express it with the matching pattern:

| Generic need in the new domain | Pattern to reuse | Reference implementation here |
|--------------------------------|------------------|-------------------------------|
| A multi-step review / approval workflow | `<m>.workflow.ts` const transition map with `roles` + `requiresRemarks`, `assertTransition`, `assertRemarks`, `getAllowedTransitions`; `SYSTEM` actor for automatic steps | `tickets.workflow.ts` |
| "Decision needs a justification" | `requiresRemarks: true` on the rule + remarks stored in the audit row | NEW → REJECTED |
| Work queue / "pick up next case" | Service method that serves already-assigned waiting items first, then claims the oldest highest-priority unassigned item inside a transaction, with a capacity limit parameter | `TicketsService.pullNext` |
| Automatic distribution of work | Pure, unit-tested policy function + parameter switch | `selectAgentForAutoAssign`, `AUTO_ASSIGN_ENABLED` |
| Different users see different records | Role-scoped filter built in the service + ownership assertion per record | `scopedFilter`, `getAccessibleTicket` |
| Officer-only / admin-only operations | `requireRole(...)` on the route, plus a data-level check in the service | `tickets.routes.ts` |
| Configurable thresholds and limits | `system_parameters` row + typed, bounded definition in code + audited admin update | `parameters.service.ts` |
| Reference/master data with uniqueness | CRUD module with pre-check + DB unique constraint → `CONFLICT`; "in use → deactivate instead" | `categories.*` |
| Deadlines / service levels | Due date computed at creation from master data; overdue derived with the injected clock | `dueAt`, `isOverdue` |
| Supporting documents | `singleFileUpload` + signature check + metadata table + access-checked download | `attachments.*`, `common/fileTypes.ts` |
| Notes / conversation on a record | Nested sub-resource module reusing the parent's access check | `comments.*` |
| Complete history of a record | `audit.record(...)` in every state-changing service call, same transaction; read-only history endpoint | `audit.*`, `/tickets/:id/history` |
| Management overview | Aggregate-only repository + zero-filled counts in the service | `dashboard.*` |
| Data extract for reporting | Same filters as the list, CSV with injection protection, row cap | `exportCsv`, `common/csv.ts` |
| Business reference number | `<PREFIX>-` + zero-padded id assigned in the create transaction | `formatTicketNo` |
| Precise decimal values (not present in this reference) | Same layering; pick an exact numeric representation in schema, repository and API (never binary floating point for exact quantities); take every rule from the new requirements | – |

* **Keep the contracts identical**: `/api/v1` base path, success/error envelopes, the nine error codes and their
  HTTP statuses, `X-Request-Id`, pagination/sort/search parameter names, test ID format. Downstream documents
  rely on them.
* **Rename consistently**: module names, enum values, table names and route nouns must come from the new domain
  vocabulary.
* **Re-create seed data** for the new domain — synthetic, clearly fictional, `example.com` addresses, hashed
  demo passwords.
