/**
 * Implements: TC-16, TC-20, LON-F15, LON-F16, LON-F17, LON-F18, LON-F19, LON-F28, BRL-37, BRL-38, BRL-39, BRL-40, BRL-41,
 *             BRL-42, BRL-43, ASM-051, ASM-052
 * Pure calculation functions (no database, no clock): TOB, limit, annuity, risk band, tier.
 * All amounts are whole rupiah (ASM-051).
 */
import { ageInYears, monthsBetween } from '../applications/applications.rules';
import type { CreditParams } from '../parameters/parameters.types';

export interface TobInput {
  dateOfBirth: string;
  requestedAmount: number;
  tenorMonths: number;
  monthlyIncome: number;
  employmentStartDate: string;
}

export interface TobCriterion {
  criterion: 'AGE' | 'AMOUNT' | 'TENOR' | 'INCOME' | 'EMPLOYMENT';
  value: number;
  rule: string;
  result: 'PASS' | 'FAIL';
  message: string;
}

export interface TobResult {
  result: 'PASS' | 'FAIL';
  criteria: TobCriterion[];
}

const crit = (criterion: TobCriterion['criterion'], value: number, rule: string, pass: boolean): TobCriterion => ({
  criterion,
  value,
  rule,
  result: pass ? 'PASS' : 'FAIL',
  message: pass ? 'Meets the rule' : `Does not meet the rule: ${rule}`,
});

/** TOB: five criteria, Pass only when all Pass (BRL-37). */
export function tob(input: TobInput, p: CreditParams, today: Date): TobResult {
  const age = ageInYears(input.dateOfBirth, today);
  const months = monthsBetween(input.employmentStartDate, today);
  const criteria = [
    crit('AGE', age, `${p.AGE_MIN} <= age <= ${p.AGE_MAX}`, age >= p.AGE_MIN && age <= p.AGE_MAX),
    crit('AMOUNT', input.requestedAmount, `${p.PRODUCT_MIN_AMOUNT} <= amount <= ${p.PRODUCT_MAX_AMOUNT}`,
      input.requestedAmount >= p.PRODUCT_MIN_AMOUNT && input.requestedAmount <= p.PRODUCT_MAX_AMOUNT),
    crit('TENOR', input.tenorMonths, `${p.TENOR_MIN} <= tenor <= ${p.TENOR_MAX} months`,
      input.tenorMonths >= p.TENOR_MIN && input.tenorMonths <= p.TENOR_MAX),
    crit('INCOME', input.monthlyIncome, `income >= ${p.MIN_INCOME}`, input.monthlyIncome >= p.MIN_INCOME),
    crit('EMPLOYMENT', months, `employment >= ${p.MIN_EMPLOYMENT_MONTHS} months`, months >= p.MIN_EMPLOYMENT_MONTHS),
  ];
  return { result: criteria.every((c) => c.result === 'PASS') ? 'PASS' : 'FAIL', criteria };
}

/** Monthly instalment (annuity), rounded to the nearest rupiah; for a 0 % rate P / n (BRL-41). */
export function annuity(principal: number, annualRatePercent: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRatePercent / 12 / 100;
  if (r === 0) return Math.round(principal / months);
  return Math.round((principal * r) / (1 - Math.pow(1 + r, -months)));
}

/**
 * Calculated limit = min(requested amount, PRODUCT_MAX_AMOUNT, affordability) where
 * affordability = maximum instalment x requested tenor and maximum instalment =
 * floor(income x DSR / 100) - obligations; 0 or less -> limit 0 (BRL-38, ASM-052).
 */
export function calculateLimit(
  income: number,
  obligations: number,
  requestedAmount: number,
  tenorMonths: number,
  p: Pick<CreditParams, 'DSR_PERCENT' | 'PRODUCT_MAX_AMOUNT'>,
): { maxInstalment: number; affordability: number; limit: number } {
  const maxInstalment = Math.floor((income * p.DSR_PERCENT) / 100) - obligations;
  if (maxInstalment <= 0) return { maxInstalment: Math.max(maxInstalment, 0), affordability: 0, limit: 0 };
  const affordability = maxInstalment * tenorMonths;
  return { maxInstalment, affordability, limit: Math.max(0, Math.min(requestedAmount, p.PRODUCT_MAX_AMOUNT, affordability)) };
}

/** Upper bound for an adjusted limit (BRL-39). */
export function limitCeiling(requestedAmount: number, p: Pick<CreditParams, 'PRODUCT_MAX_AMOUNT'>): number {
  return Math.min(requestedAmount, p.PRODUCT_MAX_AMOUNT);
}

/** Adjusted limit must be inside +/- LIMIT_ADJUST_PCT of the calculated limit (BRL-39). */
export function limitAdjustmentRange(calculated: number, pct: number): { min: number; max: number } {
  const delta = Math.floor((calculated * pct) / 100);
  return { min: Math.max(0, calculated - delta), max: calculated + delta };
}

/** Risk band: A >= 750, B 600-749, C 450-599, D < 450 (BRL-43). */
export function riskBand(score: number): 'A' | 'B' | 'C' | 'D' {
  if (score >= 750) return 'A';
  if (score >= 600) return 'B';
  if (score >= 450) return 'C';
  return 'D';
}

/** Approval tier from the credit structure amount (BRL-45). */
export function tierFor(amount: number, p: Pick<CreditParams, 'TIER1_MAX' | 'TIER2_MAX'>): 1 | 2 | 3 {
  if (amount <= p.TIER1_MAX) return 1;
  if (amount <= p.TIER2_MAX) return 2;
  return 3;
}
