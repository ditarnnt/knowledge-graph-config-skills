# Dev Team Knowledge Graph

> **Traceable, testable, and reusable AI-assisted delivery framework for IBM Bob.**

This repository connects requirements, architecture specifications, source code, and test cases into a unified **Knowledge Graph**. Built on plain files with no database dependencies, it allows delivery teams and AI agents (IBM Bob) to verify requirement traceability, assess change impacts, detect coverage gaps, and generate full-lifecycle SDLC deliverables across 6 staged approval gates.

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Repository Structure](#repository-structure)
- [Prerequisites](#prerequisites)
- [Quick Start Guide](#quick-start-guide)
- [Core Workflows](#core-workflows)
  - [Workflow A: Ingesting Reference Documents](#workflow-a-ingesting-reference-documents)
  - [Workflow B: Generating a New Application (6-Stage SDLC)](#workflow-b-generating-a-new-application-6-stage-sdlc)
  - [Workflow C: Querying & Impact Analysis](#workflow-c-querying--impact-analysis)
- [ID Convention & Schema](#id-convention--schema)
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

Every document and code file is scanned by lightweight Python tools to generate an interactive graph visualization (`graph.html`), a JSON graph database (`graph.json`), and markdown summaries (`wiki/`).

---

## Key Features

- **Zero-Dependency Architecture:** All scanning and graph tools run on standard Python 3. No pip packages, external databases, or background services required.
- **Native IBM Bob Integration:** Includes a pre-configured Model Context Protocol (MCP) server ([`.bob/mcp.json`](.bob/mcp.json)) and a custom persona ([`.bob/custom_modes.yaml`](.bob/custom_modes.yaml)) that turns Bob into a 6-role SDLC team.
- **Deterministic 6-Stage SDLC Playbook:** Guides generation from BRD to Functional Test Scripts with human-in-the-loop sign-off at each gate (G1 to G6).
- **Impact & Gap Analysis:** Instantly reveals downstream components affected by a requirement change and flags untested or unlinked specifications.
- **Client-Neutral by Design:** All templates, examples, and tools use neutral placeholders (`[Client]`), ready for 1-step automated branding.

---

## Repository Structure

```
.
├── .bob/                             <- IBM Bob configuration
│   ├── custom_modes.yaml             <- "Dev Team Graph" custom agent mode
│   ├── mcp.json                      <- Local MCP server registration
│   └── rules/knowledge-graph.md      <- Auto-enforced Bob knowledge graph rules
├── .github/workflows/
│   └── knowledge-graph.yml           <- Automated CI build & coverage gap check
├── knowledge/
│   ├── README.md                     <- Knowledge folder documentation
│   ├── WORKFLOW.md                   <- Summary of the 6-stage role/gate workflow
│   ├── schema.md                     <- Graph schema, node/edge types & ID rules
│   ├── client.config.yaml            <- Client branding configuration
│   ├── context-history.md            <- Append-only project activity log
│   ├── playbook/                     <- Role-Based SDLC Process Playbook (.docx)
│   ├── templates/                    <- Blank templates (FSD, TSD, Unit Test, Test Script)
│   ├── examples/<app>/               <- Reference applications (e.g. help-desk)
│   ├── generated/<new-app>/          <- Generated application artifacts (e.g. loan)
│   └── graph/                        <- Generated graph outputs
│       ├── graph.html                <- Interactive browser visualization
│       ├── graph.json                <- Graph data (nodes & edges)
│       ├── graph.md                  <- Markdown graph report
│       ├── gaps.baseline.json        <- Baseline of accepted gaps
│       └── wiki/                     <- Auto-generated application overviews
├── presentations/                    <- Partner briefing & exploration pitch decks (.pptx)
└── tools/                            <- Core Python utilities (standard library only)
    ├── build_graph.py                <- Scans files and builds the knowledge graph
    ├── kg.py                         <- CLI tool for query, explain, path, impact, gaps
    ├── kg_mcp.py                     <- FastMCP / stdio server for IBM Bob integration
    ├── office_text.py                <- Text & table extraction for .docx and .xlsx
    ├── set_client.py                 <- Automated client branding tool
    └── graph_template.html           <- D3.js visualization template
```

---

## Prerequisites

- **Python:** Version 3.10 or higher.
- **Git:** Version 2.30 or higher.
- **IBM Bob:** Latest desktop client.
- **No external Python libraries needed** (pure Python standard library).

---

## Quick Start Guide

### 1. Clone the Repository

```bash
git clone <repository-url>
cd knowledge_graph
```

### 2. Open in IBM Bob

1. Launch IBM Bob.
2. Select **Open Folder** and choose the root directory of this repository.
3. Bob will automatically discover:
   - The **Dev Team Graph** mode ([`.bob/custom_modes.yaml`](.bob/custom_modes.yaml)).
   - The **dev-team-knowledge-graph** MCP tools ([`.bob/mcp.json`](.bob/mcp.json)).
   - The **Knowledge Graph Rules** ([`.bob/rules/knowledge-graph.md`](.bob/rules/knowledge-graph.md)).

### 3. Verify the Setup

Rebuild the graph and inspect the visualization:

```bash
python3 tools/build_graph.py
open knowledge/graph/graph.html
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

## ID Convention & Schema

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

*Note: Templates and examples remain neutral so they can be reused for other clients.*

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
