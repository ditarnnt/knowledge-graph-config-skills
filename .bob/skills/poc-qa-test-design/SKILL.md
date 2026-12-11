---
name: poc-qa-test-design
description: Use when the user wants QA support: test cases from requirements, automation scripts, locator repair after a UI change, visual or multi-device checks, failed-run log triage, test data masking, or export to Jira, qTest or Katalon ("test case dari requirement", "script automation", "Playwright", "locator", "visual test", "RCA", "log triage", "regression").
---

# QA team capabilities

## 1. Test design from requirements
- Source: FSD (FR, BRL, SC) and TSD (API). Existing pattern: `knowledge/templates/Template_Functional_Test_Script.xlsx`
  and `tools/loan_ut_*.py` and `tools/loan_ft_xlsx.py`.
- Techniques: equivalence classes, boundary values, state transitions, role matrix, negative cases.
- Every case: id (TSnn-TCnnn), Ref FSD, Ref TSD (API), role, data, steps, expected. Status stays `Belum Dijalankan` until run.
- Coverage check: `python3 tools/kg.py gaps --baseline knowledge/graph/gaps.baseline.json --check`; list FR/BRL with no case.

## 2. Automation scripts
Playwright (via the Playwright MCP or `@playwright/test`) from the cases. Prefer role/label/test-id locators over CSS paths.
Run them against the running app; report real pass/fail counts.

## 3. Locator repair
When a run fails on a locator: open the page, take a snapshot, find the element by role and name, update the script,
rerun. Report each change as old -> new locator and why it is the same element. If it is not clearly the same element, stop and ask. (False-positive guard.)

## 4. Visual and multi-device
Take screenshots at 360x640, 768x1024, 1440x900 with the browser MCP. Look for shifted layout, clipped text, low contrast.
This is a model review of screenshots, not a pixel-diff engine; say so. For a pixel baseline use Playwright `toHaveScreenshot`.

## 5. Failed-run triage
Group failures by error signature and by step; one likely root cause per group, with the log line as evidence; list unrelated flakes separately.

## 6. Test data and audit
Use masked or synthetic data (no real account numbers). Keep a record of which script was created or changed by AI: file, date, reason (git log is the audit trail; commit each change).

## 7. Tool integrations
Jira, qTest and Katalon Enterprise: not wired in this workspace. Check `bob_tool_search` first; if absent, export CSV/XLSX in the tool's import format and say it was not connected.

## 8. Done checklist
Case list with trace ids, coverage gaps stated, scripts run with real counts, anything not executed named.
