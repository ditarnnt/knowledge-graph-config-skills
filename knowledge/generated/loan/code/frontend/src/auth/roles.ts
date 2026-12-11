/**
 * Implements: TC-01, LON-F31, SEC-02
 * Role-aware navigation. The backend enforces the same rules - this only shapes the UI.
 */
import type { Role } from '../api/types';

export interface NavItem {
  to: string;
  label: string;
  roles: Role[];
}

export const ALL_ROLES: Role[] = [
  'SALES_OFFICER', 'SALES_SUPERVISOR', 'EDD_OFFICER', 'VERIFICATION_OFFICER', 'CREDIT_ANALYST', 'APPROVER',
  'LETTER_OFFICER', 'LETTER_TEAM_LEADER', 'DISBURSEMENT_OFFICER', 'BUSINESS_ADMIN', 'USER_ADMIN', 'MONITORING_USER',
];

/** Roles that receive tasks (API-48 / API-49). */
export const WORKING_ROLES: Role[] = [
  'SALES_SUPERVISOR', 'EDD_OFFICER', 'VERIFICATION_OFFICER', 'CREDIT_ANALYST', 'APPROVER',
  'LETTER_OFFICER', 'LETTER_TEAM_LEADER', 'DISBURSEMENT_OFFICER',
];

export const REPORT_ROLES: Role[] = ['MONITORING_USER', 'BUSINESS_ADMIN', 'SALES_SUPERVISOR'];

export const NAV_ITEMS: NavItem[] = [
  { to: '/work', label: 'My work', roles: WORKING_ROLES },
  { to: '/leads', label: 'Leads', roles: ['SALES_OFFICER', 'SALES_SUPERVISOR'] },
  { to: '/applications/new', label: 'New application', roles: ['SALES_OFFICER'] },
  { to: '/search', label: 'Search', roles: ALL_ROLES },
  { to: '/simulation', label: 'Simulation', roles: ALL_ROLES },
  { to: '/tasks', label: 'Task management', roles: ['SALES_SUPERVISOR'] },
  { to: '/reports', label: 'Reports', roles: REPORT_ROLES },
  { to: '/audit', label: 'Audit log', roles: ['BUSINESS_ADMIN', 'MONITORING_USER'] },
  { to: '/admin/parameters', label: 'Parameters', roles: ['BUSINESS_ADMIN'] },
  { to: '/admin/users', label: 'Users', roles: ['USER_ADMIN'] },
];

export const HOME_BY_ROLE: Record<Role, string> = {
  SALES_OFFICER: '/leads',
  SALES_SUPERVISOR: '/work',
  EDD_OFFICER: '/work',
  VERIFICATION_OFFICER: '/work',
  CREDIT_ANALYST: '/work',
  APPROVER: '/work',
  LETTER_OFFICER: '/work',
  LETTER_TEAM_LEADER: '/work',
  DISBURSEMENT_OFFICER: '/work',
  BUSINESS_ADMIN: '/admin/parameters',
  USER_ADMIN: '/admin/users',
  MONITORING_USER: '/search',
};

export const ROLE_LABELS: Record<Role, string> = {
  SALES_OFFICER: 'Sales Officer',
  SALES_SUPERVISOR: 'Sales Supervisor',
  EDD_OFFICER: 'EDD Officer',
  VERIFICATION_OFFICER: 'Verification Officer',
  CREDIT_ANALYST: 'Credit Analyst',
  APPROVER: 'Approver',
  LETTER_OFFICER: 'Letter Officer',
  LETTER_TEAM_LEADER: 'Letter Team Leader',
  DISBURSEMENT_OFFICER: 'Disbursement Officer',
  BUSINESS_ADMIN: 'Business Administrator',
  USER_ADMIN: 'User Administrator',
  MONITORING_USER: 'Monitoring User',
};

export function navItemsFor(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}
