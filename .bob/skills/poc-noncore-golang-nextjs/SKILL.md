---
name: poc-noncore-golang-nextjs
description: Use when the user wants non-core banking code in Golang (REST, gRPC, workers, microservices) or Next.js with TypeScript and Tailwind, plus PostgreSQL schema, migrations and queries ("backend Golang", "Next.js", "gRPC", "PostgreSQL", "GORM", "sqlc", "Prisma", "LOS", "workflow approval").
---

# Non-core development: Golang, Next.js, PostgreSQL

## 1. Inputs
Requirement source (FSD/TSD or user text), the customer's architecture standard if any, and which of Golang, Next.js, DB is in scope.
Reference layouts: the loan app under `knowledge/generated/` (Node/React); there is no Go or Next.js reference in this repo.
So for Go and Next.js the skeleton comes from `poc-skeleton-reproduce` or the user's project. Do not claim a house style that is not in the files.

## 2. Golang
- Layers: handler -> service -> repository, ports as interfaces (Clean/Hexagonal), constructor injection, `context.Context` on every call.
- Errors wrapped with `%w`, mapped to HTTP status in one place. Structured logging, no PII.
- Concurrency: goroutines need a cancel path; guard shared state; run `go test -race`.
- Tests: table-driven with Testify if the project uses it; mocks for repository and external APIs.
- gRPC: `.proto` first, generate stubs, then implement.

## 3. Next.js
- App Router unless the project uses Pages Router. Server vs client components decided per page. Data fetching on the server by default.
- TypeScript strict; API client typed from the contract; Tailwind for styling.
- Tests: Vitest or Jest for logic, Playwright for flows.

## 4. PostgreSQL
Tables, keys, indexes (B-Tree default; GIN only for jsonb/full text with a reason), migrations that can run twice safely, `EXPLAIN ANALYZE` for any query the user marks as slow.

## 5. Verify
Run what the machine has: `go build ./... && go test ./...`, `npm run build && npm test`. If Go or Node is missing say "not run".

## 6. Done checklist
Contract, code, tests with real output, migration, requirement ids in headers, run commands.
