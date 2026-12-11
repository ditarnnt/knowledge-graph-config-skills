# Architecture — HelpDesk Lite (reference application)

HelpDesk Lite is a two-tier web application: a React single-page app talks to a REST API over JSON
(`/api/v1`). The API is a layered Express application backed by SQLite (`node:sqlite`). Uploaded files are
stored on the local disk; their metadata is stored in the database.

## 1. Component diagram

```mermaid
flowchart LR
    subgraph Browser["Browser (React SPA - frontend/)"]
        Pages["pages/*<br/>route screens"]
        Features["features/*<br/>tickets, admin, dashboard, audit"]
        Components["components/*<br/>Table, Pagination, StatusBadge,<br/>FormField, Toast, Alert, Layout"]
        Auth["auth/*<br/>AuthContext, ProtectedRoute, roles"]
        Client["api/client.ts<br/>envelope unwrap + ApiError"]
        Pages --> Features --> Client
        Pages --> Components
        Pages --> Auth --> Client
    end

    subgraph API["REST API (Express - backend/)"]
        MW["common/middleware<br/>requestId -> requestLogger -> json<br/>authenticate -> requireRole -> validate"]
        Routes["modules/*/*.routes.ts"]
        Ctrl["modules/*/*.controller.ts<br/>HTTP only"]
        Svc["modules/*/*.service.ts<br/>business rules, ownership,<br/>transactions, audit"]
        WF["tickets.workflow.ts<br/>transition map"]
        Repo["modules/*/*.repository.ts<br/>SQL only"]
        EH["errorHandler + notFound<br/>error envelope"]
        MW --> Routes --> Ctrl --> Svc --> Repo
        Svc --> WF
        Ctrl -.throws AppError.-> EH
        Svc -.throws AppError.-> EH
    end

    DB[("SQLite file<br/>DB_FILE")]
    Disk[("UPLOAD_DIR<br/>attachment files")]
    Logs[["stdout<br/>pino JSON logs"]]

    Client -- "HTTPS JSON /api/v1<br/>Authorization: Bearer JWT<br/>X-Request-Id" --> MW
    Repo --> DB
    Svc -- "file signature check / unlink" --> Disk
    MW -- "multer (size/type)" --> Disk
    MW --> Logs
```

## 2. Backend modules

| Module | Responsibility | Files |
|--------|----------------|-------|
| `auth` | Mock login (bcrypt + HS256 JWT), `GET /auth/me`, token verification used by `authenticate` | routes, controller, service, schema, types (uses `UsersRepository`) |
| `users` | Read-only user directory | routes, controller, service, repository, schema, types |
| `categories` | Category CRUD with uniqueness and in-use rules | routes, controller, service, repository, schema, types |
| `tickets` | Create, list/search/export, detail, workflow transitions, assign, get-next, history | routes, controller, service, repository, schema, types, **workflow** |
| `comments` | Ticket comments (nested under `/tickets/:ticketId`) | routes, controller, service, repository, schema, types |
| `attachments` | Upload / list / download ticket files | routes, controller, service, repository, schema, types |
| `audit` | Append-only audit trail + read API | routes, controller, service, repository, schema, types |
| `parameters` | Runtime business parameters (admin-editable, audited) | routes, controller, service, repository, schema, types |
| `dashboard` | Aggregates for the supervisor dashboard | routes, controller, service, repository, types |

Services depend on other services (never on another module's controller). Dependencies are wired by hand in
`backend/src/container.ts` (constructor injection, no DI framework):

```mermaid
flowchart TD
    TicketsService --> CategoriesService
    TicketsService --> ParametersService
    TicketsService --> AuditService
    TicketsService --> TicketsRepository
    TicketsService --> UsersRepository
    CommentsService --> TicketsService
    AttachmentsService --> TicketsService
    CommentsService --> AuditService
    AttachmentsService --> AuditService
    CategoriesService --> AuditService
    ParametersService --> AuditService
    DashboardService --> DashboardRepository
    DashboardService --> TicketsRepository
    AuthService --> UsersRepository
```

## 3. Request lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant UI as React (api/client.ts)
    participant MW as Middleware chain
    participant R as tickets.routes.ts
    participant C as TicketsController
    participant S as TicketsService
    participant W as tickets.workflow.ts
    participant Rp as TicketsRepository / AuditService
    participant DB as SQLite
    participant EH as errorHandler

    UI->>MW: POST /api/v1/tickets/42/transitions {toStatus, remarks}<br/>Authorization: Bearer JWT
    MW->>MW: helmet, cors, requestId (X-Request-Id), requestLogger, express.json
    MW->>R: authenticate (verify JWT -> req.user)
    R->>R: requireRole('REQUESTER','AGENT','SUPERVISOR')
    R->>R: validate({ params, body }) -> req.validated
    R->>C: asyncHandler(controller.transition)
    C->>S: transition(id, body, currentUser(req))
    S->>DB: BEGIN IMMEDIATE (transaction runner)
    S->>Rp: findById (access + ownership check)
    S->>W: assertTransition(from, to, role) / assertRemarks
    S->>Rp: updateStatus + audit.record(STATUS_CHANGED)
    S->>DB: COMMIT (or ROLLBACK on any error)
    S-->>C: TicketDetail
    C-->>UI: 200 { "data": { ... } } + X-Request-Id
    Note over S,EH: Any AppError / ZodError / unknown error goes to errorHandler
    EH-->>UI: 4xx/5xx { "error": { code, message, details }, "requestId" }
    MW->>MW: on finish: one JSON access-log line (method, path, status, durationMs, userId, requestId)
```

## 4. Layering rules (enforced by convention and review)

| Layer | May | Must not |
|-------|-----|----------|
| **routes** (`*.routes.ts`) | declare path, `requireRole(...)`, `validate(...)`, controller handler | contain logic |
| **controller** (`*.controller.ts`) | read `req.validated`, `currentUser(req)`; call one service method; respond via `ok/created/okPage/noContent` | touch SQL, decide business rules, build error JSON |
| **service** (`*.service.ts`) | business rules, ownership checks, workflow (`assertTransition`), transactions, audit, call repositories and other services | know about `req`/`res`, write SQL |
| **repository** (`*.repository.ts`) | SQL, row ↔ domain mapping, dynamic WHERE from allow-listed fields | contain business rules (status lists, role semantics are passed in as parameters) |
| **workflow** (`tickets.workflow.ts`) | pure transition map and assertions | access the database |

Other rules:

* All writes plus their `audit_events` row happen in **one transaction** (`createTransactionRunner` in `db/connection.ts`).
* All errors are thrown as `AppError` and rendered **only** by `common/middleware/errorHandler.ts`.
* Configuration is read **only** in `config/env.ts`; everything else receives typed config via injection.
* The Express app is built by `createApp(deps)` (no `listen`) so tests run the full stack in-process.

## 5. Frontend structure

* `api/client.ts` is the only place that calls `fetch`; it prefixes `/api/v1`, attaches the token, unwraps
  `{ data, meta }` and throws `ApiError` (`status`, `code`, `details`, `requestId`).
* `auth/AuthContext.tsx` stores the session (sessionStorage) and logs out on any 401.
* `auth/ProtectedRoute.tsx` guards routes by role, mirroring backend `requireRole`.
* `features/<feature>/api.ts` exposes one function per endpoint; components use these, never URLs.
* Server-provided `allowedTransitions` and `permissions` drive which buttons are shown — the UI does not
  re-implement the state machine.

## 6. Deployment view (POC)

```mermaid
flowchart LR
    Dev["Developer machine"] -->|npm run dev| Vite["Vite dev server :5173<br/>proxy /api -> :4000"]
    Vite --> APIp["Node API :4000<br/>tsx watch src/server.ts"]
    APIp --> F1[("backend/data/helpdesk.db")]
    APIp --> F2[("backend/data/uploads/")]
```

For a server deployment: `npm run build`, serve `frontend/dist` from any static host / reverse proxy, run
`node backend/dist/server.js` with a real `JWT_SECRET`, and route `/api` to it. Replacing SQLite with PostgreSQL
means re-implementing `db/connection.ts` and the `*.repository.ts` classes only.
