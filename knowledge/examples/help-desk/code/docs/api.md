# API reference — HelpDesk Lite `/api/v1`

Base URL (local): `http://localhost:4000/api/v1` (the UI calls the same paths through the Vite proxy).
Most examples below were captured from the running application with the synthetic seed data (tokens shortened,
some objects abbreviated with `"..."`); ids, timestamps and request ids will differ on your machine.

## 1. Conventions that apply to every endpoint

| Topic | Rule |
|-------|------|
| Auth | `Authorization: Bearer <JWT>` on every endpoint except `POST /auth/login` and `GET /health`. Missing/invalid/expired → `401 UNAUTHENTICATED`. |
| Roles | Each endpoint lists its allowed roles; others get `403 FORBIDDEN`. Data-level ownership (e.g. "own ticket") is checked in the service and also returns `403`. |
| Request id | Send `X-Request-Id` (8–64 chars `[A-Za-z0-9._-]`) to correlate; otherwise the API generates a UUID. It is echoed in the response header, every log line and every error body. |
| Success envelope | `{ "data": <payload> }`; lists add `"meta": { "page", "pageSize", "total" }`. `204 No Content` has no body. |
| Error envelope | `{ "error": { "code", "message", "details"?: [{ "field", "issue" }] }, "requestId" }` — never a stack trace. |
| Pagination | `page` (default 1, ≥ 1), `pageSize` (default 20, 1–100). |
| Sorting | `sort=<field>` ascending or `sort=-<field>` descending; only listed fields are accepted. |
| Search | `q` = free text (max 100 chars, case-insensitive, `%`/`_` matched literally). |
| Dates | ISO-8601 UTC strings. |
| Exceptions to the envelope | `GET /tickets/export` (CSV file) and `GET /tickets/:ticketId/attachments/:attachmentId/download` (binary). Their **errors** still use the error envelope. |

### Error codes

| Code | HTTP | Typical cause |
|------|------|---------------|
| `VALIDATION_ERROR` | 400 | Body/query/params fail the zod schema; missing required remarks; invalid parameter value; malformed JSON |
| `UNAUTHENTICATED` | 401 | No/invalid/expired token; wrong e-mail or password |
| `FORBIDDEN` | 403 | Role not allowed (`requireRole`) or not the owner/assignee of the ticket |
| `NOT_FOUND` | 404 | Unknown id, unknown parameter key, unknown route |
| `CONFLICT` | 409 | Duplicate category code/name, category in use, agent at capacity, ticket closed, same assignee |
| `INVALID_STATE_TRANSITION` | 409 | Transition not in the workflow map, role not allowed for it, reopen window expired |
| `FILE_TOO_LARGE` | 413 | Upload larger than `MAX_UPLOAD_MB` |
| `UNSUPPORTED_FILE_TYPE` | 415 | Extension / MIME type not in `ALLOWED_UPLOAD_TYPES`, or file signature does not match |
| `INTERNAL_ERROR` | 500 | Unexpected error (details only in server logs) |

Error example (`POST /tickets` with an invalid body):

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      { "field": "title", "issue": "Must be at least 5 characters" },
      { "field": "description", "issue": "Must be at least 10 characters" },
      { "field": "categoryId", "issue": "Required" }
    ]
  },
  "requestId": "7d0c2a52-3a52-4a4e-9a51-0d1c1c4b3f10"
}
```

Workflow error example (`POST /tickets/2/transitions` `{ "toStatus": "RESOLVED" }` on an ASSIGNED ticket):

```json
{
  "error": {
    "code": "INVALID_STATE_TRANSITION",
    "message": "Transition ASSIGNED -> RESOLVED is not allowed",
    "details": [{ "field": "toStatus", "issue": "Allowed from ASSIGNED: IN_PROGRESS" }]
  },
  "requestId": "5b0e6f0e-0c39-4bb1-8b47-1b8a8a1f0d55"
}
```

## 2. Endpoint summary

| # | Method | Path | Roles | Success |
|---|--------|------|-------|---------|
| 1 | GET | `/health` | public | 200 |
| 2 | POST | `/auth/login` | public | 200 |
| 3 | GET | `/auth/me` | any authenticated | 200 |
| 4 | GET | `/users` | SUPERVISOR, ADMIN | 200 list |
| 5 | GET | `/categories` | any authenticated | 200 |
| 6 | GET | `/categories/:id` | any authenticated | 200 |
| 7 | POST | `/categories` | ADMIN | 201 |
| 8 | PATCH | `/categories/:id` | ADMIN | 200 |
| 9 | DELETE | `/categories/:id` | ADMIN | 204 |
| 10 | GET | `/tickets` | any authenticated (scoped by role) | 200 list |
| 11 | GET | `/tickets/export` | SUPERVISOR, ADMIN | 200 `text/csv` |
| 12 | POST | `/tickets` | REQUESTER | 201 |
| 13 | GET | `/tickets/:id` | any authenticated with access | 200 |
| 14 | POST | `/tickets/:id/transitions` | REQUESTER, AGENT, SUPERVISOR (+ workflow rules) | 200 |
| 15 | POST | `/tickets/:id/assign` | SUPERVISOR | 200 |
| 16 | POST | `/tickets/next` | AGENT | 200 |
| 17 | GET | `/tickets/:id/history` | any authenticated with access | 200 |
| 18 | GET | `/tickets/:ticketId/comments` | any authenticated with access | 200 |
| 19 | POST | `/tickets/:ticketId/comments` | REQUESTER, AGENT, SUPERVISOR with access | 201 |
| 20 | GET | `/tickets/:ticketId/attachments` | any authenticated with access | 200 |
| 21 | POST | `/tickets/:ticketId/attachments` | REQUESTER, AGENT, SUPERVISOR with access | 201 |
| 22 | GET | `/tickets/:ticketId/attachments/:attachmentId/download` | any authenticated with access | 200 binary |
| 23 | GET | `/dashboard/summary` | SUPERVISOR, ADMIN | 200 |
| 24 | GET | `/audit-events` | SUPERVISOR, ADMIN | 200 list |
| 25 | GET | `/system-parameters` | SUPERVISOR, ADMIN | 200 |
| 26 | PUT | `/system-parameters/:key` | ADMIN | 200 |

**Ticket visibility ("with access")**: REQUESTER → tickets they raised; AGENT → tickets assigned to them;
SUPERVISOR and ADMIN → all tickets. ADMIN is read-only on tickets (cannot comment, upload or transition).

---

## 3. Platform

### GET `/health`
Public liveness check (also runs `SELECT 1`).
```json
{ "data": { "status": "ok", "time": "2026-11-06T06:41:10.952Z" } }
```

## 4. Auth

### POST `/auth/login` — public
Request:
```json
{ "email": "alice.requester@example.com", "password": "<demo password from README>" }
```
Response `200`:
```json
{
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "tokenType": "Bearer",
    "expiresIn": "8h",
    "user": { "id": 1, "name": "Alice Requester", "role": "REQUESTER" }
  }
}
```
JWT claims: `sub` (user id as string), `role`, `name`, `iat`, `exp`; algorithm HS256.
Errors: `400 VALIDATION_ERROR` (`email` must be an e-mail, `password` required); `401 UNAUTHENTICATED`
`"Invalid email or password"` (same message for unknown e-mail, wrong password, inactive user).

### GET `/auth/me` — any authenticated
```json
{
  "data": { "id": 5, "email": "sari.supervisor@example.com", "fullName": "Sari Supervisor", "role": "SUPERVISOR", "isActive": true, "createdAt": "2026-11-06T06:44:35.562Z" }
}
```

## 5. Users

### GET `/users` — SUPERVISOR, ADMIN
Query: `page`, `pageSize`, `sort` (`fullName` default, `email`, `role`, `createdAt`), `q`, `role`, `isActive` (`true|false`).
```json
{
  "data": [
    { "id": 3, "email": "andi.agent@example.com", "fullName": "Andi Agent", "role": "AGENT", "isActive": true, "createdAt": "2026-11-06T06:44:35.562Z" },
    { "id": 4, "email": "ayu.agent@example.com", "fullName": "Ayu Agent", "role": "AGENT", "isActive": true, "createdAt": "2026-11-06T06:44:35.562Z" }
  ],
  "meta": { "page": 1, "pageSize": 20, "total": 2 }
}
```
Password hashes are never returned.

## 6. Categories

### GET `/categories` — any authenticated
Query: `includeInactive=true|false` (honoured for ADMIN only). Sorted by name.
```json
{
  "data": [
    { "id": 4, "code": "ACCESS", "name": "Accounts & Access", "description": "Passwords, permissions and shared resources", "defaultPriority": "HIGH", "slaHours": 4, "isActive": true, "createdAt": "2026-11-06T06:44:35.562Z", "updatedAt": "2026-11-06T06:44:35.562Z" }
  ]
}
```

### GET `/categories/:id` — any authenticated → `200 { "data": Category }`, `404` if unknown.

### POST `/categories` — ADMIN
| Field | Rule |
|-------|------|
| `code` | required, upper-cased, `^[A-Z][A-Z0-9_]{1,29}$`, unique, immutable |
| `name` | required, 3–60 chars, unique (case-insensitive) |
| `description` | optional, ≤ 200 chars |
| `defaultPriority` | `LOW` \| `MEDIUM` \| `HIGH` \| `CRITICAL` |
| `slaHours` | integer 1–720 |

```json
{ "code": "MOBILE", "name": "Mobile Devices", "defaultPriority": "MEDIUM", "slaHours": 12 }
```
`201` → `{ "data": Category }`. Duplicate → `409 CONFLICT` with `details: [{ "field": "code", "issue": "Must be unique" }]`. Audited (`CATEGORY / CREATED`).

### PATCH `/categories/:id` — ADMIN
Partial update of `name`, `description`, `defaultPriority`, `slaHours`, `isActive`; unknown keys (e.g. `code`) → `400`. Audited (`UPDATED`).

### DELETE `/categories/:id` — ADMIN
`204`. If tickets reference it → `409 CONFLICT` `"Category is used by N ticket(s); deactivate it instead"`. Audited (`DELETED`).

## 7. Tickets

`Ticket` object (list items) and `TicketDetail` (single ticket = Ticket + `allowedTransitions` + `permissions`):

```json
{
  "id": 13,
  "ticketNo": "HD-000013",
  "title": "Laptop will not boot",
  "description": "Black screen after the logo appears.",
  "categoryId": 1,
  "categoryName": "Hardware",
  "priority": "HIGH",
  "status": "NEW",
  "requesterId": 1,
  "requesterName": "Alice Requester",
  "assigneeId": null,
  "assigneeName": null,
  "dueAt": "2026-11-07T06:44:37.108Z",
  "assignedAt": null,
  "resolvedAt": null,
  "closedAt": null,
  "createdAt": "2026-11-06T06:44:37.108Z",
  "updatedAt": "2026-11-06T06:44:37.108Z",
  "isOverdue": false,
  "allowedTransitions": [],
  "permissions": { "canAssign": false, "canComment": true, "canUpload": true }
}
```

`allowedTransitions` lists what the **current user** may do now (e.g. agent on a REOPENED ticket:
`[{ "to": "IN_PROGRESS", "requiresRemarks": false }]`). Assignment is not listed; it has its own endpoint.

### GET `/tickets` — any authenticated (scoped)
Query parameters:

| Param | Example | Notes |
|-------|---------|-------|
| `page`, `pageSize` | `1`, `20` | max 100 |
| `sort` | `-createdAt` (default) | `createdAt`, `updatedAt`, `dueAt`, `priority`, `status`, `ticketNo`, `title` |
| `q` | `vpn` | title, description, ticket number |
| `status` | `NEW,ASSIGNED` | comma-separated statuses |
| `priority` | `HIGH,CRITICAL` | comma-separated |
| `categoryId`, `assigneeId`, `requesterId` | `3` | |
| `unassigned` | `true` | |
| `overdue` | `true` | active tickets past `dueAt` |

Scoping: REQUESTER always gets `requesterId = self`; AGENT always gets `assigneeId = self`.
```json
{
  "data": [
    { "id": 12, "ticketNo": "HD-000012", "title": "Spreadsheet macro error after update", "status": "NEW", "priority": "CRITICAL", "categoryName": "Software & Applications", "requesterName": "Alice Requester", "assigneeName": null, "dueAt": "2026-11-08T03:44:35.562Z", "isOverdue": false, "...": "other Ticket fields" }
  ],
  "meta": { "page": 1, "pageSize": 1, "total": 13 }
}
```

### GET `/tickets/export` — SUPERVISOR, ADMIN
Same filters/sort as the list (no paging; max 5 000 rows, otherwise `400`). Response `200`,
`Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="tickets-YYYY-MM-DD.csv"`:
```
Ticket No,Title,Status,Priority,Category,Requester,Assignee,Created At,Due At,Resolved At,Closed At,Overdue
HD-000013,Smoke test laptop issue,ASSIGNED,CRITICAL,Hardware,Alice Requester,Ayu Agent,2026-11-06T06:41:42.753Z,2026-11-07T06:41:42.753Z,,,NO
```
Cells beginning with `= + - @` are prefixed with `'` (spreadsheet formula-injection protection).

### POST `/tickets` — REQUESTER
| Field | Rule |
|-------|------|
| `title` | required, trimmed, 5–120 chars |
| `description` | required, trimmed, 10–2000 chars |
| `categoryId` | required, active category |
| `priority` | optional `LOW`/`MEDIUM`/`HIGH`/`CRITICAL`; defaults to the category `defaultPriority` |

```json
{ "title": "Laptop will not boot", "description": "Black screen after the logo appears.", "categoryId": 1, "priority": "HIGH" }
```
`201` → `TicketDetail` with `status: "NEW"`, `ticketNo` `HD-######`, `dueAt = createdAt + category.slaHours`.
If `AUTO_ASSIGN_ENABLED=true` the ticket is returned `ASSIGNED` to the agent with the fewest open tickets.
Audited: `CREATED` (+ `AUTO_ASSIGNED`, actor = system). Unknown/inactive category → `400` on `categoryId`.

### GET `/tickets/:id`
`200 { "data": TicketDetail }`; `403` without access; `404` unknown.

### POST `/tickets/:id/transitions` — REQUESTER, AGENT, SUPERVISOR
```json
{ "toStatus": "ON_HOLD", "remarks": "Waiting for the network team to renew the gateway certificate." }
```
`toStatus` ∈ `IN_PROGRESS`, `ON_HOLD`, `RESOLVED`, `CLOSED`, `REJECTED`, `REOPENED`; `remarks` ≤ 500 chars.

| From | To | Roles | Remarks |
|------|----|-------|---------|
| NEW | REJECTED | SUPERVISOR | required |
| ASSIGNED | IN_PROGRESS | AGENT (assignee) | – |
| IN_PROGRESS | ON_HOLD | AGENT (assignee) | required |
| IN_PROGRESS | RESOLVED | AGENT (assignee) | required |
| ON_HOLD | IN_PROGRESS | AGENT (assignee) | – |
| RESOLVED | CLOSED | REQUESTER (owner), SUPERVISOR | – |
| RESOLVED | REOPENED | REQUESTER (owner), within `REOPEN_WINDOW_DAYS` | required |
| REOPENED | IN_PROGRESS | AGENT (assignee) | – |

`200` → updated `TicketDetail`. Errors: `400` remarks missing (`details: [{ "field": "remarks", "issue": "Required" }]`),
`403` not owner/assignee, `409 INVALID_STATE_TRANSITION` otherwise. Audited: `STATUS_CHANGED` with from/to/remarks.

### POST `/tickets/:id/assign` — SUPERVISOR
```json
{ "assigneeId": 4, "remarks": "Andi is on leave" }
```
NEW → ASSIGNED (audit `ASSIGNED`); ASSIGNED / IN_PROGRESS / ON_HOLD / REOPENED → new assignee, status kept
(audit `REASSIGNED`). Errors: `400` assignee not an active agent, `409 CONFLICT` same assignee,
`409 INVALID_STATE_TRANSITION` for RESOLVED/CLOSED/REJECTED.

### POST `/tickets/next` — AGENT
No body. Returns the agent's next work item:
1. a ticket already assigned to the agent and waiting to be started (ASSIGNED / REOPENED), highest priority then oldest — `claimed: false`;
2. otherwise claims the highest-priority, oldest unassigned NEW ticket (NEW → ASSIGNED, audit `ASSIGNED`) — `claimed: true`;
3. otherwise `{ "ticket": null, "claimed": false }`.

```json
{ "data": { "claimed": true, "ticket": { "id": 12, "ticketNo": "HD-000012", "status": "ASSIGNED", "assigneeName": "Andi Agent", "...": "TicketDetail" } } }
```
If the agent already holds `MAX_OPEN_TICKETS_PER_AGENT` open tickets → `409 CONFLICT`
`"You already have 5 open tickets (limit 5)"`, `details: [{ "field": "MAX_OPEN_TICKETS_PER_AGENT", "issue": "Limit reached" }]`.

### GET `/tickets/:id/history`
Audit events of the ticket, oldest first:
```json
{
  "data": [
    { "id": 19, "entityType": "TICKET", "entityId": "6", "action": "CREATED", "fromStatus": null, "toStatus": "NEW", "actorId": 1, "actorName": "Alice Requester", "remarks": null, "createdAt": "2026-11-05T00:44:35.562Z" },
    { "id": 20, "entityType": "TICKET", "entityId": "6", "action": "ASSIGNED", "fromStatus": "NEW", "toStatus": "ASSIGNED", "actorId": 5, "actorName": "Sari Supervisor", "remarks": "Assigned to Andi Agent", "createdAt": "2026-11-05T01:44:35.562Z" }
  ]
}
```

## 8. Comments

### GET `/tickets/:ticketId/comments`
```json
{ "data": [ { "id": 1, "ticketId": 1, "authorId": 3, "authorName": "Andi Agent", "authorRole": "AGENT", "body": "Battery health report shows 41% capacity. Ordering a replacement.", "createdAt": "2026-11-01T09:44:35.562Z" } ] }
```

### POST `/tickets/:ticketId/comments` — REQUESTER, AGENT, SUPERVISOR (with access)
```json
{ "body": "It happens after lunch every day." }
```
`201 { "data": Comment }`. `body` 1–2000 chars. CLOSED/REJECTED ticket → `409 CONFLICT`. Audited `COMMENT_ADDED` (content not copied into the audit trail).

## 9. Attachments

### POST `/tickets/:ticketId/attachments` — REQUESTER, AGENT, SUPERVISOR (with access)
`multipart/form-data` with one field `file`.
```bash
curl -X POST http://localhost:4000/api/v1/tickets/13/attachments \
  -H "Authorization: Bearer $TOKEN" -F "file=@error-report.pdf;type=application/pdf"
```
`201`:
```json
{ "data": { "id": 1, "ticketId": 13, "originalName": "error-report.pdf", "mimeType": "application/pdf", "sizeBytes": 21, "uploadedBy": 1, "uploadedByName": "Alice Requester", "createdAt": "2026-11-06T06:41:43.120Z" } }
```
Checks in order: role (`403`) → extension + declared MIME type not in `ALLOWED_UPLOAD_TYPES` (`415 UNSUPPORTED_FILE_TYPE`)
→ size above `MAX_UPLOAD_MB` (`413 FILE_TOO_LARGE`) → ticket access (`403`) → closed ticket (`409`) → content signature
mismatch (`415`) → stored. A rejected file is deleted from disk.
Missing file → `400` `details: [{ "field": "file", "issue": "Required" }]`. Audited `ATTACHMENT_ADDED`.

### GET `/tickets/:ticketId/attachments` → `200 { "data": Attachment[] }` (internal stored file name never exposed).

### GET `/tickets/:ticketId/attachments/:attachmentId/download`
Binary response with `Content-Type` of the file and `Content-Disposition: attachment; filename="<original name>"`.
`404` if the attachment does not belong to the ticket.

## 10. Dashboard

### GET `/dashboard/summary` — SUPERVISOR, ADMIN
```json
{
  "data": {
    "generatedAt": "2026-11-06T06:44:37.353Z",
    "totals": { "all": 13, "active": 10, "overdue": 5, "unassigned": 6 },
    "byStatus": [
      { "status": "NEW", "count": 6 }, { "status": "ASSIGNED", "count": 1 }, { "status": "IN_PROGRESS", "count": 1 },
      { "status": "ON_HOLD", "count": 1 }, { "status": "RESOLVED", "count": 1 }, { "status": "CLOSED", "count": 1 },
      { "status": "REJECTED", "count": 1 }, { "status": "REOPENED", "count": 1 }
    ],
    "byCategory": [ { "categoryId": 4, "categoryName": "Accounts & Access", "total": 3, "open": 2 } ],
    "agentWorkload": [ { "agentId": 3, "agentName": "Andi Agent", "openCount": 2 }, { "agentId": 4, "agentName": "Ayu Agent", "openCount": 2 } ]
  }
}
```
`byStatus` always contains every status (zero-filled) in workflow order. `open` in `byCategory` = active statuses.

## 11. Audit events (read-only)

### GET `/audit-events` — SUPERVISOR, ADMIN
Query: `page`, `pageSize`, `sort` (`-createdAt` default / `createdAt`), `entityType` (`TICKET`, `CATEGORY`, `SYSTEM_PARAMETER`),
`entityId`, `action` (`CREATED`, `UPDATED`, `DELETED`, `STATUS_CHANGED`, `ASSIGNED`, `AUTO_ASSIGNED`, `REASSIGNED`,
`COMMENT_ADDED`, `ATTACHMENT_ADDED`), `actorId`.
```json
{
  "data": [ { "id": 33, "entityType": "TICKET", "entityId": "13", "action": "CREATED", "fromStatus": null, "toStatus": "NEW", "actorId": 1, "actorName": "Alice Requester", "remarks": null, "createdAt": "2026-11-06T06:44:37.108Z" } ],
  "meta": { "page": 1, "pageSize": 1, "total": 33 }
}
```
There are no write endpoints; `POST /audit-events` → `404`.

## 12. System parameters

### GET `/system-parameters` — SUPERVISOR, ADMIN
```json
{
  "data": [
    { "key": "AUTO_ASSIGN_ENABLED", "value": "false", "valueType": "BOOLEAN", "description": "Automatically assign new tickets to the agent with the fewest open tickets (round-robin on ties).", "updatedBy": null, "updatedByName": null, "updatedAt": "2026-11-06T06:44:35.562Z" },
    { "key": "MAX_OPEN_TICKETS_PER_AGENT", "value": "5", "valueType": "INTEGER", "...": "..." },
    { "key": "REOPEN_WINDOW_DAYS", "value": "7", "valueType": "INTEGER", "...": "..." }
  ]
}
```

### PUT `/system-parameters/:key` — ADMIN
```json
{ "value": 8 }
```
`value` may be a string, number or boolean; it is validated against the parameter definition
(`BOOLEAN` → `true|false`; `MAX_OPEN_TICKETS_PER_AGENT` 1–50; `REOPEN_WINDOW_DAYS` 1–90).
`200 { "data": SystemParameter }`. Unknown key → `404`; invalid value → `400` (`details: [{ "field": "value", "issue": "Must be a whole number" }]`).
Audited `SYSTEM_PARAMETER / UPDATED` with remarks `"MAX_OPEN_TICKETS_PER_AGENT: 5 -> 8"` (no audit row when the value is unchanged).
