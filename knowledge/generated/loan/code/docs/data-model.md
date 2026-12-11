# Data model - Retail Credit Loan POC (Fleksi Aktif)

Source: TSD 02 v1.0 section 5.2 and `database/migrations/001_init.sql` (forward-only). SQLite via `node:sqlite`; the design is PostgreSQL-ready (no engine-specific features; dates as ISO text, money as whole rupiah integers).

## 1. Entities

### ENT-01 `users` - Staff users (mock directory) and their role

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | Surrogate key (PK) | 7 |
| user_id | TEXT | Sign-in id, 6-20 chars, unique, lower case | credit.01 |
| full_name | TEXT | Display name (fictitious) | Citra Credit Analyst |
| email | TEXT | Synthetic e-mail on example.com | credit.01@example.com |
| role | TEXT | One of the 12 staff role codes (section 5.3.3) | CREDIT_ANALYST |
| approver_tier | INTEGER | 1-3, only for APPROVER, otherwise NULL | 2 |
| password_hash | TEXT | bcrypt hash, never returned by the API | $2a$10$... |
| is_active | INTEGER 0/1 | Active flag | 1 |
| created_at / updated_at | TEXT ISO-8601 | Timestamps (UTC) | 2026-11-10T01:00:00Z |

### ENT-02 `lead_uploads` - One row per uploaded lead file

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 1 |
| file_name | TEXT | Name of the uploaded file (display only) | leads-nov.csv |
| uploaded_by | INTEGER | FK users.id | 1 |
| total_rows / loaded_rows / rejected_rows | INTEGER | Counts shown after upload | 20 / 18 / 2 |
| rejected_detail | TEXT JSON | Rejected rows with row number, values and reason (for the CSV download) | [{"row":4,"reason":"Duplicate lead"}] |
| created_at | TEXT | Timestamp | - |

### ENT-03 `leads` - Prospects loaded from a file

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 5 |
| upload_id | INTEGER | FK lead_uploads.id | 1 |
| owner_id | INTEGER | FK users.id (Sales Officer who uploaded) | 1 |
| full_name | TEXT | 3-100 chars | Budi Santoso |
| national_id | TEXT | 16 digits | 3171010101900001 |
| mobile_phone | TEXT | 10-13 digits starting 08 | 081234567890 |
| employer_name | TEXT | 1-100 chars | PT Contoh Maju |
| status | TEXT | NEW / APPLIED | NEW |
| application_id | INTEGER | FK applications.id, unique, NULL until applied | NULL |
| created_at | TEXT | Timestamp | - |

### ENT-04 `applications` - Loan application (header, status, decisions)

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 42 |
| application_no | TEXT | Unique APP-YYYY-NNNNNN | APP-2026-000042 |
| app_year / app_seq | INTEGER | Year and sequence used to build the number; unique together | 2026 / 42 |
| lead_id | INTEGER | FK leads.id, nullable | 5 |
| owner_id | INTEGER | FK users.id (Sales Officer) | 1 |
| product / request_type / segment | TEXT | Fixed: Fleksi Aktif / NEW_BOOKING / CORPORATE_CLIENT | Fleksi Aktif |
| status | TEXT | 16 statuses (section 5.3.3) | DATA_CHECK |
| adverse_flag | INTEGER 0/1 | 1 when any check result is Hit | 1 |
| verification_result | TEXT | VERIFIED / NOT_VERIFIED / REFER, nullable | VERIFIED |
| verification_reason | TEXT | Reason entered by the analyst for a referred result, max 500 | - |
| tier | INTEGER | Approval tier 1-3, set at Send to approval | 2 |
| rejected_from_status / rejected_at / reject_reason | TEXT | Where, when and why the application was rejected (used by recontest) | VERIFICATION / ... / Verification failed |
| submitted_at | TEXT | First submit time | - |
| created_at / updated_at | TEXT | Timestamps | - |

### ENT-05 `applicants` - The single applicant of an application (BRL-oneapplicant)

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 42 |
| application_id | INTEGER | FK applications.id, unique | 42 |
| full_name | TEXT | 3-100 chars | Budi Santoso |
| national_id | TEXT | 16 digits; masked in lists and logs | 3171010101900001 |
| date_of_birth | TEXT | YYYY-MM-DD, age within AGE_MIN..AGE_MAX | 1990-01-01 |
| mobile_phone | TEXT | 10-13 digits starting 08 | 081234567890 |
| email | TEXT | Valid e-mail format | budi@example.com |
| residential_address | TEXT | 10-200 chars | Jl. Contoh No. 1, Jakarta |
| npwp | TEXT | 15 or 16 digits | 123456789012345 |
| employer_name / position | TEXT | Mandatory for submit | PT Contoh Maju / Staff |
| employment_start_date | TEXT | YYYY-MM-DD, not in the future | 2020-03-01 |
| monthly_income / monthly_obligations | INTEGER | IDR; income > 0, obligations >= 0 | 12000000 / 1500000 |
| requested_amount / tenor_months | INTEGER | IDR within product range; months within tenor range | 50000000 / 24 |
| purpose | TEXT | Enumerated list (section 5.3.3) | WORKING_CAPITAL |
| updated_at | TEXT | Timestamp | - |

### ENT-06 `application_documents` - Document metadata (files are on disk)

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 9 |
| application_id | INTEGER | FK applications.id | 42 |
| doc_type | TEXT | KTP, NPWP, EMPLOYMENT_LETTER, PAYSLIP, BANK_STATEMENT, EDD | PAYSLIP |
| original_name | TEXT | Display name only, never a path | payslip-oct.pdf |
| stored_name | TEXT | Random <uuid>.<ext> | 6f1c...e2.pdf |
| mime_type / size_bytes | TEXT / INTEGER | Detected type and size | application/pdf / 131072 |
| uploaded_by | INTEGER | FK users.id | 1 |
| is_current | INTEGER 0/1 | 1 for the current file of the type; 0 for history | 1 |
| created_at | TEXT | Timestamp | - |

### ENT-07 `status_history` - Every status change (timeline)

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 100 |
| application_id | INTEGER | FK applications.id | 42 |
| from_status / to_status | TEXT | Status before / after (from is NULL at creation) | SUBMITTED / DATA_CHECK |
| actor_id | INTEGER | FK users.id; NULL = System | 3 |
| remarks | TEXT | Reason or system text, max 500 | Forwarded |
| created_at | TEXT | Timestamp | - |

### ENT-08 `check_results` - Result of each of the nine checks

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 300 |
| application_id | INTEGER | FK applications.id | 42 |
| check_type | TEXT | DHN, AML, CENTRAL_DEDUP, ICR_INTERNAL, DUKCAPIL, NPWP, SLIK_DEDUP, SLIK_RULES, ICR_EXTERNAL; unique with application_id | AML |
| result | TEXT | CLEAR / HIT / ERROR | HIT |
| reference / message | TEXT | Adapter reference and short message | AML-000042 / Name matched |
| retry_count | INTEGER | Retries used (limit MAX_CHECK_RETRIES) | 0 |
| checked_at | TEXT | Time of the latest call | - |
| hit_decision | TEXT | PROCEED / REJECT, NULL until decided | PROCEED |
| hit_reason / decided_by / decided_at | TEXT / INTEGER / TEXT | Reason (max 500), FK users.id, time | Cleared by compliance note |

### ENT-09 `verification_results` - One row per verification type of an application

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 11 |
| application_id | INTEGER | FK applications.id | 42 |
| verification_type | TEXT | DOCUMENT, INCOME, PHONE, SLIK, SITE, OTHER; unique with application_id | INCOME |
| requirement | TEXT | REQUIRED / OPTIONAL (from the strategy table) | REQUIRED |
| result | TEXT | PASSED / FAILED / INCONCLUSIVE, NULL until recorded | PASSED |
| note | TEXT | Mandatory for FAILED and INCONCLUSIVE, max 500 | - |
| verifier_id / recorded_at | INTEGER / TEXT | FK users.id and time | 5 / - |

### ENT-10 `credit_assessments` - TOB, limit, structure, score of an application

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 20 |
| application_id | INTEGER | FK applications.id, unique | 42 |
| tob_result | TEXT | PASS / FAIL | PASS |
| tob_detail | TEXT JSON | Five criteria with value, rule, Pass / Fail and message | [{"criterion":"AGE","result":"PASS"}] |
| calculated_limit | INTEGER | Lowest of requested, product maximum, affordability (IDR) | 50000000 |
| adjusted_limit / limit_adjust_reason | INTEGER / TEXT | Analyst adjustment and reason, nullable | 45000000 / Lower exposure |
| structure_amount / structure_tenor | INTEGER | Credit structure (IDR, months) | 45000000 / 24 |
| instalment | INTEGER | Monthly annuity (IDR) | 2118000 |
| annual_rate | REAL | Rate used (snapshot of ANNUAL_RATE) | 12.0 |
| score / risk_band / scored_at | INTEGER / TEXT / TEXT | 0-1000, A-D, time; NULL until received | 720 / B / - |
| params_snapshot | TEXT JSON | Parameter values used (limits, DSR, tiers) - BRL-paramsnap | {"DSR_PERCENT":40} |
| analyst_id / updated_at | INTEGER / TEXT | FK users.id of the last analyst action; time | 5 / - |

### ENT-11 `approvals` - Approval decisions (one per decision, incl. returns)

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 3 |
| application_id | INTEGER | FK applications.id | 42 |
| tier | INTEGER | Tier at decision time | 2 |
| decision | TEXT | APPROVE / REJECT / RETURN | APPROVE |
| note | TEXT | Mandatory for REJECT and RETURN, max 500 | - |
| approver_id / decided_at | INTEGER / TEXT | FK users.id and time | 9 / - |

### ENT-12 `letters` - Generated SKK, PK and insurance order letter

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 6 |
| application_id | INTEGER | FK applications.id | 42 |
| letter_type | TEXT | SKK / PK / INSURANCE | SKK |
| version | INTEGER | 1, 2, ... after each Return | 1 |
| content | TEXT | Printable text from the POC template (placeholder wording, ASM-036) | OFFERING LETTER ... |
| status | TEXT | IN_REVIEW / APPROVED / SUPERSEDED / GENERATED | IN_REVIEW |
| generated_at | TEXT | Timestamp | - |

### ENT-13 `letter_reviews` - Two-step review of a letter

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 8 |
| letter_id | INTEGER | FK letters.id | 6 |
| step | TEXT | OFFICER / TEAM_LEADER | OFFICER |
| decision | TEXT | APPROVE / RETURN | APPROVE |
| remarks | TEXT | Mandatory for RETURN, max 500 | - |
| reviewer_id / reviewed_at | INTEGER / TEXT | FK users.id and time | 11 / - |

### ENT-14 `offers` - One-time offer link

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 2 |
| application_id | INTEGER | FK applications.id | 42 |
| token_hash | TEXT | SHA-256 of the random token (the token itself is never stored); unique | 9c1d...ab |
| expires_at | TEXT | created_at + OFFER_VALID_DAYS | 2026-11-17T09:00:00Z |
| used_at | TEXT | Set when the Applicant answers; NULL before | NULL |
| answer / answer_reason | TEXT | ACCEPT / DECLINE and optional reason (max 500) | ACCEPT / - |
| created_at | TEXT | Timestamp | - |

### ENT-15 `disbursements` - Result of the disbursement (one per application)

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 1 |
| application_id | INTEGER | FK applications.id, unique (BRL-disbonce) | 42 |
| loan_account_no | TEXT | From the core-banking mock | LN2600000042 |
| cemtex_ref / cemtex_record | TEXT | Reference and record text from the CEMTEX mock | CMX-2026-000001 |
| amount / tenor_months | INTEGER | Approved amount (IDR) and tenor | 45000000 / 24 |
| disbursed_by / disbursed_at | INTEGER / TEXT | FK users.id and time | 13 / - |

### ENT-16 `cop_items` - Pre-Disbursement COP checklist items (parameter table)

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 1 |
| label | TEXT | Checklist text, max 150 | Signed agreement is on file |
| sort_order | INTEGER | Display order | 1 |
| is_active | INTEGER 0/1 | Active flag | 1 |

### ENT-17 `cop_ticks` - Ticks of the COP checklist per application

| Column | Type | Description | Example |
|---|---|---|---|
| application_id | INTEGER | FK applications.id (PK part) | 42 |
| cop_item_id | INTEGER | FK cop_items.id (PK part) | 1 |
| ticked_by / ticked_at | INTEGER / TEXT | FK users.id and time | 13 / - |

### ENT-18 `notifications` - Simulated applicant notifications

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 4 |
| application_id | INTEGER | FK applications.id | 42 |
| event | TEXT | OFFER_ISSUED / OFFER_ACCEPTED / DISBURSED | OFFER_ISSUED |
| channel | TEXT | SMS (simulated) | SMS |
| recipient | TEXT | Masked phone number | ********7890 |
| text | TEXT | Message text; the offer-issued text carries the one-time link | Your offer is ready: http://localhost:5173/offer/<token> |
| created_at | TEXT | Timestamp | - |

### ENT-19 `recontests` - Recontest of a rejected application (once)

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 1 |
| application_id | INTEGER | FK applications.id, unique (once) | 42 |
| reason | TEXT | Mandatory, max 500 | New income evidence |
| from_status | TEXT | Status the application was rejected from | VERIFICATION |
| started_by / started_at | INTEGER / TEXT | FK users.id and time | 3 / - |
| outcome / outcome_note | TEXT | ACCEPTED / DECLINED and note; NULL until decided | ACCEPTED / - |
| decided_by / decided_at | INTEGER / TEXT | FK users.id and time | 9 / - |

### ENT-20 `tasks` - Work items per stage and role

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 55 |
| application_id | INTEGER | FK applications.id | 42 |
| task_type | TEXT | REVIEW, CHECK_DECISION, EDD, VERIFY_DOCUMENT / _INCOME / _PHONE / _SLIK / _SITE / _OTHER, CREDIT, APPROVAL, RECONTEST_DECISION, SKK_OFFICER, SKK_LEADER, PK_OFFICER, PK_LEADER, DISBURSEMENT | REVIEW |
| role | TEXT | Role that must act | SALES_SUPERVISOR |
| tier_required | INTEGER | Minimum approver tier for APPROVAL tasks, else NULL | 2 |
| assignee_id | INTEGER | FK users.id; NULL = pool | 3 |
| status | TEXT | OPEN / IN_PROGRESS / DONE | OPEN |
| due_at | TEXT | Created time + target working hours | 2026-11-11T10:00:00Z |
| assigned_at / created_at / done_at | TEXT | Workflow timestamps, nullable | - |
| done_by / note | INTEGER / TEXT | FK users.id; completion note (EDD) max 500 | - |

### ENT-21 `parameters` - Run-time business parameters

| Column | Type | Description | Example |
|---|---|---|---|
| key | TEXT | PK, UPPER_SNAKE_CASE | ANNUAL_RATE |
| value | TEXT | Canonical string value | 12.0 |
| value_type | TEXT | INTEGER / DECIMAL / TEXT | DECIMAL |
| min_value / max_value | REAL | Bounds for numeric types, NULL for TEXT | 0.1 / 60 |
| description | TEXT | Meaning | Annual interest rate (%) |
| updated_by / updated_at | INTEGER / TEXT | FK users.id; NULL = seed | 18 / - |

### ENT-22 `verification_strategy` - Verification types required per segment (BRL-vstrategy)

| Column | Type | Description | Example |
|---|---|---|---|
| segment | TEXT | CORPORATE_CLIENT (PK part) | CORPORATE_CLIENT |
| verification_type | TEXT | DOCUMENT, INCOME, PHONE, SLIK, SITE, OTHER (PK part) | SITE |
| requirement | TEXT | REQUIRED / OPTIONAL / NOT_USED | OPTIONAL |

### ENT-23 `audit_events` - Append-only audit trail

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 900 |
| entity_type | TEXT | Audited object (section 5.3.3) | APPLICATION |
| entity_id | TEXT | Id or key of the object | 42 |
| application_id | INTEGER | FK applications.id, nullable (for per-application audit tab) | 42 |
| action | TEXT | Audited event (section 5.3.3) | STATUS_CHANGED |
| actor_id | INTEGER | FK users.id; NULL = System | 3 |
| changes | TEXT | 'field: old -> new' lines; no document content | status: SUBMITTED -> DATA_CHECK |
| remarks | TEXT | User remarks or system text | - |
| created_at | TEXT | Timestamp | - |

### ENT-24 `report_snapshots` - Daily and on-demand report runs

| Column | Type | Description | Example |
|---|---|---|---|
| id | INTEGER | PK | 1 |
| report_code | TEXT | RPT-01 .. RPT-04 | RPT-01 |
| from_date / to_date | TEXT | Date range YYYY-MM-DD | 2026-11-01 / 2026-11-30 |
| generated_at / generated_by | TEXT / INTEGER | Run time; FK users.id, NULL = System (daily run) | - / NULL |
| payload | TEXT JSON | Rows of the report | [{"status":"DISBURSED","count":3}] |

## 2. Code tables

| Table | Meaning | Values |
|---|---|---|
| Role | User role (one per user) | SALES_OFFICER, SALES_SUPERVISOR, EDD_OFFICER, VERIFICATION_OFFICER, CREDIT_ANALYST, APPROVER, LETTER_OFFICER, LETTER_TEAM_LEADER, DISBURSEMENT_OFFICER, BUSINESS_ADMIN, USER_ADMIN, MONITORING_USER |
| Application status | Workflow status (FSD 3.2) | DRAFT, SUBMITTED, RETURNED, DATA_CHECK, VERIFICATION, CREDIT, APPROVAL, SKK_REVIEW, OFFER_SENT, PK_REVIEW, PRE_DISB, DISBURSED, REJECTED, RECONTEST, DECLINED, EXPIRED |
| Lead status | Lead state | NEW, APPLIED |
| Check type | External / internal check | DHN, AML, CENTRAL_DEDUP, ICR_INTERNAL, DUKCAPIL, NPWP, SLIK_DEDUP, SLIK_RULES, ICR_EXTERNAL |
| Check result | Adapter outcome | CLEAR, HIT, ERROR |
| Verification type / result | Verification task and outcome | DOCUMENT, INCOME, PHONE, SLIK, SITE, OTHER / PASSED, FAILED, INCONCLUSIVE; overall VERIFIED, NOT_VERIFIED, REFER |
| Document type | Mandatory and EDD documents | KTP, NPWP, EMPLOYMENT_LETTER, PAYSLIP, BANK_STATEMENT, EDD |
| Risk band | Score band (rank) | A (>= 750), B (600-749), C (450-599), D (< 450) |
| Letter type / step | Letters and review steps | SKK, PK, INSURANCE / OFFICER, TEAM_LEADER |
| Task type | Work item | REVIEW, CHECK_DECISION, EDD, VERIFY_DOCUMENT, VERIFY_INCOME, VERIFY_PHONE, VERIFY_SLIK, VERIFY_SITE, VERIFY_OTHER, CREDIT, APPROVAL, RECONTEST_DECISION, SKK_OFFICER, SKK_LEADER, PK_OFFICER, PK_LEADER, DISBURSEMENT |
| Task status | Task state | OPEN, IN_PROGRESS, DONE |
| Purpose | Loan purpose list | WORKING_CAPITAL, EDUCATION, HOME_IMPROVEMENT, VEHICLE, MEDICAL, OTHER |
| Notification event | Applicant notification | OFFER_ISSUED, OFFER_ACCEPTED, DISBURSED |
| Audit entity type | Audited object | LEAD, APPLICATION, DOCUMENT, CHECK, EDD, VERIFICATION, CREDIT, APPROVAL, LETTER, OFFER, DISBURSEMENT, RECONTEST, TASK, PARAMETER, SETTING, USER, REPORT |
| Audit action | Audited event | CREATED, UPDATED, STATUS_CHANGED, UPLOADED, REPLACED, CHECK_RUN, CHECK_RETRIED, HIT_DECIDED, TASK_ASSIGNED, TASK_CLAIMED, TASK_REASSIGNED, TASK_DONE, VERIFICATION_RECORDED, LIMIT_ADJUSTED, STRUCTURE_ADJUSTED, SCORE_RECEIVED, SENT_TO_APPROVAL, DECIDED, LETTER_GENERATED, LETTER_REVIEWED, OFFER_ISSUED, OFFER_ANSWERED, OFFER_EXPIRED, COP_TICKED, DISBURSED, NOTIFIED, RECONTEST_STARTED, RECONTEST_DECIDED, PARAMETER_CHANGED, ACCESS_CHANGED, REPORT_RUN |
| Report code | Report | RPT-01 pipeline by status, RPT-02 turnaround by stage, RPT-03 approval outcome, RPT-04 disbursement summary |

## 3. Parameters (seeded in `parameters`)

| Key | Type | Default | Allowed range | Description |
|---|---|---|---|---|
| AGE_MIN | INTEGER | 21 | 18-40 | Minimum applicant age (TOB, data validation) |
| AGE_MAX | INTEGER | 55 | 40-70 | Maximum applicant age |
| MIN_INCOME | INTEGER | 3000000 | 0-100000000 | Minimum monthly income (IDR) for TOB |
| MIN_EMPLOYMENT_MONTHS | INTEGER | 12 | 0-120 | Minimum months in current employment for TOB |
| PRODUCT_MIN_AMOUNT | INTEGER | 5000000 | 1000000-1000000000 | Minimum loan amount (IDR) |
| PRODUCT_MAX_AMOUNT | INTEGER | 150000000 | 1000000-1000000000 | Maximum loan amount (IDR) |
| TENOR_MIN | INTEGER | 6 | 1-120 | Minimum tenor (months) |
| TENOR_MAX | INTEGER | 60 | 1-120 | Maximum tenor (months) |
| ANNUAL_RATE | DECIMAL | 12.0 | 0.1-60 | Annual interest rate (%) for the annuity |
| DSR_PERCENT | INTEGER | 40 | 10-80 | Share of income available for instalments (%) |
| LIMIT_ADJUST_PCT | INTEGER | 20 | 0-50 | Allowed limit adjustment (+/- %) |
| TIER1_MAX | INTEGER | 25000000 | 1000000-1000000000 | Upper bound of approval tier 1 (IDR) |
| TIER2_MAX | INTEGER | 75000000 | 1000000-1000000000 | Upper bound of approval tier 2 (IDR) |
| OFFER_VALID_DAYS | INTEGER | 7 | 1-30 | Validity of the offer link (days) |
| RECONTEST_DAYS | INTEGER | 30 | 1-90 | Days after rejection in which a recontest can start |
| MAX_UPLOAD_MB | INTEGER | 5 | 1-20 | Maximum size of an uploaded document (MB) |
| MAX_CHECK_RETRIES | INTEGER | 3 | 0-10 | Retries per failed check |
| MAX_OPEN_TASKS | INTEGER | 10 | 1-50 | Open tasks per user before Get next work is refused and auto assignment skips the user |
| SESSION_HOURS | INTEGER | 8 | 1-24 | Session (token) validity in hours |
| WORK_DAYS | TEXT | MON,TUE,WED,THU,FRI | subset of MON..SUN | Working days for due times |
| WORK_HOURS | TEXT | 08:00-17:00 | HH:MM-HH:MM, start < end | Working hours for due times |
| TARGET_HOURS_REVIEW | INTEGER | 8 | 1-200 | Target working hours: Sales Supervisor review |
| TARGET_HOURS_CHECK | INTEGER | 16 | 1-200 | Target working hours: adverse-result decision (ASM-049) |
| TARGET_HOURS_EDD | INTEGER | 24 | 1-200 | Target working hours: EDD |
| TARGET_HOURS_VERIFY | INTEGER | 16 | 1-200 | Target working hours: each verification |
| TARGET_HOURS_CREDIT | INTEGER | 16 | 1-200 | Target working hours: credit assessment |
| TARGET_HOURS_APPROVAL | INTEGER | 16 | 1-200 | Target working hours: approval and recontest decision |
| TARGET_HOURS_SKK | INTEGER | 8 | 1-200 | Target working hours: each SKK review step |
| TARGET_HOURS_PK | INTEGER | 8 | 1-200 | Target working hours: each PK review step |
| TARGET_HOURS_DISBURSEMENT | INTEGER | 8 | 1-200 | Target working hours: pre-disbursement and disbursement |

## 4. Seed users

All users share the demo password documented in the root `README.md`.

| User id | Name | Role | Tier |
|---|---|---|---|
| sales.01 | Sari Sales | SALES_OFFICER | None |
| sales.02 | Santi Sales | SALES_OFFICER | None |
| supv.001 | Sinta Supervisor | SALES_SUPERVISOR | None |
| supv.002 | Sigit Supervisor | SALES_SUPERVISOR | None |
| edd.001 | Endah EDD | EDD_OFFICER | None |
| edd.002 | Eko EDD | EDD_OFFICER | None |
| verif.01 | Vina Verifier | VERIFICATION_OFFICER | None |
| verif.02 | Vito Verifier | VERIFICATION_OFFICER | None |
| credit.01 | Citra Credit | CREDIT_ANALYST | None |
| credit.02 | Candra Credit | CREDIT_ANALYST | None |
| approver.t1 | Aldi Approver Tier 1 | APPROVER | 1 |
| approver.t2 | Anita Approver Tier 2 | APPROVER | 2 |
| approver.t3 | Arif Approver Tier 3 | APPROVER | 3 |
| letter.off1 | Lani Letter Officer | LETTER_OFFICER | None |
| letter.off2 | Lutfi Letter Officer | LETTER_OFFICER | None |
| letter.tl01 | Tari Team Leader | LETTER_TEAM_LEADER | None |
| letter.tl02 | Teguh Team Leader | LETTER_TEAM_LEADER | None |
| disb.0001 | Dewi Disbursement | DISBURSEMENT_OFFICER | None |
| bizadmin | Bima Business Admin | BUSINESS_ADMIN | None |
| useradmin | Utari User Admin | USER_ADMIN | None |
| monitor.01 | Mira Monitoring | MONITORING_USER | None |

## 5. Formulas

* Application number = "APP-" + year + "-" + sequence padded to 6 digits (formatApplicationNo). The sequence is the highest app_seq of that year + 1, read and inserted in the same transaction (unique index on app_year + app_seq).
* Age = whole years between date_of_birth and the request date (clock). Employment months = whole months between employment_start_date and the request date.
* Monthly rate r = ANNUAL_RATE / 12 / 100. Instalment = round(P x r / (1 - (1 + r)^-n)), P = structure amount, n = tenor in months; for r = 0 the instalment is round(P / n). All amounts are whole rupiah (ASM-051).
* Maximum instalment = floor(monthly_income x DSR_PERCENT / 100) - monthly_obligations. If it is 0 or less the calculated limit is 0. Affordability = maximum instalment x requested tenor. Calculated limit = min(requested amount, PRODUCT_MAX_AMOUNT, affordability), computed once when the application enters CREDIT (ASM-052).
* Limit adjustment is accepted when 0 <= new limit <= min(requested amount, PRODUCT_MAX_AMOUNT) and |new limit - calculated limit| <= calculated limit x LIMIT_ADJUST_PCT / 100. The effective limit is the adjusted limit when present, otherwise the calculated limit.
* Initial credit structure = (calculated limit, requested tenor). A structure change needs amount <= effective limit and TENOR_MIN <= tenor <= TENOR_MAX. A later limit change lowers the structure amount to the new limit when it is higher.
* TOB criteria (all must pass): AGE (AGE_MIN <= age <= AGE_MAX); AMOUNT (PRODUCT_MIN_AMOUNT <= requested <= PRODUCT_MAX_AMOUNT); TENOR (TENOR_MIN <= tenor <= TENOR_MAX); INCOME (monthly income >= MIN_INCOME); EMPLOYMENT (months >= MIN_EMPLOYMENT_MONTHS).
* Risk band: A >= 750, B 600-749, C 450-599, D < 450 (riskBand(score)). Band D does not reject.
* Tier = 1 when structure amount <= TIER1_MAX, 2 when <= TIER2_MAX, otherwise 3. An APPROVAL task is offered only to approvers with approver_tier >= tier and who are neither the owner nor the analyst of the application.
* Auto assignment candidates = active users of the task role, below MAX_OPEN_TASKS open tasks (OPEN or IN_PROGRESS), not excluded by a segregation rule. Order: fewest open tasks, then oldest last assigned_at (never assigned first), then lowest id. No candidate: the task stays unassigned in the pool (assignee_id NULL).
* Get next work: (1) the user's own open task with the earliest due_at, set to IN_PROGRESS; (2) otherwise the unassigned pool task of the user's role with the earliest due_at (for APPROVAL: tier_required <= user tier), assigned to the user and set to IN_PROGRESS; (3) otherwise "No work available". Refused with CONFLICT when the user already has MAX_OPEN_TASKS open tasks (ASM-054).
* Due time = task creation time + target working hours (tasks.time.ts dueAt). The clock is converted to local time with TZ_OFFSET_HOURS, hours inside WORK_HOURS on WORK_DAYS are counted, and the result is converted back to UTC (ASM-046). A task not DONE after due_at is Overdue (computed when read).
* Offer token = 32 random bytes as 64 hex characters; only its SHA-256 is stored. expires_at = issue time + OFFER_VALID_DAYS days. The link is PUBLIC_BASE_URL + "/offer/" + token and appears only in the OFFER_ISSUED notification text (ASM-047).
* Recontest is allowed when status = REJECTED, no recontest row exists for the application and now - rejected_at <= RECONTEST_DAYS days. Accept restores rejected_from_status and creates the task of that stage again.
* Masking: maskTail(value, 4) keeps the last 4 characters and replaces the rest with "*". Applied to national ID and phone in every list, search result, CSV, notification recipient and log field.
* CSV safety: cells starting with =, +, - or @ are prefixed with an apostrophe; fields are quoted per RFC 4180; at most 5,000 data rows.
