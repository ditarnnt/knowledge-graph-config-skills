/**
 * Implements: TC-12, DEC-010, LON-F06, LON-F07, LON-F10, LON-F14, LON-F19, LON-F20, LON-F21, LON-F22, LON-F23,
 *             LON-F26, LON-F29
 * The ONE workflow map (22 transitions + the four recontest restore targets). It drives every status change
 * in the API (assertTransition) and, through allowedActions, the UI buttons - the UI never re-implements it.
 */
import { Errors } from '../../common/errors';
import type { ActorRole } from '../../common/actor';
import type { ApplicationStatus } from '../../common/types';

export interface Transition {
  to: ApplicationStatus;
  roles: readonly ActorRole[];
  requiresReason: boolean;
}

const t = (to: ApplicationStatus, roles: ActorRole[], requiresReason = false): Transition => ({ to, roles, requiresReason });

export const WORKFLOW: Readonly<Record<ApplicationStatus, readonly Transition[]>> = {
  DRAFT: [t('SUBMITTED', ['SALES_OFFICER'])],
  SUBMITTED: [t('DATA_CHECK', ['SALES_SUPERVISOR']), t('RETURNED', ['SALES_SUPERVISOR'], true)],
  RETURNED: [t('SUBMITTED', ['SALES_OFFICER'])],
  DATA_CHECK: [t('VERIFICATION', ['SYSTEM']), t('REJECTED', ['CREDIT_ANALYST'], true)],
  VERIFICATION: [t('CREDIT', ['SYSTEM', 'CREDIT_ANALYST']), t('REJECTED', ['SYSTEM', 'CREDIT_ANALYST'], true)],
  CREDIT: [t('APPROVAL', ['CREDIT_ANALYST']), t('REJECTED', ['CREDIT_ANALYST'], true)],
  APPROVAL: [t('SKK_REVIEW', ['APPROVER']), t('REJECTED', ['APPROVER'], true), t('CREDIT', ['APPROVER'], true)],
  SKK_REVIEW: [t('OFFER_SENT', ['LETTER_TEAM_LEADER'])],
  OFFER_SENT: [t('PK_REVIEW', ['APPLICANT']), t('DECLINED', ['APPLICANT']), t('EXPIRED', ['SYSTEM'])],
  PK_REVIEW: [t('PRE_DISB', ['LETTER_TEAM_LEADER'])],
  PRE_DISB: [t('DISBURSED', ['DISBURSEMENT_OFFICER'])],
  DISBURSED: [],
  REJECTED: [t('RECONTEST', ['SALES_SUPERVISOR', 'CREDIT_ANALYST'], true)],
  RECONTEST: [
    t('REJECTED', ['APPROVER'], true),
    t('DATA_CHECK', ['APPROVER'], true),
    t('VERIFICATION', ['APPROVER'], true),
    t('CREDIT', ['APPROVER'], true),
    t('APPROVAL', ['APPROVER'], true),
  ],
  DECLINED: [],
  EXPIRED: [],
};

/** Number of distinct (from, to) pairs documented in TSD section 5.1 (22) + 4 recontest restore targets. */
export const TRANSITION_COUNT = Object.values(WORKFLOW).reduce((n, list) => n + list.length, 0);

export function findTransition(from: ApplicationStatus, to: ApplicationStatus): Transition | undefined {
  return WORKFLOW[from].find((x) => x.to === to);
}

/**
 * Throws INVALID_STATE_TRANSITION when the move is not in the map, the actor role is not allowed,
 * and VALIDATION_ERROR when a mandatory reason is missing.
 */
export function assertTransition(from: ApplicationStatus, to: ApplicationStatus, role: ActorRole, remarks?: string | null): void {
  const found = findTransition(from, to);
  if (!found) {
    throw Errors.invalidTransition(`Status ${from} cannot move to ${to}`, [
      { field: 'status', issue: `Allowed from ${from}: ${WORKFLOW[from].map((x) => x.to).join(', ') || 'none'}` },
    ]);
  }
  if (!found.roles.includes(role)) {
    throw Errors.invalidTransition(`Role ${role} cannot move an application from ${from} to ${to}`);
  }
  if (found.requiresReason && !(remarks && remarks.trim())) {
    throw Errors.validation('A reason is required', [{ field: 'reason', issue: 'Required' }]);
  }
}
