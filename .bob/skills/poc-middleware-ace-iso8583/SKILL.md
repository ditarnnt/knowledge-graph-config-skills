---
name: poc-middleware-ace-iso8583
description: Use when the user wants an IBM ACE service between a mobile backend (REST JSON) and core banking (ISO 8583 over IBM MQ), such as a payment or fund posting to core ("service ACE", "ISO8583", "posting ke core", "IBM MQ request reply", "middleware").
---

# Middleware: REST JSON -> IBM ACE -> ISO 8583 -> IBM MQ -> core

Seam: the core-banking posting port in the approved TSD (the INT-nn rows for post, status check and reversal).
See how a port and its mock are laid out in `knowledge/generated/loan/code/backend/src/adapters/ports.ts`.
Implement the real adapter behind the same port interface; do not change the callers.

## 1. Contract first
Write the JSON request and reply for post, status check and reversal from the TSD port definition and API payloads
(outcomes and the ISO 8583 response code field). Show it, then continue.

## 2. ISO 8583 field map
Table: JSON field -> data element -> format -> source. Use the customer's ISO 8583 spec if given. If not given,
mark every data element number and length as `ASM-nnn` (assumed). Never present guessed element numbers as the bank's standard.

## 3. Message flow design (ACE)
Request/reply over MQ as documented by IBM for the Integration Bus family (the product ACE grew from;
confirm node names against the customer's ACE version):
- Synchronous: HTTPInput -> Compute (JSON to ISO 8583 mapping) -> MQOutput (request queue, set ReplyToQ, MQMT_REQUEST)
  -> MQGet on the reply queue with a wait interval -> Compute (map reply) -> HTTPReply.
- Asynchronous: two flows; the first stores correlation data, the second restores it with MQGet. 
- The timeout on the MQGet is what produces the TIMEOUT outcome that the application turns into status Pending.
- The reply is matched with CorrelId, set by the request side. The queue manager does not enforce request/reply pairing;
  the application does.
- Use persistent messages when the request is persistent; reply queue must then be permanent.
Output: flow diagram (mermaid), node table, queue list, error terminals.

## 4. Build what can really run here
- No ACE runtime in this workspace unless the user says so. Deliver: flow design, ESQL or Java mapping text,
  and a runnable stand-in (small HTTP service plus an ISO 8583 packer/parser) that the backend can call.
- Say clearly: "ACE flow not deployed, not executed". Never claim it ran.
- Unit-test the mapping with fixed vectors (amount, DE39 00/51/91, timeout).

## 5. Security
No PAN or PIN in logs. Mask account numbers. Credentials from environment or a vault, never in flows or repo.

## 6. Done checklist
JSON contract, field map with assumptions listed, flow design, queue names, timeout behaviour, test vectors, evidence of what ran.
