-- Implements: TC-26, LON-NF05, LON-NF09, ENT-01..ENT-24
-- Retail Credit Loan POC - initial schema (24 business tables). Forward-only: add a new file for every change.
-- Conventions: snake_case, INTEGER surrogate keys, ISO-8601 UTC timestamps as TEXT, CHECK constraints for code
-- tables, flags as INTEGER 0/1. PostgreSQL-ready: no SQLite-only types or functions are used (DEC-009).

-- ENT-01 users
CREATE TABLE users (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id        TEXT    NOT NULL UNIQUE CHECK (length(user_id) BETWEEN 6 AND 20),
  full_name      TEXT    NOT NULL,
  email          TEXT    NOT NULL,
  role           TEXT    NOT NULL CHECK (role IN ('SALES_OFFICER','SALES_SUPERVISOR','EDD_OFFICER','VERIFICATION_OFFICER','CREDIT_ANALYST','APPROVER','LETTER_OFFICER','LETTER_TEAM_LEADER','DISBURSEMENT_OFFICER','BUSINESS_ADMIN','USER_ADMIN','MONITORING_USER')),
  approver_tier  INTEGER CHECK (approver_tier IN (1,2,3)),
  password_hash  TEXT    NOT NULL,
  is_active      INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at     TEXT    NOT NULL,
  updated_at     TEXT    NOT NULL
);

-- ENT-02 lead_uploads
CREATE TABLE lead_uploads (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  file_name        TEXT    NOT NULL,
  uploaded_by      INTEGER NOT NULL REFERENCES users(id),
  total_rows       INTEGER NOT NULL,
  loaded_rows      INTEGER NOT NULL,
  rejected_rows    INTEGER NOT NULL,
  rejected_detail  TEXT    NOT NULL DEFAULT '[]',
  created_at       TEXT    NOT NULL
);

-- ENT-03 leads
CREATE TABLE leads (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  upload_id      INTEGER NOT NULL REFERENCES lead_uploads(id),
  owner_id       INTEGER NOT NULL REFERENCES users(id),
  full_name      TEXT    NOT NULL,
  national_id    TEXT    NOT NULL,
  mobile_phone   TEXT    NOT NULL,
  employer_name  TEXT    NOT NULL,
  status         TEXT    NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW','APPLIED')),
  application_id INTEGER UNIQUE,
  created_at     TEXT    NOT NULL
);
CREATE INDEX idx_leads_owner ON leads(owner_id, status);
CREATE INDEX idx_leads_national_id ON leads(national_id);

-- ENT-04 applications
CREATE TABLE applications (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  application_no        TEXT    NOT NULL UNIQUE,
  app_year              INTEGER NOT NULL,
  app_seq               INTEGER NOT NULL,
  lead_id               INTEGER REFERENCES leads(id),
  owner_id              INTEGER NOT NULL REFERENCES users(id),
  product               TEXT    NOT NULL DEFAULT 'Fleksi Aktif',
  request_type          TEXT    NOT NULL DEFAULT 'NEW_BOOKING',
  segment               TEXT    NOT NULL DEFAULT 'CORPORATE_CLIENT',
  status                TEXT    NOT NULL CHECK (status IN ('DRAFT','SUBMITTED','RETURNED','DATA_CHECK','VERIFICATION','CREDIT','APPROVAL','SKK_REVIEW','OFFER_SENT','PK_REVIEW','PRE_DISB','DISBURSED','REJECTED','RECONTEST','DECLINED','EXPIRED')),
  adverse_flag          INTEGER NOT NULL DEFAULT 0 CHECK (adverse_flag IN (0,1)),
  verification_result   TEXT    CHECK (verification_result IN ('VERIFIED','NOT_VERIFIED','REFER')),
  verification_reason   TEXT,
  tier                  INTEGER CHECK (tier IN (1,2,3)),
  rejected_from_status  TEXT,
  rejected_at           TEXT,
  reject_reason         TEXT,
  submitted_at          TEXT,
  created_at            TEXT    NOT NULL,
  updated_at            TEXT    NOT NULL
);
CREATE UNIQUE INDEX uq_applications_year_seq ON applications(app_year, app_seq);
CREATE INDEX idx_applications_status ON applications(status);
CREATE INDEX idx_applications_owner ON applications(owner_id);

-- ENT-05 applicants
CREATE TABLE applicants (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id          INTEGER NOT NULL UNIQUE REFERENCES applications(id),
  full_name               TEXT,
  national_id             TEXT,
  date_of_birth           TEXT,
  mobile_phone            TEXT,
  email                   TEXT,
  residential_address     TEXT,
  npwp                    TEXT,
  employer_name           TEXT,
  position                TEXT,
  employment_start_date   TEXT,
  monthly_income          INTEGER,
  monthly_obligations     INTEGER,
  requested_amount        INTEGER,
  tenor_months            INTEGER,
  purpose                 TEXT    CHECK (purpose IN ('WORKING_CAPITAL','EDUCATION','HOME_IMPROVEMENT','VEHICLE','MEDICAL','OTHER')),
  updated_at              TEXT    NOT NULL
);
CREATE INDEX idx_applicants_national_id ON applicants(national_id);

-- ENT-06 application_documents
CREATE TABLE application_documents (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id  INTEGER NOT NULL REFERENCES applications(id),
  doc_type        TEXT    NOT NULL CHECK (doc_type IN ('KTP','NPWP','EMPLOYMENT_LETTER','PAYSLIP','BANK_STATEMENT','EDD')),
  original_name   TEXT    NOT NULL,
  stored_name     TEXT    NOT NULL,
  mime_type       TEXT    NOT NULL,
  size_bytes      INTEGER NOT NULL,
  uploaded_by     INTEGER NOT NULL REFERENCES users(id),
  is_current      INTEGER NOT NULL DEFAULT 1 CHECK (is_current IN (0,1)),
  created_at      TEXT    NOT NULL
);
CREATE INDEX idx_documents_application ON application_documents(application_id, doc_type, is_current);

-- ENT-07 status_history
CREATE TABLE status_history (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id  INTEGER NOT NULL REFERENCES applications(id),
  from_status     TEXT,
  to_status       TEXT    NOT NULL,
  actor_id        INTEGER REFERENCES users(id),
  remarks         TEXT,
  created_at      TEXT    NOT NULL
);
CREATE INDEX idx_status_history_application ON status_history(application_id, id);

-- ENT-08 check_results
CREATE TABLE check_results (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id  INTEGER NOT NULL REFERENCES applications(id),
  check_type      TEXT    NOT NULL CHECK (check_type IN ('DHN','AML','CENTRAL_DEDUP','ICR_INTERNAL','DUKCAPIL','NPWP','SLIK_DEDUP','SLIK_RULES','ICR_EXTERNAL')),
  result          TEXT    NOT NULL CHECK (result IN ('CLEAR','HIT','ERROR')),
  reference       TEXT,
  message         TEXT,
  retry_count     INTEGER NOT NULL DEFAULT 0,
  checked_at      TEXT    NOT NULL,
  hit_decision    TEXT    CHECK (hit_decision IN ('PROCEED','REJECT')),
  hit_reason      TEXT,
  decided_by      INTEGER REFERENCES users(id),
  decided_at      TEXT,
  UNIQUE (application_id, check_type)
);

-- ENT-09 verification_results
CREATE TABLE verification_results (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id     INTEGER NOT NULL REFERENCES applications(id),
  verification_type  TEXT    NOT NULL CHECK (verification_type IN ('DOCUMENT','INCOME','PHONE','SLIK','SITE','OTHER')),
  requirement        TEXT    NOT NULL CHECK (requirement IN ('REQUIRED','OPTIONAL')),
  result             TEXT    CHECK (result IN ('PASSED','FAILED','INCONCLUSIVE')),
  note               TEXT,
  verifier_id        INTEGER REFERENCES users(id),
  recorded_at        TEXT,
  UNIQUE (application_id, verification_type)
);

-- ENT-10 credit_assessments
CREATE TABLE credit_assessments (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id       INTEGER NOT NULL UNIQUE REFERENCES applications(id),
  tob_result           TEXT    NOT NULL CHECK (tob_result IN ('PASS','FAIL')),
  tob_detail           TEXT    NOT NULL,
  calculated_limit     INTEGER NOT NULL,
  adjusted_limit       INTEGER,
  limit_adjust_reason  TEXT,
  structure_amount     INTEGER NOT NULL,
  structure_tenor      INTEGER NOT NULL,
  instalment           INTEGER NOT NULL,
  annual_rate          REAL    NOT NULL,
  score                INTEGER CHECK (score BETWEEN 0 AND 1000),
  risk_band            TEXT    CHECK (risk_band IN ('A','B','C','D')),
  scored_at            TEXT,
  score_attempts       INTEGER NOT NULL DEFAULT 0,
  params_snapshot      TEXT    NOT NULL,
  analyst_id           INTEGER REFERENCES users(id),
  updated_at           TEXT    NOT NULL
);

-- ENT-11 approvals
CREATE TABLE approvals (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id  INTEGER NOT NULL REFERENCES applications(id),
  tier            INTEGER NOT NULL,
  decision        TEXT    NOT NULL CHECK (decision IN ('APPROVE','REJECT','RETURN')),
  note            TEXT,
  approver_id     INTEGER NOT NULL REFERENCES users(id),
  decided_at      TEXT    NOT NULL
);

-- ENT-12 letters
CREATE TABLE letters (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id  INTEGER NOT NULL REFERENCES applications(id),
  letter_type     TEXT    NOT NULL CHECK (letter_type IN ('SKK','PK','INSURANCE')),
  version         INTEGER NOT NULL DEFAULT 1,
  content         TEXT    NOT NULL,
  status          TEXT    NOT NULL CHECK (status IN ('IN_REVIEW','APPROVED','SUPERSEDED','GENERATED')),
  generated_at    TEXT    NOT NULL,
  UNIQUE (application_id, letter_type, version)
);

-- ENT-13 letter_reviews
CREATE TABLE letter_reviews (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  letter_id    INTEGER NOT NULL REFERENCES letters(id),
  step         TEXT    NOT NULL CHECK (step IN ('OFFICER','TEAM_LEADER')),
  decision     TEXT    NOT NULL CHECK (decision IN ('APPROVE','RETURN')),
  remarks      TEXT,
  reviewer_id  INTEGER NOT NULL REFERENCES users(id),
  reviewed_at  TEXT    NOT NULL
);

-- ENT-14 offers
CREATE TABLE offers (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id  INTEGER NOT NULL REFERENCES applications(id),
  token_hash      TEXT    NOT NULL UNIQUE,
  expires_at      TEXT    NOT NULL,
  used_at         TEXT,
  answer          TEXT    CHECK (answer IN ('ACCEPT','DECLINE')),
  answer_reason   TEXT,
  created_at      TEXT    NOT NULL
);

-- ENT-15 disbursements
CREATE TABLE disbursements (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id   INTEGER NOT NULL UNIQUE REFERENCES applications(id),
  loan_account_no  TEXT    NOT NULL,
  cemtex_ref       TEXT    NOT NULL,
  cemtex_record    TEXT    NOT NULL,
  amount           INTEGER NOT NULL,
  tenor_months     INTEGER NOT NULL,
  disbursed_by     INTEGER NOT NULL REFERENCES users(id),
  disbursed_at     TEXT    NOT NULL
);

-- ENT-16 cop_items
CREATE TABLE cop_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  label       TEXT    NOT NULL CHECK (length(label) <= 150),
  sort_order  INTEGER NOT NULL,
  is_active   INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1))
);

-- ENT-17 cop_ticks
CREATE TABLE cop_ticks (
  application_id  INTEGER NOT NULL REFERENCES applications(id),
  cop_item_id     INTEGER NOT NULL REFERENCES cop_items(id),
  ticked_by       INTEGER NOT NULL REFERENCES users(id),
  ticked_at       TEXT    NOT NULL,
  PRIMARY KEY (application_id, cop_item_id)
);

-- ENT-18 notifications
CREATE TABLE notifications (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id  INTEGER NOT NULL REFERENCES applications(id),
  event           TEXT    NOT NULL CHECK (event IN ('OFFER_ISSUED','OFFER_ACCEPTED','DISBURSED')),
  channel         TEXT    NOT NULL DEFAULT 'SMS',
  recipient       TEXT    NOT NULL,
  text            TEXT    NOT NULL,
  created_at      TEXT    NOT NULL
);

-- ENT-19 recontests
CREATE TABLE recontests (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id  INTEGER NOT NULL UNIQUE REFERENCES applications(id),
  reason          TEXT    NOT NULL,
  from_status     TEXT    NOT NULL,
  started_by      INTEGER NOT NULL REFERENCES users(id),
  started_at      TEXT    NOT NULL,
  outcome         TEXT    CHECK (outcome IN ('ACCEPTED','DECLINED')),
  outcome_note    TEXT,
  decided_by      INTEGER REFERENCES users(id),
  decided_at      TEXT
);

-- ENT-20 tasks
CREATE TABLE tasks (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id  INTEGER NOT NULL REFERENCES applications(id),
  task_type       TEXT    NOT NULL,
  role            TEXT    NOT NULL,
  tier_required   INTEGER,
  assignee_id     INTEGER REFERENCES users(id),
  status          TEXT    NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','IN_PROGRESS','DONE')),
  due_at          TEXT    NOT NULL,
  assigned_at     TEXT,
  created_at      TEXT    NOT NULL,
  done_at         TEXT,
  done_by         INTEGER REFERENCES users(id),
  note            TEXT
);
CREATE INDEX idx_tasks_role_pool ON tasks(role, status, assignee_id);
CREATE INDEX idx_tasks_assignee ON tasks(assignee_id, status);
CREATE INDEX idx_tasks_application ON tasks(application_id);

-- ENT-21 parameters
CREATE TABLE parameters (
  key          TEXT PRIMARY KEY,
  value        TEXT NOT NULL,
  value_type   TEXT NOT NULL CHECK (value_type IN ('INTEGER','DECIMAL','TEXT')),
  min_value    REAL,
  max_value    REAL,
  description  TEXT NOT NULL,
  updated_by   INTEGER REFERENCES users(id),
  updated_at   TEXT NOT NULL
);

-- ENT-22 verification_strategy
CREATE TABLE verification_strategy (
  segment            TEXT NOT NULL,
  verification_type  TEXT NOT NULL CHECK (verification_type IN ('DOCUMENT','INCOME','PHONE','SLIK','SITE','OTHER')),
  requirement        TEXT NOT NULL CHECK (requirement IN ('REQUIRED','OPTIONAL','NOT_USED')),
  PRIMARY KEY (segment, verification_type)
);

-- ENT-23 audit_events (append-only: no update or delete API exists)
CREATE TABLE audit_events (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type     TEXT    NOT NULL,
  entity_id       TEXT    NOT NULL,
  application_id  INTEGER REFERENCES applications(id),
  action          TEXT    NOT NULL,
  actor_id        INTEGER REFERENCES users(id),
  changes         TEXT,
  remarks         TEXT,
  created_at      TEXT    NOT NULL
);
CREATE INDEX idx_audit_application ON audit_events(application_id, id);
CREATE INDEX idx_audit_entity ON audit_events(entity_type, action, created_at);

-- ENT-24 report_snapshots
CREATE TABLE report_snapshots (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  report_code   TEXT    NOT NULL CHECK (report_code IN ('RPT-01','RPT-02','RPT-03','RPT-04')),
  from_date     TEXT    NOT NULL,
  to_date       TEXT    NOT NULL,
  generated_at  TEXT    NOT NULL,
  generated_by  INTEGER REFERENCES users(id),
  payload       TEXT    NOT NULL
);
CREATE INDEX idx_report_snapshots ON report_snapshots(report_code, from_date, to_date, id);
