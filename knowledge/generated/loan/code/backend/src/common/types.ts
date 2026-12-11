/**
 * Implements: TC-08, LON-F01, LON-F31
 * Cross-module vocabulary (roles, statuses, paging types). Module-specific types live in
 * modules/<module>/<module>.types.ts. Values follow TSD section 5.3.3 (reference code tables).
 */

export const ROLES = [
  'SALES_OFFICER',
  'SALES_SUPERVISOR',
  'EDD_OFFICER',
  'VERIFICATION_OFFICER',
  'CREDIT_ANALYST',
  'APPROVER',
  'LETTER_OFFICER',
  'LETTER_TEAM_LEADER',
  'DISBURSEMENT_OFFICER',
  'BUSINESS_ADMIN',
  'USER_ADMIN',
  'MONITORING_USER',
] as const;
export type Role = (typeof ROLES)[number];

export const APPLICATION_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'RETURNED',
  'DATA_CHECK',
  'VERIFICATION',
  'CREDIT',
  'APPROVAL',
  'SKK_REVIEW',
  'OFFER_SENT',
  'PK_REVIEW',
  'PRE_DISB',
  'DISBURSED',
  'REJECTED',
  'RECONTEST',
  'DECLINED',
  'EXPIRED',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const CHECK_TYPES = [
  'DHN',
  'CENTRAL_DEDUP',
  'ICR_INTERNAL',
  'DUKCAPIL',
  'NPWP',
  'SLIK_DEDUP',
  'SLIK_RULES',
  'AML',
  'ICR_EXTERNAL',
] as const;
export type CheckType = (typeof CHECK_TYPES)[number];

export const VERIFICATION_TYPES = ['DOCUMENT', 'INCOME', 'PHONE', 'SLIK', 'SITE', 'OTHER'] as const;
export type VerificationType = (typeof VERIFICATION_TYPES)[number];

export const TASK_TYPES = [
  'REVIEW',
  'CHECK_DECISION',
  'EDD',
  'VERIFY_DOCUMENT',
  'VERIFY_INCOME',
  'VERIFY_PHONE',
  'VERIFY_SLIK',
  'VERIFY_SITE',
  'VERIFY_OTHER',
  'CREDIT',
  'APPROVAL',
  'RECONTEST_DECISION',
  'SKK_OFFICER',
  'SKK_LEADER',
  'PK_OFFICER',
  'PK_LEADER',
  'DISBURSEMENT',
] as const;
export type TaskType = (typeof TASK_TYPES)[number];

/** The authenticated caller, decoded from the JWT and re-read from `users` on every call (SEC-02). */
export interface AuthUser {
  id: number;
  userId: string;
  role: Role;
  name: string;
  tier: number | null;
}

export interface PageRequest {
  page: number;
  pageSize: number;
}

export interface SortSpec<F extends string = string> {
  field: F;
  direction: 'asc' | 'desc';
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Injectable clock so business rules that depend on "now" are testable (DEC-013). */
export type Clock = () => Date;

/** Injectable random sources so tokens and file names are deterministic in tests (DEC-013). */
export interface Generators {
  /** 32 random bytes as 64 hex characters (ASM-047). */
  token(): string;
  /** Random file name stem. */
  uuid(): string;
}
