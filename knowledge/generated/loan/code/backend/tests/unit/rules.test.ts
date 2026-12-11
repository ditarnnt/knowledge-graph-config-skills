import { describe, expect, it } from 'vitest';
import { CHECK_TYPES, type CheckType } from '../../src/common/types';
import { canProceed, exhausted } from '../../src/modules/checks/checks.rules';
import type { CheckResult, CheckRow } from '../../src/modules/checks/checks.types';
import { allMet, requirements, type RequirementFacts } from '../../src/modules/disbursement/disbursement.rules';
import { overall } from '../../src/modules/verification/verification.rules';

function row(type: CheckType, result: CheckResult = 'CLEAR', extra: Partial<CheckRow> = {}): CheckRow {
  return {
    id: 1, applicationId: 1, checkType: type, result, reference: null, message: null, retryCount: 0,
    checkedAt: '2026-03-10T00:00:00.000Z', hitDecision: null, hitReason: null, decidedBy: null, decidedAt: null, ...extra,
  };
}
const allClear = (): CheckRow[] => CHECK_TYPES.map((t) => row(t));
const replace = (rows: CheckRow[], type: CheckType, r: CheckRow): CheckRow[] => rows.map((x) => (x.checkType === type ? r : x));

describe('checks.rules - when the application may leave data checking (BRL-26, BRL-27)', () => {
  it('UT-LON-047 proceeds when all nine checks are Clear (LON-F10)', () => {
    expect(canProceed(allClear(), false, false)).toBe(true);
  });

  it('UT-LON-048 does not proceed while a check is missing or still in Error (LON-F08, LON-F09)', () => {
    expect(canProceed(allClear().slice(1), false, false)).toBe(false);
    expect(canProceed([], false, false)).toBe(false);
    expect(canProceed(replace(allClear(), 'SLIK_RULES', row('SLIK_RULES', 'ERROR')), false, false)).toBe(false);
  });

  it('UT-LON-049 a Hit proceeds only after the Credit Analyst decided PROCEED, not when undecided or REJECT (LON-F10)', () => {
    expect(canProceed(replace(allClear(), 'DHN', row('DHN', 'HIT')), false, false)).toBe(false);
    expect(canProceed(replace(allClear(), 'DHN', row('DHN', 'HIT', { hitDecision: 'REJECT' })), false, false)).toBe(false);
    expect(canProceed(replace(allClear(), 'DHN', row('DHN', 'HIT', { hitDecision: 'PROCEED' })), false, false)).toBe(true);
  });

  it('UT-LON-050 when EDD was triggered the EDD task must be completed first (LON-F11)', () => {
    const rows = replace(allClear(), 'AML', row('AML', 'HIT', { hitDecision: 'PROCEED' }));
    expect(canProceed(rows, true, false)).toBe(false);
    expect(canProceed(rows, true, true)).toBe(true);
  });

  it('UT-LON-051 a check is exhausted only when it is in Error after the last allowed retry (LON-F08, LON-F09)', () => {
    expect(exhausted(row('DHN', 'ERROR', { retryCount: 3 }), 3)).toBe(true);
    expect(exhausted(row('DHN', 'ERROR', { retryCount: 2 }), 3)).toBe(false);
    expect(exhausted(row('DHN', 'CLEAR', { retryCount: 3 }), 3)).toBe(false);
    expect(exhausted(row('DHN', 'ERROR', { retryCount: 0 }), 0)).toBe(true);
  });
});

describe('verification.rules - overall result (BRL-33)', () => {
  it('UT-LON-052 stays undecided until every verification is recorded (LON-F14)', () => {
    expect(overall([])).toBeNull();
    expect(overall(['PASSED', null])).toBeNull();
    expect(overall([null, null])).toBeNull();
  });

  it('UT-LON-053 all Passed gives Verified, any Failed gives Not verified, an Inconclusive without Failed gives Refer (LON-F14)', () => {
    expect(overall(['PASSED', 'PASSED', 'PASSED'])).toBe('VERIFIED');
    expect(overall(['PASSED', 'FAILED', 'PASSED'])).toBe('NOT_VERIFIED');
    expect(overall(['PASSED', 'INCONCLUSIVE'])).toBe('REFER');
    expect(overall(['INCONCLUSIVE', 'FAILED'])).toBe('NOT_VERIFIED');
  });
});

describe('disbursement.rules - the four requirements (BRL-57)', () => {
  const met: RequirementFacts = { pkApproved: true, insuranceGenerated: true, copTotal: 5, copTicked: 5, offerAccepted: true, offerExpiredBeforeAnswer: false };

  it('UT-LON-054 disbursement is allowed only when all four requirements are Met (LON-F25)', () => {
    const list = requirements(met);
    expect(list.map((r) => r.code)).toEqual(['PK_APPROVED', 'INSURANCE_GENERATED', 'COP_COMPLETE', 'OFFER_ACCEPTED']);
    expect(allMet(list)).toBe(true);
  });

  it('UT-LON-055 each requirement alone blocks disbursement when it is not met (LON-F25)', () => {
    const cases: Array<[Partial<RequirementFacts>, string]> = [
      [{ pkApproved: false }, 'PK_APPROVED'],
      [{ insuranceGenerated: false }, 'INSURANCE_GENERATED'],
      [{ copTicked: 4 }, 'COP_COMPLETE'],
      [{ offerAccepted: false }, 'OFFER_ACCEPTED'],
      [{ offerExpiredBeforeAnswer: true }, 'OFFER_ACCEPTED'],
    ];
    for (const [change, code] of cases) {
      const list = requirements({ ...met, ...change });
      expect(allMet(list), code).toBe(false);
      expect(list.filter((r) => !r.met).map((r) => r.code)).toEqual([code]);
    }
  });

  it('UT-LON-056 an empty checklist is never complete (LON-F25)', () => {
    const list = requirements({ ...met, copTotal: 0, copTicked: 0 });
    expect(list.find((r) => r.code === 'COP_COMPLETE')?.met).toBe(false);
  });
});
