---
name: poc-core-ibmi-dev
description: Use when the user wants to write, enhance or review IBM i core banking code: RPGLE (fixed or free format), SQLRPGLE with embedded SQL on DB2 for i, DDS (DSPF, PRTF, PF, LF), CLLE, or MQ from RPGLE ("program RPGLE", "SQLRPGLE", "DDS", "DSPF", "core banking", "IBM i").
---

# IBM i core development (RPGLE, SQLRPGLE, DDS)

## 1. Inputs (ask once, in one question)
- The customer's coding standard, naming convention, copybooks and prototypes. Without them, use the style of the
  existing source the user points to. If there is none, state the assumptions as `ASM-nnn`.
- Target release of IBM i and format (fixed or free). Do not assume.
- Business rule source: BRD / FSD section or the existing program.

## 2. Design note before code
Program name, parameters (name, type, length, in/out), files used, called programs, messages, error handling,
commitment control yes/no, authority. Show it, then write.

## 3. Write
- Free-format RPGLE by default only if the user's release and standard allow it; else fixed.
- SQLRPGLE: host variables, `SQLCODE`/`SQLSTATE` checked after each statement, no SQL built by string concatenation from input.
- DDS: field names and lengths from the data dictionary or the FSD data model; key fields stated; display file record formats named per screen.
- Header comment with purpose, parameters, requirement id (FR or BRL id) and change log.
- Money fields packed decimal with explicit scale; no floating point for amounts.

## 4. What can be proven here
This workspace has no IBM i. Do not claim it compiled or ran.
State: "not compiled". Provide the compile commands the user should run (for example `CRTBNDRPG`, `CRTSQLRPGI`, `CRTDSPF`; confirm options with the customer's build standard).
Review the code by reading: parameter match with callers, indicator use, file open/close, SQLCODE handling.

## 5. Enhancement of existing code
Impact check first (see `poc-code-understanding-impact`): callers, files, fields, parameters. Keep behaviour and parameter lists
compatible unless the user asks otherwise; show the diff and the regression cases.

## 6. MQ from RPGLE
Show the call to the MQ API with the MQMD fields set (MsgType, ReplyToQ, CorrelId, Persistence, Expiry) and the reason code check.
Reason: the queue manager does not enforce request/reply pairing.

## 7. Done checklist
Design note, source, "not compiled" statement, compile commands, test cases with expected values, requirement ids cited.
