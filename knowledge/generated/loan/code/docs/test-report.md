# Test report - Retail Credit Loan POC (Fleksi Aktif)

This report records results that were **actually observed** when the commands were run. Nothing here is
projected or estimated. Status of this version: **stage 5 (unit tests, gate G5, Approved)**. The stage 4 sections
(manual verification, findings RF-024 to RF-033) are kept below so the history stays visible.

## 1. Run context

| Item | Value |
|------|-------|
| Evidence run | 2026-11-10, backend 05:45:40 UTC, frontend 05:46:07 UTC (sandbox clock) |
| Machine | macOS 26.6.2, Darwin arm64 (developer workstation) |
| Node.js | v23.7.0 (`engines` allows >= 22.13; `node:sqlite` needs 22.13 or later) |
| Test runner | Vitest 3.2.7; frontend environment jsdom 26.1 |
| Database in tests | in-memory SQLite (`:memory:`), migration `001_init.sql` plus `seed-data.json`, `LOG_LEVEL=silent` |
| External systems | all mock adapters (TSD section 5.2, ASM-045); no network call |
| Raw evidence | `evidence/unit-test/vitest-backend.json`, `vitest-frontend.json` (machine readable), `vitest-backend.txt`, `vitest-frontend.txt` (verbose console), `environment.txt` |

## 2. Commands and outcomes

Executed from `code/` (the repository root of the application).

| # | Command | Exit code | Observed result |
|---|---------|-----------|-----------------|
| 1 | `npm run typecheck` | 0 | `tsc --noEmit` clean in `backend` and `frontend`, tests included (`tsconfig` of the frontend includes `tests`) |
| 2 | `npx vitest run --reporter=verbose --reporter=json` in `backend` | 0 | 14 files, 233 tests, 233 passed, 0 failed. Duration 4.68s (transform 791ms, collect 6.25s, tests 15.93s) |
| 3 | `npx vitest run --reporter=verbose --reporter=json` in `frontend` | 0 | 5 files, 82 tests, 82 passed, 0 failed. Duration 1.73s (transform 324ms, setup 712ms, tests 1.49s) |
| 4 | `npm test` (repeat run, after the evidence was saved) | 0 | Backend 14 files / 233 passed (5.44s); frontend 5 files / 82 passed (2.01s). Confirms rows 2 and 3 and closes RF-032 |

## 3. Automated test results

| Workspace | Kind | Test files | Tests | Passed | Failed | Skipped | Test ids |
|-----------|------|-----------:|------:|-------:|-------:|--------:|----------|
| backend | unit | 7 | 91 | 91 | 0 | 0 | UT-LON-001..091 |
| backend | integration (API) | 7 | 142 | 142 | 0 | 0 | IT-LON-001..142 |
| frontend | component (UI) | 5 | 82 | 82 | 0 | 0 | CT-LON-001..082 |
| **Total** | | **19** | **315** | **315** | **0** | **0** | |

### 3.1 Per test file

| Test file | Tests | Ids | Covers (TSD component) |
|-----------|------:|-----|------------------------|
| `backend/tests/unit/mockOutcome.test.ts` | 11 | UT-LON-001..011 | TC-25 mock adapters and the outcome table |
| `backend/tests/unit/workflow.test.ts` | 8 | UT-LON-012..019 | TC-12 status map |
| `backend/tests/unit/applications.rules.test.ts` | 15 | UT-LON-020..034 | TC-12 validation, numbering, completeness |
| `backend/tests/unit/credit.calc.test.ts` | 12 | UT-LON-035..046 | TC-16 TOB, instalment, limit, band, tier |
| `backend/tests/unit/rules.test.ts` | 10 | UT-LON-047..056 | TC-14, TC-15, TC-19 rules |
| `backend/tests/unit/common.test.ts` | 19 | UT-LON-057..075 | TC-08, TC-09 errors, middleware, config, helpers |
| `backend/tests/unit/time-params-leads.test.ts` | 16 | UT-LON-076..091 | TC-11, TC-21, TC-22 |
| `backend/tests/integration/auth-users.test.ts` | 13 | IT-LON-001..013 | API-01..05 |
| `backend/tests/integration/leads-applications.test.ts` | 18 | IT-LON-014..031 | API-06..19 |
| `backend/tests/integration/checks-verification.test.ts` | 21 | IT-LON-032..052 | API-20..29 |
| `backend/tests/integration/credit-approval-recontest.test.ts` | 23 | IT-LON-053..075 | API-30..36, 46, 47 |
| `backend/tests/integration/letters-offers-disbursement.test.ts` | 25 | IT-LON-076..100 | API-37..44, 64 |
| `backend/tests/integration/tasks-parameters-settings.test.ts` | 20 | IT-LON-101..120 | API-48..57 |
| `backend/tests/integration/simulation-search-reports-audit.test.ts` | 22 | IT-LON-121..142 | API-16, 45, 58..63 |
| `frontend/tests/components/format.test.ts` | 5 | CT-LON-001..005 | TC-01 helpers |
| `frontend/tests/components/common.test.tsx` | 17 | CT-LON-006..022 | shared components |
| `frontend/tests/components/api-auth.test.tsx` | 16 | CT-LON-023..038 | TC-07 client, TC-01 roles and guard |
| `frontend/tests/components/panels.test.tsx` | 23 | CT-LON-039..061 | TC-03, TC-04 panels, toast |
| `frontend/tests/components/pages.test.tsx` | 21 | CT-LON-062..082 | TC-01, TC-03, TC-05, TC-06 pages and dialogs |

### 3.2 What is covered

Each test title carries its id and the function ids it proves, for example
`IT-LON-088 ... (LON-F23, RF-033)`. Every `LON-F01..F38` and `LON-NF01..NF12` is cited by at least one test
except **LON-NF10** (responsive layout, 360 px to desktop; CSS only, see RF-035). The function to test list is in
the Unit Test document, section "Coverage Matrix", and in the Tests column of `traceability.md`.
This is coverage **by requirement tag**, not code coverage: no coverage tool was run (RF-039).

Kinds of case: happy path, validation, boundary (for example phone length 9, 10, 13, 14), failure and
permission cases (400, 401, 403, 404, 409, 410, 422, 502), rollback on adapter error (core banking tail 10,
CEMTEX tail 20), segregation of duties, repeat actions (RF-033).

### 3.3 Checks that the tests can fail

The unit tests of `credit.calc.ts` were run against a deliberately altered rule once; the matching tests failed,
then the source was restored and the suite passed again. During authoring IT-LON-060 (now asserts "Score not received") and IT-LON-075 (now sets the analyst through the test database and asserts 403 "analysed") were corrected and re-run.

## 4. Manual verification performed in stage 4 (superseded by the automated tests)

The compiled server (`node dist/server.js`, port 4000) was started against a freshly seeded database and
driven with throw-away Python scripts that call the real REST API. The scripts are scratch tooling and are
**not** part of the deliverable, so these results are repeatable only by re-doing the calls; they are not
a substitute for automated tests (see RF-025).

| Area | Result observed |
|------|-----------------|
| API coverage | All 64 endpoints of the approved TSD (API-01..API-64) exist and answer |
| Happy path | Lead -> application -> submit -> review -> nine checks -> verification -> credit -> approval -> offer -> acceptance -> letters -> disbursement reached status DISBURSED |
| AML Hit | EDD task created, EDD completed, then the Credit Analyst decision is accepted |
| Transient check error (tail 7x) | Retry clears the error and the flow proceeds |
| Persistent check error (tail 97, SLIK_RULES) | Three retries allowed, the fourth is refused with HTTP 409; reject then works |
| Scoring error | Send-to-approval is blocked while the score is in error |
| TOB fail | Application can be rejected |
| Recontest | From CREDIT, DATA_CHECK and VERIFICATION: ACCEPT restores the correct status; verification items are reset; a second recontest is refused with 409; DECLINE keeps REJECTED |
| Core banking error (tail 10) | Disbursement returns 502 `ADAPTER_ERROR`, no loan-account row stored, status stays PRE_DISB |
| Offer | Decline works; expiry through `POST /admin/jobs/daily` makes the link return 410 and the status EXPIRED |
| Approval tiers | Tier 2 task needs `approver.t2`; `approver.t1` gets 403 |
| Leads | CSV upload returns the rejected-rows CSV; duplicate lead is rejected; starting an application twice gives 409; supervisor sees all leads |
| Documents | Upload and download work |
| Tasks | Reassign without a reason gives 400; `POST /tasks/next` with an empty pool returns an empty result |
| Users | Inactive user cannot sign in; changing own role gives 403; a tier set on a non-approver is accepted and ignored |
| Parameters | Out-of-range value gives 400; non-numeric gives 400; number or numeric string accepted |
| Reports | Four reports return data; refresh works; a bad date range gives 400; CSV export works; Sales Officer gets 403 |
| Search and audit | Filter works; a bad sort field gives 400; CSV export is masked; audit-event filter works |

Mock outcome rules used to drive the cases are in TSD section 5.2 (ASM-045): the last two digits of the
national ID pick the check and the outcome.

## 5. Not verified

| Item | Why |
|------|-----|
| User interface in a browser | Component tests run in jsdom with the API modules mocked; no page was opened in a real browser, so layout, CSS and the proxy are unseen (RF-024, RF-040) |
| Responsive layout LON-NF10 | CSS only; planned for the functional test script (stage 6) |
| Performance and the other non-functional targets | No load run; the POC has no performance target beyond the TSD design |
| `npm run dev` with two processes | Not exercised end to end |
| Code coverage percentage | Not measured (RF-039) |

## 6. Findings from the stage 4 verification and their status after stage 5

| ID | Severity | Finding | Evidence |
|----|----------|---------|----------|
| RF-024 | Medium | The 77 frontend files are verified by type checking and a production build only. Behaviour on screen has not been seen | Section 2, section 5. Status after stage 5: partly addressed by 82 jsdom component tests; still no real browser (RF-040) |
| RF-025 | Medium | The manual verification in section 4 relies on scratch scripts that are not delivered, so it cannot be repeated by a reviewer. Stage 5 replaced it with committed Vitest tests. Status: **closed** by IT-LON-001..142 |
| RF-026 | Low | ASM-056 is cited in `checks.service.ts` (`reopen()`: a recontest accepted into DATA_CHECK clears the check results and re-runs the nine checks) but was not registered. Registered in the RTM assumptions with this stage | RTM sheet "Assumptions" |
| RF-027 | Info | `GET /settings` and `GET /settings/checks` return 404. They are not in the approved TSD, so this is as designed | TSD section 6 |
| RF-028 | Info | There is no `POST /applications/:id/verification/reject` route. A FAILED verification result rejects automatically (BRL-34 to BRL-36); the route is not in the TSD | TSD section 6 |
| RF-029 | Low | Credit reject is allowed only on a TOB fail or when there is no lending capacity. A Credit Analyst cannot reject on other grounds at this step. Confirm with the business that this matches BRL-38 and BRL-44 | `credit.service.ts`, section 4 |
| RF-030 | Low | The demo password (`Demo#Loan2026`) is written in the README and the seed data. Acceptable for a synthetic POC; must not be reused anywhere else | `README.md` |
| RF-031 | Low | `node:sqlite` prints an experimental warning on every start. It is a POC design decision with a PostgreSQL-ready design (DEC in the TSD) | Section 2 row 1 |
| RF-032 | Low | `npm test` exits with code 1 until stage 5 adds test files, because Vitest fails on an empty set in the frontend workspace. Status: **closed**, `npm test` exits 0 (section 2 row 4) |

## 6a. Assumptions registered at stage 4

| ID | Assumption | Used in | Status |
|----|------------|---------|--------|
| ASM-056 | A recontest accepted back into DATA_CHECK clears the previous check results and runs the nine checks again, so stale results cannot decide the re-assessment | `backend/src/modules/checks/checks.service.ts` `reopen()` | Open - confirm with Credit Risk / BA |

## 6b. Additional finding

| ID | Severity | Finding | Evidence |
|----|----------|---------|----------|
| RF-033 | Info | LON-NF12 (idempotent generation): the loan account and CEMTEX record have an explicit 409 guard. For letters the protection is the status guard (SKK only on the Approve transition, PK only on offer acceptance) and `generateReviewed()` has no duplicate guard. Stage 5 adds a test that repeats Approve and offer acceptance; add a guard if it fails. Status: **covered** by IT-LON-088 and IT-LON-141, both pass; no guard was needed | `disbursement.service.ts`, `letters.service.ts` |

## 6c. Findings raised in stage 5

| ID | Severity | Finding | Evidence |
|----|----------|---------|----------|
| RF-034 | Low | Report and search dates are checked with `Date.parse`, so an impossible calendar date such as `2026-02-30` is accepted (JavaScript rolls it over) while `2026-13-01` is rejected. Decide whether to tighten the check (OQ-037) | `reports.service.ts` `isoDate`, `applications.rules.ts` `isIsoDate`; IT-LON tests for report ranges |
| RF-035 | Medium | LON-NF10 (responsive layout, 360 px to desktop) has no automated test. It is CSS only; Vitest in jsdom cannot judge it. It needs a manual or browser check in the functional test script | Unit Test document, Coverage Matrix row LON-NF10 |
| RF-036 | Low | IT-LON-075 and IT-LON-081 reach the segregation-of-duties state by writing `credit_assessments.analyst_id` and `letter_reviews.reviewer_id` straight to the test database, because the normal flow cannot produce that state with the seeded users. The service rule is tested, the full path is not | `credit-approval-recontest.test.ts`, `letters-offers-disbursement.test.ts` |
| RF-037 | Low | The "Positive / Negative" label in Testing Type of the Unit Test document is derived from keywords in the test title (ASM-057). A few labels may differ from a reviewer's judgement | `tools/loan_ut_docx.py` |
| RF-038 | Info | The 78 pre-assigned functional test ids `TSxx-TCnnn` in the FSD acceptance criteria are not defined yet. They are defined by the Functional Test Script at stage 6; the graph keeps flagging them until then | graph warnings |
| RF-039 | Low | No code-coverage tool was run. "Coverage" in this report means requirement tags in test titles | Section 3.2 |
| RF-040 | Medium | The UI is tested only in jsdom with mocked API modules. Routing under a real server, the Vite proxy, real fonts and layout are not covered by Vitest | Section 5 |
| RF-041 | Info | The 315 result pictures in the Unit Test document are cards rendered by `tools/loan_ut_cards.py` from the Vitest JSON of this run (same style as the reference), not screenshots of a terminal. The console pictures are re-rendered from the same JSON | `tools/loan_ut_cards.py`, `tools/loan_ut_docx.py` |

## 6d. Assumptions and questions registered at stage 5

| ID | Type | Text | Status |
|----|------|------|--------|
| ASM-057 | Assumption | Testing Type Positive / Negative is assigned from title keywords (refused, 4xx/5xx status, cannot, invalid, missing, wrong, error and similar); Unit, Integration (API) and Component (UI) follow the id prefix | Open - Tech Lead may relabel |
| OQ-037 | Question | Should an impossible calendar date (2026-02-30) be rejected with 400 in report ranges and application dates? Today it is accepted (RF-034) | Open - BA / Tech Lead |

## 7. How to repeat

```
npm install
npm run db:reset          # optional, tests use their own in-memory database
npm run typecheck
npm run build
npm test                  # backend 14 files / 233 tests, frontend 5 files / 82 tests
npm run dev               # API on 4000, web on 5173
```

To re-run one test: `cd backend && npx vitest run tests/unit/workflow.test.ts -t "UT-LON-012"`.
To refresh the saved evidence: add `--reporter=verbose --reporter=json --outputFile=<file>` and save the
console output next to it in `evidence/unit-test/`.
