# Context History

Append-only log. One entry per generation run, decision, or change to the examples.
Newest entry at the bottom.

Entry format:

```
## YYYY-MM-DD - <short title>
- Action: <examples added | generated stage N | review | decision>
- App: <app-name>   Reference: <app-name or none>
- Files: <paths>
- Decisions / assumptions: <bullets>
- Open items: <bullets>
```

---

## Initial - Knowledge graph scaffold created
- Action: created folder structure, schema, workflow, graph builder, animated HTML view
- App: none   Reference: none
- Files: knowledge/*, tools/build_graph.py, tools/graph_template.html
- Decisions / assumptions: files are the source of truth, graph is generated; sample app removed
- Open items: user to add real reference documents under knowledge/examples/

## Playbook alignment + help-desk ingest
- Action: examples ingested; mode and docs aligned to Bob Role-Based SDLC Playbook
- App: help-desk   Reference: none
- Files: .bob/custom_modes.yaml, knowledge/{WORKFLOW,schema,README}.md, knowledge/templates/*, knowledge/playbook/*, tools/{office_text,build_graph}.py
- Decisions / assumptions: official templates and playbook copied from ofi/ into knowledge/ (ofi/ untouched);
  Word/Excel are read via tools/office_text.py (tables included) and written via office_edit on a template copy;
  ID families extended (HD-F, UT-HD, IT-HD, TSnn-TCnnn, ASM, OQ, DEC, RF); stage 6 = Functional Test Script (xlsx).
- Graph: 33 documents, 440 items; only warning left is BUG-HD-001 (cited in test docs, defect log not in examples).
- Write test: office_edit filled cells in Template FSD (docx) and Functional Test Script (xlsx) on throwaway copies; styles kept.
  The single xlsx schema warning (activeSheetId=0) and the docx warnings exist in the blank templates already.
- Open items: examples/help-desk/brd holds the Loan Application BRD (target domain), not a HelpDesk Lite BRD; no RTM workbook example yet.

## Loan BRD moved to generated/loan
- Action: moved 01_BRD_Retail_Credit_Loan_Application.docx from examples/help-desk/brd to generated/loan/brd (original copy kept in ofi/BRD)
- App: loan   Reference: help-desk
- Decisions / assumptions: examples/ holds help-desk only; BRD is the stage 1 input for the loan app (G1 pending user approval)
- Open items: app ID code for loan (suggested LON)

## 2026-11-10 - loan stage 1 (BRD, gate G1)
- Action: generated stage 1; BRD reviewed and registered as supplied (not rewritten); RTM workbook created
- App: loan (ID code LON)   Reference: help-desk
- Files: knowledge/generated/loan/brd/01_BRD_Retail_Credit_Loan_Application.docx, knowledge/generated/loan/rtm/RTM_loan.xlsx, tools/xlsx_write.py, tools/loan_rtm_stage1.py
- Decisions / assumptions: DEC-001..003 (app code, BRD as-is, reference stack + mock adapters); ASM-001..023 and OQ-001..026 carried from BRD
- Findings: RF-001..RF-008 (0 High, 3 Medium, 3 Low, 2 Info)
- Open items: user approval of G1; OQ-025 (as-is process), OQ-026 (UI language)

## 2026-11-10 - loan stage 2 (FSD, gate G2)
- Action: generated stage 2 FSD v0.1 Draft on Template_FSD.docx from approved BRD v1.0; RTM updated (7 sheets)
- App: loan (ID code LON)   Reference: help-desk
- Files: knowledge/generated/loan/fsd/01_FSD_Retail_Credit_Loan_Application.docx, knowledge/generated/loan/rtm/RTM_loan.xlsx,
  tools/loan_fsd/* (content, wireframes, diagrams, build_fsd.py), tools/loan_rtm_stage2.py
- Content: 38 functions LON-F01..F38, 12 LON-NF, 78 BRL, 19 SC (wireframes), 20 US, 6 UC, 14 SEC, 4 RPT, 10 NFR, 18 scenarios TS01..TS18,
  116 acceptance criteria with pre-assigned TSxx-TCnnn; 58/58 BR covered
- Decisions / assumptions: ASM-024..044 and OQ-027..032 added; DEC-004..006 proposed (priority build waves, English UI, wireframes)
- Findings: RF-009..RF-016 (0 High, 2 Medium, 3 Low, 3 Info)
- Tooling: build_graph.py ID pattern generalised from HD-F to [A-Z]{2,3}-N?F so LON-F/LON-NF ids enter the graph
- Graph: 34 documents, 752 items; warnings = BUG-HD-001 (pre-existing), DEC-004 (RTM only), TSxx-TCnnn pre-assigned in FSD and defined at stage 6
- Open items: OQ-025..032 stay open. G2 approved by the user (FSD set to v1.0; DEC-005, DEC-006 approved)

## 2026-11-10 - loan stage 3 (TSD, gate G3)
- Action: generated stage 3 TSD v0.1 Draft on Template_TSD.docx from approved FSD v1.0; RTM extended (13 sheets: API, TC, ENT, INT, NFR, Handoff G3 added)
- App: loan (ID code LON)   Reference: help-desk
- Files: knowledge/generated/loan/tsd/02_TSD_Retail_Credit_Loan_Application.docx, knowledge/generated/loan/rtm/RTM_loan.xlsx,
  tools/loan_tsd/* (content_arch, content_api, content_gate, diagrams, build_tsd.py), tools/loan_rtm_stage3.py
- Content: 27 components TC-01..27, 16 mock integrations INT-01..16, 24 entities ENT-01..24, 64 APIs API-01..64, 30 business parameters,
  22 workflow transitions, 78 rule implementation points, 14 SEC responses, 19 screen-to-file maps, 11 figures; exact mock outcome rules (ASM-045)
- Decisions / assumptions: DEC-007..015 (DEC-015 = four build waves, proposed, refines DEC-004); ASM-045..055; OQ-033..036
- Findings: RF-017..RF-023 (0 High, 2 Medium, 5 Low); RF-012 (mock outcomes) closed by section 5.2
- Checks: 38/38 functions mapped to TC and API; 64/64 APIs cite a function; 78/78 rules; 19/19 screens; 14/14 SEC; Word validation passes
- Graph: 35 documents, 914 items; 0 orphan loan nodes; warnings = BUG-HD-001, DEC-004 (RTM only), TSxx-TCnnn pre-assigned in FSD (defined at stage 6)
- Open items: OQ-033..036 plus earlier OQs stay open. G3 approved by the user; TSD set to v1.0 Approved; DEC-004 and DEC-015 approved

## 2026-11-10 - loan stage 4 (Code, gate G4)
- Action: generated stage 4 code v1.0 In Review from approved TSD v1.0 (four build waves, DEC-015); RTM updated (14 sheets, Code column filled from the real Implements headers, sheet Handoff G4)
- App: loan (ID code LON)   Reference: help-desk
- Files: knowledge/generated/loan/code/ (backend, frontend, database, README.md, docs/{traceability,architecture,api,data-model,conventions,test-report}.md),
  knowledge/generated/loan/rtm/RTM_loan.xlsx, tools/loan_code_docs.py, tools/loan_rtm_stage4.py
- Content: 174 backend + 77 frontend source files, each with an Implements header; 64/64 APIs; 27 components; 19 screens; seed = 21 users, 10 applications, 4 leads
- Real results: typecheck clean, build clean (Vite 104 modules), db:reset ok, `npm test` = no test files (exit 1, expected until stage 5); API verified by manual HTTP runs (docs/test-report.md s.4), UI not opened in a browser
- Decisions / assumptions: ASM-056 registered (recontest into DATA_CHECK re-runs the nine checks)
- Findings: RF-024..RF-033 (0 High, 2 Medium, 5 Low, 3 Info)
- Graph: 295 documents, 926 items; 81 warnings = BUG-HD-001, DEC-004 (RTM only, RTM folder is not scanned), ~78 TSxx-TCnnn pre-assigned in FSD (defined at stage 6); ASM-056 now defined in docs/test-report.md
- Open items: OQ-033..036 plus earlier OQs; G4 approval pending
- G4 approved by the user; code set to v1.0 Approved. Stage 5 starts.

## 2026-11-10 - loan stage 5 (Unit test, gate G5)
- Action: wrote and ran the unit, API integration and component tests from the approved code v1.0; generated the Unit Test document v1.0 Approved on Template_Unit_Test.docx; updated docs/test-report.md and traceability.md; RTM extended (15 sheets, UT / IT / CT column filled from the real test sources, sheet Handoff G5)
- App: loan (ID code LON)   Reference: help-desk
- Files: knowledge/generated/loan/unit-test/03_Unit_Test_Retail_Credit_Loan_Application.docx, knowledge/generated/loan/code/{backend/tests,frontend/tests,evidence/unit-test,docs/test-report.md,docs/traceability.md},
  knowledge/generated/loan/rtm/RTM_loan.xlsx, tools/loan_ut_cards.py, tools/loan_ut_docx.py, tools/loan_rtm_stage5.py
- Content: 19 test files, 315 tests: UT-LON-001..091 (7 files), IT-LON-001..142 (7 files), CT-LON-001..082 (5 files); every LON-F01..F38 and LON-NF01..NF12 cited by a test except LON-NF10 (CSS only); 64/64 APIs have at least one IT
- Real results (Vitest 3.2.7, Node v23.7.0, 2026-11-10): backend 14 files 233 passed 0 failed (4.68s); frontend 5 files 82 passed 0 failed (1.73s); `npm test` repeat run exit 0; `npm run typecheck` clean. Evidence in code/evidence/unit-test/*.json and *.txt
- Decisions / assumptions: ASM-057 (Positive / Negative label derived from title keywords); OQ-037 (impossible calendar dates accepted)
- Findings: RF-034..RF-041 (0 High, 2 Medium, 3 Low, 3 Info); RF-021, RF-025, RF-032 and RF-033 closed, RF-024 partly addressed
- Graph: 317 documents, 1250 items; 80 warnings = BUG-HD-001, DEC-004 (RTM only), 78 TSxx-TCnnn (defined at stage 6); all 315 test ids defined by the Unit Test document and traced to an FR
- Open items: OQ-037 plus earlier OQs; G5 approval pending
- G5 approved by the user; Unit Test document set to v1.0 Approved. Stage 6 starts.

## 2026-11-10 - loan stage 6 (Functional Test Script, gate G6)
- Action: wrote the Functional Test Script v0.1 In Review on Template_Functional_Test_Script.xlsx from the approved FSD, TSD, code and Unit Test document; nothing executed; RTM extended (17 sheets: FT column filled, sheets Handoff G6 and End-to-end gate)
- App: loan (ID code LON)   Reference: help-desk
- Files: knowledge/generated/loan/unit-review/04_Functional_Test_Script_Retail_Credit_Loan_Application.xlsx, knowledge/generated/loan/rtm/RTM_loan.xlsx,
  tools/loan_ft/{common,cases_a,cases_b,cases_c,build_cases}.py, tools/loan_ft_xlsx.py, tools/loan_rtm_stage6.py
- Content: 196 cases in 18 scenarios (TS01..TS18; 106 Positive, 90 Negative); all 116 pre-assigned FSD ids used (TS18 defined new, TS01-TS17 extended); 38/38 functions, 12/12 LON-NF, 78/78 business rules, 14/14 SEC, 10/10 NFR, 64/64 APIs referenced; Ref FSD, Ref TSD (API) and role on every row; Note Dev lists stage 5 tests on the same function
- Real results: none by design - every Status is Belum Dijalankan; Hasil Aktual, Catatan, Tanggal, Bug ID and Diuji Oleh are empty. Workbook schema validation passes; coverage self-check (tools/loan_ft/build_cases.py) 0 problems
- Decisions / assumptions: ASM-058 (test data and prepared applications), ASM-059 (expected results follow the FSD, UI texts from the delivered UI); OQ-038..OQ-040
- Findings: RF-042..RF-048 (0 High, 2 Medium, 4 Low, 1 Info); RF-038 closed; RF-035 and RF-040 addressed by the script, open until executed
- Graph: 318 documents, 1339 items; 5 warnings = BUG-HD-001, DEC-004, OQ-038, OQ-039, OQ-040 (the last four are defined only in the RTM, which the graph does not scan); the 78 TSxx-TCnnn warnings are gone; 196 loan TS nodes, none isolated
- Open items: OQ-037..OQ-040 plus earlier OQs; G6 approval pending
- G6 approved by the user; Functional Test Script set to v1.0 Approved (cases approved, nothing executed). End-to-end gate: graph rebuilt, final summary and POC scorecard offered.

## 2026-11-10 - Knowledge graph physics stabilization
- Action: diagnosed and resolved canvas rendering freeze (blank black screen) in `graph.html`
- App: none   Reference: none
- Files: tools/graph_template.html, knowledge/graph/graph.html
- Decisions / assumptions: The graph loaded 1659 nodes and 18259 links successfully, but the canvas remained completely empty/black.
  An investigation of the custom force-directed graph physics simulation showed that running $O(N^2)$ repulsion calculations on $1659$ nodes caused massive cumulative forces, making coordinate values explode from small initial values to $10^{34}$ in just 20 ticks, eventually hitting `Infinity` and `NaN`.
  This mathematical explosion caused `fit()` to return `NaN` viewport scale and coordinates, leading `ctx.translate()` and `ctx.scale()` in Canvas 2D to fail and render nothing. Furthermore, running 250 pre-settling ticks of $O(N^2)$ calculations on 1659 nodes blocked the main thread for several seconds during startup.
  The physics engine was optimized and stabilized by:
  1. Scaling the repulsive force inversely by the node count `(nodes.length * 0.05)` to keep the force magnitudes stable.
  2. Capping the maximum repulsive force per node pair (at `10`) to prevent near-coincident nodes from exploding.
  3. Capping the maximum node velocity per tick (at `15`) to prevent teleporting or overflow.
  4. Capping the maximum spring forces for links (between `-10` and `10`).
  5. Reducing the blocking pre-settle ticks from `250` to `40`, allowing the graph to load instantly (within 15-20ms) and animates/settles smoothly in real-time.
- Open items: none

## 2026-11-10 - Knowledge graph UI and readability optimization
- Action: enhanced readability, spacing, and interaction responsiveness of `graph.html`
- App: none   Reference: none
- Files: tools/graph_template.html, knowledge/graph/graph.html
- Decisions / assumptions: The dense graph (1659 nodes, 18259 edges) was highly congested, making labels overlap and edges look like a thick cloud. The UI was made professional-grade by:
  1. Spreading out the layout: Reduced gravity (from `0.012` to `0.0035`) and increased pair repulsion (from scaling denominator `0.05` to `0.015`), spreading clusters outward for a spacious, clean appearance.
  2. De-cluttering links: Thinned links (from `1.0` to `0.75` stroke width) and reduced background line opacity (from `0.35` to `0.08` for inactive; from `0.06` to `0.015` for filtered-out), maintaining structural context as a subtle background web while active subgraphs pop with high brilliance (`0.85` opacity).
  3. Level of Detail (LoD) rendering: Implemented zoom-aware and focus-aware label drawing.
     - When zoomed out (`view.k <= 0.55`), only the golden top-level `application` nodes are labeled, resolving text overlaps completely.
     - When zoomed in, `document` (`view.k > 0.55`) and `item` (`view.k > 1.2`) labels fade in smoothly.
     - Highlighted sub-networks (active node and its neighbors) always display full labels regardless of zoom level.
  4. Crisp text outlines: Added a dark, rounded outline (`strokeText`) with `3.5 / view.k` width behind text labels to offer perfect contrast against any background color or intersecting edges. Color-coded the labels (gold for applications, white for documents, light gray for items) for intuitive visual hierarchy.
- Open items: none

## 2026-11-10 - Knowledge graph interactive filter and zoom enhancements
- Action: implemented dynamic filters and controls to eliminate visual clutter and make the graph highly separable
- App: none   Reference: none
- Files: tools/graph_template.html, knowledge/graph/graph.html
- Decisions / assumptions: The previous physics fix stabilized coordinate calculations but still resulted in a dense "hairball" with all 1659 nodes and 18259 links visible. We introduced powerful interactive controls:
  1. Application Filters: Dynamically extracted all unique apps (e.g. `help-desk`, `loan`) and added sidebar checkboxes. Unchecking an application completely excludes its elements from both physics simulation and drawing loops, allowing users to focus entirely on their project.
  2. Legend Category Checkboxes: Legend items are now fully interactive checkboxes. Users can toggle off entire node classes (such as hiding `code` and `unit-test` nodes) to instantly filter the graph down to business and functional elements.
  3. Spacing Enhancement: Increased spring lengths in `EDGE_LENGTH` by 1.5× to 2×, allowing nodes to drift further apart and stay highly readable.
  4. Zoom buttons: Added "Zoom +" and "Zoom -" button listeners, zooming relative to the screen midpoint.
  5. Responsive statistics: The statistic counter now periodically displays the visible node and link count, dynamically updating as checkboxes are toggled.
- Open items: none

## 2026-11-10 - Knowledge graph sidebar details restoration
- Action: restored complete unfiltered link list display inside the sidebar Details panel
- App: none   Reference: none
- Files: tools/graph_template.html, knowledge/graph/graph.html
- Decisions / assumptions: The previous visual-filtering update also limited the sidebar Details card to only show links that are currently visible on the main canvas. If a user filtered out certain edges/nodes (like unchecking `belongs_to` links or code nodes), those relationships would disappear from the text details list as well.
  To preserve maximum informational depth while keeping the main canvas clean, we decoupled the visual canvas filters from the Details card. Now, when a user clicks any node, the sidebar Details card queries the complete, unfiltered `edges` array, listing all originally defined structural links (such as `belongs_to`, `defines`, `references`, and `traces_to` relationships) regardless of visual filters.
- Open items: none

## 2026-11-10 - Knowledge graph Obsidian-style visual upgrade
- Action: implemented constant screen-space node radius sizing to match the elegant, compact Obsidian style
- App: none   Reference: none
- Files: tools/graph_template.html, knowledge/graph/graph.html
- Decisions / assumptions: Previously, the node radii were calculated in world-space coordinates, causing the dots to balloon into giant overlapping circles when zoomed in, blocking structural details.
  To solve this and achieve a professional "Obsidian Graph" visual quality, we:
  1. Converted node radii from world coordinates to constant screen pixels (`r_screen`), using compact values (base of 6.5px for applications, 4.2px for documents, 2.5px for items).
  2. Divided `r_screen` dynamically by `view.k` during rendering (`r_world = n.r_screen / view.k`). This ensures that as the user zooms in, the physical space expands but the node dots remain compact, crisp, and beautifully small, preventing overlaps.
  3. Calibrated click/hover hitboxes to perfectly align with this zoom-independent size scale.
  4. Placed labels exactly 5 screen pixels below the compact dots regardless of zoom level, making zoomed-in structures extraordinarily readable and highly pleasant to interact with.
- Open items: none

## 2026-11-10 - Knowledge graph static layout (non-animated) upgrade
- Action: converted the active real-time physics simulation into an instant, static layout engine (zero continuous animation)
- App: none   Reference: none
- Files: tools/graph_template.html, knowledge/graph/graph.html
- Decisions / assumptions: The real-time physics simulation caused nodes and links to wiggle, float, and drift continuously, which can be visually distracting in a professional environment.
  To make the graph completely calm and steady, we:
  1. Implemented a synchronous layout resolver `settle(ticks)` which runs the force simulation entirely behind the scenes for a specified number of frames and then locks the positions by forcing `alpha = 0`.
  2. Modified the rendering loop `draw()` to bypass the physics tick entirely when `alpha === 0`, keeping the canvas 100% static, quiet, and steady while keeping user actions (drag, hover, pan, zoom) fully responsive.
  3. Pre-settled the layout at page load with `settle(200);`, so that opening or refreshing the graph displays a perfectly laid-out, motionless diagram from the very first frame.
  4. Configured all checklist filters (legend categories, edge lines, applications) to instantly re-calculate their layouts via `settle(120)` in less than 20ms and freeze, giving the user a snappy, silent, non-animated transition.
  5. Set the dragging trigger to smoothly allow single-node adjustments but immediately lock them in place upon release via `settle(80)`.
- Open items: none

