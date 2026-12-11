---
name: poc-sdlc-review
description: Use when the user asks for code review, security review, SAST, DAST, secret scan, dependency scan, or a spec-document check on an existing project ("review kode", "security review", "SAST", "DAST", "cek celah keamanan", "SQL injection", "IDOR").
---

# Code review, security review, SAST and DAST

## 1. Scope
Ask once for: path or repo, language, and the customer's standard if there is one. No standard means use generally
accepted practice and say so.

## 2. SAST and scans (real tools first)
- Use the scanner MCP tools: `icsc_scan_code`, `icsc_scan_packages`, `icsc_scan_secrets` (find them with `bob_tool_search`).
- Follow `.bob/rules` / global scanner rule: return the summary only; do not open scan output files.
- If a tool is unavailable, say "not run". Do not substitute a manual claim of "no findings".

## 3. DAST
Only if the app can be started here. Start it, then probe with the Playwright or chrome-devtools MCP
(auth bypass, IDOR by changing ids, input fields, error pages, response headers).
If no DAST tool or running app exists, write "DAST: not run" and why. Do not invent results.

## 4. Manual review checklist
SQL/command injection, XSS, CSRF, SSRF, IDOR, broken access control and role checks on the server, secrets in code,
logging of PIN or account data, CSV formula injection, error messages that leak internals, missing input validation.
For IBM i code (RPGLE, CLLE): object authority, adopted authority, `QCMDEXC` with user input, dynamic SQL built from input.
Mark each finding with file and line.

## 5. Output
Table: id (RF-nnn) | severity | location | evidence | fix | status (Open/Fixed/Accepted).
Separate "found by tool", "found by reading", "not checked". Fix only if the user asked; otherwise list.

## 6. Done checklist
Tool results quoted, DAST status stated, every finding has a location, nothing marked fixed without a re-scan.
