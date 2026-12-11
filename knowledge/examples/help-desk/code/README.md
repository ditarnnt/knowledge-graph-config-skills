# HelpDesk Lite — Reference Application

> **Purpose.** HelpDesk Lite is a small, runnable **internal IT help-desk ticketing app**. It exists so that
> the AI coding agent **Bob** can study a complete, working codebase and learn the *engineering conventions*
> (layering, validation, error envelope, logging, configuration, auth/role checks, state machine, audit trail,
> pagination, testing style) before it generates a **different** application.
>
> * It is a **pattern / engineering-standard reference only**. Its business domain (IT tickets) is deliberately
>   unrelated to the application Bob will build — Bob should copy the *patterns*, never the domain logic.
> * All data is **synthetic**: fictional role-named users (`Alice Requester`, `Andi Agent`, …) with
>   `@example.com` addresses and made-up tickets. No real people, customers or secrets.
> * The authentication is a **POC mock** (seeded users + HS256 JWT). It is not a production identity solution.

---

## 1. What it does

| Role | Can do |
|------|--------|
| **Requester** | Create a ticket (title, description, category, priority), see *My tickets*, view details, comment, upload attachments, **close** or **reopen** (with remarks) own RESOLVED tickets |
| **Agent** | **Get next ticket** (highest priority, oldest first, respects `MAX_OPEN_TICKETS_PER_AGENT`), *My queue*, move tickets through the workflow, comment, upload |
| **Supervisor** | All tickets with search / filter / sort / pagination, **assign / reassign**, **reject** NEW tickets (remarks required), dashboard (counts by status and category, overdue, workload), **CSV export**, audit log |
| **Admin** | CRUD **categories** (default priority + SLA hours), edit **system parameters** (audited), list users (read-only), read-only view of tickets/dashboard/audit |

Ticket workflow (defined once in `backend/src/modules/tickets/tickets.workflow.ts`):

```mermaid
stateDiagram-v2
    [*] --> NEW
    NEW --> ASSIGNED: supervisor assign / agent get-next / auto-assign
    NEW --> REJECTED: supervisor (remarks)
    ASSIGNED --> IN_PROGRESS: agent
    IN_PROGRESS --> ON_HOLD: agent (remarks)
    ON_HOLD --> IN_PROGRESS: agent
    IN_PROGRESS --> RESOLVED: agent (remarks)
    RESOLVED --> CLOSED: requester / supervisor
    RESOLVED --> REOPENED: requester (remarks, within REOPEN_WINDOW_DAYS)
    REOPENED --> IN_PROGRESS: agent
    CLOSED --> [*]
    REJECTED --> [*]
```

## 2. Technology stack (POC implementation choice)

The stack below is a **choice made for this proof of concept** so the reference runs anywhere with only
Node.js installed. It is **not** a mandated organisational standard; the conventions in
[`docs/conventions.md`](docs/conventions.md) are what matters and they transfer to other stacks.

| Layer | Choice | Why |
|-------|--------|-----|
| Runtime | Node.js ≥ 22.13 (tested on 26.13) | `node:sqlite` is built in from 22.13 — no native add-ons, no DB server |
| Monorepo | npm workspaces (`backend/`, `frontend/`) | one `npm install`, shared scripts |
| API | TypeScript, Express 4 | widely known, minimal magic, easy to read |
| Validation | zod | one schema = runtime validation + TypeScript type |
| Logging | pino (structured JSON) | machine-readable logs with request ids |
| Auth (mock) | jsonwebtoken (HS256) + bcryptjs | pure JS, no native build |
| Uploads | multer (disk storage) | size/type limits enforced while streaming |
| Persistence | SQLite via `node:sqlite` (`DatabaseSync`) | zero install; **all SQL lives in repository classes** so it can be swapped for PostgreSQL |
| UI | React 18, Vite, TypeScript, React Router 6, plain CSS | no UI framework to learn |
| Tests | Vitest + supertest (API), Vitest + Testing Library + jsdom (UI) | fast, one runner for both workspaces |

## 3. Prerequisites

* **Node.js 22.13 or newer** (`node -v`). Node 26.x was used to verify this package.
* npm 10+ (bundled with Node). Internet access for the first `npm install`.
* Free ports **4000** (API) and **5173** (UI).

## 4. Setup and run (clean environment)

```bash
cd reference-helpdesk-app
npm install                      # installs both workspaces
cp backend/.env.example backend/.env   # optional: defaults work for local development
npm run db:reset                 # deletes local DB + uploads, applies migrations, loads synthetic seed data
npm run dev                      # API on http://localhost:4000/api/v1  +  UI on http://localhost:5173
```

Open <http://localhost:5173> and sign in with a demo account (below). The Vite dev server proxies `/api` to the API.

Other scripts (run from the app root):

| Command | What it does |
|---------|--------------|
| `npm test` | Runs backend (unit + integration) and frontend (component) tests |
| `npm run typecheck` | `tsc --noEmit` in both workspaces (includes tests) |
| `npm run build` | Compiles the API to `backend/dist` and bundles the UI to `frontend/dist` |
| `npm start` | Runs the compiled API (`node backend/dist/server.js`) — run `npm run build` first |
| `npm run db:migrate` | Applies pending migrations only |
| `npm run db:seed` | Migrates and inserts seed data if missing (idempotent) |
| `npm run preview -w frontend` | Serves the built UI on :4173 (also proxies `/api` to :4000) |

## 5. Demo accounts (synthetic)

All accounts share the demo password **`Passw0rd!`** (stored only as a bcrypt hash in `database/seed/seed-data.json`).

| E-mail | Name | Role |
|--------|------|------|
| `alice.requester@example.com` | Alice Requester | REQUESTER |
| `rina.requester@example.com` | Rina Requester | REQUESTER |
| `andi.agent@example.com` | Andi Agent | AGENT |
| `ayu.agent@example.com` | Ayu Agent | AGENT |
| `sari.supervisor@example.com` | Sari Supervisor | SUPERVISOR |
| `adam.admin@example.com` | Adam Admin | ADMIN |

The seed also creates 5 categories, 3 system parameters and 12 demo tickets in every status (their history is
replayed through the real services, so each has a consistent audit trail).

## 6. Configuration

All configuration is read and validated in `backend/src/config/env.ts`; see `backend/.env.example`.

| Variable | Default | Meaning |
|----------|---------|---------|
| `NODE_ENV` | `development` | `development` \| `test` \| `production` |
| `PORT` | `4000` | API port |
| `DB_FILE` | `./data/helpdesk.db` | SQLite file (relative to `backend/`), or `:memory:` |
| `JWT_SECRET` | dev placeholder | HS256 secret, ≥ 16 chars. **Required** (and must not be the placeholder) when `NODE_ENV=production` |
| `JWT_EXPIRES_IN` | `8h` | Token lifetime (`30m`, `8h`, `1d`) |
| `UPLOAD_DIR` | `./data/uploads` | Attachment storage directory |
| `MAX_UPLOAD_MB` | `5` | Max attachment size (MB) |
| `ALLOWED_UPLOAD_TYPES` | `pdf,png,jpg,jpeg` | Allowed extensions (each verified by MIME type and file signature) |
| `LOG_LEVEL` | `info` | pino level (`silent` in tests) |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed browser origin |

Business parameters that admins change at runtime live in the `system_parameters` table:
`AUTO_ASSIGN_ENABLED` (false), `MAX_OPEN_TICKETS_PER_AGENT` (5), `REOPEN_WINDOW_DAYS` (7).

## 7. Folder map

```
reference-helpdesk-app/
├── package.json              # workspaces + root scripts
├── backend/
│   ├── .env.example
│   ├── src/
│   │   ├── app.ts            # createApp(deps) - Express factory, no listen()
│   │   ├── server.ts         # bootstrap: config -> DB -> migrate -> listen
│   │   ├── container.ts      # composition root (repositories -> services -> controllers)
│   │   ├── config/env.ts     # zod-validated configuration
│   │   ├── common/           # errors, http envelope helpers, logger, csv, fileTypes, middleware/
│   │   ├── db/               # connection, migrate, seed, cli (db:migrate|seed|reset)
│   │   └── modules/<module>/ # <m>.routes|controller|service|repository|schema|types.ts (+ tickets.workflow.ts)
│   └── tests/
│       ├── unit/             # [UT-HD-###]
│       ├── integration/      # [IT-HD-###] supertest against createApp with in-memory DB
│       └── helpers/testApp.ts
├── database/
│   ├── migrations/001_init.sql
│   └── seed/seed-data.json   # synthetic data only
├── frontend/
│   ├── src/
│   │   ├── api/              # client.ts (envelope unwrap, ApiError), types.ts
│   │   ├── auth/             # AuthContext, ProtectedRoute, roles
│   │   ├── components/       # Table, Pagination, StatusBadge, FormField, Toast, Alert, Layout, PageHeader
│   │   ├── features/         # tickets/, admin/, dashboard/, audit/ (API calls + feature components)
│   │   ├── pages/            # route-level screens
│   │   ├── hooks/useAsync.ts
│   │   └── App.tsx           # route table with role guards
│   └── tests/components/     # [CT-HD-###]
└── docs/                     # architecture, api, data-model, conventions, traceability, test-report
```

## 8. Documentation

| Document | Content |
|----------|---------|
| [`docs/conventions.md`](docs/conventions.md) | **Start here, Bob.** Every engineering convention with the file that demonstrates it, and how to reuse the patterns in a different domain |
| [`docs/architecture.md`](docs/architecture.md) | Component diagram, request lifecycle, layering rules |
| [`docs/api.md`](docs/api.md) | Every endpoint: method, path, roles, request/response examples |
| [`docs/data-model.md`](docs/data-model.md) | ERD and table definitions |
| [`docs/traceability.md`](docs/traceability.md) | Feature IDs (HD-F01…) → endpoints → source files → test IDs |
| [`docs/test-report.md`](docs/test-report.md) | Observed results of the test suites |

## 9. Troubleshooting

| Symptom | Fix |
|---------|-----|
| `Error: No such built-in module: node:sqlite` / `ERR_UNKNOWN_BUILTIN_MODULE` | Node is older than 22.13. Upgrade Node (`node -v`). |
| `ExperimentalWarning: SQLite is an experimental feature` | Harmless on some Node 22/23 versions. |
| `Invalid configuration: …` on start | A variable in `backend/.env` is invalid; the message names it. Compare with `.env.example`. |
| `EADDRINUSE :4000` or `:5173` | Another process uses the port. Stop it or change `PORT` (API) / `server.port` in `frontend/vite.config.ts`. |
| UI shows "Cannot reach the server" | The API is not running. Use `npm run dev` (starts both) or `npm run dev -w backend`. |
| Login fails for demo users | Run `npm run db:reset` to recreate the database and seed data. |
| `database is locked` | Stop other processes using `backend/data/helpdesk.db`, then retry. |
| npm warns that `esbuild` install scripts were not run | Safe to ignore with npm 11 `allowScripts`; esbuild ships prebuilt platform binaries. If Vite/tsx fail to start, run `npm rebuild esbuild`. |

## 10. Out of scope (intentionally)

Real identity provider / SSO, refresh tokens, password reset, user administration, e-mail notifications,
rate limiting, multi-tenant data, file virus scanning, production deployment manifests. These are not needed to
demonstrate the conventions and are listed so they are not mistaken for omissions in the patterns.
