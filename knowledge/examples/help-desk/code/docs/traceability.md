# Traceability — HelpDesk Lite

Feature IDs (`HD-F..`) and cross-cutting requirements (`HD-NF..`) mapped to endpoints, source files and the
test IDs that verify them. Test IDs appear verbatim at the start of each test title, so
`npx vitest run -t "IT-HD-022"` (inside `backend/` or `frontend/`) runs a single test.

Test ID prefixes: `UT-HD` backend unit · `IT-HD` backend integration (HTTP, in-memory DB) · `CT-HD` frontend component.
Paths: `B/` = `backend/src/`, `F/` = `frontend/src/`.

## 1. Functional features

| Feature | Description | Endpoints | Main source files | Tests |
|---------|-------------|-----------|-------------------|-------|
| **HD-F01** Login / logout / session | Mock login with seeded users, JWT, current user, logout clears session, 401 → back to login | `POST /auth/login`, `GET /auth/me` | `B/modules/auth/*`, `B/common/middleware/authenticate.ts`, `F/auth/AuthContext.tsx`, `F/pages/LoginPage.tsx`, `F/components/Layout.tsx` | IT-HD-001, IT-HD-002, IT-HD-003, IT-HD-004, IT-HD-005, CT-HD-012 |
| **HD-F02** Role-aware navigation & guards | Route-level roles in API and UI; role-based menu and home page | all (via `requireRole`) | `B/common/middleware/requireRole.ts`, `B/modules/*/*.routes.ts`, `F/auth/ProtectedRoute.tsx`, `F/auth/roles.ts`, `F/App.tsx` | UT-HD-041, IT-HD-011, IT-HD-018, IT-HD-036, IT-HD-037, IT-HD-039, IT-HD-041, CT-HD-007, CT-HD-008, CT-HD-009 |
| **HD-F03** Create ticket | Title 5–120, description 10–2000, category required/active, priority default from category, SLA due date, `HD-######` number | `POST /tickets` | `B/modules/tickets/tickets.schema.ts`, `tickets.service.ts#create`, `F/features/tickets/TicketForm.tsx`, `F/features/tickets/rules.ts`, `F/pages/NewTicketPage.tsx` | UT-HD-020, UT-HD-042, IT-HD-008, IT-HD-009, IT-HD-010, IT-HD-011, CT-HD-004, CT-HD-005, CT-HD-006 |
| **HD-F04** My tickets (requester) | List scoped to own tickets with filters and paging | `GET /tickets` | `tickets.service.ts#scopedFilter`, `F/pages/MyTicketsPage.tsx` | IT-HD-012, IT-HD-013 |
| **HD-F05** Ticket detail | Detail with server-computed `allowedTransitions` and `permissions` | `GET /tickets/:id` | `tickets.service.ts#toDetail`, `F/pages/TicketDetailPage.tsx`, `F/features/tickets/TransitionPanel.tsx` | IT-HD-013, IT-HD-027, CT-HD-013 |
| **HD-F06** Comments | Add/list comments; closed tickets and admins cannot comment | `GET/POST /tickets/:ticketId/comments` | `B/modules/comments/*`, `F/features/tickets/CommentsPanel.tsx` | IT-HD-028, IT-HD-029 |
| **HD-F07** Attachments | Upload (type/size from config + signature check), list, download | `GET/POST /tickets/:ticketId/attachments`, `GET …/:attachmentId/download` | `B/modules/attachments/*`, `B/common/middleware/upload.ts`, `B/common/fileTypes.ts`, `F/features/tickets/AttachmentsPanel.tsx` | UT-HD-033, UT-HD-034, UT-HD-035, IT-HD-030, IT-HD-031, IT-HD-032, IT-HD-033, IT-HD-034 |
| **HD-F08** Requester close / reopen | Close own RESOLVED ticket; reopen with remarks within `REOPEN_WINDOW_DAYS` | `POST /tickets/:id/transitions` | `tickets.workflow.ts`, `tickets.service.ts#transition`, `#assertWithinReopenWindow` | UT-HD-005, UT-HD-006, UT-HD-044, IT-HD-016, IT-HD-023 |
| **HD-F09** Agent "Get next ticket" | Waiting assigned work first, else claim highest-priority oldest NEW; capacity limit | `POST /tickets/next` | `tickets.service.ts#pullNext`, `tickets.repository.ts#findNextUnassigned/#findNextAssignedTo`, `F/pages/AgentQueuePage.tsx` | IT-HD-016, IT-HD-017, IT-HD-018, IT-HD-019, IT-HD-023 |
| **HD-F10** Agent queue & workflow | Agent's own queue; start / hold / resume / resolve per transition map; ownership | `GET /tickets`, `POST /tickets/:id/transitions` | `tickets.workflow.ts`, `tickets.service.ts#transition/#assertOwnsForWorkflow`, `F/pages/AgentQueuePage.tsx` | UT-HD-001, UT-HD-002, UT-HD-003, UT-HD-004, UT-HD-007, UT-HD-011, UT-HD-012, UT-HD-013, UT-HD-014, UT-HD-015, UT-HD-016, IT-HD-016, IT-HD-020, IT-HD-021, IT-HD-024 |
| **HD-F11** Supervisor ticket list | All tickets with search, filters, sort, pagination (URL-driven in UI) | `GET /tickets` | `tickets.schema.ts#listTicketsQuery`, `tickets.repository.ts#buildWhere`, `B/common/http.ts`, `F/pages/AllTicketsPage.tsx`, `F/features/tickets/TicketFilters.tsx`, `F/components/Pagination.tsx` | UT-HD-021, UT-HD-022, UT-HD-023, UT-HD-024, UT-HD-025, IT-HD-014, IT-HD-015, IT-HD-043, CT-HD-002, CT-HD-003 |
| **HD-F12** Assign / reassign | Supervisor assigns NEW or moves open ticket to another active agent | `POST /tickets/:id/assign` | `tickets.service.ts#assign`, `F/features/tickets/AssignPanel.tsx` | UT-HD-009, IT-HD-025 |
| **HD-F13** Reject with remarks | Supervisor rejects NEW ticket; remarks mandatory | `POST /tickets/:id/transitions` | `tickets.workflow.ts`, `tickets.service.ts#transition` | UT-HD-008, UT-HD-010, UT-HD-013, IT-HD-022 |
| **HD-F14** Dashboard | Counts by status (zero-filled) and by category, overdue, unassigned, agent workload | `GET /dashboard/summary` | `B/modules/dashboard/*`, `F/pages/DashboardPage.tsx` | IT-HD-035 |
| **HD-F15** CSV export | Export of the filtered list with formula-injection protection | `GET /tickets/export` | `tickets.service.ts#exportCsv`, `B/common/csv.ts`, `F/pages/AllTicketsPage.tsx` | UT-HD-031, UT-HD-032, IT-HD-036 |
| **HD-F16** Category administration | CRUD with validation, uniqueness → CONFLICT, in-use delete → CONFLICT, inactive hidden | `GET/POST /categories`, `GET/PATCH/DELETE /categories/:id` | `B/modules/categories/*`, `F/pages/admin/CategoriesPage.tsx`, `F/features/admin/CategoryForm.tsx` | IT-HD-010, IT-HD-038, IT-HD-039 |
| **HD-F17** System parameters | Typed, bounded, audited admin-editable parameters | `GET /system-parameters`, `PUT /system-parameters/:key` | `B/modules/parameters/*`, `F/pages/admin/ParametersPage.tsx` | UT-HD-036, UT-HD-037, IT-HD-019, IT-HD-026, IT-HD-040 |
| **HD-F18** User directory | Read-only user list (no password hashes) | `GET /users` | `B/modules/users/*`, `F/pages/admin/UsersPage.tsx` | IT-HD-005, IT-HD-037 |
| **HD-F19** Audit trail | Append-only audit of create/status/assignment/comment/attachment/category/parameter changes; ticket history tab; audit API | `GET /tickets/:id/history`, `GET /audit-events` | `B/modules/audit/*`, `F/features/tickets/AuditTrail.tsx`, `F/pages/AuditLogPage.tsx` | UT-HD-043, IT-HD-008, IT-HD-016, IT-HD-025, IT-HD-028, IT-HD-030, IT-HD-038, IT-HD-040, IT-HD-041 |
| **HD-F20** Auto-assignment | On create when `AUTO_ASSIGN_ENABLED=true`: fewest open tickets, round-robin ties, capacity respected | `POST /tickets` | `tickets.service.ts#selectAgentForAutoAssign/#autoAssign`, `tickets.repository.ts#workloadsByRole` | UT-HD-017, UT-HD-018, UT-HD-019, UT-HD-043, IT-HD-026 |

## 2. Cross-cutting requirements

| ID | Requirement | Source files | Tests |
|----|-------------|--------------|-------|
| **HD-NF01** | Standard error envelope, fixed code ↔ HTTP mapping, no stack traces | `B/common/errors.ts`, `B/common/middleware/errorHandler.ts`, `notFound.ts`, `F/api/client.ts` | UT-HD-026, UT-HD-027, UT-HD-038, UT-HD-039, IT-HD-007, CT-HD-011 |
| **HD-NF02** | zod validation with field-level `details` | `B/common/middleware/validate.ts`, `B/modules/*/*.schema.ts` | UT-HD-040, IT-HD-003, IT-HD-009, IT-HD-015 |
| **HD-NF03** | `X-Request-Id` accepted/generated, echoed, logged, in error body | `B/common/middleware/requestId.ts`, `requestLogger.ts` | UT-HD-039, IT-HD-006 |
| **HD-NF04** | Validated configuration; production refuses placeholder secret | `B/config/env.ts`, `backend/.env.example` | UT-HD-028, UT-HD-029, UT-HD-030 |
| **HD-NF05** | Atomic writes (business change + audit row in one transaction) | `B/db/connection.ts#createTransactionRunner`, services | UT-HD-045 |
| **HD-NF06** | Success envelope + pagination meta | `B/common/http.ts` | UT-HD-025, IT-HD-012, IT-HD-037, IT-HD-041, CT-HD-010 |
| **HD-NF07** | Health endpoint | `B/app.ts` | IT-HD-042 |
| **HD-NF08** | Structured logs without passwords/tokens/personal data | `B/common/logger.ts`, `requestLogger.ts`, `auth.service.ts` | No automated test. Verified manually during the smoke test (log scan, see `test-report.md`). |
| **HD-NF09** | Synthetic seed data only (`example.com`, bcrypt hash) | `database/seed/seed-data.json`, `B/db/seed.ts` (zod check rejects non-`example.com` e-mails) | Exercised by every integration test (seeded context) |

## 3. Test catalogue

Generated from the test sources (101 tests: 45 UT, 43 IT, 13 CT).

| Test ID | File | Title |
|---------|------|-------|
| `UT-HD-001` | `backend/tests/unit/tickets.workflow.test.ts` | allows AGENT to start an ASSIGNED ticket (ASSIGNED → IN_PROGRESS) without remarks |
| `UT-HD-002` | `backend/tests/unit/tickets.workflow.test.ts` | allows AGENT to put a ticket on hold (IN_PROGRESS → ON_HOLD) and requires remarks |
| `UT-HD-003` | `backend/tests/unit/tickets.workflow.test.ts` | allows AGENT to resume a ticket (ON_HOLD → IN_PROGRESS) |
| `UT-HD-004` | `backend/tests/unit/tickets.workflow.test.ts` | allows AGENT to resolve (IN_PROGRESS → RESOLVED) and requires remarks |
| `UT-HD-005` | `backend/tests/unit/tickets.workflow.test.ts` | allows REQUESTER and SUPERVISOR to close a RESOLVED ticket without remarks |
| `UT-HD-006` | `backend/tests/unit/tickets.workflow.test.ts` | allows REQUESTER to reopen a RESOLVED ticket and requires remarks |
| `UT-HD-007` | `backend/tests/unit/tickets.workflow.test.ts` | allows AGENT to restart a REOPENED ticket (REOPENED → IN_PROGRESS) |
| `UT-HD-008` | `backend/tests/unit/tickets.workflow.test.ts` | allows SUPERVISOR to reject a NEW ticket and requires remarks |
| `UT-HD-009` | `backend/tests/unit/tickets.workflow.test.ts` | allows SYSTEM (auto-assign), SUPERVISOR and AGENT to assign a NEW ticket |
| `UT-HD-010` | `backend/tests/unit/tickets.workflow.test.ts` | rejects transition NEW → REJECTED for REQUESTER (role not allowed) |
| `UT-HD-011` | `backend/tests/unit/tickets.workflow.test.ts` | rejects every transition out of terminal statuses CLOSED and REJECTED |
| `UT-HD-012` | `backend/tests/unit/tickets.workflow.test.ts` | rejects transition RESOLVED → NEW for AGENT |
| `UT-HD-013` | `backend/tests/unit/tickets.workflow.test.ts` | assertRemarks throws VALIDATION_ERROR (400) when required remarks are missing or blank |
| `UT-HD-014` | `backend/tests/unit/tickets.workflow.test.ts` | assertRemarks accepts missing remarks when the rule does not require them |
| `UT-HD-015` | `backend/tests/unit/tickets.workflow.test.ts` | getAllowedTransitions returns only the rules for the given role |
| `UT-HD-016` | `backend/tests/unit/tickets.workflow.test.ts` | defines an entry for every status and only targets known statuses |
| `UT-HD-017` | `backend/tests/unit/tickets.assignment.test.ts` | picks the agent with the fewest open tickets |
| `UT-HD-018` | `backend/tests/unit/tickets.assignment.test.ts` | breaks ties round-robin: least recently assigned first, never-assigned before all |
| `UT-HD-019` | `backend/tests/unit/tickets.assignment.test.ts` | skips agents at MAX_OPEN_TICKETS_PER_AGENT and returns null when nobody has capacity |
| `UT-HD-020` | `backend/tests/unit/tickets.assignment.test.ts` | formats the business ticket number as HD-###### (zero padded) |
| `UT-HD-021` | `backend/tests/unit/http.test.ts` | applies pagination defaults page=1 and pageSize=20 |
| `UT-HD-022` | `backend/tests/unit/http.test.ts` | rejects pageSize above 100 and page below 1 |
| `UT-HD-023` | `backend/tests/unit/http.test.ts` | parses sort "-createdAt" as descending and "priority" as ascending; uses the default when absent |
| `UT-HD-024` | `backend/tests/unit/http.test.ts` | rejects sort fields that are not allow-listed (prevents ORDER BY injection) |
| `UT-HD-025` | `backend/tests/unit/http.test.ts` | toPageResult builds the list payload used for the meta envelope |
| `UT-HD-026` | `backend/tests/unit/errors.test.ts` | maps every error code to its documented HTTP status |
| `UT-HD-027` | `backend/tests/unit/errors.test.ts` | factory helpers build AppErrors with matching code, status, message and details |
| `UT-HD-028` | `backend/tests/unit/env.test.ts` | applies defaults and parses ALLOWED_UPLOAD_TYPES / MAX_UPLOAD_MB |
| `UT-HD-029` | `backend/tests/unit/env.test.ts` | rejects invalid values with a readable ConfigError (unsupported upload type, bad port) |
| `UT-HD-030` | `backend/tests/unit/env.test.ts` | refuses to start in production with a missing or placeholder JWT_SECRET |
| `UT-HD-031` | `backend/tests/unit/csv.test.ts` | quotes cells containing commas, quotes or line breaks (RFC 4180) |
| `UT-HD-032` | `backend/tests/unit/csv.test.ts` | neutralises spreadsheet formula injection (= + - @ prefixes) |
| `UT-HD-033` | `backend/tests/unit/fileTypes.test.ts` | accepts an allowed extension whose declared MIME type matches |
| `UT-HD-034` | `backend/tests/unit/fileTypes.test.ts` | rejects disallowed extensions and extension/MIME mismatches |
| `UT-HD-035` | `backend/tests/unit/fileTypes.test.ts` | verifies the content signature (magic number) for the extension |
| `UT-HD-036` | `backend/tests/unit/parameters.test.ts` | normalises BOOLEAN values and rejects anything but true/false |
| `UT-HD-037` | `backend/tests/unit/parameters.test.ts` | enforces INTEGER format and the definition bounds |
| `UT-HD-038` | `backend/tests/unit/middleware.test.ts` | errorHandler hides unexpected errors behind INTERNAL_ERROR (no stack trace, no internal message) |
| `UT-HD-039` | `backend/tests/unit/middleware.test.ts` | errorHandler renders AppError with its status, code, details and requestId |
| `UT-HD-040` | `backend/tests/unit/middleware.test.ts` | validate() reports one detail per invalid field across params, query and body |
| `UT-HD-041` | `backend/tests/unit/middleware.test.ts` | requireRole returns FORBIDDEN for other roles and UNAUTHENTICATED without a user |
| `UT-HD-042` | `backend/tests/unit/tickets.service.test.ts` | create() derives due date from the category SLA and priority from the category default |
| `UT-HD-043` | `backend/tests/unit/tickets.service.test.ts` | create() auto-assigns to the least-loaded agent and audits AUTO_ASSIGNED when enabled |
| `UT-HD-044` | `backend/tests/unit/tickets.service.test.ts` | rejects a reopen after REOPEN_WINDOW_DAYS with INVALID_STATE_TRANSITION |
| `UT-HD-045` | `backend/tests/unit/tickets.service.test.ts` | transaction runner rolls back every write when the unit of work throws |
| `IT-HD-001` | `backend/tests/integration/auth.test.ts` | logs in every seeded role and returns a Bearer JWT with sub/role/name claims |
| `IT-HD-002` | `backend/tests/integration/auth.test.ts` | rejects a wrong password and an unknown e-mail with the same 401 UNAUTHENTICATED message |
| `IT-HD-003` | `backend/tests/integration/auth.test.ts` | validates the login body and returns field-level details |
| `IT-HD-004` | `backend/tests/integration/auth.test.ts` | protects routes: missing, malformed or tampered tokens get 401 |
| `IT-HD-005` | `backend/tests/integration/auth.test.ts` | GET /auth/me returns the current user profile without credentials |
| `IT-HD-006` | `backend/tests/integration/auth.test.ts` | echoes a valid incoming X-Request-Id, otherwise generates a UUID, and puts it in error envelopes |
| `IT-HD-007` | `backend/tests/integration/auth.test.ts` | unknown routes return NOT_FOUND and malformed JSON returns VALIDATION_ERROR (standard envelope) |
| `IT-HD-008` | `backend/tests/integration/tickets.test.ts` | requester creates a ticket: 201, status NEW, ticket number, SLA due date and CREATED audit row |
| `IT-HD-009` | `backend/tests/integration/tickets.test.ts` | rejects invalid input with VALIDATION_ERROR details per field (title 5-120, description 10-2000, category) |
| `IT-HD-010` | `backend/tests/integration/tickets.test.ts` | rejects an unknown or inactive category with VALIDATION_ERROR on categoryId |
| `IT-HD-011` | `backend/tests/integration/tickets.test.ts` | only REQUESTER may create tickets (others get 403 FORBIDDEN) |
| `IT-HD-012` | `backend/tests/integration/tickets.test.ts` | "My tickets": a requester only sees own tickets, with page meta in the envelope |
| `IT-HD-013` | `backend/tests/integration/tickets.test.ts` | a requester cannot open another requester's ticket (403) and unknown ids give 404 |
| `IT-HD-014` | `backend/tests/integration/tickets.test.ts` | supervisor search/filter/sort: status list, priority, category, q and sort=-priority |
| `IT-HD-015` | `backend/tests/integration/tickets.test.ts` | rejects invalid list parameters: pageSize > 100, unknown sort field, unknown status |
| `IT-HD-016` | `backend/tests/integration/workflow.test.ts` | happy path: create → get next → IN_PROGRESS → ON_HOLD → IN_PROGRESS → RESOLVED → CLOSED with full audit trail |
| `IT-HD-017` | `backend/tests/integration/workflow.test.ts` | get next: claims the highest-priority oldest NEW ticket, but serves tickets already waiting for the agent first |
| `IT-HD-018` | `backend/tests/integration/workflow.test.ts` | get next returns { ticket: null } when the queue is empty; only AGENT may call it |
| `IT-HD-019` | `backend/tests/integration/workflow.test.ts` | get next respects MAX_OPEN_TICKETS_PER_AGENT and returns 409 CONFLICT when the limit is reached |
| `IT-HD-020` | `backend/tests/integration/workflow.test.ts` | illegal transition returns 409 INVALID_STATE_TRANSITION (ASSIGNED → RESOLVED) |
| `IT-HD-021` | `backend/tests/integration/workflow.test.ts` | transitions that require remarks fail with 400 VALIDATION_ERROR on "remarks" when missing |
| `IT-HD-022` | `backend/tests/integration/workflow.test.ts` | supervisor reject: without remarks 400, with remarks 200 REJECTED, rejecting again 409 |
| `IT-HD-023` | `backend/tests/integration/workflow.test.ts` | requester reopens a RESOLVED ticket with remarks; the agent can restart it |
| `IT-HD-024` | `backend/tests/integration/workflow.test.ts` | ownership: an agent cannot see or change a ticket assigned to another agent (403) |
| `IT-HD-025` | `backend/tests/integration/workflow.test.ts` | supervisor assigns NEW → ASSIGNED, reassigns an IN_PROGRESS ticket keeping status, with validation |
| `IT-HD-026` | `backend/tests/integration/workflow.test.ts` | auto-assign on create when AUTO_ASSIGN_ENABLED=true (least open tickets, round-robin) |
| `IT-HD-027` | `backend/tests/integration/workflow.test.ts` | ticket detail exposes allowedTransitions and permissions for the current user |
| `IT-HD-028` | `backend/tests/integration/comments-attachments.test.ts` | requester and supervisor add comments; list is chronological; COMMENT_ADDED is audited |
| `IT-HD-029` | `backend/tests/integration/comments-attachments.test.ts` | comment rules: empty body 400, admin 403, other requester 403, closed ticket 409 |
| `IT-HD-030` | `backend/tests/integration/comments-attachments.test.ts` | uploads a PDF (201), lists it without internal fields, downloads identical bytes, audits ATTACHMENT_ADDED |
| `IT-HD-031` | `backend/tests/integration/comments-attachments.test.ts` | rejects a file larger than MAX_UPLOAD_MB with 413 FILE_TOO_LARGE |
| `IT-HD-032` | `backend/tests/integration/comments-attachments.test.ts` | rejects a type not in ALLOWED_UPLOAD_TYPES with 415 UNSUPPORTED_FILE_TYPE |
| `IT-HD-033` | `backend/tests/integration/comments-attachments.test.ts` | rejects spoofed content (".png" that is not a PNG) with 415 and removes the stored file |
| `IT-HD-034` | `backend/tests/integration/comments-attachments.test.ts` | upload without a file returns 400; a user without access gets 403 and nothing is kept on disk |
| `IT-HD-035` | `backend/tests/integration/supervisor.test.ts` | dashboard summary returns zero-filled counts by status, counts by category, overdue and agent workload |
| `IT-HD-036` | `backend/tests/integration/supervisor.test.ts` | CSV export honours filters, returns text/csv with a header row; requesters and agents get 403 |
| `IT-HD-037` | `backend/tests/integration/supervisor.test.ts` | user directory: supervisor lists agents (no password hashes); requester is forbidden |
| `IT-HD-038` | `backend/tests/integration/admin.test.ts` | category CRUD with validation and uniqueness (CONFLICT) rules |
| `IT-HD-039` | `backend/tests/integration/admin.test.ts` | only ADMIN changes categories; inactive categories are hidden from other roles |
| `IT-HD-040` | `backend/tests/integration/admin.test.ts` | system parameters: admin update is validated and audited; unknown key 404; supervisor read-only |
| `IT-HD-041` | `backend/tests/integration/admin.test.ts` | audit-events API is read-only, paginated and restricted to SUPERVISOR/ADMIN |
| `IT-HD-042` | `backend/tests/integration/auth.test.ts` | health endpoint responds with the success envelope |
| `IT-HD-043` | `backend/tests/integration/tickets.test.ts` | overdue filter returns only active tickets past their SLA due date |
| `CT-HD-001` | `frontend/tests/components/StatusBadge.test.tsx` | renders a human label and a status-specific CSS modifier |
| `CT-HD-002` | `frontend/tests/components/Pagination.test.tsx` | shows the range from API meta, disables Previous on page 1 and calls onChange for Next |
| `CT-HD-003` | `frontend/tests/components/Pagination.test.tsx` | disables Next on the last page and handles an empty result |
| `CT-HD-004` | `frontend/tests/components/TicketForm.test.tsx` | validateTicketForm mirrors the API rules (title 5-120, description 10-2000, category required) |
| `CT-HD-005` | `frontend/tests/components/TicketForm.test.tsx` | shows field errors and does not submit when the form is invalid |
| `CT-HD-006` | `frontend/tests/components/TicketForm.test.tsx` | submits trimmed values with a numeric categoryId, and maps server VALIDATION_ERROR details to fields |
| `CT-HD-007` | `frontend/tests/components/ProtectedRoute.test.tsx` | redirects an unauthenticated visitor to /login |
| `CT-HD-008` | `frontend/tests/components/ProtectedRoute.test.tsx` | shows 403 for a signed-in user without an allowed role and renders content for an allowed role |
| `CT-HD-009` | `frontend/tests/components/ProtectedRoute.test.tsx` | renders protected content when the role is allowed |
| `CT-HD-010` | `frontend/tests/components/apiClient.test.ts` | builds /api/v1 URLs, skips empty query values, sends the Bearer token and unwraps { data, meta } |
| `CT-HD-011` | `frontend/tests/components/apiClient.test.ts` | throws a typed ApiError from the error envelope (code, status, details, requestId) |
| `CT-HD-012` | `frontend/tests/components/apiClient.test.ts` | calls the unauthorized handler on 401 when a session token exists |
| `CT-HD-013` | `frontend/tests/components/TransitionPanel.test.tsx` | renders only server-allowed transitions and requires remarks before calling the API |
