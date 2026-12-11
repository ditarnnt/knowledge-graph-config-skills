/**
 * Cross-module vocabulary shared by several modules (roles, priorities, paging types).
 * Module-specific types live in modules/<module>/<module>.types.ts.
 */

export const ROLES = ['REQUESTER', 'AGENT', 'SUPERVISOR', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type Priority = (typeof PRIORITIES)[number];

/** The authenticated caller, decoded from the JWT by the `authenticate` middleware. */
export interface AuthUser {
  id: number;
  role: Role;
  name: string;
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

/** Injectable clock so business rules that depend on "now" are testable. */
export type Clock = () => Date;
