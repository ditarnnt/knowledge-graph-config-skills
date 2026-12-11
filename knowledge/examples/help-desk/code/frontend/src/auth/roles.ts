/** Role-aware navigation. The backend enforces the same rules - this only shapes the UI. */
import type { Role } from '../api/types';

export interface NavItem {
  to: string;
  label: string;
  roles: Role[];
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/tickets/mine', label: 'My tickets', roles: ['REQUESTER'] },
  { to: '/tickets/new', label: 'New ticket', roles: ['REQUESTER'] },
  { to: '/queue', label: 'My queue', roles: ['AGENT'] },
  { to: '/dashboard', label: 'Dashboard', roles: ['SUPERVISOR', 'ADMIN'] },
  { to: '/tickets', label: 'All tickets', roles: ['SUPERVISOR', 'ADMIN'] },
  { to: '/audit', label: 'Audit log', roles: ['SUPERVISOR', 'ADMIN'] },
  { to: '/admin/categories', label: 'Categories', roles: ['ADMIN'] },
  { to: '/admin/parameters', label: 'Parameters', roles: ['ADMIN'] },
  { to: '/admin/users', label: 'Users', roles: ['ADMIN'] },
];

export const HOME_BY_ROLE: Record<Role, string> = {
  REQUESTER: '/tickets/mine',
  AGENT: '/queue',
  SUPERVISOR: '/dashboard',
  ADMIN: '/dashboard',
};

export const ROLE_LABELS: Record<Role, string> = {
  REQUESTER: 'Requester',
  AGENT: 'Agent',
  SUPERVISOR: 'Supervisor',
  ADMIN: 'Administrator',
};

export function navItemsFor(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}
