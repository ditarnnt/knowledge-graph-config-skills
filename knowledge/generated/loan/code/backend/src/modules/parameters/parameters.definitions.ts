/**
 * Implements: TC-22, LON-F30, LON-F34, BRL-64
 * The 30 business parameters (TSD section 5.2). Definitions live in code (type, bounds, default);
 * current values live in the `parameters` table and are edited by the Business Administrator.
 */
import type { ParameterDefinition } from './parameters.types';

const int = (defaultValue: string, min: number, max: number, description: string): ParameterDefinition => ({
  valueType: 'INTEGER',
  defaultValue,
  min,
  max,
  description,
});

export const PARAMETER_DEFINITIONS: Readonly<Record<string, ParameterDefinition>> = {
  AGE_MIN: int('21', 18, 40, 'Minimum applicant age (TOB, data validation)'),
  AGE_MAX: int('55', 40, 70, 'Maximum applicant age'),
  MIN_INCOME: int('3000000', 0, 100000000, 'Minimum monthly income (IDR) for TOB'),
  MIN_EMPLOYMENT_MONTHS: int('12', 0, 120, 'Minimum months in current employment for TOB'),
  PRODUCT_MIN_AMOUNT: int('5000000', 1000000, 1000000000, 'Minimum loan amount (IDR)'),
  PRODUCT_MAX_AMOUNT: int('150000000', 1000000, 1000000000, 'Maximum loan amount (IDR)'),
  TENOR_MIN: int('6', 1, 120, 'Minimum tenor (months)'),
  TENOR_MAX: int('60', 1, 120, 'Maximum tenor (months)'),
  ANNUAL_RATE: { valueType: 'DECIMAL', defaultValue: '12.0', min: 0.1, max: 60, description: 'Annual interest rate (%) for the annuity' },
  DSR_PERCENT: int('40', 10, 80, 'Share of income available for instalments (%)'),
  LIMIT_ADJUST_PCT: int('20', 0, 50, 'Allowed limit adjustment (+/- %)'),
  TIER1_MAX: int('25000000', 1000000, 1000000000, 'Upper bound of approval tier 1 (IDR)'),
  TIER2_MAX: int('75000000', 1000000, 1000000000, 'Upper bound of approval tier 2 (IDR)'),
  OFFER_VALID_DAYS: int('7', 1, 30, 'Validity of the offer link (days)'),
  RECONTEST_DAYS: int('30', 1, 90, 'Days after rejection in which a recontest can start'),
  MAX_UPLOAD_MB: int('5', 1, 20, 'Maximum size of an uploaded document (MB)'),
  MAX_CHECK_RETRIES: int('3', 0, 10, 'Retries per failed check'),
  MAX_OPEN_TASKS: int('10', 1, 50, 'Open tasks per user before Get next work is refused and auto assignment skips the user'),
  SESSION_HOURS: int('8', 1, 24, 'Session (token) validity in hours'),
  WORK_DAYS: { valueType: 'TEXT', defaultValue: 'MON,TUE,WED,THU,FRI', min: null, max: null, description: 'Working days for due times' },
  WORK_HOURS: { valueType: 'TEXT', defaultValue: '08:00-17:00', min: null, max: null, description: 'Working hours for due times' },
  TARGET_HOURS_REVIEW: int('8', 1, 200, 'Target working hours: Sales Supervisor review'),
  TARGET_HOURS_CHECK: int('16', 1, 200, 'Target working hours: adverse-result decision (ASM-049)'),
  TARGET_HOURS_EDD: int('24', 1, 200, 'Target working hours: EDD'),
  TARGET_HOURS_VERIFY: int('16', 1, 200, 'Target working hours: each verification'),
  TARGET_HOURS_CREDIT: int('16', 1, 200, 'Target working hours: credit assessment'),
  TARGET_HOURS_APPROVAL: int('16', 1, 200, 'Target working hours: approval and recontest decision'),
  TARGET_HOURS_SKK: int('8', 1, 200, 'Target working hours: each SKK review step'),
  TARGET_HOURS_PK: int('8', 1, 200, 'Target working hours: each PK review step'),
  TARGET_HOURS_DISBURSEMENT: int('8', 1, 200, 'Target working hours: pre-disbursement and disbursement'),
};

export type ParameterKey = keyof typeof PARAMETER_DEFINITIONS;
export const DAY_CODES = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;
