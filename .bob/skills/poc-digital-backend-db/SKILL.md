---
name: poc-digital-backend-db
description: Use when the user wants a mobile back-end plus database structure created from an FSD or TSD ("buat back-end", "create database structure", "from TSD", "API from TSD", "migration and seed").
---

# Digital channel back-end and database from the TSD

## 1. Input
Approved TSD only: API list (API-nnn), entities (ENT-nn), integrations (INT-nn), components (TC-nn).
If the TSD is not approved, stop and say so.

## 2. Database first
- From the ENT rows generate a migration and a seed. Keep types, keys and constraints exactly as in the TSD.
- Reference: `knowledge/generated/loan/code/database/`. Default store is SQLite, PostgreSQL-ready.
- Do not add tables the TSD does not list. Differences become `ASM-nnn`.

## 3. Modules
One folder per module, same pattern as `knowledge/generated/loan/code/backend/src/modules/applications/`:
`routes`, `controller`, `schema`, `types`, `repository`, `*.service`, optional `rules`.
- Scaffold the repetitive files from the API table with a script. Hand-write only service and rule logic.
- Every external system sits behind a port interface (`src/adapters/ports.ts`) with a mock adapter.
- Cite API-nnn and FR in file headers so the graph can link code to requirements.

## 4. Verify
- Typecheck and build exit 0.
- A smoke script calls every API id once and prints `called N/N`. Report real output.
- `python3 tools/kg.py gaps --baseline knowledge/graph/gaps.baseline.json --check` must still pass after rebuilding the graph.

## 5. Done checklist
Every TSD endpoint exists; every ENT has a table; ports have mocks; no secrets in code; `docs/api.md` and `docs/data-model.md` updated.
