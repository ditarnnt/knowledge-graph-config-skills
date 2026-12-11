/**
 * Implements: TC-22, LON-F30, LON-F34, ENT-21
 */
export type ParameterType = 'INTEGER' | 'DECIMAL' | 'TEXT';

export interface ParameterDefinition {
  valueType: ParameterType;
  defaultValue: string;
  min: number | null;
  max: number | null;
  description: string;
}

export interface ParameterRow {
  key: string;
  value: string;
  valueType: ParameterType;
  minValue: number | null;
  maxValue: number | null;
  description: string;
  updatedBy: number | null;
  updatedAt: string;
}

/** Typed snapshot of the parameters that business calculations read (BRL-paramsnap). */
export interface CreditParams {
  AGE_MIN: number;
  AGE_MAX: number;
  MIN_INCOME: number;
  MIN_EMPLOYMENT_MONTHS: number;
  PRODUCT_MIN_AMOUNT: number;
  PRODUCT_MAX_AMOUNT: number;
  TENOR_MIN: number;
  TENOR_MAX: number;
  ANNUAL_RATE: number;
  DSR_PERCENT: number;
  LIMIT_ADJUST_PCT: number;
  TIER1_MAX: number;
  TIER2_MAX: number;
}

export const CREDIT_PARAM_KEYS: ReadonlyArray<keyof CreditParams> = [
  'AGE_MIN',
  'AGE_MAX',
  'MIN_INCOME',
  'MIN_EMPLOYMENT_MONTHS',
  'PRODUCT_MIN_AMOUNT',
  'PRODUCT_MAX_AMOUNT',
  'TENOR_MIN',
  'TENOR_MAX',
  'ANNUAL_RATE',
  'DSR_PERCENT',
  'LIMIT_ADJUST_PCT',
  'TIER1_MAX',
  'TIER2_MAX',
];
