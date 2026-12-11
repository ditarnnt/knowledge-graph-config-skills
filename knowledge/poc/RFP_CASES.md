# POC case matrix (RFP -> skill -> test prompt -> evidence)

Skills live in `.bob/skills/` and load on demand. Start each case in a NEW task so context stays small.
Log time per case: `python3 tools/poc_log.py start|end <case> <stage>` (see skill `poc-usage-log`).

Status: `Ready` = skill written, not yet tested. `Gap` = needs something we do not have yet. Nothing is marked Passed until you run it.

## Digital Channel team

| # | RFP item | Skill | Test prompt (copy) | Evidence to keep | Status |
|---|---|---|---|---|---|
| D1 | Front-end mobile from Figma | `poc-digital-frontend` | "Build the front-end for <app> from these Figma exports in <folder>." | screen map table, screenshots at 360 px, build exit 0 | Ready; needs Figma export or a Figma MCP |
| D2 | Front-end mobile without Figma | `poc-digital-frontend` | "Build the front-end for <app> from the approved FSD screens." | same | Ready |
| D3 | Back-end and DB structure from FSD/TSD | `poc-digital-backend-db` | "Create the back-end and database from the approved TSD of <app>." | migration, modules, smoke `called N/N` | Ready |
| D4 | ACE service REST JSON -> ISO 8583 over MQ, posting to core | `poc-middleware-ace-iso8583` | "Design and build the ACE posting service for the core-posting port in the approved TSD of <app>." | JSON contract, field map with ASM list, flow diagram, stand-in test vectors | Gap: no ACE runtime here; deliver design plus stand-in, say "not deployed" |
| D5 | Spec docs, UT, code review (SAST/DAST), security review | `poc-fast-sdlc`, `poc-sdlc-review` | "Review <path>: SAST, DAST if runnable, security review." | scanner summary, DAST status, RF table | Ready; DAST needs a running app or tool |
| D6 | Project skeleton reproduce | `poc-skeleton-reproduce` | "Assess <path> and produce a skeleton that follows it." | convention sheet, assessment, skeleton build result | Ready |

## Core Banking and Supporting Apps team

| # | RFP item | Skill | Test prompt | Evidence | Status |
|---|---|---|---|---|---|
| C1 | RPGLE / SQLRPGLE / DDS development | `poc-core-ibmi-dev` | "Write an RPGLE program for <rule>. Standard: <file>." | design note, source, "not compiled" statement | Gap: no IBM i to compile; need customer standard |
| C2 | Golang backend, Next.js frontend, DB | `poc-noncore-golang-nextjs` | "Create a Go REST service and a Next.js page for <rule>." | go test / npm output | Ready; needs Go and Node installed |
| C3 | Business logic, enhancement | `poc-core-ibmi-dev`, `poc-code-understanding-impact` | "Change <rule> in <program>; keep the interface." | impact list, diff, regression cases | Ready |
| C4 | Legacy and modern code understanding, impact | `poc-code-understanding-impact` | "Explain <program> and what breaks if field X changes." | method stated, declared vs inferred, unknowns | Gap: graph does not index RPGLE/DDS/CLLE |
| C5 | Debugging and troubleshooting | `poc-debug-troubleshoot` | "Find the cause: <paste log or error>." | cause tied to evidence line | Ready |
| C6 | Integration: MQ, ISO 8583, APIs, files, DTO mapping | `poc-middleware-ace-iso8583`, `poc-core-ibmi-dev` | "Map <API payload> to <ISO 8583 / MQ message>." | mapping table, test vectors | Ready |
| C7 | SDLC support: docs, review, unit tests, regression | `poc-fast-sdlc`, `poc-sdlc-review`, `poc-qa-test-design` | "Document and test <path>." | docs, real test output | Ready |
| C8 | Banking business processes (GL, interest, EOD, reconciliation) | `poc-core-ibmi-dev`, `poc-noncore-golang-nextjs` | "Implement <rule> and give worked examples." | worked numeric examples checked by a banker | Ready; business rules must come from the customer |
| C9 | AI-assisted knowledge management | `poc-code-understanding-impact` | "Onboard me to <repo>." | reading-based overview, graph answers | Partial |

## QA team

| # | RFP item | Skill | Test prompt | Evidence | Status |
|---|---|---|---|---|---|
| Q1 | Test design from requirements | `poc-qa-test-design` | "Create test cases for <FSD>." | cases with TSnn-TCnnn, coverage gaps | Ready |
| Q2 | Automation scripts | `poc-qa-test-design` | "Write Playwright scripts for these cases and run them." | pass/fail counts | Ready |
| Q3 | Locator repair | `poc-qa-test-design` | "The UI changed; repair the failing locators." | old -> new table | Ready |
| Q4 | Visual / multi-device | `poc-qa-test-design` | "Check <url> at three screen sizes." | screenshots, findings | Ready (model review, not a pixel engine) |
| Q5 | RCA and log triage | `poc-qa-test-design`, `poc-debug-troubleshoot` | "Group these failed results and give causes." | grouped table | Ready |
| Q6 | qTest / Jira / Katalon | `poc-qa-test-design` | "Export the cases for <tool>." | import file | Gap: not connected; export only |
| Q7 | Data masking, audit of AI-made scripts | `poc-qa-test-design` | "Mask the test data; list scripts changed by AI." | git log, masked sample | Ready |

## Not skills (vendor answers)

Product and usage offer, admin/monitoring tool, forecast presentation, comparison with other products, security and privacy
agreement, credential storage, cloud access policy, data-leak guarantee: answer from IBM documentation or ask IBM in writing.
Forecast data comes from `usage-log.csv` (skill `poc-usage-log`).

## Order to test (fastest first)

0. Fair-test baseline: put the new app's BRD under `knowledge/generated/<app>/brd/`, then run stages 2 to 6 from it with skill
   `poc-fast-sdlc` and log each stage. This also gives the new timing to compare with 1 h 25 m to 2 h 5 m.
1. After the approved TSD exists: D3, D2, Q1, Q2.
2. D5, C5, C3.
3. D4 (the named sample), then C1 with the customer's standard.
4. Fill `knowledge/poc/usage-log.csv` as you go.
