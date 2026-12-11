# Data model — HelpDesk Lite

Source of truth: [`database/migrations/001_init.sql`](../database/migrations/001_init.sql) (applied by
`backend/src/db/migrate.ts`, recorded in `schema_migrations`). Seed data (synthetic only):
[`database/seed/seed-data.json`](../database/seed/seed-data.json).

Conventions used by the schema:

* `snake_case` table and column names; plural table names; `id INTEGER PRIMARY KEY AUTOINCREMENT` surrogate keys.
* Timestamps are ISO-8601 UTC `TEXT`, set by the **application clock** (injectable `Clock`) — never by DB defaults,
  so tests can control time and the SQL stays portable.
* Enumerations are guarded with `CHECK (... IN (...))` and mirrored by TypeScript `as const` arrays.
* Booleans are `INTEGER` 0/1 with a `CHECK`.
* Foreign keys are enforced (`PRAGMA foreign_keys = ON` in `db/connection.ts`); child rows of a ticket cascade on delete.
* Business reference numbers (`ticket_no` = `HD-000042`) are separate from technical ids.
* `audit_events` is append-only.

## 1. ERD

```mermaid
erDiagram
    users ||--o{ tickets : "raises (requester_id)"
    users ||--o{ tickets : "works on (assignee_id)"
    categories ||--o{ tickets : "classifies"
    tickets ||--o{ ticket_comments : "has"
    tickets ||--o{ ticket_attachments : "has"
    users ||--o{ ticket_comments : "writes"
    users ||--o{ ticket_attachments : "uploads"
    users |o--o{ audit_events : "acts (actor_id, NULL = system)"
    users |o--o{ system_parameters : "last updated by"

    users {
        INTEGER id PK
        TEXT email UK
        TEXT full_name
        TEXT role "REQUESTER|AGENT|SUPERVISOR|ADMIN"
        TEXT password_hash "bcrypt"
        INTEGER is_active "0/1"
        TEXT created_at
        TEXT updated_at
    }
    categories {
        INTEGER id PK
        TEXT code UK "immutable"
        TEXT name UK "NOCASE"
        TEXT description
        TEXT default_priority
        INTEGER sla_hours "1-720"
        INTEGER is_active
        TEXT created_at
        TEXT updated_at
    }
    tickets {
        INTEGER id PK
        TEXT ticket_no UK "HD-######"
        TEXT title
        TEXT description
        INTEGER category_id FK
        TEXT priority
        TEXT status
        INTEGER requester_id FK
        INTEGER assignee_id FK "nullable"
        TEXT due_at "created_at + SLA"
        TEXT assigned_at
        TEXT resolved_at
        TEXT closed_at
        TEXT created_at
        TEXT updated_at
    }
    ticket_comments {
        INTEGER id PK
        INTEGER ticket_id FK
        INTEGER author_id FK
        TEXT body
        TEXT created_at
    }
    ticket_attachments {
        INTEGER id PK
        INTEGER ticket_id FK
        TEXT original_name
        TEXT stored_name UK "random UUID file name"
        TEXT mime_type
        INTEGER size_bytes
        INTEGER uploaded_by FK
        TEXT created_at
    }
    audit_events {
        INTEGER id PK
        TEXT entity_type "TICKET|CATEGORY|SYSTEM_PARAMETER"
        TEXT entity_id
        TEXT action
        TEXT from_status
        TEXT to_status
        INTEGER actor_id FK "nullable"
        TEXT remarks
        TEXT created_at
    }
    system_parameters {
        TEXT key PK
        TEXT value
        TEXT value_type "BOOLEAN|INTEGER|STRING"
        TEXT description
        INTEGER updated_by FK
        TEXT updated_at
    }
```

## 2. Tables

### `users`
| Column | Type | Null | Constraint / notes |
|--------|------|------|--------------------|
| id | INTEGER | no | PK, autoincrement |
| email | TEXT | no | UNIQUE, stored lower-case |
| full_name | TEXT | no | |
| role | TEXT | no | CHECK in `REQUESTER`, `AGENT`, `SUPERVISOR`, `ADMIN` |
| password_hash | TEXT | no | bcrypt; never selected by `UsersRepository` public queries |
| is_active | INTEGER | no | default 1, CHECK 0/1 |
| created_at, updated_at | TEXT | no | ISO-8601 UTC |

### `categories`
| Column | Type | Null | Constraint / notes |
|--------|------|------|--------------------|
| id | INTEGER | no | PK |
| code | TEXT | no | UNIQUE; immutable after create (API rejects changes) |
| name | TEXT | no | UNIQUE `COLLATE NOCASE` |
| description | TEXT | yes | ≤ 200 chars (API) |
| default_priority | TEXT | no | CHECK `LOW`/`MEDIUM`/`HIGH`/`CRITICAL` |
| sla_hours | INTEGER | no | CHECK 1–720 |
| is_active | INTEGER | no | default 1 |
| created_at, updated_at | TEXT | no | |

### `tickets`
| Column | Type | Null | Constraint / notes |
|--------|------|------|--------------------|
| id | INTEGER | no | PK |
| ticket_no | TEXT | yes* | UNIQUE; set to `HD-` + 6-digit id in the same transaction as the insert |
| title | TEXT | no | 5–120 chars (API) |
| description | TEXT | no | 10–2000 chars (API) |
| category_id | INTEGER | no | FK → categories.id |
| priority | TEXT | no | CHECK `LOW`/`MEDIUM`/`HIGH`/`CRITICAL` |
| status | TEXT | no | CHECK `NEW`,`ASSIGNED`,`IN_PROGRESS`,`ON_HOLD`,`RESOLVED`,`CLOSED`,`REJECTED`,`REOPENED` |
| requester_id | INTEGER | no | FK → users.id |
| assignee_id | INTEGER | yes | FK → users.id (an AGENT) |
| due_at | TEXT | no | `created_at + category.sla_hours` |
| assigned_at | TEXT | yes | last (re)assignment time — used for round-robin tie-breaks |
| resolved_at | TEXT | yes | set on → RESOLVED |
| closed_at | TEXT | yes | set on → CLOSED / REJECTED |
| created_at, updated_at | TEXT | no | |

Indexes: `idx_tickets_status`, `idx_tickets_assignee_status (assignee_id, status)`, `idx_tickets_requester`, `idx_tickets_category`.
\* `ticket_no` is NULL only between the INSERT and the UPDATE inside one transaction.

### `ticket_comments`
| Column | Type | Null | Notes |
|--------|------|------|-------|
| id | INTEGER | no | PK |
| ticket_id | INTEGER | no | FK → tickets.id ON DELETE CASCADE |
| author_id | INTEGER | no | FK → users.id |
| body | TEXT | no | 1–2000 chars (API) |
| created_at | TEXT | no | |

Index: `idx_ticket_comments_ticket`.

### `ticket_attachments`
| Column | Type | Null | Notes |
|--------|------|------|-------|
| id | INTEGER | no | PK |
| ticket_id | INTEGER | no | FK → tickets.id ON DELETE CASCADE |
| original_name | TEXT | no | display only — never used to build a path |
| stored_name | TEXT | no | UNIQUE; `<uuid>.<ext>` inside `UPLOAD_DIR` |
| mime_type | TEXT | no | |
| size_bytes | INTEGER | no | CHECK ≥ 0 |
| uploaded_by | INTEGER | no | FK → users.id |
| created_at | TEXT | no | |

Index: `idx_ticket_attachments_ticket`. File bytes live on disk in `UPLOAD_DIR`, not in the database.

### `audit_events` (append-only)
| Column | Type | Null | Notes |
|--------|------|------|-------|
| id | INTEGER | no | PK |
| entity_type | TEXT | no | CHECK `TICKET`, `CATEGORY`, `SYSTEM_PARAMETER` |
| entity_id | TEXT | no | TEXT so it can hold numeric ids and parameter keys |
| action | TEXT | no | `CREATED`, `UPDATED`, `DELETED`, `STATUS_CHANGED`, `ASSIGNED`, `AUTO_ASSIGNED`, `REASSIGNED`, `COMMENT_ADDED`, `ATTACHMENT_ADDED` |
| from_status | TEXT | yes | status before (status changes / assignments) |
| to_status | TEXT | yes | status after |
| actor_id | INTEGER | yes | FK → users.id; NULL = system (auto-assignment) |
| remarks | TEXT | yes | user remarks or a system description (no free-text copies of comments/files) |
| created_at | TEXT | no | |

Indexes: `idx_audit_events_entity (entity_type, entity_id)`, `idx_audit_events_created`.

What is audited:

| Event | entity_type | action |
|-------|-------------|--------|
| Ticket created | TICKET | CREATED (to_status NEW) |
| Ticket status change (incl. reject, close, reopen) | TICKET | STATUS_CHANGED (from/to + remarks) |
| Supervisor assigns NEW / agent claims via get-next | TICKET | ASSIGNED |
| Auto-assignment on create | TICKET | AUTO_ASSIGNED (actor NULL) |
| Supervisor reassigns | TICKET | REASSIGNED |
| Comment added | TICKET | COMMENT_ADDED |
| Attachment uploaded | TICKET | ATTACHMENT_ADDED |
| Category created / updated / deleted | CATEGORY | CREATED / UPDATED / DELETED |
| System parameter changed | SYSTEM_PARAMETER | UPDATED (remarks `KEY: old -> new`) |

### `system_parameters`
| Column | Type | Null | Notes |
|--------|------|------|-------|
| key | TEXT | no | PK, UPPER_SNAKE_CASE |
| value | TEXT | no | canonical string; typed by `value_type` |
| value_type | TEXT | no | CHECK `BOOLEAN`, `INTEGER`, `STRING` |
| description | TEXT | no | |
| updated_by | INTEGER | yes | FK → users.id; NULL = seeded |
| updated_at | TEXT | no | |

Seeded parameters (definitions, bounds and defaults in `backend/src/modules/parameters/parameters.service.ts`):

| Key | Type | Default | Bounds | Used by |
|-----|------|---------|--------|---------|
| `AUTO_ASSIGN_ENABLED` | BOOLEAN | `false` | – | `TicketsService.create` |
| `MAX_OPEN_TICKETS_PER_AGENT` | INTEGER | `5` | 1–50 | `TicketsService.pullNext`, auto-assign |
| `REOPEN_WINDOW_DAYS` | INTEGER | `7` | 1–90 | `TicketsService.transition` (→ REOPENED) |

### `schema_migrations`
Created by `db/migrate.ts`: `version TEXT PRIMARY KEY` (file name), `applied_at TEXT`.

## 3. Porting to PostgreSQL

| SQLite | PostgreSQL |
|--------|------------|
| `INTEGER PRIMARY KEY AUTOINCREMENT` | `BIGINT GENERATED ALWAYS AS IDENTITY` |
| ISO `TEXT` timestamps | `TIMESTAMPTZ` |
| `INTEGER` 0/1 booleans | `BOOLEAN` |
| `COLLATE NOCASE` unique name | unique index on `lower(name)` |
| `:name` named parameters (`node:sqlite`) | `$1…$n` positional parameters (`pg`) |
| `BEGIN IMMEDIATE` runner | `BEGIN … COMMIT` on a pooled client passed to repositories |

Only `backend/src/db/connection.ts` and the `*.repository.ts` files would change.
