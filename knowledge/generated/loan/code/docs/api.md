# API reference - Retail Credit Loan POC `/api/v1`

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


| Code | Typical cause |
|---|---|
| VALIDATION_ERROR (400) | Body / query / path fails validation; missing items at submit; required remarks or reason missing; malformed JSON; invalid parameter value |
| UNAUTHENTICATED (401) | No / invalid / expired token; wrong user id or password; inactive user (same message, BRL-login) |
| FORBIDDEN (403) | Role not allowed; not the owner; segregation-of-duties rule (reviewer = owner, approver took part, team leader = officer, own access change) |
| NOT_FOUND (404) | Unknown id, key or route; application outside the user's scope |
| CONFLICT (409) | Duplicate (second disburse, second recontest, lead already applied, duplicate COP tick); retry limit reached; open-task limit reached; task already done |
| INVALID_STATE_TRANSITION (409) | Action not allowed in the current status, or role not allowed for that transition |
| BUSINESS_RULE_VIOLATION (422) | Rule failed: TOB Fail or limit 0 blocks approval, limit / structure outside bounds, Hit not decided, requirement Not met, recontest window expired |
| LINK_INVALID (410) | Offer link unknown, used or expired (message 'This link is no longer valid') |
| FILE_TOO_LARGE (413) | Upload larger than MAX_UPLOAD_MB (documents) or 2 MB (lead file) |
| UNSUPPORTED_FILE_TYPE (415) | Extension / MIME type not allowed, or file signature does not match |
| ADAPTER_ERROR (502) | A mock adapter returned Error (scoring, core banking, CEMTEX); the transaction is rolled back and may be retried |
| INTERNAL_ERROR (500) | Unexpected error (details only in the server log) |

## 2. Endpoints

### TC-08 API platform and middleware

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-01 | GET | `/health` | Liveness check (also runs SELECT 1) | Public | LON-NF07 |

### TC-10 Auth and users module

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-02 | POST | `/auth/login` | Sign in with user id and password; returns Bearer token and user | Public | LON-F01 |
| API-03 | GET | `/auth/me` | Current user (id, name, role, tier) | Any signed-in user | LON-F01 |
| API-04 | GET | `/users` | User directory (search, role, isActive, paging); also lists reassign candidates | User Administrator, Sales Supervisor | LON-F31, LON-F33 |
| API-05 | PATCH | `/users/:id` | Change role, approver tier, active flag (not own account) | User Administrator | LON-F31 |

### TC-11 Leads module

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-06 | POST | `/leads/upload` | Upload a lead CSV (multipart field "file"); returns loaded / rejected counts and rejected rows | Sales Officer | LON-F02 |
| API-07 | GET | `/leads` | List leads (search q, status, paging); Sales Officer own, Sales Supervisor all | Sales Officer, Sales Supervisor | LON-F03 |
| API-08 | GET | `/lead-uploads/:id/rejected.csv` | Download the rejected rows of an upload with reasons | Sales Officer (owner), Sales Supervisor | LON-F02 |
| API-09 | POST | `/leads/:id/start-application` | Create a Draft application pre-filled from the lead; lead becomes APPLIED | Sales Officer (owner) | LON-F03, LON-F04 |

### TC-12 Applications module

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-10 | POST | `/applications` | Create a Draft application without a lead | Sales Officer | LON-F04 |
| API-11 | GET | `/applications/:id` | Application detail with applicant data, allowedActions and permissions | Roles with access | LON-F04, LON-F37 |
| API-12 | PUT | `/applications/:id` | Save applicant data (partial save allowed in DRAFT / RETURNED) | Sales Officer (owner) | LON-F04 |
| API-13 | POST | `/applications/:id/submit` | Submit / resubmit after the completeness check; returns the list of missing items on failure | Sales Officer (owner) | LON-F06 |
| API-14 | POST | `/applications/:id/review` | Supervisor review {decision: FORWARD / RETURN, reason} | Sales Supervisor (not owner) | LON-F07 |
| API-15 | GET | `/applications/:id/history` | Status timeline, oldest first | Roles with access | LON-F37 |

### TC-13 Documents module

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-17 | GET | `/applications/:id/documents` | Document list incl. history (current flag) | Roles with access | LON-F05 |
| API-18 | POST | `/applications/:id/documents` | Upload or replace a document (multipart: file, docType) | Sales Officer (owner) | LON-F05 |
| API-19 | GET | `/applications/:id/documents/:docId/download` | Download a document | Roles with access | LON-F05, LON-F11 |

### TC-14 Checks and EDD module

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-20 | GET | `/applications/:id/checks` | Nine check results, adverse flag, retries left, Hit decisions | Roles with access | LON-F08, LON-F09, LON-F10 |
| API-21 | POST | `/applications/:id/checks/:checkType/retry` | Retry a check in ERROR (limit MAX_CHECK_RETRIES) | Sales Supervisor, Credit Analyst | LON-F08, LON-F09 |
| API-22 | POST | `/applications/:id/checks/:checkType/decision` | Decide a Hit {decision: PROCEED / REJECT, reason} | Credit Analyst | LON-F10 |
| API-23 | POST | `/applications/:id/reject` | Reject in DATA_CHECK {reason} when a Hit exists or a check stays in ERROR after the last retry (ASM-050) | Credit Analyst | LON-F10 |
| API-24 | POST | `/applications/:id/edd/documents` | Upload an EDD document (multipart: file) | EDD Officer (assignee) | LON-F11 |
| API-25 | POST | `/applications/:id/edd/complete` | Complete the EDD task {note}; needs at least one EDD document | EDD Officer (assignee) | LON-F11 |

### TC-15 Verification module

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-26 | GET | `/applications/:id/verification` | Verification tasks, results, overall result, refer state | Roles with access | LON-F12, LON-F13, LON-F14 |
| API-27 | PUT | `/applications/:id/verification/:type` | Record or correct a result {result, note} | Verification Officer | LON-F13 |
| API-28 | POST | `/applications/:id/verification/optional` | Add an optional verification type {type} | Verification Officer | LON-F12 |
| API-29 | POST | `/applications/:id/verification/finalise` | Finalise a referred result {result: VERIFIED / NOT_VERIFIED, reason} | Credit Analyst | LON-F14 |

### TC-16 Credit and approval module

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-30 | GET | `/applications/:id/credit` | TOB criteria, calculated and adjusted limit, structure, instalment, score and band | Roles with access | LON-F15, LON-F16, LON-F17, LON-F18 |
| API-31 | POST | `/applications/:id/credit/score/retry` | Request the score again after an adapter Error | Credit Analyst | LON-F18 |
| API-32 | POST | `/applications/:id/credit/limit` | Adjust the limit {limit, reason} | Credit Analyst | LON-F17 |
| API-33 | POST | `/applications/:id/credit/structure` | Adjust the credit structure {amount, tenor, reason} | Credit Analyst | LON-F17 |
| API-34 | POST | `/applications/:id/credit/send-to-approval` | Send to approval; sets tier and creates the approval task | Credit Analyst | LON-F19 |
| API-35 | POST | `/applications/:id/credit/reject` | Reject on TOB Fail or no repayment capacity {reason} | Credit Analyst | LON-F15, LON-F16 |
| API-36 | POST | `/applications/:id/approval/decision` | Approval decision {decision: APPROVE / REJECT / RETURN, note} | Approver (tier >= application tier) | LON-F20 |

### TC-17 Letters module

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-37 | GET | `/applications/:id/letters` | SKK, PK and insurance order letter with versions and reviews | Roles with access | LON-F21, LON-F23, LON-F24 |
| API-38 | POST | `/letters/:id/review` | Review step {decision: APPROVE / RETURN, remarks}; step follows the user role | Letter Officer, Letter Team Leader | LON-F21, LON-F23 |

### TC-18 Offers module

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-39 | GET | `/offers/:token` | Offer summary for the landing page | Public (one-time link) | LON-F22 |
| API-40 | POST | `/offers/:token/answer` | Answer the offer {answer: ACCEPT / DECLINE, reason?} | Public (one-time link) | LON-F22 |

### TC-19 Disbursement and notifications module

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-41 | GET | `/applications/:id/disbursement` | Four requirements, COP items with ticks, disbursement result | Roles with access | LON-F25, LON-F26 |
| API-42 | PUT | `/applications/:id/disbursement/cop/:itemId` | Tick a COP item | Disbursement Officer | LON-F25 |
| API-43 | POST | `/applications/:id/disbursement` | Disburse: loan account, CEMTEX record, status, audit, notification in one transaction | Disbursement Officer | LON-F26, LON-F27 |
| API-44 | GET | `/applications/:id/notifications` | Notification log of the application | Roles with access | LON-F27 |

### TC-20 Simulation and recontest module

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-45 | GET | `/simulation?amount=&tenor=` | Instalment, total interest and total payment (nothing stored) | Any signed-in staff | LON-F28 |
| API-46 | POST | `/applications/:id/recontest` | Start a recontest {reason} | Sales Supervisor, Credit Analyst | LON-F29 |
| API-47 | POST | `/applications/:id/recontest/decision` | Decide a recontest {outcome: ACCEPT / DECLINE, note} | Approver | LON-F29 |

### TC-21 Tasks module

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-48 | GET | `/tasks` | Task list (own and role pool; all for the Sales Supervisor) with filters and Overdue flag | Working roles | LON-F32, LON-F33, LON-F34 |
| API-49 | POST | `/tasks/next` | Get next work | Working roles | LON-F32 |
| API-50 | POST | `/tasks/:id/reassign` | Reassign an open task {assigneeId, reason} | Sales Supervisor | LON-F33 |

### TC-22 Parameters and settings module

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-51 | GET | `/parameters` | List business parameters with type, bounds, value, last change | Any signed-in staff | LON-F30, LON-F34 |
| API-52 | PUT | `/parameters/:key` | Change a parameter {value} | Business Administrator | LON-F30, LON-F34 |
| API-53 | GET | `/settings/verification-strategy` | Verification strategy table | Business Administrator | LON-F12, LON-F30 |
| API-54 | PUT | `/settings/verification-strategy/:type` | Change the requirement of a verification type {requirement} | Business Administrator | LON-F12, LON-F30 |
| API-55 | GET | `/settings/cop-items` | COP checklist items | Business Administrator | LON-F25, LON-F30 |
| API-56 | POST | `/settings/cop-items` | Add a COP item {label} | Business Administrator | LON-F25, LON-F30 |
| API-57 | PATCH | `/settings/cop-items/:id` | Change label, order or active flag | Business Administrator | LON-F25, LON-F30 |

### TC-23 Search and reports module

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-58 | GET | `/applications` | Advanced search (criteria combined with AND, paging, allow-listed sort) | Roles with access (Sales Officer own) | LON-F35 |
| API-59 | GET | `/applications/export` | CSV of the filtered search (max 5,000 rows, masked, formula-safe) | Roles with access | LON-F35 |
| API-60 | GET | `/reports/:code` | Latest snapshot of RPT-01..RPT-04 for a date range | Monitoring User, Business Administrator, Sales Supervisor | LON-F36 |
| API-61 | POST | `/reports/:code/refresh` | Refresh a report on demand {from, to} | Monitoring User, Business Administrator, Sales Supervisor | LON-F36 |
| API-62 | GET | `/reports/:code/export` | CSV of the report for the chosen range | Monitoring User, Business Administrator, Sales Supervisor | LON-F36 |

### TC-24 Audit module

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-16 | GET | `/applications/:id/audit` | Per-application audit tab (newest first, paging) | Roles with access | LON-F38 |
| API-63 | GET | `/audit-events` | Audit log (filters entityType, action, actorId, dates; newest first) | Business Administrator, Monitoring User | LON-F38 |

### TC-27 Scheduler

| API | Method | Path | Purpose | Roles | Functions |
|---|---|---|---|---|---|
| API-64 | POST | `/admin/jobs/daily` | Run the daily job now (expire offers, create report snapshots; ASM-043) | Business Administrator | LON-F22, LON-F36 |

## 3. Captured examples

### Health (API-01)

```
GET /api/v1/health
-> 200
```

```json
{
  "data": {
    "status": "ok",
    "time": "2026-11-10T04:28:46.278Z"
  }
}
```

### Sign in (API-02)

```
POST /api/v1/auth/login  { "userId": "sales.01", "password": "<demo password>" }
-> 200
```

```json
{
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIiwiaWF0IjoxNzk0Mjg0OTI1LCJleHAiOjE3OTQzMTM3MjV9.SkFevDoYF_sdzi8-naMBDH2PqNROAHoXCHiTvvtshH0",
    "tokenType": "Bearer",
    "expiresIn": "8h",
    "user": {
      "id": 1,
      "userId": "sales.01",
      "name": "Sari Sales",
      "role": "SALES_OFFICER",
      "approverTier": null
    }
  }
}
```

### Sign in with a wrong password (API-02)

```
POST /api/v1/auth/login  { "userId": "sales.01", "password": "wrong" }
-> 401
```

```json
{
  "error": {
    "code": "UNAUTHENTICATED",
    "message": "Invalid user ID or password",
    "details": []
  },
  "requestId": "e19e1155-27b5-47da-b13e-0cf49736f1db"
}
```

### Role not allowed (API-04 as Sales Officer)

```
GET /api/v1/users
-> 403
```

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "This action requires one of the roles: USER_ADMIN, SALES_SUPERVISOR",
    "details": []
  },
  "requestId": "8d216bd6-ade8-4811-9e17-d35ea5541e53"
}
```

### Field validation on save (API-12)

```
PUT /api/v1/applications/10  { "nationalId": "123", "monthlyIncome": -1 }
-> 400
```

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Application data is not valid",
    "details": [
      {
        "field": "nationalId",
        "issue": "Must be 16 digits"
      },
      {
        "field": "monthlyIncome",
        "issue": "Must be a whole amount above 0"
      }
    ]
  },
  "requestId": "9ffc2317-ffa2-4de1-b7f2-f78e99850016"
}
```

### Completeness check on submit (API-13)

```
POST /api/v1/applications/10/submit
-> 400
```

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Application is incomplete",
    "details": [
      {
        "field": "npwp",
        "issue": "Required"
      },
      {
        "field": "npwpDocument",
        "issue": "Document missing"
      },
      {
        "field": "employmentLetter",
        "issue": "Document missing"
      },
      {
        "field": "bankStatement",
        "issue": "Document missing"
      }
    ]
  },
  "requestId": "c6c7472d-4030-48ab-8279-e45ceeb01b69"
}
```

### Application detail with allowedActions (API-11, Disbursement Officer, status PRE_DISB)

```
GET /api/v1/applications/19
-> 200
```

```json
{
  "data": {
    "id": 19,
    "applicationNo": "APP-2026-000019",
    "status": "PRE_DISB",
    "product": "Fleksi Aktif",
    "requestType": "NEW_BOOKING",
    "segment": "CORPORATE_CLIENT",
    "channel": "Sales Officer",
    "ownerId": 1,
    "ownerName": "Sari Sales",
    "adverseFlag": false,
    "verificationResult": "VERIFIED",
    "tier": 2,
    "rejectReason": null,
    "rejectedAt": null,
    "submittedAt": "2026-11-10T04:11:54.337Z",
    "createdAt": "2026-11-10T04:11:54.318Z",
    "updatedAt": "2026-11-10T04:11:54.667Z",
    "applicant": {
      "id": 19,
      "applicationId": 19,
      "fullName": "Edge Case",
      "nationalId": "3171010101670010",
      "dateOfBirth": "1990-01-01",
      "mobilePhone": "081200000000",
      "email": "e@example.com",
      "residentialAddress": "Jl. Test No. 1, Jakarta",
      "npwp": "123456789012345",
      "employerName": "PT Test",
      "position": "Staff",
      "employmentStartDate": "2018-01-01",
      "monthlyIncome": 15000000,
      "monthlyObligations": 1000000,
      "requestedAmount": 30000000,
      "tenorMonths": 24,
      "purpose": "OTHER",
      "updatedAt": "2026-11-10T04:11:54.321Z"
    },
    "allowedActions": [
      "TICK_COP",
      "DISBURSE"
    ],
    "permissions": {
      "canEdit": false
    }
  }
}
```

### Check results (API-20)

```
GET /api/v1/applications/22/checks
-> 200
```

```json
{
  "data": {
    "adverseFlag": false,
    "maxRetries": 3,
    "eddRequired": false,
    "eddCompleted": false,
    "canProceed": false,
    "checks": [
      {
        "id": 188,
        "applicationId": 22,
        "checkType": "DHN",
        "result": "CLEAR",
        "reference": "DHN-000022",
        "message": "No match (mock)",
        "retryCount": 0,
        "checkedAt": "2026-11-10T04:12:44.828Z",
        "hitDecision": null,
        "hitReason": null,
        "decidedBy": null,
        "decidedAt": null,
        "retriesLeft": 3
      },
      {
        "id": 189,
        "applicationId": 22,
        "checkType": "CENTRAL_DEDUP",
        "result": "CLEAR",
        "reference": "CENTRAL_DEDUP-000022",
        "message": "No match (mock)",
        "retryCount": 0,
        "checkedAt": "2026-11-10T04:12:44.828Z",
        "hitDecision": null,
        "hitReason": null,
        "decidedBy": null,
        "decidedAt": null,
        "retriesLeft": 3
      },
      {
        "id": 190,
        "applicationId": 22,
        "checkType": "ICR_INTERNAL",
        "result": "CLEAR",
        "reference": "ICR_INTERNAL-000022",
        "message": "No match (mock)",
        "retryCount": 0,
        "checkedAt": "2026-11-10T04:12:44.828Z",
        "hitDecision": null,
        "hitReason": null,
        "decidedBy": null,
        "decidedAt": null,
        "retriesLeft": 3
      },
      {
        "id": 191,
        "applicationId": 22,
        "checkType": "DUKCAPIL",
        "res
  ...
```

### Retry a check in Error (API-21)

```
POST /api/v1/applications/22/checks/SLIK_RULES/retry
-> 200
```

```json
{
  "data": {
    "adverseFlag": false,
    "maxRetries": 3,
    "eddRequired": false,
    "eddCompleted": false,
    "canProceed": false,
    "checks": [
      {
        "id": 188,
        "applicationId": 22,
        "checkType": "DHN",
        "result": "CLEAR",
        "reference": "DHN-000022",
        "message": "No match (mock)",
        "retryCount": 0,
        "checkedAt": "2026-11-10T04:12:44.828Z",
        "hitDecision": null,
        "hitReason": null,
        "decidedBy": null,
        "decidedAt": null,
        "retriesLeft": 3
      },
      {
        "id": 189,
        "applicationId": 22,
        "checkType": "CENTRAL_DEDUP",
        "result": "CLEAR",
        "reference": "CENTRAL_DEDUP-000022",
        "message": "No match (mock)",
        "retryCount": 0,
        "checkedAt": "2026-11-10T04:12:44.828Z",
        "hitDecision": null,
        "hitReason": null,
        "
  ...
```

### Credit assessment (API-30)

```
GET /api/v1/applications/16/credit
-> 200
```

```json
{
  "data": {
    "tob": {
      "result": "FAIL",
      "criteria": [
        {
          "criterion": "AGE",
          "value": 36,
          "rule": "21 <= age <= 55",
          "result": "PASS",
          "message": "Meets the rule"
        },
        {
          "criterion": "AMOUNT",
          "value": 30000000,
          "rule": "5000000 <= amount <= 150000000",
          "result": "PASS",
          "message": "Meets the rule"
        },
        {
          "criterion": "TENOR",
          "value": 24,
          "rule": "6 <= tenor <= 60 months",
          "result": "PASS",
          "message": "Meets the rule"
        },
        {
          "criterion": "INCOME",
          "value": 2000000,
          "rule": "income >= 3000000",
          "result": "FAIL",
          "message": "Does not meet the rule: income >= 3000000"
        },
        {
          "criterion": "EMPLOYMENT",
          "value": 106,
          "rule": "employment >= 12 months",
          "result": "PASS",
          "message": "Meets the rule"
        }
      ]
    },
    "calculatedLimit": 0,
    "adjustedLimit": null,
    "effectiveLimit": 0,
    "limitAdjustReason": null,
    "limitRange": {
      "min": 0,
      "max": 0
    },
    "structure": {
      "amount": 0,
      "tenorMonths": 24
    },
    "instalment": 0,
    "annualRate": 12,
    "score": 700,
    "riskBand": "B",
    "scoreError": false,
    "tier": 1,
    "canSendToApproval": false,
    "blockers": [
      "TOB failed",
      "No repayment capacity (limit is 0)"
    ]
  }
}
```

### Letters with two-step reviews (API-37)

```
GET /api/v1/applications/19/letters
-> 200
```

```json
{
  "data": [
    {
      "id": 14,
      "applicationId": 19,
      "letterType": "INSURANCE",
      "version": 1,
      "content": "INSURANCE ORDER LETTER (SIMULATED - POC)\nApplication: APP-2026-000019\nInsured: Edge Case\nInsured amount: IDR 30,000,000\nCover period: 24 months\nThis text is generated for demonstration only. No insurer has been contacted.",
      "status": "GENERATED",
      "generatedAt": "2026-11-10T04:11:54.658Z",
      "reviews": [],
      "nextStep": null
    },
    {
      "id": 13,
      "applicationId": 19,
      "letterType": "PK",
      "version": 1,
      "content": "CREDIT AGREEMENT (PK) - Fleksi Aktif\nDate: 2026-11-10\nApplication: APP-2026-000019\nBorrower: Edge Case\n\nLoan amount: IDR 30,000,000\nTenor: 24 months\nAnnual interest rate: 12%\nMonthly instalment: IDR 1,412,204\n\nThe borrower agrees to repay the loan in monthly instalments. (POC sample t
  ...
```

### Offer link no longer valid (API-39)

```
GET /api/v1/offers/abc
-> 410
```

```json
{
  "error": {
    "code": "LINK_INVALID",
    "message": "This link is no longer valid",
    "details": []
  },
  "requestId": "9600f68a-b967-4b22-8774-95a780227ec5"
}
```

### Disbursement view (API-41)

```
GET /api/v1/applications/1/disbursement
-> 200
```

```json
{
  "data": {
    "requirements": [
      {
        "code": "PK_APPROVED",
        "label": "Credit agreement (PK) approved",
        "met": true
      },
      {
        "code": "INSURANCE_GENERATED",
        "label": "Insurance order letter generated",
        "met": true
      },
      {
        "code": "COP_COMPLETE",
        "label": "Pre-disbursement checklist complete",
        "met": true
      },
      {
        "code": "OFFER_ACCEPTED",
        "label": "Offer accepted and not expired",
        "met": true
      }
    ],
    "allMet": true,
    "copItems": [
      {
        "itemId": 1,
        "label": "Signed credit agreement is on file",
        "ticked": true,
        "tickedBy": "Dewi Disbursement",
        "tickedAt": "2026-10-04T06:05:18.253Z"
      },
      {
        "itemId": 2,
        "label": "Applicant identity checked against the ID card",
        "ticked": true,
        "tickedBy": "Dewi Disbursement",
        "tickedAt": "2026-10-04T06:05:18.253Z"
      },
   
  ...
```

### Simulation (API-45)

```
GET /api/v1/simulation?amount=20000000&tenor=24
-> 200
```

```json
{
  "data": {
    "amount": 20000000,
    "tenorMonths": 24,
    "annualRate": 12,
    "instalment": 941469,
    "totalPayment": 22595256,
    "totalInterest": 2595256
  }
}
```

### Simulation outside the product range (API-45)

```
GET /api/v1/simulation?amount=1&tenor=2
-> 400
```

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Simulation input is outside the product range",
    "details": [
      {
        "field": "amount",
        "issue": "Must be between 5000000 and 150000000"
      },
      {
        "field": "tenor",
        "issue": "Must be between 6 and 60 months"
      }
    ]
  },
  "requestId": "7c1a6c57-ea78-4e24-8a7c-d43fe237a67c"
}
```

### Get next work with an empty pool (API-49)

```
POST /api/v1/tasks/next
-> 200
```

```json
{
  "data": {
    "message": "No work available"
  }
}
```

### Search (API-58)

```
GET /api/v1/applications?status=DISBURSED&pageSize=1
-> 200
```

```json
{
  "data": [
    {
      "id": 11,
      "applicationNo": "APP-2026-000011",
      "applicantName": "Test Pemohon",
      "nationalId": "************9700",
      "mobilePhone": "********0000",
      "status": "DISBURSED",
      "requestedAmount": 30000000,
      "ownerName": "Sari Sales",
      "assigneeName": null,
      "riskBand": "A",
      "tier": 1,
      "createdAt": "2026-11-10T04:05:22.640Z"
    }
  ],
  "meta": {
    "page": 1,
    "pageSize": 1,
    "total": 2
  }
}
```

### Sort field not on the allow-list (API-58)

```
GET /api/v1/applications?sort=password
-> 400
```

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "sort",
        "issue": "Must be one of: createdAt, applicationNo, requestedAmount, status (prefix - for descending)"
      }
    ]
  },
  "requestId": "1ff6b6f4-7d52-4bd5-a473-76a3acd71aeb"
}
```

### Report snapshot (API-60)

```
GET /api/v1/reports/RPT-03?from=2026-01-01&to=2026-12-31
-> 200
```

```json
{
  "data": {
    "code": "RPT-03",
    "from": "2026-01-01",
    "to": "2026-12-31",
    "generatedAt": "2026-11-10T04:11:54.991Z",
    "title": "Approvals by tier and approver",
    "columns": [
      "Tier",
      "Approver",
      "Approved",
      "Rejected",
      "Returned"
    ],
    "rows": [
      [
        1,
        "Aldi Approver Tier 1",
        2,
        0,
        0
      ],
      [
        2,
        "Anita Approver Tier 2",
        4,
        0,
        0
      ],
      [
        3,
        "Arif Approver Tier 3",
        1,
        0,
        0
      ]
    ]
  }
}
```

### Invalid parameter value (API-52)

```
PUT /api/v1/parameters/AGE_MAX  { "value": "abc" }
-> 400
```

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid parameter value",
    "details": [
      {
        "field": "value",
        "issue": "Must be a number"
      }
    ]
  },
  "requestId": "7373d934-9aea-43ec-b4a9-1a98437f3da0"
}
```

