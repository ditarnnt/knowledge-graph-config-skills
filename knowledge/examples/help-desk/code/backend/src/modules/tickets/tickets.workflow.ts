/**
 * Ticket state machine - the ONLY place that defines which status changes are legal.
 *
 *   NEW -> ASSIGNED -> IN_PROGRESS <-> ON_HOLD
 *                      IN_PROGRESS -> RESOLVED -> CLOSED
 *   NEW -> REJECTED                    RESOLVED -> REOPENED -> IN_PROGRESS
 *
 * Each rule lists the roles allowed to perform it and whether remarks are mandatory.
 * Services call `assertTransition(from, to, actor)`; anything not listed is rejected with
 * INVALID_STATE_TRANSITION (409). Ownership ("is this MY ticket") is checked by the service.
 */
import { Errors } from '../../common/errors';
import type { Role } from '../../common/types';
import type { TicketStatus } from './tickets.types';

/** 'SYSTEM' is used for automatic actions such as auto-assignment. */
export type WorkflowActor = Role | 'SYSTEM';

export interface TransitionRule {
  to: TicketStatus;
  roles: readonly WorkflowActor[];
  requiresRemarks: boolean;
}

export const TICKET_TRANSITIONS: Readonly<Record<TicketStatus, readonly TransitionRule[]>> = {
  NEW: [
    // Assignment happens through POST /tickets/:id/assign, POST /tickets/next or auto-assign.
    { to: 'ASSIGNED', roles: ['SUPERVISOR', 'AGENT', 'SYSTEM'], requiresRemarks: false },
    { to: 'REJECTED', roles: ['SUPERVISOR'], requiresRemarks: true },
  ],
  ASSIGNED: [{ to: 'IN_PROGRESS', roles: ['AGENT'], requiresRemarks: false }],
  IN_PROGRESS: [
    { to: 'ON_HOLD', roles: ['AGENT'], requiresRemarks: true },
    { to: 'RESOLVED', roles: ['AGENT'], requiresRemarks: true },
  ],
  ON_HOLD: [{ to: 'IN_PROGRESS', roles: ['AGENT'], requiresRemarks: false }],
  RESOLVED: [
    { to: 'CLOSED', roles: ['REQUESTER', 'SUPERVISOR'], requiresRemarks: false },
    { to: 'REOPENED', roles: ['REQUESTER'], requiresRemarks: true },
  ],
  REOPENED: [{ to: 'IN_PROGRESS', roles: ['AGENT'], requiresRemarks: false }],
  CLOSED: [],
  REJECTED: [],
};

/** Statuses that count against an agent's capacity (MAX_OPEN_TICKETS_PER_AGENT). */
export const OPEN_STATUSES: readonly TicketStatus[] = ['ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'REOPENED'];
/** Statuses in which work is still pending (used for SLA / overdue). */
export const ACTIVE_STATUSES: readonly TicketStatus[] = ['NEW', ...OPEN_STATUSES];
/** End states - no further changes, comments or attachments. */
export const TERMINAL_STATUSES: readonly TicketStatus[] = ['CLOSED', 'REJECTED'];
/** Statuses in which a supervisor may move the ticket to another agent without changing status. */
export const REASSIGNABLE_STATUSES: readonly TicketStatus[] = OPEN_STATUSES;
/** Statuses an agent still has to start working on (served first by "Get next ticket"). */
export const WAITING_FOR_AGENT_STATUSES: readonly TicketStatus[] = ['ASSIGNED', 'REOPENED'];
/** Transitions that are performed via the generic transitions endpoint (assignment has its own). */
export const MANUAL_TRANSITION_TARGETS = ['IN_PROGRESS', 'ON_HOLD', 'RESOLVED', 'CLOSED', 'REJECTED', 'REOPENED'] as const;

export function findTransition(from: TicketStatus, to: TicketStatus): TransitionRule | undefined {
  return TICKET_TRANSITIONS[from].find((rule) => rule.to === to);
}

/**
 * Throws INVALID_STATE_TRANSITION unless `actor` may move a ticket from `from` to `to`.
 * Returns the matching rule so the caller can check `requiresRemarks`.
 */
export function assertTransition(from: TicketStatus, to: TicketStatus, actor: WorkflowActor): TransitionRule {
  const rule = findTransition(from, to);
  if (!rule) {
    throw Errors.invalidTransition(`Transition ${from} -> ${to} is not allowed`, [
      { field: 'toStatus', issue: `Allowed from ${from}: ${TICKET_TRANSITIONS[from].map((r) => r.to).join(', ') || 'none'}` },
    ]);
  }
  if (!rule.roles.includes(actor)) {
    throw Errors.invalidTransition(`Role ${actor} may not perform transition ${from} -> ${to}`, [
      { field: 'toStatus', issue: `Allowed roles: ${rule.roles.join(', ')}` },
    ]);
  }
  return rule;
}

/** Throws VALIDATION_ERROR when the rule requires remarks and none were given. */
export function assertRemarks(rule: TransitionRule, from: TicketStatus, remarks: string | undefined | null): void {
  if (rule.requiresRemarks && (!remarks || remarks.trim().length === 0)) {
    throw Errors.validation(`Remarks are required for ${from} -> ${rule.to}`, [{ field: 'remarks', issue: 'Required' }]);
  }
}

/** All rules the actor could apply from the given status (ownership NOT considered). */
export function getAllowedTransitions(from: TicketStatus, actor: WorkflowActor): TransitionRule[] {
  return TICKET_TRANSITIONS[from].filter((rule) => rule.roles.includes(actor));
}

export const isTerminal = (status: TicketStatus): boolean => TERMINAL_STATUSES.includes(status);
export const isOpen = (status: TicketStatus): boolean => OPEN_STATUSES.includes(status);
export const isActive = (status: TicketStatus): boolean => ACTIVE_STATUSES.includes(status);
