import { describe, expect, it } from 'vitest';
import { AppError } from '../../src/common/errors';
import { TICKET_STATUSES } from '../../src/modules/tickets/tickets.types';
import {
  TICKET_TRANSITIONS,
  assertRemarks,
  assertTransition,
  getAllowedTransitions,
} from '../../src/modules/tickets/tickets.workflow';

function expectAppError(fn: () => unknown, code: string, status: number): void {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).code).toBe(code);
    expect((err as AppError).httpStatus).toBe(status);
    return;
  }
  throw new Error(`expected ${code} to be thrown`);
}

describe('tickets.workflow - allowed transitions', () => {
  it('[UT-HD-001] allows AGENT to start an ASSIGNED ticket (ASSIGNED → IN_PROGRESS) without remarks', () => {
    const rule = assertTransition('ASSIGNED', 'IN_PROGRESS', 'AGENT');
    expect(rule.requiresRemarks).toBe(false);
  });

  it('[UT-HD-002] allows AGENT to put a ticket on hold (IN_PROGRESS → ON_HOLD) and requires remarks', () => {
    expect(assertTransition('IN_PROGRESS', 'ON_HOLD', 'AGENT').requiresRemarks).toBe(true);
  });

  it('[UT-HD-003] allows AGENT to resume a ticket (ON_HOLD → IN_PROGRESS)', () => {
    expect(assertTransition('ON_HOLD', 'IN_PROGRESS', 'AGENT').to).toBe('IN_PROGRESS');
  });

  it('[UT-HD-004] allows AGENT to resolve (IN_PROGRESS → RESOLVED) and requires remarks', () => {
    expect(assertTransition('IN_PROGRESS', 'RESOLVED', 'AGENT').requiresRemarks).toBe(true);
  });

  it('[UT-HD-005] allows REQUESTER and SUPERVISOR to close a RESOLVED ticket without remarks', () => {
    expect(assertTransition('RESOLVED', 'CLOSED', 'REQUESTER').requiresRemarks).toBe(false);
    expect(assertTransition('RESOLVED', 'CLOSED', 'SUPERVISOR').requiresRemarks).toBe(false);
  });

  it('[UT-HD-006] allows REQUESTER to reopen a RESOLVED ticket and requires remarks', () => {
    expect(assertTransition('RESOLVED', 'REOPENED', 'REQUESTER').requiresRemarks).toBe(true);
  });

  it('[UT-HD-007] allows AGENT to restart a REOPENED ticket (REOPENED → IN_PROGRESS)', () => {
    expect(assertTransition('REOPENED', 'IN_PROGRESS', 'AGENT').to).toBe('IN_PROGRESS');
  });

  it('[UT-HD-008] allows SUPERVISOR to reject a NEW ticket and requires remarks', () => {
    expect(assertTransition('NEW', 'REJECTED', 'SUPERVISOR').requiresRemarks).toBe(true);
  });

  it('[UT-HD-009] allows SYSTEM (auto-assign), SUPERVISOR and AGENT to assign a NEW ticket', () => {
    for (const actor of ['SYSTEM', 'SUPERVISOR', 'AGENT'] as const) {
      expect(assertTransition('NEW', 'ASSIGNED', actor).to).toBe('ASSIGNED');
    }
  });
});

describe('tickets.workflow - illegal transitions', () => {
  it('[UT-HD-010] rejects transition NEW → REJECTED for REQUESTER (role not allowed)', () => {
    expectAppError(() => assertTransition('NEW', 'REJECTED', 'REQUESTER'), 'INVALID_STATE_TRANSITION', 409);
  });

  it('[UT-HD-011] rejects every transition out of terminal statuses CLOSED and REJECTED', () => {
    for (const from of ['CLOSED', 'REJECTED'] as const) {
      for (const to of TICKET_STATUSES) {
        expectAppError(() => assertTransition(from, to, 'SUPERVISOR'), 'INVALID_STATE_TRANSITION', 409);
      }
    }
  });

  it('[UT-HD-012] rejects transition RESOLVED → NEW for AGENT', () => {
    expectAppError(() => assertTransition('RESOLVED', 'NEW', 'AGENT'), 'INVALID_STATE_TRANSITION', 409);
  });

  it('[UT-HD-013] assertRemarks throws VALIDATION_ERROR (400) when required remarks are missing or blank', () => {
    const rule = assertTransition('NEW', 'REJECTED', 'SUPERVISOR');
    expectAppError(() => assertRemarks(rule, 'NEW', undefined), 'VALIDATION_ERROR', 400);
    expectAppError(() => assertRemarks(rule, 'NEW', '   '), 'VALIDATION_ERROR', 400);
  });

  it('[UT-HD-014] assertRemarks accepts missing remarks when the rule does not require them', () => {
    const rule = assertTransition('ASSIGNED', 'IN_PROGRESS', 'AGENT');
    expect(() => assertRemarks(rule, 'ASSIGNED', undefined)).not.toThrow();
  });
});

describe('tickets.workflow - transition map integrity', () => {
  it('[UT-HD-015] getAllowedTransitions returns only the rules for the given role', () => {
    expect(getAllowedTransitions('RESOLVED', 'REQUESTER').map((r) => r.to)).toEqual(['CLOSED', 'REOPENED']);
    expect(getAllowedTransitions('RESOLVED', 'AGENT')).toEqual([]);
    expect(getAllowedTransitions('NEW', 'SUPERVISOR').map((r) => r.to)).toEqual(['ASSIGNED', 'REJECTED']);
  });

  it('[UT-HD-016] defines an entry for every status and only targets known statuses', () => {
    expect(Object.keys(TICKET_TRANSITIONS).sort()).toEqual([...TICKET_STATUSES].sort());
    for (const rules of Object.values(TICKET_TRANSITIONS)) {
      for (const rule of rules) {
        expect(TICKET_STATUSES).toContain(rule.to);
        expect(rule.roles.length).toBeGreaterThan(0);
      }
    }
  });
});
