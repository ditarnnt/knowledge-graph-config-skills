---
name: poc-usage-log
description: Use when the user wants the token or Bobcoin usage, time per task, a usage forecast, or the POC token calculation ("token calculation", "forecast usage", "berapa token", "berapa lama", "usage log", "Bobcoins").
---

# POC usage and forecast

Covers the RFP items Token Calculation and Presentation of Forecasting Plan Usage.

## 1. Collect (real numbers only)
- Time: `python3 tools/poc_log.py start|end <case> <stage>`; file `knowledge/poc/usage-log.csv`.
- Tokens/Bobcoins: read from the Bob usage display or the administration portal after each stage and pass
  `--tokens` / `--bobcoins`. Both input and output tokens count, and each message re-sends the active context,
  so long sessions cost more per message. Leave the field empty if not read. Never estimate.

## 2. Report
`python3 tools/poc_log.py report [<case>]`, then a table: case | stage | minutes | tokens | Bobcoins.

## 3. Forecast
Per case type (new app, enhancement, review, QA run): average from the log. Forecast = cases per month x average per case,
per team, with the assumption table (team size, cases per person per month) shown and marked as assumption.
Give a low/expected/high range only if at least 3 samples exist; otherwise say "insufficient data".

## 4. Cost levers to mention
Short sessions per stage, skills loaded on demand instead of long standing rules, lean MCP set, subagents for side work.

## 5. Done checklist
Numbers traced to log rows, assumptions labelled, no filled-in unknowns.
