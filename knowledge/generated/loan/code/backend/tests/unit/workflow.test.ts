import { describe, expect, it } from 'vitest';
import { AppError } from '../../src/common/errors';
import { APPLICATION_STATUSES, type ApplicationStatus } from '../../src/common/types';
import type { ActorRole } from '../../src/common/actor';
import { TRANSITION_COUNT, WORKFLOW, assertTransition, findTransition } from '../../src/modules/applications/applications.workflow';

function expectAppError(fn: () => unknown, code: string, status: number): AppError {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).code).toBe(code);
    expect((err as AppError).httpStatus).toBe(status);
    return err as AppError;
  }
  throw new Error(`expected ${code} to be thrown`);
}

describe('applications.workflow - the one status map (DEC-010)', () => {
  it('UT-LON-012 allows the happy path from DRAFT to DISBURSED with the right role at every step (LON-F06, LON-F07, LON-F20, LON-F26)', () => {
    const path: Array<[ApplicationStatus, ApplicationStatus, ActorRole, string?]> = [
      ['DRAFT', 'SUBMITTED', 'SALES_OFFICER'],
      ['SUBMITTED', 'DATA_CHECK', 'SALES_SUPERVISOR'],
      ['DATA_CHECK', 'VERIFICATION', 'SYSTEM'],
      ['VERIFICATION', 'CREDIT', 'SYSTEM'],
      ['CREDIT', 'APPROVAL', 'CREDIT_ANALYST'],
      ['APPROVAL', 'SKK_REVIEW', 'APPROVER'],
      ['SKK_REVIEW', 'OFFER_SENT', 'LETTER_TEAM_LEADER'],
      ['OFFER_SENT', 'PK_REVIEW', 'APPLICANT'],
      ['PK_REVIEW', 'PRE_DISB', 'LETTER_TEAM_LEADER'],
      ['PRE_DISB', 'DISBURSED', 'DISBURSEMENT_OFFICER'],
    ];
    for (const [from, to, role, reason] of path) {
      expect(() => assertTransition(from, to, role, reason), `${from} -> ${to}`).not.toThrow();
    }
  });

  it('UT-LON-013 rejects a role that is not allowed for the move with INVALID_STATE_TRANSITION 409 (LON-F07, LON-F20)', () => {
    expectAppError(() => assertTransition('SUBMITTED', 'DATA_CHECK', 'SALES_OFFICER'), 'INVALID_STATE_TRANSITION', 409);
    expectAppError(() => assertTransition('APPROVAL', 'SKK_REVIEW', 'CREDIT_ANALYST'), 'INVALID_STATE_TRANSITION', 409);
    expectAppError(() => assertTransition('PRE_DISB', 'DISBURSED', 'SALES_SUPERVISOR'), 'INVALID_STATE_TRANSITION', 409);
  });

  it('UT-LON-014 rejects a move that is not in the map and lists the allowed targets (LON-F06)', () => {
    const err = expectAppError(() => assertTransition('DRAFT', 'APPROVAL', 'SALES_OFFICER'), 'INVALID_STATE_TRANSITION', 409);
    expect(err.details?.[0].issue).toContain('SUBMITTED');
    const terminal = expectAppError(() => assertTransition('DISBURSED', 'DRAFT', 'SYSTEM'), 'INVALID_STATE_TRANSITION', 409);
    expect(terminal.details?.[0].issue).toContain('none');
  });

  it('UT-LON-015 requires a reason for return and reject moves, and a blank reason does not count (LON-F07, LON-F10, LON-F20)', () => {
    expectAppError(() => assertTransition('SUBMITTED', 'RETURNED', 'SALES_SUPERVISOR'), 'VALIDATION_ERROR', 400);
    expectAppError(() => assertTransition('SUBMITTED', 'RETURNED', 'SALES_SUPERVISOR', '   '), 'VALIDATION_ERROR', 400);
    expectAppError(() => assertTransition('APPROVAL', 'REJECTED', 'APPROVER', null), 'VALIDATION_ERROR', 400);
    expect(() => assertTransition('SUBMITTED', 'RETURNED', 'SALES_SUPERVISOR', 'Income letter unreadable')).not.toThrow();
  });

  it('UT-LON-016 the three terminal statuses DISBURSED, DECLINED and EXPIRED have no outgoing move (LON-F22, LON-F26)', () => {
    for (const status of ['DISBURSED', 'DECLINED', 'EXPIRED'] as const) expect(WORKFLOW[status]).toEqual([]);
  });

  it('UT-LON-017 a rejected application can start a recontest and an Approver restores it to one of five targets (LON-F29)', () => {
    expect(() => assertTransition('REJECTED', 'RECONTEST', 'SALES_SUPERVISOR', 'New income letter')).not.toThrow();
    expect(() => assertTransition('REJECTED', 'RECONTEST', 'CREDIT_ANALYST', 'New income letter')).not.toThrow();
    expectAppError(() => assertTransition('REJECTED', 'RECONTEST', 'SALES_OFFICER', 'x'), 'INVALID_STATE_TRANSITION', 409);
    const targets = WORKFLOW.RECONTEST.map((t) => t.to).sort();
    expect(targets).toEqual(['APPROVAL', 'CREDIT', 'DATA_CHECK', 'REJECTED', 'VERIFICATION']);
    for (const t of WORKFLOW.RECONTEST) {
      expect(t.roles).toEqual(['APPROVER']);
      expect(t.requiresReason).toBe(true);
    }
  });

  it('UT-LON-018 the offer can be answered by the Applicant or expire by the System only (LON-F22)', () => {
    expect(findTransition('OFFER_SENT', 'DECLINED')?.roles).toEqual(['APPLICANT']);
    expect(findTransition('OFFER_SENT', 'EXPIRED')?.roles).toEqual(['SYSTEM']);
    expectAppError(() => assertTransition('OFFER_SENT', 'EXPIRED', 'APPLICANT'), 'INVALID_STATE_TRANSITION', 409);
  });

  it('UT-LON-019 every status has an entry and every target is a known status (LON-F37)', () => {
    expect(Object.keys(WORKFLOW).sort()).toEqual([...APPLICATION_STATUSES].sort());
    for (const list of Object.values(WORKFLOW)) {
      for (const t of list) expect(APPLICATION_STATUSES).toContain(t.to);
    }
    expect(TRANSITION_COUNT).toBe(Object.values(WORKFLOW).reduce((n, l) => n + l.length, 0));
  });
});
