---
name: poc-digital-frontend
description: Use when the user wants a mobile front-end or mobile web app built from an FSD, wireframes, or a Figma design, or without Figma ("buat front-end mobile", "dari Figma", "tanpa Figma", "from screens", "UI from FSD").
---

# Digital channel front-end (with or without Figma)

## 1. Pick the input
- **With Figma:** run `bob_tool_search` with "figma". If a Figma MCP tool exists, use it to read frames. If none,
  ask once for exported frame images (PNG) and read them with `read_file`. Say which path you used.
- **Without Figma:** use the FSD screen list (SC-nn) and wireframes. Source text: `python3 tools/office_text.py <fsd.docx>`.
- Never invent screens that are in neither source. Gaps become `OQ-nnn`.

## 2. Map before coding
Write a table: SC-nn -> route -> component -> API-nnn it calls -> role. Show it, then build.

## 3. Build
- Stack: the stack in the approved TSD. The reference apps use React + TypeScript + Vite.
- Follow the layout of the existing app (`knowledge/generated/loan/code/frontend/`): `features/<name>/api.ts` for
  calls, pages per SC, shared UI components.
- Mobile first, usable at 360 px width. Text from the message catalogue, not hard-coded in components.
- Cite the SC and FR id in each page header comment.

## 4. Evidence
- Start the app, open each screen with the Playwright MCP at 360 px, save screenshots to `evidence/`.
- Typecheck and build must exit 0. If a screen was not opened, say so.

## 5. Done checklist
Every SC has a route; every API call matches the TSD; no secrets in the bundle; screenshots listed.
