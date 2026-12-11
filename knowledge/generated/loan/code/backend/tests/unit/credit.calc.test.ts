import { describe, expect, it } from 'vitest';
import { annuity, calculateLimit, limitAdjustmentRange, limitCeiling, riskBand, tierFor, tob } from '../../src/modules/credit/credit.calc';
import type { CreditParams } from '../../src/modules/parameters/parameters.types';

const TODAY = new Date('2026-03-10T03:00:00.000Z');
const P: CreditParams = {
  AGE_MIN: 21, AGE_MAX: 55, MIN_INCOME: 3_000_000, MIN_EMPLOYMENT_MONTHS: 12, PRODUCT_MIN_AMOUNT: 5_000_000,
  PRODUCT_MAX_AMOUNT: 150_000_000, TENOR_MIN: 6, TENOR_MAX: 60, ANNUAL_RATE: 12, DSR_PERCENT: 40,
  LIMIT_ADJUST_PCT: 20, TIER1_MAX: 25_000_000, TIER2_MAX: 75_000_000,
};
const good = { dateOfBirth: '1990-01-01', requestedAmount: 30_000_000, tenorMonths: 24, monthlyIncome: 15_000_000, employmentStartDate: '2018-01-01' };
const failing = (input: Partial<typeof good>): string[] =>
  tob({ ...good, ...input }, P, TODAY).criteria.filter((c) => c.result === 'FAIL').map((c) => c.criterion);

describe('credit.calc - TOB (BRL-37)', () => {
  it('UT-LON-035 passes when all five criteria pass and returns five criteria (LON-F15)', () => {
    const r = tob(good, P, TODAY);
    expect(r.result).toBe('PASS');
    expect(r.criteria.map((c) => c.criterion)).toEqual(['AGE', 'AMOUNT', 'TENOR', 'INCOME', 'EMPLOYMENT']);
    expect(r.criteria.every((c) => c.message === 'Meets the rule')).toBe(true);
  });

  it('UT-LON-036 fails when any single criterion fails, and names the failing one (LON-F15)', () => {
    expect(failing({ dateOfBirth: '2010-01-01' })).toEqual(['AGE']);
    expect(failing({ requestedAmount: 160_000_000 })).toEqual(['AMOUNT']);
    expect(failing({ tenorMonths: 3 })).toEqual(['TENOR']);
    expect(failing({ monthlyIncome: 2_000_000 })).toEqual(['INCOME']);
    expect(failing({ employmentStartDate: '2025-12-01' })).toEqual(['EMPLOYMENT']);
    expect(tob({ ...good, monthlyIncome: 1 }, P, TODAY).result).toBe('FAIL');
  });

  it('UT-LON-037 boundary values pass exactly at the limit and fail one step outside (LON-F15)', () => {
    expect(failing({ monthlyIncome: 3_000_000 })).toEqual([]);
    expect(failing({ monthlyIncome: 2_999_999 })).toEqual(['INCOME']);
    expect(failing({ employmentStartDate: '2025-03-10' })).toEqual([]);
    expect(failing({ employmentStartDate: '2025-03-11' })).toEqual(['EMPLOYMENT']);
    expect(failing({ requestedAmount: 5_000_000 })).toEqual([]);
    expect(failing({ requestedAmount: 4_999_999 })).toEqual(['AMOUNT']);
    expect(failing({ tenorMonths: 60 })).toEqual([]);
    expect(failing({ tenorMonths: 61 })).toEqual(['TENOR']);
  });

  it('UT-LON-038 uses the parameter values passed in, so a changed parameter changes the result (LON-F15, LON-F30)', () => {
    const strict = { ...P, MIN_INCOME: 20_000_000 };
    expect(tob(good, strict, TODAY).criteria.find((c) => c.criterion === 'INCOME')?.result).toBe('FAIL');
  });
});

describe('credit.calc - instalment and limit (BRL-38, BRL-39, BRL-41)', () => {
  it('UT-LON-039 computes the annuity instalment rounded to the nearest rupiah (LON-F16, LON-F28)', () => {
    expect(annuity(30_000_000, 12, 24)).toBe(1_412_204);
    expect(annuity(100_000_000, 12, 60)).toBe(2_224_445);
  });

  it('UT-LON-040 a 0 percent rate divides the principal evenly and bad input gives 0 (LON-F16, LON-F28)', () => {
    expect(annuity(24_000_000, 0, 24)).toBe(1_000_000);
    expect(annuity(0, 12, 24)).toBe(0);
    expect(annuity(-5, 12, 24)).toBe(0);
    expect(annuity(1_000_000, 12, 0)).toBe(0);
  });

  it('UT-LON-041 limit is the requested amount when repayment capacity is larger (LON-F16)', () => {
    // income 15M x 40% = 6M - 1M obligations = 5M x 24 = 120M affordability
    expect(calculateLimit(15_000_000, 1_000_000, 30_000_000, 24, P)).toEqual({ maxInstalment: 5_000_000, affordability: 120_000_000, limit: 30_000_000 });
  });

  it('UT-LON-042 limit is capped by affordability and by the product maximum (LON-F16)', () => {
    expect(calculateLimit(5_000_000, 1_000_000, 30_000_000, 24, P).limit).toBe(24_000_000);
    expect(calculateLimit(100_000_000, 0, 300_000_000, 60, P).limit).toBe(150_000_000);
  });

  it('UT-LON-043 limit is 0 when obligations use up the share of income available for instalments (LON-F16)', () => {
    expect(calculateLimit(5_000_000, 2_000_000, 30_000_000, 24, P)).toEqual({ maxInstalment: 0, affordability: 0, limit: 0 });
    expect(calculateLimit(5_000_000, 3_000_000, 30_000_000, 24, P)).toEqual({ maxInstalment: 0, affordability: 0, limit: 0 });
  });

  it('UT-LON-044 the adjusted limit must stay inside plus or minus the allowed percentage and never above the ceiling (LON-F17)', () => {
    expect(limitAdjustmentRange(100_000_000, 20)).toEqual({ min: 80_000_000, max: 120_000_000 });
    expect(limitAdjustmentRange(100_000_000, 0)).toEqual({ min: 100_000_000, max: 100_000_000 });
    expect(limitAdjustmentRange(0, 20)).toEqual({ min: 0, max: 0 });
    expect(limitCeiling(30_000_000, P)).toBe(30_000_000);
    expect(limitCeiling(200_000_000, P)).toBe(150_000_000);
  });
});

describe('credit.calc - risk band and approval tier (BRL-43, BRL-45)', () => {
  it('UT-LON-045 maps the score to bands A to D with boundaries 750, 600 and 450 (LON-F18)', () => {
    expect([1000, 750, 749, 600, 599, 450, 449, 0].map(riskBand)).toEqual(['A', 'A', 'B', 'B', 'C', 'C', 'D', 'D']);
  });

  it('UT-LON-046 maps the amount to approval tier 1, 2 or 3 with boundaries 25,000,000 and 75,000,000 (LON-F19)', () => {
    expect(tierFor(25_000_000, P)).toBe(1);
    expect(tierFor(25_000_001, P)).toBe(2);
    expect(tierFor(75_000_000, P)).toBe(2);
    expect(tierFor(75_000_001, P)).toBe(3);
    expect(tierFor(5_000_000, P)).toBe(1);
  });
});
