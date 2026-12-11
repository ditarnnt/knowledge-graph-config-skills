# Dev Team Knowledge Graph & SDLC Accelerator

> **Traceable, testable, and reusable AI-assisted delivery framework for IBM Bob.**

This repository connects requirements, architecture specifications, source code, and test cases into a unified **Knowledge Graph**. Built entirely on plain files with no database dependencies, it allows delivery teams and AI agents (IBM Bob) to verify requirement traceability, assess change impacts, detect coverage gaps, and generate full-lifecycle SDLC deliverables across 6 staged approval gates.

---

## Table of Contents

- [Overview](#overview)
- [Architecture & Core Concepts](#architecture--core-concepts)
  - [1. Knowledge Framework (`knowledge/`)](#1-knowledge-framework-knowledge)
  - [2. Knowledge Graph Engine (`tools/` & `knowledge/graph/`)](#2-knowledge-graph-engine-tools--knowledgegraph)
  - [3. Bob Custom Modes & Skills (`.bob/`)](#3-bob-custom-modes--skills-bob)
  - [4. Reference & Sample Applications](#4-reference--sample-applications)
- [Workflow vs. Skills: What is the Difference?](#workflow-vs-skills-what-is-the-difference)
- [Stack-Agnostic Generation](#stack-agnostic-generation)
- [How to Use & Prompt Guide](#how-to-use--prompt-guide)
  - [1. Single-Prompt Fast Auto-Run (Stages 2 to 6)](#1-single-prompt-fast-auto-run-stages-2-to-6)
  - [2. Interactive Stage-by-Stage Prompts](#2-interactive-stage-by-stage-prompts)
  - [3. Knowledge Graph & Impact Prompts](#3-knowledge-graph--impact-prompts)
  - [4. Client Branding / Customization Prompt](#4-client-branding--customization-prompt)
- [Core Workflows](#core-workflows)
  - [Workflow A: Ingesting Reference Documents](#workflow-a-ingesting-reference-documents)
  - [Workflow B: Generating a New Application (6-Stage SDLC)](#workflow-b-generating-a-new-application-6-stage-sdlc)
  - [Workflow C: Querying & Impact Analysis](#workflow-c-querying--impact-analysis)
- [CLI Commands](#cli-commands)
- [ID Convention & Traceability Schema](#id-convention--traceability-schema)
- [Client Rebranding](#client-rebranding)
- [CI/CD & Gap Detection](#cicd--gap-detection)
- [Troubleshooting & FAQ](#troubleshooting--faq)

---

## Overview

Traditional AI-assisted software generation often produces disconnected code and documentation without clear requirement provenance. This framework solves that by establishing a deterministic, machine-readable traceability chain:

```mermaid
graph LR
    BRD["Business Requirements (BR-nnn)"] --> FSD["Functional Spec (FR / BRL / SC)"]
    FSD --> TSD["Technical Spec (TC / API / ENT)"]
    TSD --> CODE["Source Code (app / routes / services)"]
    CODE --> UT["Unit Tests (UT-nnn)"]
    UT --> FT["Functional Test Scripts (TSnn-TCnnn)"]
```

Every document and code file is scanned by lightweight Python tools to generate an interactive graph visualization (`graph.html`), a JSON graph dataset (`graph.json`), and markdown summaries (`wiki/`).

---

## Architecture & Core Concepts

### 1. Knowledge Framework (`knowledge/`)

* **📋 `knowledge/WORKFLOW.md` (The SDLC Process):**  
  The operating manual for Bob’s 6-stage role-based development lifecycle.
  * **BRD** (`brd/`, Gate G1) – Business Requirements Document.
  * **FSD** (`fsd/`, Gate G2) – Functional Specification (Features, User Stories, UI Screens).
  * **TSD** (`tsd/`, Gate G3) – Technical Specification (APIs, Data Models, Mock Adapters).
  * **Code** (`code/`, Gate G4) – Full-Stack Runnable Code (Backend, Frontend, Database Seed).
  * **Unit Test** (`unit-test/`, Gate G5) – Automated test suites + Word test report.
  * **Unit Review** (`unit-review/`, Gate G6) – Functional Test Script (`.xlsx`) & Review Findings (`RF-nnn`).
  * *The Central Rule:* No stage is produced without an approved predecessor, ensuring 100% requirement traceability.

* **🧠 `knowledge/context-history.md` (Project Memory):**  
  A persistent chronological log of actions, architectural decisions (`DEC-nnn`), assumptions (`ASM-nnn`), open questions (`OQ-nnn`), and test execution results. Ensures that any engineer or AI assistant opening the repo immediately knows what was built, why decisions were made, and what is left open.

* **📐 `knowledge/schema.md` (The Graph Ontology):**  
  Defines the mathematical schema of how documents, code symbols, and test cases link together.
  * **ID Families:**
    * Business: `BR-nnn` (Business Requirement)
    * Functional: `FR-nnn`, `US-nn` (User Story), `BRL-nn` (Business Rule), `SC-nn` (Screen)
    * Technical: `TC-nn` (Component), `API-nnn`, `ENT-nn` (Entity), `INT-nn` (Integration)
    * Testing: `UT-nnn` (Unit Test), `IT-nnn` (Integration Test), `TSnn-TCnnn` (Functional Test Case)
    * Registers: `ASM-nnn` (Assumption), `OQ-nnn` (Open Question), `DEC-nnn` (Decision), `RF-nnn` (Review Finding)
  * **Traceability Chain:** `BR` ➔ `FR/SC` ➔ `TC/API` ➔ `Code` ➔ `UT/IT` ➔ `Functional Test Case`.

* **🎨 `knowledge/client.config.yaml` (Branding Configuration):**  
  Enables 1-click rebranding (`client_name: "[Client]"`) across all generated documents and screens.

---

### 2. Knowledge Graph Engine (`tools/` & `knowledge/graph/`)

* **`tools/build_graph.py`:** Scans all Word, Excel, and source code files across `examples/` and `generated/`, extracts requirement IDs and imports, and compiles the graph into `graph.json`.
* **`tools/kg.py`:** Command-line query tool for instant impact, gap, and path analyses:
  * `python3 tools/kg.py impact <ID>` ➔ See what breaks if a requirement changes.
  * `python3 tools/kg.py gaps` ➔ Detect un-implemented APIs or un-tested requirements.
  * `python3 tools/kg.py path <ID-A> <ID-B>` ➔ Trace the link route from business requirement to test case.
* **`knowledge/graph/graph.html`:** Zero-dependency, browser-based interactive UI to visually inspect the graph, search nodes, and click through upstream/downstream connections.

---

### 3. Bob Custom Modes & Skills (`.bob/`)

* **`.bob/custom_modes.yaml`:** Defines the **Dev Team Graph** mode. Embeds the autorun and gate-checking protocols so Bob acts as an agile team (BA, Architect, Developer, QA).
* **`.bob/skills/` (12 Specialized AI Skills):**
  * `poc-fast-sdlc`: Speeds up end-to-end SDLC generation and logs stage execution times.
  * `poc-code-understanding-impact`: Answers "what breaks if we change X" using graph impact analysis.
  * `poc-digital-backend-db`: Generates REST/gRPC backends, PostgreSQL schemas, and migrations.
  * `poc-digital-frontend`: Builds modern web/mobile screens matching the FSD.
  * `poc-qa-test-design` & `poc-sdlc-review`: Produces test matrices and security review checklists.
  * `poc-noncore-golang-nextjs`: Generates Golang microservices and Next.js applications.
  * `poc-middleware-ace-iso8583`: Enterprise banking integration (IBM ACE, IBM MQ, ISO 8583).
* **`.bob/mcp.json`:** Exposes the graph engine tools (`graph_query`, `graph_impact`, `graph_gaps`, etc.) directly into Bob’s tool palette via the Model Context Protocol (MCP).

---

### 4. Reference & Sample Applications

* **`knowledge/examples/help-desk/`:** The "Golden Reference" implementation (HelpDesk Lite). Bob reads this to learn the exact file formatting, test conventions, and documentation style to replicate.
* **`knowledge/generated/loan/`:** Complete end-to-end sample application (Retail Credit Loan) demonstrating all 6 stages generated, tested, and indexed in the graph.

---

## Workflow vs. Skills: What is the Difference?

| Aspect | **Workflow** (`knowledge/WORKFLOW.md`) | **Skills** (`.bob/skills/`) |
| :--- | :--- | :--- |
| **What it is** | **The Process & Governance** (The "What" & "When") | **Technical Expertise** (The "How") |
| **Role** | The Project Manager / Quality Gatekeeper. | The Senior Domain Specialist / Developer. |
| **Focus** | Defines the SDLC sequence (BRD ➔ FSD ➔ TSD ➔ Code ➔ Test), approval gates (G1–G6), traceability IDs, and validation rules. | Specialized technical knowledge on how to write specific stacks, protocols, tests, or impact analyses. |
| **Example** | *"Before writing Code (Stage 4), ensure the TSD is approved and every API traces to a Functional Requirement."* | *"When writing Golang with PostgreSQL, use sqlc/GORM, write standard error handlers, and follow clean architecture."* |

> **Analogy:**  
> The **Workflow** is the *Standard Operating Procedure (SOP)* of an engineering organization.  
> The **Skills** are the *specialized toolkits and domain playbooks* engineers use to execute tasks in that SOP.

---

## Stack-Agnostic Generation

**The entire framework is 100% stack-agnostic.**

While React and Node.js are the default demo stack in `help-desk`, the framework can generate **any technology stack** requested:

1. **State the tech stack in the prompt or TSD:**
   Specify your desired stack in the prompt:
   > *"Generate FSD, TSD, and code for `knowledge/generated/payment-app` using **Flutter** for the mobile frontend and **Java Spring Boot with PostgreSQL** for the backend."*

2. **How Bob adapts:**
   * **In the FSD:** Screens and user flows remain conceptual (wireframe descriptions, UI states, validation rules), working for any UI framework (Flutter, Vue, Angular, React Native, Swift, Kotlin).
   * **In the TSD:** Bob writes technical specs matching the chosen stack (e.g., Spring Boot DTOs, JPA entities, Flutter widget architectures).
   * **In the Code:** Bob generates code in the specified language and framework, while placing standard requirement ID comments (e.g., `// LON-F10: Check credit score`) so the Knowledge Graph can trace everything.

---

## How to Use & Prompt Guide

### 1. Single-Prompt Fast Auto-Run (Stages 2 to 6)

Place your input BRD document (`.docx` or `.pdf`) inside `knowledge/generated/<app-name>/brd/`, switch to **Dev Team Graph** mode, and prompt:

```text
Create me FSD, TSD, code, unit testing, and unit review for knowledge/generated/<app-name> for [Client/Bank Name].
```

*(Bob will automatically run stages 2 to 6, write runnable code, run tests, and index the Knowledge Graph.)*

---

### 2. Interactive Stage-by-Stage Prompts

* **Stage 2 (Generate FSD from BRD):**
  ```text
  Please act as BA / Scrum Master and generate the FSD for app "<app-name>" from the BRD in knowledge/generated/<app-name>/brd/ using the official template.
  ```
* **Stage 3 (Generate TSD from FSD):**
  ```text
  I approve the FSD. Please act as System Analyst and generate the TSD for app "<app-name>" using the official template.
  ```
* **Stage 4 (Generate Code from TSD):**
  ```text
  I approve the TSD. Please act as Software Developer and implement the full runnable application under knowledge/generated/<app-name>/code/ using [Your Tech Stack].
  ```
* **Stage 5 (Generate Unit Tests):**
  ```text
  Please generate and run the unit & integration tests, then generate the Unit Test Word document for app "<app-name>".
  ```
* **Stage 6 (Generate Functional Test Script):**
  ```text
  Please generate the Functional Test Script (Excel) and RTM for app "<app-name>".
  ```

---

### 3. Knowledge Graph & Impact Prompts

* **Impact Analysis:**
  ```text
  What is the upstream and downstream impact if requirement LON-F10 changes in app "<app-name>"?
  ```
* **Traceability Query:**
  ```text
  Show me which code files, APIs, and unit tests trace back to business requirement BR-001.
  ```
* **Coverage Gap Check:**
  ```text
  Run a gap analysis on the knowledge graph to see if any requirements or APIs are untested.
  ```

---

### 4. Client Branding / Customization Prompt

To brand generated documents with your organization name:
```text
Please set the client branding name to "[Organization Name]" in knowledge/client.config.yaml and apply it to knowledge/generated/<app-name>.
```

---

## Core Workflows

### Workflow A: Ingesting Reference Documents

To add an existing application into the knowledge graph:

1. Create a folder under [`knowledge/examples/<app-name>/`](knowledge/examples/):
   ```
   knowledge/examples/<app-name>/
   ├── brd/          <- Business Requirements (.docx)
   ├── fsd/          <- Functional Specification (.docx)
   ├── tsd/          <- Technical Specification (.docx)
   ├── code/         <- Source code repository
   ├── unit-test/    <- Unit Test document (.docx) & test files
   └── unit-review/  <- Functional Test Script (.xlsx)
   ```
2. In IBM Bob, switch to the **Dev Team Graph** mode and prompt:
   > *"Prepare the documents in knowledge/examples/<app-name>/ for the graph."*
3. Bob will scan the files, link requirement IDs, identify orphaned items, and open [`knowledge/graph/graph.html`](knowledge/graph/graph.html).

---

### Workflow B: Generating a New Application (6-Stage SDLC)

To generate complete, traceable SDLC deliverables for a new application using IBM Bob:

1. Switch to **Dev Team Graph** mode.
2. Provide your requirements using this prompt template:
   ```text
   Follow knowledge/WORKFLOW.md.
   Reference app: help-desk
   New app: <new-app-name> (code: <APP>)
   Description: <Describe the business domain, features, and constraints>
   Stack: same as reference
   Run stages: 1 to 6 (pause after each for approval)
   ```

3. **Stage Breakdown & Approval Gates:**

   | Stage | Role | Input | Generated Artifact | Template Used | Gate |
   |---|---|---|---|---|---|
   | **1** | Business User | User Prompt | BRD (`.docx`) | Reference structure | **G1** |
   | **2** | BA / Scrum Master | Approved BRD | FSD (`.docx`) | `Template_FSD.docx` | **G2** |
   | **3** | Technical Analyst | Approved FSD | TSD (`.docx`) | `Template_TSD.docx` | **G3** |
   | **4** | Software Developer | Approved TSD | Source Code (runnable) | Reference stack layout | **G4** |
   | **5** | Developer / Tester | Source Code | Tests + Unit Test Doc (`.docx`)| `Template_Unit_Test.docx` | **G5** |
   | **6** | QA Tester | FSD, TSD, Code | Functional Test Script (`.xlsx`)| `Template_Functional_Test_Script.xlsx` | **G6** |

4. After each stage, Bob presents a **Handoff Note** with findings, test execution evidence, and an approval prompt. Work only proceeds when you sign off on each gate.

---

### Workflow C: Querying & Impact Analysis

You can query the graph directly from the terminal or let Bob use the registered MCP tools.

#### CLI Commands

| Question | Command | Description |
|---|---|---|
| **Search** | `python3 tools/kg.py query <text>` | Search for IDs, symbols, filenames, or keywords |
| **Inspect Item** | `python3 tools/kg.py explain <ID>` | Display item metadata, source file, upstream/downstream links |
| **Trace Path** | `python3 tools/kg.py path <ID-A> <ID-B>` | Trace the complete link path between two artifacts |
| **Impact Analysis**| `python3 tools/kg.py impact <ID or file>`| List all downstream specifications, code files, and tests to re-run |
| **Coverage Gaps**| `python3 tools/kg.py gaps` | Find requirements missing downstream specs, code, or tests |
| **Hub Analysis** | `python3 tools/kg.py hubs` | Identify critical high-connectivity nodes with high change risk |

*Tip: Add `--app <app-name>` when querying an ID that exists in multiple applications.*

#### Asking Bob via MCP

In any Bob conversation, you can ask natural language questions:
- *"What is the impact if we change requirement LON-F10?"*
- *"Which unit tests verify API-20?"*
- *"Are there any untested functional requirements in the loan application?"*

---

## ID Convention & Traceability Schema

The graph scanner links artifacts using standardized ID patterns:

| Family | Pattern | Examples | Artifact |
|---|---|---|---|
| **Business Requirement** | `BR-nnn` | `BR-001`, `BR-019` | BRD |
| **Functional Requirement** | `[APP]-Fnn`, `[APP]-NFnn`, `FR-nnn` | `LON-F01`, `HD-F03`, `FR-004` | FSD |
| **User Story / Business Rule** | `US-nn`, `BRL-nn`, `SC-nn` | `US-01`, `BRL-12`, `SC-04` | FSD |
| **Technical Component / API** | `TC-nn`, `API-nn`, `ENT-nn`, `INT-nn`| `TC-01`, `API-15`, `ENT-03` | TSD |
| **Tests** | `UT-[APP]-nnn`, `IT-[APP]-nnn`, `TSnn-TCnnn` | `UT-LON-001`, `TS01-TC002` | Unit / Functional Tests |
| **Registers** | `ASM-nnn`, `OQ-nnn`, `DEC-nnn`, `RF-nnn` | `ASM-001`, `DEC-004`, `RF-002` | RTM / Registers |

*See [`knowledge/schema.md`](knowledge/schema.md) for full schema details.*

---

## Client Rebranding

Templates, examples, and documentation use client-neutral placeholders (`[Client]`). To brand outputs for a specific client:

1. Edit [`knowledge/client.config.yaml`](knowledge/client.config.yaml):
   ```yaml
   client_name: "Acme Corporation"
   logo: "knowledge/acme-logo.png"   # optional path to png/jpg logo
   placeholder: "[Client]"
   ```
2. Run the branding tool against the target generated folder:
   ```bash
   python3 tools/set_client.py knowledge/generated/<app-name>
   ```
3. Rebuild the graph:
   ```bash
   python3 tools/build_graph.py
   ```

---

## CI/CD & Gap Detection

A GitHub Actions workflow is provided at [`.github/workflows/knowledge-graph.yml`](.github/workflows/knowledge-graph.yml). On every pull request and push to `main`:

1. Rebuilds the knowledge graph from source files.
2. Checks for unaccepted coverage gaps against [`knowledge/graph/gaps.baseline.json`](knowledge/graph/gaps.baseline.json).
3. Uploads the generated `graph.html`, `graph.md`, and `wiki/` as build artifacts.

To update the accepted baseline after deliberate changes:
```bash
python3 tools/kg.py gaps --write-baseline knowledge/graph/gaps.baseline.json
```

---

## Troubleshooting & FAQ

**Q: A file I added doesn't appear in the graph.**
- Ensure the folder structure follows `<examples|generated>/<app>/<type>/<filename>`.
- Valid type folder names are: `brd`, `fsd`, `tsd`, `code`, `unit-test`, `unit-review`, `rtm`.
- Ensure IDs match the recognized patterns in [`knowledge/schema.md`](knowledge/schema.md).
- Rebuild the graph: `python3 tools/build_graph.py`.

**Q: Does Bob modify original reference files?**
- No. Bob treats `knowledge/examples/`, `knowledge/templates/`, and `knowledge/playbook/` as read-only. All outputs are written to `knowledge/generated/<app>/`.

**Q: Can I run this offline or in an air-gapped environment?**
- Yes. There are no external network calls or cloud dependencies required for graph generation and local queries.
