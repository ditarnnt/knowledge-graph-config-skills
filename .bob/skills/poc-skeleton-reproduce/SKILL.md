---
name: poc-skeleton-reproduce
description: Use when the user wants to assess an existing project's structure, extract its conventions, or create a new project skeleton that follows it ("project skeleton", "reproduce structure", "best practice assessment", "standar project", "naming convention", "folder structure").
---

# Project skeleton: assess and reproduce

## 1. Inventory (read only)
- Folder tree to depth 3, build files, entry points, layering, naming, error handling, logging, config, tests, CI.
- For IBM i sources also: library/source file layout, copybooks, prototypes, service programs, binding directories.
- Use `glob` and `grep`; do not read every file.

## 2. Convention sheet
One table per area: rule | evidence (file) | consistent? (always / mostly / no). Write only what the files show.
Reference example: `knowledge/generated/loan/code/docs/conventions.md`.

## 3. Assessment
Compare with the reference app or the customer's standard. Output gaps as findings with severity and a fix.
Say which best practices are general industry practice and which come from the customer.

## 4. Skeleton
Generate an empty project that builds and starts: folder structure, middleware, error wrapper, config loader,
health endpoint, one sample module, one sample test, README, `.gitignore`. No domain logic.
Stack-specific: Node/Express/TS, Golang (Clean/Hexagonal layout), Next.js (App Router), IBM i (source file layout and a sample program header).

## 5. Done checklist
Convention sheet with evidence, assessment findings, skeleton builds (or "not built" with reason), differences from the source listed.
