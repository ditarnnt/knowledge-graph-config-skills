import { describe, expect, it } from 'vitest';
import { MockCemtexAdapter } from '../../src/adapters/mock/mockCemtex';
import { MockCheckAdapter } from '../../src/adapters/mock/mockCheck';
import { MockCoreBankingAdapter } from '../../src/adapters/mock/mockCoreBanking';
import { MockScoringAdapter } from '../../src/adapters/mock/mockScoring';
import {
  CHECK_BY_UNITS_DIGIT,
  cemtexFails,
  checkOutcome,
  coreBankingFails,
  scoreOutcome,
} from '../../src/adapters/mock/mockOutcome';
import { CHECK_TYPES } from '../../src/common/types';
import { nid } from '../helpers/testApp';

const entries = Object.entries(CHECK_BY_UNITS_DIGIT);

describe('mock outcome table (ASM-045)', () => {
  it('UT-LON-001 tens digit 8 gives a Hit only for the check chosen by the units digit (LON-F08, LON-F09)', () => {
    expect(entries).toHaveLength(9);
    for (const [digit, chosen] of entries) {
      const id = nid(700, `8${digit}`);
      for (const type of CHECK_TYPES) {
        expect(checkOutcome(type, id, 0), `${type} with tail 8${digit}`).toBe(type === chosen ? 'HIT' : 'CLEAR');
      }
    }
  });

  it('UT-LON-002 tens digit 9 is a persistent Error on every attempt (LON-F08, LON-F09)', () => {
    const id = nid(700, '97');
    for (const attempt of [0, 1, 2, 3, 10]) expect(checkOutcome('SLIK_RULES', id, attempt)).toBe('ERROR');
    expect(checkOutcome('DHN', id, 0)).toBe('CLEAR');
  });

  it('UT-LON-003 tens digit 7 is a transient Error: first call Error, the first retry Clear (LON-F08, LON-F09)', () => {
    const id = nid(700, '77');
    expect(checkOutcome('SLIK_RULES', id, 0)).toBe('ERROR');
    expect(checkOutcome('SLIK_RULES', id, 1)).toBe('CLEAR');
    expect(checkOutcome('SLIK_RULES', id, 2)).toBe('CLEAR');
  });

  it('UT-LON-004 any other ending is Clear for all nine checks: tens digit below 7, units digit 0 (LON-F08, LON-F09)', () => {
    for (const tail of ['00', '01', '19', '58', '60', '80', '90', '70', '10', '20']) {
      // 80, 90 and 70 have units digit 0, which names no check; the others have a tens digit below 7
      for (const type of CHECK_TYPES) {
        expect(checkOutcome(type, nid(700, tail), 0), `${type} tail ${tail}`).toBe('CLEAR');
      }
    }
  });

  it('UT-LON-005 the score is the three digits before the last two digits (LON-F18)', () => {
    expect(scoreOutcome(nid(700, '00'), 0)).toEqual({ ok: true, score: 700 });
    expect(scoreOutcome(nid(750, '00'), 0)).toEqual({ ok: true, score: 750 });
    expect(scoreOutcome(nid(5, '00'), 0)).toEqual({ ok: true, score: 5 });
    expect(scoreOutcome(nid(0, '00'), 0)).toEqual({ ok: true, score: 0 });
  });

  it('UT-LON-006 ending 90 is a persistent scoring Error and ending 70 a transient one (LON-F18)', () => {
    expect(scoreOutcome(nid(700, '90'), 0)).toEqual({ ok: false });
    expect(scoreOutcome(nid(700, '90'), 5)).toEqual({ ok: false });
    expect(scoreOutcome(nid(700, '70'), 0)).toEqual({ ok: false });
    expect(scoreOutcome(nid(700, '70'), 1)).toEqual({ ok: true, score: 700 });
  });

  it('UT-LON-007 ending 10 fails core banking and ending 20 fails CEMTEX, nothing else does (LON-F26, LON-NF11)', () => {
    expect(coreBankingFails(nid(700, '10'))).toBe(true);
    expect(cemtexFails(nid(700, '20'))).toBe(true);
    expect(coreBankingFails(nid(700, '20'))).toBe(false);
    expect(cemtexFails(nid(700, '10'))).toBe(false);
    expect(coreBankingFails(nid(700, '00'))).toBe(false);
  });
});

describe('mock adapters', () => {
  it('UT-LON-008 the check adapter returns a reference, a message and the table outcome (LON-F08, LON-NF11)', () => {
    const adapter = new MockCheckAdapter();
    const clear = adapter.run('DHN', { applicationId: 7, nationalId: nid(700, '00') }, 0);
    expect(clear).toEqual({ result: 'CLEAR', reference: 'DHN-000007', message: 'No match (mock)' });
    const hit = adapter.run('AML', { applicationId: 7, nationalId: nid(700, '88') }, 0);
    expect(hit.result).toBe('HIT');
    expect(hit.message).toContain('screening list');
    const error = adapter.run('SLIK_RULES', { applicationId: 7, nationalId: nid(700, '97') }, 0);
    expect(error.result).toBe('ERROR');
    expect(error.message).toContain('unavailable');
  });

  it('UT-LON-009 the scoring adapter returns a score or an unavailable message (LON-F18, LON-NF11)', () => {
    const adapter = new MockScoringAdapter();
    expect(adapter.score({ applicationId: 1, nationalId: nid(640, '00') }, 0)).toEqual({ ok: true, score: 640 });
    const failed = adapter.score({ applicationId: 1, nationalId: nid(640, '90') }, 0);
    expect(failed.ok).toBe(false);
  });

  it('UT-LON-010 the core banking adapter builds LNyy + 8-digit account numbers and fails on ending 10 (LON-F26, LON-NF11)', () => {
    const adapter = new MockCoreBankingAdapter();
    const ok = adapter.createLoanAccount({ applicationId: 42, nationalId: nid(700, '00'), amount: 1, tenorMonths: 12, year: 2026 });
    expect(ok).toEqual({ ok: true, loanAccountNo: 'LN2600000042' });
    const bad = adapter.createLoanAccount({ applicationId: 42, nationalId: nid(700, '10'), amount: 1, tenorMonths: 12, year: 2026 });
    expect(bad.ok).toBe(false);
  });

  it('UT-LON-011 the CEMTEX adapter writes a pipe-separated record and fails on ending 20 (LON-F26, LON-NF11)', () => {
    const adapter = new MockCemtexAdapter();
    const ok = adapter.writeRecord({ nationalId: nid(700, '00'), loanAccountNo: 'LN2600000042', amount: 30_000_000, year: 2026, sequence: 3 });
    expect(ok).toEqual({ ok: true, reference: 'CMX-2026-000003', record: 'CMX-2026-000003|LN2600000042|30000000|IDR' });
    const bad = adapter.writeRecord({ nationalId: nid(700, '20'), loanAccountNo: 'LN2600000042', amount: 1, year: 2026, sequence: 3 });
    expect(bad.ok).toBe(false);
  });
});
