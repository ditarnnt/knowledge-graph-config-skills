/**
 * Implements: TC-25, LON-NF11, INT-01, INT-02, INT-03, INT-04, INT-05, INT-06, INT-07, INT-08, INT-09, INT-10,
 *             INT-11, INT-12, INT-13, INT-14, INT-15, INT-16
 * Ports (interfaces) for every external system. Services depend only on these interfaces; the POC
 * registers one deterministic mock per port in container.ts (DEC-011, SEC-14). A real adapter replaces a
 * mock without touching business logic. Ports are synchronous in the POC (ASM-053, OQ-034).
 */
import type { CheckType } from '../common/types';

export interface DirectoryUser {
  id: number;
  userId: string;
  fullName: string;
  role: string;
  approverTier: number | null;
  isActive: boolean;
}

/** INT-01 Staff directory (AD). */
export interface DirectoryPort {
  /** Returns the user when the id/password pair is valid and active; otherwise null (no hint why). */
  authenticate(userId: string, password: string): DirectoryUser | null;
}

export interface ApplicantRef {
  applicationId: number;
  nationalId: string;
}

export type CheckOutcome = 'CLEAR' | 'HIT' | 'ERROR';

export interface CheckResponse {
  result: CheckOutcome;
  reference: string;
  message: string;
}

/** INT-02..INT-10 Checks. `attempt` is 0 for the first call and grows with each retry. */
export interface CheckPort {
  run(type: CheckType, applicant: ApplicantRef, attempt: number): CheckResponse;
}

export type ScoreResponse = { ok: true; score: number } | { ok: false; message: string };

/** INT-11 Scoring system. */
export interface ScoringPort {
  score(applicant: ApplicantRef, attempt: number): ScoreResponse;
}

export type LoanAccountResponse = { ok: true; loanAccountNo: string } | { ok: false; message: string };

export interface LoanAccountRequest extends ApplicantRef {
  amount: number;
  tenorMonths: number;
  year: number;
}

/** INT-12 Core banking (loan account). */
export interface CoreBankingPort {
  createLoanAccount(request: LoanAccountRequest): LoanAccountResponse;
}

export type CemtexResponse = { ok: true; reference: string; record: string } | { ok: false; message: string };

export interface CemtexRequest {
  nationalId: string;
  loanAccountNo: string;
  amount: number;
  year: number;
  sequence: number;
}

/** INT-13 CEMTEX disbursement file. */
export interface CemtexPort {
  writeRecord(request: CemtexRequest): CemtexResponse;
}

export interface InsuranceOrder {
  applicationNo: string;
  applicantName: string;
  insuredAmount: number;
  tenorMonths: number;
}

/** INT-14 Insurance partner (text only in the POC). */
export interface InsurancePort {
  orderLetterText(order: InsuranceOrder): string;
}

export type NotificationEvent = 'OFFER_ISSUED' | 'OFFER_ACCEPTED' | 'DISBURSED';

/** INT-15 Notification channel: the mock writes one row to `notifications`; nothing is sent. */
export interface NotificationPort {
  send(applicationId: number, event: NotificationEvent, recipient: string, text: string): void;
}

/** INT-16 File storage (local disk under UPLOAD_DIR with random names). */
export interface FileStore {
  save(storedName: string, content: Buffer): void;
  /** Moves a file already written by the upload middleware; returns nothing. */
  exists(storedName: string): boolean;
  read(storedName: string): Buffer;
  remove(storedName: string): void;
  /** First bytes of a stored file (for the signature check). */
  head(storedName: string, bytes: number): Uint8Array;
}
