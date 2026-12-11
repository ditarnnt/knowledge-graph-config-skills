---
name: poc-debug-troubleshoot
description: Use when the user pastes an error, log, dump, job log or slow query and wants the cause: compile or runtime errors, CPF/RNF messages, SQLCODE/SQLSTATE, Go panics, Next.js hydration or build errors, deadlocks, memory leaks, slow SQL, container or batch job problems ("error", "CPF", "SQLCODE", "panic", "deadlock", "lambat", "job log", "production issue").
---

# Debugging and troubleshooting

## 1. Collect (do not guess)
Ask once for whatever is missing: exact message text, the source around it, version, how to reproduce, what changed recently.
Read the code at the reported file and line before proposing a cause.

## 2. Diagnose
State: symptom -> most likely cause -> evidence (line, log line, message id) -> how to confirm -> fix.
Give at most three ranked hypotheses. If evidence is insufficient say what to collect next.

## 3. By area
- IBM i: CPF/RNF/MCH message meaning from the message description the user pastes; job log order; file locks and commitment control; SQLCODE/SQLSTATE; embedded SQL access path.
- Go: panic stack, nil dereference, goroutine leak or race (`go test -race`), context cancellation, connection pool limits.
- Next.js: hydration mismatch (server vs client output), build errors, bundle size.
- PostgreSQL / DB2: `EXPLAIN ANALYZE`, missing index, lock waits, deadlock order of statements.
- Containers and jobs: container logs, restart reasons, queue backlog, cron overlap.
- Production: correlate by request id across logs and traces (Instana MCP is available if the user has an environment).

## 4. Fix
Smallest change that removes the cause. Add a regression test or a reproduction script. Run it and report real output.

## 5. Done checklist
Cause tied to evidence, confirmation step, fix, regression check, remaining unknowns.
