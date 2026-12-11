# Architecture - Retail Credit Loan POC (Fleksi Aktif)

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

| From | To | Actor | Remarks | API | Function |
|---|---|---|---|---|---|
| DRAFT | SUBMITTED | SALES_OFFICER (owner) | No | API-13 | F06 |
| SUBMITTED | DATA_CHECK | SALES_SUPERVISOR (not owner) | No | API-14 FORWARD (checks run in the same call) | F07 |
| SUBMITTED | RETURNED | SALES_SUPERVISOR (not owner) | Yes | API-14 RETURN | F07 |
| RETURNED | SUBMITTED | SALES_OFFICER (owner) | No | API-13 | F06 |
| DATA_CHECK | VERIFICATION | System (after the last event) | Decision reasons already stored | Proceed rule evaluated after API-21, API-22, API-25 | F10, F11 |
| DATA_CHECK | REJECTED | CREDIT_ANALYST | Yes | API-22 REJECT, API-23 | F10 |
| VERIFICATION | CREDIT | System | No | Overall result VERIFIED (API-27 or API-29) | F14 |
| VERIFICATION | REJECTED | System / CREDIT_ANALYST | Yes (system text 'Verification failed') | Overall result NOT_VERIFIED (API-27 or API-29) | F14 |
| CREDIT | APPROVAL | CREDIT_ANALYST | No | API-34 | F19 |
| CREDIT | REJECTED | CREDIT_ANALYST | Yes | API-35 | F15, F16 |
| APPROVAL | SKK_REVIEW | APPROVER (tier >= tier) | No | API-36 APPROVE (SKK generated) | F20, F21 |
| APPROVAL | REJECTED | APPROVER (tier >= tier) | Yes | API-36 REJECT | F20 |
| APPROVAL | CREDIT | APPROVER (tier >= tier) | Yes | API-36 RETURN | F20 |
| SKK_REVIEW | OFFER_SENT | LETTER_TEAM_LEADER (not the officer) | No | API-38 APPROVE at step TEAM_LEADER | F21, F22 |
| OFFER_SENT | PK_REVIEW | Applicant (link) | No | API-40 ACCEPT | F22, F23 |
| OFFER_SENT | DECLINED | Applicant (link) | Optional | API-40 DECLINE | F22 |
| OFFER_SENT | EXPIRED | System | No | API-64 / daily job when expires_at < now | F22 |
| PK_REVIEW | PRE_DISB | LETTER_TEAM_LEADER (not the officer) | No | API-38 APPROVE at step TEAM_LEADER | F23 |
| PRE_DISB | DISBURSED | DISBURSEMENT_OFFICER | No | API-43 (all requirements Met) | F26 |
| REJECTED | RECONTEST | SALES_SUPERVISOR, CREDIT_ANALYST | Yes | API-46 (once, within RECONTEST_DAYS) | F29 |
| RECONTEST | REJECTED | APPROVER | Yes | API-47 DECLINE | F29 |
| RECONTEST | rejected_from_status | APPROVER | Yes | API-47 ACCEPT | F29 |

## 3. Mock adapters

| Id | System | Direction | Port / method | Behaviour | Component | Requirement |
|---|---|---|---|---|---|---|
| INT-01 | Staff directory (AD) | Inbound | DirectoryPort.authenticate(userId, password) | Looks up the seeded user and compares the bcrypt hash; no network call. | TC-10 | BR-050, ASM-027 |
| INT-02 | DHN (blacklist) | Outbound | CheckPort.run('DHN', applicant, attempt) | Outcome from the national ID (section 5.2, mock outcome rules). | TC-14 | BR-010 |
| INT-03 | AML screening | Outbound | CheckPort.run('AML', ...) | Same; Hit triggers an EDD task. | TC-14 | BR-011 |
| INT-04 | Central deduplication | Outbound | CheckPort.run('CENTRAL_DEDUP', ...) | Same. | TC-14 | BR-012 |
| INT-05 | ICR internal | Outbound | CheckPort.run('ICR_INTERNAL', ...) | Same. Meaning of ICR is open (OQ-005). | TC-14 | BR-013 |
| INT-06 | Dukcapil (civil registry) | Outbound | CheckPort.run('DUKCAPIL', ...) | Same; Hit = identity not confirmed. | TC-14 | BR-014 |
| INT-07 | NPWP (tax number) | Outbound | CheckPort.run('NPWP', ...) | Same; Hit = tax identity not confirmed. | TC-14 | BR-015 |
| INT-08 | SLIK deduplication | Outbound | CheckPort.run('SLIK_DEDUP', ...) | Same; separate result from INT-09. | TC-14 | BR-016 |
| INT-09 | SLIK rules | Outbound | CheckPort.run('SLIK_RULES', ...) | Same. | TC-14 | BR-017 |
| INT-10 | ICR external | Outbound | CheckPort.run('ICR_EXTERNAL', ...) | Same. | TC-14 | BR-018 |
| INT-11 | Scoring system | Outbound | ScoringPort.score(applicant, attempt) | Score = the three digits before the last two digits of the national ID (000-999); Error as in table 5.2.4. | TC-16 | BR-034, ASM-011, ASM-034 |
| INT-12 | Core banking (loan account) | Outbound | CoreBankingPort.createLoanAccount(applicationId, amount, tenor) | Returns 'LN' + 2-digit year + 8-digit application id; Error when the national ID ends '10'. | TC-19 | BR-043, ASM-016 |
| INT-13 | CEMTEX disbursement file | Outbound | CemtexPort.writeRecord(loanAccountNo, amount) | Returns a reference 'CMX-' + year + 6-digit sequence and the record text; Error when the national ID ends '20'. | TC-19 | BR-044, ASM-016 |
| INT-14 | Insurance partner | Outbound | InsurancePort.orderLetterText(application) | No partner call; returns the order-letter text only. | TC-17 | BR-040, ASM-016 |
| INT-15 | Notification channel (SMS / e-mail) | Outbound | NotificationPort.send(applicationId, event, text) | Writes one row to notifications; nothing is sent. | TC-19 | BR-045, ASM-021 |
| INT-16 | File storage | Internal | FileStore.save / read / remove | Local disk under UPLOAD_DIR with random names. | TC-13 | BR-006 |

Mock outcomes are driven by the national ID (ASM-045):

| Pattern | Outcome | Meaning |
|---|---|---|
| Tens digit 8, units 1-9 | Hit | The check selected by the units digit returns Hit on every call. Example: ...88 = AML Hit, ...81 = DHN Hit. |
| Tens digit 9, units 1-9 | Error (persistent) | The selected check returns Error on every call, including retries. Example: ...94 = Dukcapil Error. |
| Tens digit 7, units 1-9 | Error (transient) | The selected check returns Error on the first call and Clear on the first retry. Example: ...77 = SLIK rules transient Error. |
| Last two digits 90 | Scoring Error (persistent) | The scoring adapter returns Error on every call. |
| Last two digits 70 | Scoring Error (transient) | The scoring adapter returns Error on the first call and a score on the first retry. |
| Last two digits 10 | Core banking Error | createLoanAccount fails at Disburse; nothing is stored (BRL-disburse). |
| Last two digits 20 | CEMTEX Error | writeRecord fails at Disburse after the loan account step; the whole transaction rolls back. |
| Any other ending | Clear | All checks Clear; scoring and disbursement succeed. |

Units digit to check:

| Units digit | Check |
|---|---|
| 1 | DHN |
| 2 | Central deduplication |
| 3 | ICR internal |
| 4 | Dukcapil |
| 5 | NPWP |
| 6 | SLIK deduplication |
| 7 | SLIK rules |
| 8 | AML |
| 9 | ICR external |

## 4. Configuration

| Variable | Default | Meaning |
|---|---|---|
| NODE_ENV | development | development / test / production |
| PORT | 4000 | API port |
| DB_FILE | ./data/loan.db | SQLite file (relative to backend/) or :memory: |
| JWT_SECRET | (placeholder in development) | HS256 secret, >= 16 chars; required and not the placeholder in production |
| UPLOAD_DIR | ./data/uploads | Directory for uploaded files (documents and EDD documents) |
| LOG_LEVEL | info | pino log level (silent in tests) |
| CORS_ORIGIN | http://localhost:5173 | Allowed browser origin |
| PUBLIC_BASE_URL | http://localhost:5173 | Base URL written into the simulated offer-link notification |
| TZ_OFFSET_HOURS | 7 | Working-time zone offset from UTC (ASM-046) |
| SCHEDULER_ENABLED | true | Starts the daily 01:00 job inside the server; false in tests (API-64 still works) |

## 5. Request flow and cross-cutting behaviour

* `X-Request-Id` is accepted or generated, echoed in the response and written in every log line (LON-NF03).
* Errors always use `{ error: { code, message, details }, requestId }`; no stack traces (LON-NF01).
* A business change and its audit row are written in one transaction (LON-NF05).
* National ID and phone are masked in lists, exports and logs (LON-NF08, SEC-10).
* The scheduler (`B/scheduler/dailyJob.ts`) expires offers and writes report snapshots; `POST /admin/jobs/daily` runs it on demand.

