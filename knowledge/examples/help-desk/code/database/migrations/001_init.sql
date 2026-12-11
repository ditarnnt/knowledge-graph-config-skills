-- HelpDesk Lite - initial schema
-- Conventions: snake_case names, INTEGER surrogate keys, timestamps stored as ISO-8601 UTC TEXT
-- (set by the application clock, not by DB defaults), enumerations guarded by CHECK constraints.
-- Kept to portable SQL so it maps 1:1 to PostgreSQL (INTEGER PK -> BIGSERIAL, TEXT -> VARCHAR/TIMESTAMPTZ).

CREATE TABLE users (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  email          TEXT    NOT NULL UNIQUE,
  full_name      TEXT    NOT NULL,
  role           TEXT    NOT NULL CHECK (role IN ('REQUESTER', 'AGENT', 'SUPERVISOR', 'ADMIN')),
  password_hash  TEXT    NOT NULL,
  is_active      INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at     TEXT    NOT NULL,
  updated_at     TEXT    NOT NULL
);

CREATE TABLE categories (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  code              TEXT    NOT NULL UNIQUE,
  name              TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  description       TEXT,
  default_priority  TEXT    NOT NULL CHECK (default_priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  sla_hours         INTEGER NOT NULL CHECK (sla_hours BETWEEN 1 AND 720),
  is_active         INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at        TEXT    NOT NULL,
  updated_at        TEXT    NOT NULL
);

CREATE TABLE tickets (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_no     TEXT    UNIQUE,                       -- business reference, e.g. HD-000042 (set right after insert)
  title         TEXT    NOT NULL,
  description   TEXT    NOT NULL,
  category_id   INTEGER NOT NULL REFERENCES categories (id),
  priority      TEXT    NOT NULL CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  status        TEXT    NOT NULL CHECK (status IN ('NEW', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'RESOLVED',
                                                   'CLOSED', 'REJECTED', 'REOPENED')),
  requester_id  INTEGER NOT NULL REFERENCES users (id),
  assignee_id   INTEGER REFERENCES users (id),
  due_at        TEXT    NOT NULL,                     -- created_at + category SLA hours
  assigned_at   TEXT,
  resolved_at   TEXT,
  closed_at     TEXT,
  created_at    TEXT    NOT NULL,
  updated_at    TEXT    NOT NULL
);

CREATE INDEX idx_tickets_status ON tickets (status);
CREATE INDEX idx_tickets_assignee_status ON tickets (assignee_id, status);
CREATE INDEX idx_tickets_requester ON tickets (requester_id);
CREATE INDEX idx_tickets_category ON tickets (category_id);

CREATE TABLE ticket_comments (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id   INTEGER NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
  author_id   INTEGER NOT NULL REFERENCES users (id),
  body        TEXT    NOT NULL,
  created_at  TEXT    NOT NULL
);

CREATE INDEX idx_ticket_comments_ticket ON ticket_comments (ticket_id);

CREATE TABLE ticket_attachments (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id      INTEGER NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
  original_name  TEXT    NOT NULL,                    -- display only, never used as a path
  stored_name    TEXT    NOT NULL UNIQUE,             -- random UUID file name inside UPLOAD_DIR
  mime_type      TEXT    NOT NULL,
  size_bytes     INTEGER NOT NULL CHECK (size_bytes >= 0),
  uploaded_by    INTEGER NOT NULL REFERENCES users (id),
  created_at     TEXT    NOT NULL
);

CREATE INDEX idx_ticket_attachments_ticket ON ticket_attachments (ticket_id);

-- Append-only audit trail. Rows are never updated or deleted by the application.
CREATE TABLE audit_events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type  TEXT    NOT NULL CHECK (entity_type IN ('TICKET', 'CATEGORY', 'SYSTEM_PARAMETER')),
  entity_id    TEXT    NOT NULL,                      -- TEXT so it can hold numeric ids and parameter keys
  action       TEXT    NOT NULL,
  from_status  TEXT,
  to_status    TEXT,
  actor_id     INTEGER REFERENCES users (id),         -- NULL = system (e.g. auto-assignment)
  remarks      TEXT,
  created_at   TEXT    NOT NULL
);

CREATE INDEX idx_audit_events_entity ON audit_events (entity_type, entity_id);
CREATE INDEX idx_audit_events_created ON audit_events (created_at);

CREATE TABLE system_parameters (
  key          TEXT PRIMARY KEY,
  value        TEXT NOT NULL,
  value_type   TEXT NOT NULL CHECK (value_type IN ('BOOLEAN', 'INTEGER', 'STRING')),
  description  TEXT NOT NULL,
  updated_by   INTEGER REFERENCES users (id),
  updated_at   TEXT NOT NULL
);
