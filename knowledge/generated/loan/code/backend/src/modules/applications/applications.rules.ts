/**
 * Implements: TC-12, TC-13, LON-F04, LON-F06, BRL-11, BRL-12, BRL-13, BRL-16, BRL-18
 * Pure rules: application number, field validation, submit completeness. No database access.
 */
import type { ErrorDetail } from '../../common/errors';
import type { CreditParams } from '../parameters/parameters.types';
import { PURPOSES, type ApplicantInput, type ApplicantRow } from './applications.types';

export const MANDATORY_DOC_TYPES = ['KTP', 'NPWP', 'EMPLOYMENT_LETTER', 'PAYSLIP', 'BANK_STATEMENT'] as const;
export type MandatoryDocType = (typeof MANDATORY_DOC_TYPES)[number];

/** Field name shown in the missing-items list for each mandatory document. */
export const DOC_FIELD_NAME: Readonly<Record<MandatoryDocType, string>> = {
  KTP: 'ktp',
  NPWP: 'npwpDocument',
  EMPLOYMENT_LETTER: 'employmentLetter',
  PAYSLIP: 'payslip',
  BANK_STATEMENT: 'bankStatement',
};

/** Application number = "APP-" + year + "-" + sequence padded to 6 digits (BRL-11). */
export function formatApplicationNo(year: number, seq: number): string {
  return `APP-${year}-${String(seq).padStart(6, '0')}`;
}

/** Whole years between two ISO dates (YYYY-MM-DD) at `today`. */
export function ageInYears(dateOfBirth: string, today: Date): number {
  const [y, m, d] = dateOfBirth.split('-').map(Number);
  let age = today.getUTCFullYear() - y;
  const beforeBirthday = today.getUTCMonth() + 1 < m || (today.getUTCMonth() + 1 === m && today.getUTCDate() < d);
  if (beforeBirthday) age -= 1;
  return age;
}

/** Whole months between an ISO start date and `today`. */
export function monthsBetween(startDate: string, today: Date): number {
  const [y, m, d] = startDate.split('-').map(Number);
  let months = (today.getUTCFullYear() - y) * 12 + (today.getUTCMonth() + 1 - m);
  if (today.getUTCDate() < d) months -= 1;
  return Math.max(0, months);
}

const isIsoDate = (v: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

type Bounds = Pick<CreditParams, 'AGE_MIN' | 'AGE_MAX' | 'PRODUCT_MIN_AMOUNT' | 'PRODUCT_MAX_AMOUNT' | 'TENOR_MIN' | 'TENOR_MAX'>;

const MANDATORY_FIELDS: ReadonlyArray<keyof ApplicantInput> = [
  'fullName', 'nationalId', 'dateOfBirth', 'mobilePhone', 'email', 'residentialAddress', 'npwp',
  'employerName', 'position', 'employmentStartDate', 'monthlyIncome', 'monthlyObligations',
  'requestedAmount', 'tenorMonths', 'purpose',
];

/** Validates the fields that are present (partial save is allowed in DRAFT / RETURNED). */
export function validateFields(input: ApplicantInput, bounds: Bounds, today: Date): ErrorDetail[] {
  const out: ErrorDetail[] = [];
  const bad = (field: string, issue: string) => out.push({ field, issue });
  const s = (k: keyof ApplicantInput): string | undefined => (input[k] === undefined || input[k] === null ? undefined : String(input[k]));

  const fullName = s('fullName');
  if (fullName !== undefined && (fullName.trim().length < 3 || fullName.trim().length > 100)) bad('fullName', 'Must be 3-100 characters');
  const nationalId = s('nationalId');
  if (nationalId !== undefined && !/^\d{16}$/.test(nationalId)) bad('nationalId', 'Must be 16 digits');
  const dob = s('dateOfBirth');
  if (dob !== undefined) {
    if (!isIsoDate(dob)) bad('dateOfBirth', 'Use YYYY-MM-DD');
    else {
      const age = ageInYears(dob, today);
      if (age < bounds.AGE_MIN || age > bounds.AGE_MAX) bad('dateOfBirth', `Age must be between ${bounds.AGE_MIN} and ${bounds.AGE_MAX}`);
    }
  }
  const phone = s('mobilePhone');
  if (phone !== undefined && !/^08\d{8,11}$/.test(phone)) bad('mobilePhone', 'Must be 10-13 digits starting with 08');
  const email = s('email');
  if (email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) bad('email', 'Invalid e-mail format');
  const address = s('residentialAddress');
  if (address !== undefined && (address.trim().length < 10 || address.trim().length > 200)) bad('residentialAddress', 'Must be 10-200 characters');
  const npwp = s('npwp');
  if (npwp !== undefined && !/^(\d{15}|\d{16})$/.test(npwp)) bad('npwp', 'Must be 15 or 16 digits');
  const employer = s('employerName');
  if (employer !== undefined && (employer.trim().length < 1 || employer.trim().length > 100)) bad('employerName', 'Must be 1-100 characters');
  const position = s('position');
  if (position !== undefined && (position.trim().length < 1 || position.trim().length > 100)) bad('position', 'Must be 1-100 characters');
  const start = s('employmentStartDate');
  if (start !== undefined) {
    if (!isIsoDate(start)) bad('employmentStartDate', 'Use YYYY-MM-DD');
    else if (Date.parse(`${start}T00:00:00Z`) > today.getTime()) bad('employmentStartDate', 'Must not be in the future');
  }
  if (input.monthlyIncome !== undefined && !(Number.isInteger(input.monthlyIncome) && Number(input.monthlyIncome) > 0)) bad('monthlyIncome', 'Must be a whole amount above 0');
  if (input.monthlyObligations !== undefined && !(Number.isInteger(input.monthlyObligations) && Number(input.monthlyObligations) >= 0)) bad('monthlyObligations', 'Must be a whole amount of 0 or more');
  if (input.requestedAmount !== undefined) {
    const a = Number(input.requestedAmount);
    if (!Number.isInteger(a) || a < bounds.PRODUCT_MIN_AMOUNT || a > bounds.PRODUCT_MAX_AMOUNT) {
      bad('requestedAmount', `Must be between ${bounds.PRODUCT_MIN_AMOUNT} and ${bounds.PRODUCT_MAX_AMOUNT}`);
    }
  }
  if (input.tenorMonths !== undefined) {
    const n = Number(input.tenorMonths);
    if (!Number.isInteger(n) || n < bounds.TENOR_MIN || n > bounds.TENOR_MAX) bad('tenorMonths', `Must be between ${bounds.TENOR_MIN} and ${bounds.TENOR_MAX} months`);
  }
  const purpose = s('purpose');
  if (purpose !== undefined && !(PURPOSES as readonly string[]).includes(purpose)) bad('purpose', `Must be one of ${PURPOSES.join(', ')}`);
  return out;
}

/**
 * Submit completeness (BRL-18): every mandatory field present and valid, every mandatory document present.
 * Returns the full list of missing / invalid items (empty = complete).
 */
export function completeness(
  applicant: ApplicantRow,
  currentDocTypes: ReadonlySet<string>,
  bounds: Bounds,
  today: Date,
): ErrorDetail[] {
  const out: ErrorDetail[] = [];
  const present: ApplicantInput = {};
  for (const field of MANDATORY_FIELDS) {
    const value = applicant[field as keyof ApplicantRow];
    if (value === null || value === undefined || value === '') out.push({ field, issue: 'Required' });
    else present[field] = value as string | number;
  }
  out.push(...validateFields(present, bounds, today));
  for (const type of MANDATORY_DOC_TYPES) {
    if (!currentDocTypes.has(type)) out.push({ field: DOC_FIELD_NAME[type], issue: 'Document missing' });
  }
  return out;
}
