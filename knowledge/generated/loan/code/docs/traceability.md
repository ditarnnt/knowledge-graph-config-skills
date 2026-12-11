# Traceability - Retail Credit Loan POC (Fleksi Aktif)

Function ids (`LON-F..`) and cross-cutting requirements (`LON-NF..`) mapped to endpoints, technical components,
screens, business rules and tests. Source documents: FSD 01 v1.0 and TSD 02 v1.0 (both Approved). Every source
file starts with an `Implements:` header that lists the same ids, so `tools/build_graph.py` links code to the FSD/TSD.

Test id prefixes (stage 5): `UT-LON` backend unit, `IT-LON` backend integration, `CT-LON` frontend component.
The Tests column lists the tests whose title cites the function (stage 5, all passed in the evidence run); "No automated test" is stated where there is none.
Paths: `B/` = `backend/src/`, `F/` = `frontend/src/`.

## 1. Functional requirements

| Function | Description | Endpoints | Components | Screens | Business rules | Tests |
|---|---|---|---|---|---|---|
| **LON-F01** Sign-in and role-aware access | Staff sign in with the (mock) bank account, see the current user and role, sign out. Menus, pages and actions depend on the role. | `POST /auth/login`, `GET /auth/me` | TC-01, TC-08, TC-10 | SC-01 | BRL-01, BRL-02, BRL-03 | CT-LON-024, CT-LON-025, CT-LON-028, CT-LON-033, CT-LON-036, CT-LON-037, CT-LON-038, CT-LON-062, CT-LON-063, CT-LON-064, CT-LON-065, IT-LON-003, IT-LON-004, IT-LON-005, IT-LON-011, IT-LON-012, IT-LON-140, UT-LON-062, UT-LON-063, UT-LON-064 |
| **LON-F02** Lead upload | Upload a CSV list of leads; see which rows were loaded and which were rejected and why. | `POST /leads/upload`, `GET /lead-uploads/:id/rejected.csv` | TC-02, TC-11 | SC-02 | BRL-05, BRL-06, BRL-07 | IT-LON-014, IT-LON-015, IT-LON-018, UT-LON-087, UT-LON-088, UT-LON-089, UT-LON-090, UT-LON-091 |
| **LON-F03** Lead list and start application | List own leads with search and filter; start an application from a lead. | `GET /leads`, `POST /leads/:id/start-application` | TC-02, TC-11, TC-12 | SC-02, SC-03 | BRL-08, BRL-09 | IT-LON-016, IT-LON-017 |
| **LON-F04** New booking application and initial data | Create a Fleksi Aktif New Booking application for a Corporate Client applicant and enter or edit the initial data. Works on mobile and desktop screens. | `POST /leads/:id/start-application`, `POST /applications`, `GET /applications/:id`, `PUT /applications/:id` | TC-02, TC-11, TC-12 | SC-03 | BRL-10, BRL-11, BRL-12, BRL-13, BRL-14, BRL-15, BRL-09 | CT-LON-003, CT-LON-006, IT-LON-017, IT-LON-019, IT-LON-020, IT-LON-021, UT-LON-020, UT-LON-021, UT-LON-023, UT-LON-024, UT-LON-025, UT-LON-026, UT-LON-027, UT-LON-028, UT-LON-029, UT-LON-030, UT-LON-031 |
| **LON-F05** Supporting documents | Upload the five mandatory documents, replace a document, see the list with file name, size, uploader and time. | `GET /applications/:id/documents`, `POST /applications/:id/documents`, `GET /applications/:id/documents/:docId/download` | TC-02, TC-13 | SC-03 | BRL-16, BRL-17, BRL-15 | CT-LON-002, CT-LON-029, IT-LON-022, IT-LON-023, IT-LON-024, UT-LON-034, UT-LON-069 |
| **LON-F06** Submit with completeness check | Submit the application for review only when the data and documents are complete. | `POST /applications/:id/submit` | TC-02, TC-12 | SC-03 | BRL-18, BRL-19 | IT-LON-025, IT-LON-026, UT-LON-012, UT-LON-014, UT-LON-032, UT-LON-033, UT-LON-034 |
| **LON-F07** Sales Supervisor review | Review the data and documents; forward the application or return it with a reason. | `POST /applications/:id/review` | TC-03, TC-12 | SC-05 | BRL-20, BRL-21, BRL-15 | CT-LON-039, CT-LON-040, CT-LON-041, CT-LON-042, IT-LON-027, IT-LON-028, IT-LON-029, IT-LON-030, UT-LON-012, UT-LON-013, UT-LON-015 |
| **LON-F08** Internal data checks | Run DHN, AML, Central Deduplication and ICR Internal checks and show their results. | `GET /applications/:id/checks`, `POST /applications/:id/checks/:checkType/retry` | TC-03, TC-14, TC-25 | SC-05 | BRL-22, BRL-23, BRL-21 | CT-LON-050, CT-LON-051, CT-LON-052, IT-LON-027, IT-LON-032, IT-LON-033, IT-LON-037, IT-LON-038, IT-LON-039, IT-LON-040, IT-LON-041, UT-LON-001, UT-LON-002, UT-LON-003, UT-LON-004, UT-LON-008, UT-LON-048, UT-LON-051 |
| **LON-F09** External data checks | Run Dukcapil, NPWP, SLIK Deduplication, SLIK Rules and ICR External checks and show their results. | `GET /applications/:id/checks`, `POST /applications/:id/checks/:checkType/retry` | TC-03, TC-14, TC-25 | SC-05 | BRL-22, BRL-23, BRL-21 | CT-LON-050, CT-LON-053, CT-LON-054, CT-LON-055, IT-LON-027, IT-LON-033, IT-LON-037, UT-LON-001, UT-LON-002, UT-LON-003, UT-LON-004, UT-LON-048, UT-LON-051 |
| **LON-F10** Check results and adverse-result decision | Show all check results; flag adverse results; the Credit Analyst decides Proceed or Reject for each Hit. | `GET /applications/:id/checks`, `POST /applications/:id/checks/:checkType/decision`, `POST /applications/:id/reject` | TC-03, TC-14 | SC-05 | BRL-24, BRL-25, BRL-26, BRL-27, BRL-23 | CT-LON-055, IT-LON-032, IT-LON-034, IT-LON-035, IT-LON-036, UT-LON-015, UT-LON-047, UT-LON-049 |
| **LON-F11** Enhanced due diligence (EDD) | An AML Hit creates an EDD task for an EDD Officer who uploads EDD documents and completes the task. | `GET /applications/:id/documents/:docId/download`, `POST /applications/:id/edd/documents`, `POST /applications/:id/edd/complete` | TC-03, TC-13, TC-14 | SC-04, SC-05 | BRL-28, BRL-29, BRL-30, BRL-26 | CT-LON-056, IT-LON-042, IT-LON-043, IT-LON-044, UT-LON-050 |
| **LON-F12** Verification strategy | Decide the required and optional verification types from the applicant's segment. | `GET /applications/:id/verification`, `POST /applications/:id/verification/optional`, `GET /settings/verification-strategy`, `PUT /settings/verification-strategy/:type` | TC-04, TC-15, TC-22 | SC-06 | BRL-31, BRL-32 | IT-LON-045, IT-LON-046, IT-LON-052, IT-LON-117, IT-LON-118, IT-LON-119 |
| **LON-F13** Record verification results | Record document, income, phone, site, other and SLIK verification results with notes. | `GET /applications/:id/verification`, `PUT /applications/:id/verification/:type` | TC-04, TC-15 | SC-06 | BRL-33 | IT-LON-047, IT-LON-048, IT-LON-051 |
| **LON-F14** Verification result | The overall result is decided automatically; the Credit Analyst finalises a referred result. | `GET /applications/:id/verification`, `POST /applications/:id/verification/finalise` | TC-04, TC-15 | SC-06, SC-07 | BRL-34, BRL-35, BRL-36 | IT-LON-047, IT-LON-048, IT-LON-049, IT-LON-050, UT-LON-052, UT-LON-053 |
| **LON-F15** TOB check | Check the application against the Term of Business criteria. | `GET /applications/:id/credit`, `POST /applications/:id/credit/reject` | TC-04, TC-16 | SC-07 | BRL-37, BRL-38, BRL-44 | IT-LON-053, IT-LON-055, IT-LON-057, UT-LON-022, UT-LON-035, UT-LON-036, UT-LON-037, UT-LON-038 |
| **LON-F16** Limit calculation | Calculate the loan limit from requested amount, product maximum and affordability. | `GET /applications/:id/credit`, `POST /applications/:id/credit/reject` | TC-04, TC-16 | SC-07 | BRL-39, BRL-44 | IT-LON-053, IT-LON-056, UT-LON-039, UT-LON-040, UT-LON-041, UT-LON-042, UT-LON-043 |
| **LON-F17** Limit and credit-structure adjustment | Adjust the limit and the credit structure (amount, tenor) with a reason. | `GET /applications/:id/credit`, `POST /applications/:id/credit/limit`, `POST /applications/:id/credit/structure` | TC-04, TC-16 | SC-07 | BRL-40, BRL-41, BRL-42, BRL-44 | IT-LON-058, IT-LON-059, IT-LON-062, UT-LON-044 |
| **LON-F18** Scoring | Receive a score and risk band from the (mock) scoring system and show it. | `GET /applications/:id/credit`, `POST /applications/:id/credit/score/retry` | TC-04, TC-16, TC-25 | SC-07, SC-08 | BRL-43, BRL-44 | IT-LON-053, IT-LON-054, IT-LON-060, IT-LON-061, UT-LON-005, UT-LON-006, UT-LON-009, UT-LON-045 |
| **LON-F19** Approval tiering | Send the application to approval; the tier is set by amount and the task goes to a matching Approver. | `POST /applications/:id/credit/send-to-approval` | TC-04, TC-16 | SC-07, SC-08 | BRL-44, BRL-45, BRL-46 | CT-LON-015, CT-LON-016, CT-LON-017, CT-LON-018, IT-LON-063, IT-LON-064, IT-LON-068, UT-LON-046, UT-LON-086 |
| **LON-F20** Approval decision | Approve, reject or return the application with notes. | `POST /applications/:id/approval/decision` | TC-04, TC-16 | SC-08 | BRL-47, BRL-48, BRL-38 | CT-LON-043, CT-LON-044, CT-LON-045, IT-LON-064, IT-LON-065, IT-LON-066, IT-LON-067, IT-LON-141, UT-LON-012, UT-LON-013, UT-LON-015 |
| **LON-F21** Offering letter (SKK) and review | Generate the SKK; the Officer and then the Team Leader review it. | `GET /applications/:id/letters`, `POST /letters/:id/review` | TC-04, TC-17 | SC-09 | BRL-49, BRL-50, BRL-48 | CT-LON-046, CT-LON-047, CT-LON-048, IT-LON-076, IT-LON-077, IT-LON-078, IT-LON-079, IT-LON-080, IT-LON-081, IT-LON-082, IT-LON-141 |
| **LON-F22** Offering-letter landing page | The Applicant opens a one-time link, sees the offer and accepts or declines. | `GET /offers/:token`, `POST /offers/:token/answer`, `POST /admin/jobs/daily` | TC-05, TC-18, TC-27 | SC-10 | BRL-04, BRL-51, BRL-52, BRL-53 | CT-LON-069, CT-LON-070, CT-LON-071, CT-LON-072, CT-LON-073, IT-LON-080, IT-LON-085, IT-LON-086, IT-LON-087, IT-LON-088, IT-LON-089, IT-LON-090, IT-LON-091, UT-LON-016, UT-LON-018, UT-LON-070 |
| **LON-F23** Credit agreement (PK) and review | Generate the PK after acceptance; the Officer and then the Team Leader review it. | `GET /applications/:id/letters`, `POST /letters/:id/review` | TC-04, TC-17 | SC-09 | BRL-54, BRL-50, BRL-53 | CT-LON-049, IT-LON-083, IT-LON-084 |
| **LON-F24** Insurance order letter | Generate the insurance order letter after acceptance. | `GET /applications/:id/letters` | TC-04, TC-17 | SC-09 | BRL-55, BRL-53 | CT-LON-049, IT-LON-083 |
| **LON-F25** Pre-Disbursement COP and requirement review | Tick the COP checklist and review the disbursement requirements. | `GET /applications/:id/disbursement`, `PUT /applications/:id/disbursement/cop/:itemId`, `GET /settings/cop-items`, `POST /settings/cop-items`, `PATCH /settings/cop-items/:id` | TC-05, TC-19, TC-22 | SC-11 | BRL-56, BRL-57 | CT-LON-077, CT-LON-078, CT-LON-079, IT-LON-093, IT-LON-094, IT-LON-100, IT-LON-120, UT-LON-054, UT-LON-055, UT-LON-056 |
| **LON-F26** Disbursement: loan account and CEMTEX file | Release the disbursement: create the loan account and the CEMTEX file record. | `GET /applications/:id/disbursement`, `POST /applications/:id/disbursement` | TC-05, TC-19, TC-25 | SC-11 | BRL-58, BRL-59 | IT-LON-095, IT-LON-096, IT-LON-097, IT-LON-098, IT-LON-099, UT-LON-007, UT-LON-010, UT-LON-011, UT-LON-012, UT-LON-016 |
| **LON-F27** Applicant notification | Notify the Applicant at offer issued, offer accepted and disbursement. | `POST /applications/:id/disbursement`, `GET /applications/:id/notifications` | TC-05, TC-19, TC-25 | SC-11, SC-10 | BRL-51, BRL-60 | IT-LON-092, IT-LON-095 |
| **LON-F28** Credit simulation | Show the estimated instalment for an amount and tenor. | `GET /simulation?amount=&tenor=` | TC-05, TC-20 | SC-12 | BRL-61, BRL-42 | CT-LON-001, CT-LON-066, CT-LON-067, CT-LON-068, IT-LON-121, IT-LON-122, IT-LON-123, IT-LON-124, UT-LON-039, UT-LON-040 |
| **LON-F29** Recontest | Start and decide a recontest of a rejected application. | `POST /applications/:id/recontest`, `POST /applications/:id/recontest/decision` | TC-05, TC-20 | SC-13 | BRL-62, BRL-63, BRL-27 | IT-LON-069, IT-LON-070, IT-LON-071, IT-LON-072, IT-LON-073, IT-LON-074, IT-LON-075, UT-LON-017 |
| **LON-F30** Business parameters | View and maintain business parameters, the verification strategy table and the COP checklist items. | `GET /parameters`, `PUT /parameters/:key`, `GET /settings/verification-strategy`, `PUT /settings/verification-strategy/:type`, `GET /settings/cop-items`, `POST /settings/cop-items`, `PATCH /settings/cop-items/:id` | TC-06, TC-22 | SC-14 | BRL-64, BRL-65, BRL-71 | CT-LON-074, CT-LON-075, CT-LON-076, CT-LON-079, IT-LON-040, IT-LON-052, IT-LON-100, IT-LON-111, IT-LON-112, IT-LON-113, IT-LON-114, IT-LON-117, IT-LON-118, IT-LON-120, UT-LON-038, UT-LON-085 |
| **LON-F31** User access management | Map directory users to roles and approval tiers; activate and deactivate access. | `GET /users`, `PATCH /users/:id` | TC-06, TC-10 | SC-15 | BRL-66, BRL-03 | CT-LON-031, CT-LON-032, CT-LON-034, CT-LON-035, CT-LON-063, IT-LON-008, IT-LON-009, IT-LON-010 |
| **LON-F32** Auto assignment and Get next work | New work is assigned automatically; a user takes the next item with one action. | `GET /tasks`, `POST /tasks/next` | TC-03, TC-21 | SC-04 | BRL-67, BRL-68, BRL-69, BRL-19, BRL-29, BRL-32, BRL-46 | CT-LON-056, CT-LON-057, CT-LON-058, IT-LON-101, IT-LON-102, IT-LON-103, IT-LON-105, IT-LON-109, IT-LON-110 |
| **LON-F33** Task management and reassign | The Sales Supervisor sees all tasks and reassigns open tasks. | `GET /users`, `GET /tasks`, `POST /tasks/:id/reassign` | TC-03, TC-10, TC-21 | SC-16 | BRL-67, BRL-70, BRL-71 | CT-LON-080, CT-LON-081, CT-LON-082, IT-LON-104, IT-LON-107, IT-LON-108 |
| **LON-F34** Time settings | Maintain working days, working hours and target hours per stage; due times follow them. | `GET /tasks`, `GET /parameters`, `PUT /parameters/:key` | TC-06, TC-21, TC-22 | SC-14, SC-16 | BRL-71, BRL-64 | CT-LON-057, CT-LON-075, IT-LON-106, IT-LON-110, IT-LON-112, IT-LON-115, IT-LON-116, IT-LON-124, UT-LON-076, UT-LON-077, UT-LON-078, UT-LON-079, UT-LON-080, UT-LON-083, UT-LON-084 |
| **LON-F35** Advanced search | Search applications with several criteria. | `GET /applications`, `GET /applications/export` | TC-06, TC-23 | SC-17 | BRL-72, BRL-74, BRL-78 | CT-LON-007, CT-LON-008, CT-LON-009, CT-LON-019, CT-LON-023, CT-LON-030, IT-LON-012, IT-LON-125, IT-LON-126, IT-LON-127, IT-LON-128, IT-LON-129, UT-LON-067, UT-LON-068 |
| **LON-F36** Reports | Reports are generated automatically and can be refreshed and exported. | `GET /reports/:code`, `POST /reports/:code/refresh`, `GET /reports/:code/export`, `POST /admin/jobs/daily` | TC-06, TC-23, TC-27 | SC-18 | BRL-73, BRL-74, BRL-78 | CT-LON-005, CT-LON-030, IT-LON-130, IT-LON-131, IT-LON-132, IT-LON-133, IT-LON-134, IT-LON-135, UT-LON-067, UT-LON-081, UT-LON-082 |
| **LON-F37** Application status and history | Show the current status and the full history of an application. | `GET /applications/:id`, `GET /applications/:id/history` | TC-03, TC-12 | SC-05 | BRL-75, BRL-11 | CT-LON-021, CT-LON-022, IT-LON-031, UT-LON-019 |
| **LON-F38** Audit trail | Record every decision and change with who and when; show the audit log. | `GET /applications/:id/audit`, `GET /audit-events` | TC-03, TC-06, TC-24 | SC-05, SC-19 | BRL-76, BRL-77, BRL-78 | CT-LON-004, IT-LON-136, IT-LON-137, IT-LON-138 |

## 2. Cross-cutting requirements

| ID | Requirement | Tests |
|---|---|---|
| **LON-NF01** | Error handling: Standard error response { error: { code, message, details }, requestId } with a fixed code-to-HTTP mapping; no stack traces to users. | IT-LON-006, IT-LON-007, IT-LON-142, UT-LON-057, UT-LON-058, UT-LON-059, UT-LON-060, UT-LON-061 |
| **LON-NF02** | Input validation: Every body, query and path parameter is validated with field-level details. | IT-LON-007, IT-LON-013, IT-LON-020, IT-LON-023, UT-LON-025, UT-LON-061, UT-LON-065 |
| **LON-NF03** | Traceability of requests: A request id is accepted or generated, returned in the response and written in every log line and error. | IT-LON-001, IT-LON-002, IT-LON-006, UT-LON-059 |
| **LON-NF04** | Configuration: Configuration is validated at start-up; production refuses a missing or placeholder secret. | CT-LON-010, CT-LON-011, CT-LON-012, CT-LON-020, CT-LON-059, CT-LON-061, UT-LON-072, UT-LON-073, UT-LON-074, UT-LON-075 |
| **LON-NF05** | Data integrity: A business change and its audit entry are written in one database transaction (all or nothing). | IT-LON-097 |
| **LON-NF06** | API consistency: Success response { data, meta? }; lists return page, pageSize, total. | CT-LON-013, CT-LON-014, CT-LON-023, CT-LON-024, CT-LON-026, CT-LON-027, CT-LON-042, CT-LON-060, CT-LON-073, CT-LON-076, UT-LON-066 |
| **LON-NF07** | Monitoring: A health endpoint returns status ok after a database check. | IT-LON-001 |
| **LON-NF08** | Logging: Structured JSON logs without passwords, tokens, national IDs or other personal data. | CT-LON-001, IT-LON-139, IT-LON-140, UT-LON-071 |
| **LON-NF09** | Test data: Only synthetic data (example.com addresses, fictitious names and national IDs, shared demo password). | IT-LON-139 |
| **LON-NF10** | Responsive layout: One web application that adapts from 360 px (mobile) to desktop widths (BR-007, ASM-028). | No automated test (CSS only, RF-035) |
| **LON-NF11** | External-system isolation: Every external system sits behind an adapter; the POC uses mock adapters, so a real service can replace one without changing business logic. | UT-LON-007, UT-LON-008, UT-LON-009, UT-LON-010, UT-LON-011 |
| **LON-NF12** | Idempotent generation: Letters, loan account and CEMTEX record are generated once per application; repeated requests return the existing result. | IT-LON-096, IT-LON-097, IT-LON-098 |

## 3. Security requirements (TSD section 9)

| ID | Implementation |
|---|---|
| SEC-01 | auth.service.ts (bcrypt.compare, jwt.sign HS256, expiresIn = SESSION_HOURS), common/middleware/authenticate.ts on every route except API-01, API-02, API-39, API-40; env.ts refuses a placeholder secret in production. |
| SEC-02 | requireRole(...) on every route (*.routes.ts); frontend ProtectedRoute + navItemsFor(role); role stored in the token and re-read from users on each call. |
| SEC-03 | Repository scoping: leads and applications filtered by owner_id for SALES_OFFICER (applications.repository.ts scopedFilter); other roles see applications through their tasks or role; assertCanView(application, user) in services. |
| SEC-04 | Service guards: reviewer != owner (applications.service review), approver not owner / analyst (approval.service decide), team leader != officer (letters.service review); violations return FORBIDDEN. |
| SEC-05 | validate() middleware with zod schemas for body, query and params; sort fields allow-listed per list endpoint; likePattern escapes % and _. |
| SEC-06 | upload.ts (multer limits, extension / MIME filter), fileTypes.ts (magic numbers), documents.service.ts and leads.service.ts (delete rejected files); stored_name = uuid; files under UPLOAD_DIR outside the web root. |
| SEC-07 | errors.ts + errorHandler.ts (INTERNAL_ERROR hides details); requestId.ts adds the id to every response and log line. |
| SEC-08 | audit.service.ts record() inside the business transaction; no update or delete API; document content never written (only file name and type). |
| SEC-09 | logger.ts (pino) redaction of authorization, password, national_id, mobile_phone; requestLogger.ts logs method, path, status, duration, userId, requestId only. |
| SEC-10 | app.ts: helmet(), cors({ origin: CORS_ORIGIN }). |
| SEC-11 | common/csv.ts (formula prefix, quoting, cap) and common/mask.ts used by export mappers. |
| SEC-12 | offers.service.ts: random token, SHA-256 stored, expiry, used_at; endpoints return LINK_INVALID (410) without data once used or expired; same text for unknown tokens. |
| SEC-13 | parameters.service.ts and users.service.ts write audit rows with old and new values; users.service refuses a change to the caller's own account. |
| SEC-14 | seed.ts zod check rejects non-example.com e-mails; every INT-nn port has only a mock implementation registered in container.ts. |

## 4. Component to file map (TSD section 4)

| Component | Name | Files | Responsibility |
|---|---|---|---|
| TC-01 | Web UI shell, routing and auth | frontend/src/App.tsx, main.tsx, auth/*, components/Layout.tsx, pages/LoginPage.tsx, pages/HomeRedirect.tsx | Route table with role guards, session (sessionStorage), role menu and home page per role, sign-in screen, sign out |
| TC-02 | Web UI origination | frontend/src/pages/LeadsPage.tsx, ApplicationFormPage.tsx, features/leads/*, features/applications/ApplicationForm.tsx, DocumentsPanel.tsx | Lead upload and list, application form (responsive, field errors), document upload, submit with missing-items list |
| TC-03 | Web UI work and application detail | frontend/src/pages/MyWorkPage.tsx, ApplicationDetailPage.tsx, TasksPage.tsx, features/tasks/*, features/applications/ChecksPanel.tsx, TimelinePanel.tsx, AuditTab.tsx, ReviewPanel.tsx | My work and Get next work, task management, application detail with checks, EDD, timeline, notifications and audit tabs, supervisor review |
| TC-04 | Web UI assessment and decision | frontend/src/pages/VerificationPage.tsx, CreditPage.tsx, ApprovalPage.tsx, LettersPage.tsx, features/credit/*, features/letters/* | Verification results, TOB / limit / structure / score, approval decision, letter review |
| TC-05 | Web UI offer, disbursement, recontest and simulation | frontend/src/pages/OfferPage.tsx, DisbursementPage.tsx, RecontestPage.tsx, SimulationPage.tsx, features/disbursement/* | Offer landing page (no sign-in), COP checklist and Disburse, recontest, instalment simulation |
| TC-06 | Web UI administration, search, reports and audit | frontend/src/pages/admin/ParametersPage.tsx, UsersPage.tsx, SearchPage.tsx, ReportsPage.tsx, AuditLogPage.tsx, features/admin/* | Parameters, verification strategy and COP items, user access, advanced search, reports, audit log |
| TC-07 | API client | frontend/src/api/client.ts, types.ts | Only place that calls fetch; adds /api/v1 and token, unwraps envelopes, throws ApiError with request id |
| TC-08 | API platform and middleware | backend/src/app.ts, server.ts, container.ts, common/* | Express factory, helmet, CORS, request id, logging, authenticate, requireRole, validate, error handler, health, clock |
| TC-09 | Configuration | backend/src/config/env.ts, backend/.env.example | Reads and validates environment variables once; refuses a placeholder secret in production |
| TC-10 | Auth and users module | backend/src/modules/auth/*, modules/users/* | Mock sign-in through the staff-directory adapter (bcrypt + HS256 JWT), current user, user list, role / tier / status maintenance |
| TC-11 | Leads module | backend/src/modules/leads/*, common/csv.ts | CSV upload with row validation, duplicate rule, rejected-row download, lead list, start application |
| TC-12 | Applications module | backend/src/modules/applications/* (incl. applications.workflow.ts, applications.rules.ts) | Create / update / detail, submit completeness check, supervisor review, status workflow map, timeline |
| TC-13 | Documents module | backend/src/modules/documents/*, common/middleware/upload.ts, common/fileTypes.ts | Upload with type / size / signature checks, replace with history, list, download |
| TC-14 | Checks and EDD module | backend/src/modules/checks/* | Run nine checks through adapters, retry, Hit decision, automatic proceed rule, EDD task completion |
| TC-15 | Verification module | backend/src/modules/verification/* | Verification strategy tasks, result recording, automatic overall result, analyst finalisation |
| TC-16 | Credit and approval module | backend/src/modules/credit/* (credit.calc.ts), modules/approval/* | TOB, limit, adjustments, annuity, score request, tier, send to approval, approval decision |
| TC-17 | Letters module | backend/src/modules/letters/* (letters.template.ts) | SKK, PK and insurance order letter generation, two-step review with four-eyes rule |
| TC-18 | Offers module | backend/src/modules/offers/* | One-time offer link (hashed token), public landing endpoints, accept / decline, expiry |
| TC-19 | Disbursement and notifications module | backend/src/modules/disbursement/*, modules/notifications/* | COP ticks, requirement review, atomic disbursement, notification log |
| TC-20 | Simulation and recontest module | backend/src/modules/simulation/*, modules/recontest/* | Instalment simulation, recontest start and decision |
| TC-21 | Tasks module | backend/src/modules/tasks/* (tasks.assign.ts, tasks.time.ts) | Task creation per stage, auto assignment, Get next work, reassign, working-time due dates, overdue flag |
| TC-22 | Parameters and settings module | backend/src/modules/parameters/*, modules/settings/* | Typed bounded business parameters, verification strategy table, COP checklist items |
| TC-23 | Search and reports module | backend/src/modules/search/*, modules/reports/* | Advanced search, CSV exports, four reports with daily snapshot and refresh |
| TC-24 | Audit module | backend/src/modules/audit/* | Append-only audit record written inside the business transaction, read API |
| TC-25 | Mock adapters | backend/src/adapters/* (ports.ts, mock/*.ts) | One port (interface) and one deterministic mock per external system INT-01..INT-16 |
| TC-26 | Database layer | backend/src/db/*, database/migrations/001_init.sql, database/seed/seed-data.json | Connection, transaction runner, migrations, synthetic seed, db:reset |
| TC-27 | Scheduler | backend/src/scheduler/dailyJob.ts | Daily 01:00 job: expire unused offer links and create report snapshots; also started from API-64 |

## 5. Screen to file map (FSD section 7, TSD UI map)

| Screen | Name | Route | Files |
|---|---|---|---|
| SC-01 | Sign-in | /login | pages/LoginPage.tsx |
| SC-02 | Leads | /leads | pages/LeadsPage.tsx, features/leads/LeadUpload.tsx, LeadTable.tsx |
| SC-03 | Application form and documents | /applications/new, /applications/:id/edit | pages/ApplicationFormPage.tsx, features/applications/ApplicationForm.tsx, DocumentsPanel.tsx, rules.ts |
| SC-04 | My work | /work | pages/MyWorkPage.tsx, features/tasks/TaskList.tsx |
| SC-05 | Application detail, checks and EDD | /applications/:id | pages/ApplicationDetailPage.tsx, features/applications/ChecksPanel.tsx, ReviewPanel.tsx, TimelinePanel.tsx, AuditTab.tsx, NotificationsTab.tsx, EddPanel.tsx |
| SC-06 | Verification | /applications/:id/verification | pages/VerificationPage.tsx, features/credit/VerificationPanel.tsx |
| SC-07 | Credit assessment | /applications/:id/credit | pages/CreditPage.tsx, features/credit/TobPanel.tsx, LimitPanel.tsx, StructurePanel.tsx, ScorePanel.tsx |
| SC-08 | Approval | /applications/:id/approval | pages/ApprovalPage.tsx, features/credit/ApprovalPanel.tsx |
| SC-09 | Letter review (SKK / PK / insurance) | /applications/:id/letters | pages/LettersPage.tsx, features/letters/LetterView.tsx, LetterReviewPanel.tsx |
| SC-10 | Offer landing page | /offer/:token | pages/OfferPage.tsx (public route, no layout menu) |
| SC-11 | Pre-disbursement and disbursement | /applications/:id/disbursement | pages/DisbursementPage.tsx, features/disbursement/RequirementsPanel.tsx, CopChecklist.tsx |
| SC-12 | Credit simulation | /simulation | pages/SimulationPage.tsx |
| SC-13 | Recontest | /applications/:id/recontest | pages/RecontestPage.tsx |
| SC-14 | Business parameters | /admin/parameters | pages/admin/ParametersPage.tsx, features/admin/ParameterRow.tsx, StrategyTable.tsx, CopItems.tsx |
| SC-15 | User access | /admin/users | pages/admin/UsersPage.tsx |
| SC-16 | Task management | /tasks | pages/TasksPage.tsx, features/tasks/ReassignDialog.tsx |
| SC-17 | Advanced search | /search | pages/SearchPage.tsx |
| SC-18 | Reports | /reports | pages/ReportsPage.tsx |
| SC-19 | Audit log | /audit | pages/AuditLogPage.tsx |

## 6. Known gaps against the TSD

See `test-report.md` sections 5 and 6 and the RTM sheet "Review findings".

