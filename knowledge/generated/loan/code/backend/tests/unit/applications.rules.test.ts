import { describe, expect, it } from 'vitest';
import {
  MANDATORY_DOC_TYPES,
  ageInYears,
  completeness,
  formatApplicationNo,
  monthsBetween,
  validateFields,
} from '../../src/modules/applications/applications.rules';
import type { ApplicantRow } from '../../src/modules/applications/applications.types';

const TODAY = new Date('2026-03-10T03:00:00.000Z');
const BOUNDS = { AGE_MIN: 21, AGE_MAX: 55, PRODUCT_MIN_AMOUNT: 5_000_000, PRODUCT_MAX_AMOUNT: 150_000_000, TENOR_MIN: 6, TENOR_MAX: 60 };

const complete: ApplicantRow = {
  id: 1, applicationId: 1, fullName: 'Budi Santoso', nationalId: '3171010101900000', dateOfBirth: '1990-01-01',
  mobilePhone: '081200000000', email: 'budi@example.com', residentialAddress: 'Jl. Contoh No. 1, Jakarta',
  npwp: '123456789012345', employerName: 'PT Contoh', position: 'Staff', employmentStartDate: '2018-01-01',
  monthlyIncome: 15_000_000, monthlyObligations: 1_000_000, requestedAmount: 30_000_000, tenorMonths: 24,
  purpose: 'EDUCATION', updatedAt: '2026-03-10T00:00:00.000Z',
};
const allDocs = new Set<string>(MANDATORY_DOC_TYPES);
const fields = (input: Parameters<typeof validateFields>[0]) => validateFields(input, BOUNDS, TODAY).map((d) => d.field);

describe('applications.rules - numbering and dates', () => {
  it('UT-LON-020 formats the application number as APP-year-sequence padded to six digits (LON-F04)', () => {
    expect(formatApplicationNo(2026, 1)).toBe('APP-2026-000001');
    expect(formatApplicationNo(2026, 42)).toBe('APP-2026-000042');
    expect(formatApplicationNo(2027, 999999)).toBe('APP-2027-999999');
  });

  it('UT-LON-021 counts whole years of age and not yet a year on the day before the birthday (LON-F04)', () => {
    expect(ageInYears('2005-03-10', TODAY)).toBe(21);
    expect(ageInYears('2005-03-11', TODAY)).toBe(20);
    expect(ageInYears('1990-12-31', TODAY)).toBe(35);
  });

  it('UT-LON-022 counts whole months of employment and never goes below zero (LON-F15)', () => {
    expect(monthsBetween('2025-03-10', TODAY)).toBe(12);
    expect(monthsBetween('2025-03-11', TODAY)).toBe(11);
    expect(monthsBetween('2027-01-01', TODAY)).toBe(0);
  });
});

describe('applications.rules - field validation', () => {
  it('UT-LON-023 accepts a fully valid applicant (LON-F04)', () => {
    expect(validateFields({ ...complete } as never, BOUNDS, TODAY)).toEqual([]);
  });

  it('UT-LON-024 validates only the fields that are present, so a partial save is allowed (LON-F04)', () => {
    expect(fields({})).toEqual([]);
    expect(fields({ fullName: 'Budi Santoso' })).toEqual([]);
    expect(fields({ nationalId: '123' })).toEqual(['nationalId']);
  });

  it('UT-LON-025 reports every invalid text field with its own message (LON-F04, LON-NF02)', () => {
    const bad = validateFields(
      { fullName: 'Bu', nationalId: '12345', mobilePhone: '0912', email: 'not-an-email', residentialAddress: 'short', npwp: '123', employerName: '', position: '' },
      BOUNDS, TODAY,
    );
    expect(bad.map((d) => d.field)).toEqual(['fullName', 'nationalId', 'mobilePhone', 'email', 'residentialAddress', 'npwp', 'employerName', 'position']);
    expect(bad.find((d) => d.field === 'nationalId')?.issue).toBe('Must be 16 digits');
  });

  it('UT-LON-026 accepts a 15- or 16-digit NPWP and rejects 14 and 17 digits (LON-F04)', () => {
    expect(fields({ npwp: '123456789012345' })).toEqual([]);
    expect(fields({ npwp: '1234567890123456' })).toEqual([]);
    expect(fields({ npwp: '12345678901234' })).toEqual(['npwp']);
    expect(fields({ npwp: '12345678901234567' })).toEqual(['npwp']);
  });

  it('UT-LON-027 age boundaries 21 and 55 pass, 20 and 56 fail (LON-F04)', () => {
    expect(fields({ dateOfBirth: '2005-03-10' })).toEqual([]);
    expect(fields({ dateOfBirth: '2005-03-11' })).toEqual(['dateOfBirth']);
    expect(fields({ dateOfBirth: '1971-03-10' })).toEqual([]);
    expect(fields({ dateOfBirth: '1970-03-09' })).toEqual(['dateOfBirth']);
    expect(fields({ dateOfBirth: '10/03/1990' })).toEqual(['dateOfBirth']);
  });

  it('UT-LON-028 amount boundaries 5,000,000 and 150,000,000 pass, one rupiah outside fails (LON-F04)', () => {
    expect(fields({ requestedAmount: 5_000_000 })).toEqual([]);
    expect(fields({ requestedAmount: 4_999_999 })).toEqual(['requestedAmount']);
    expect(fields({ requestedAmount: 150_000_000 })).toEqual([]);
    expect(fields({ requestedAmount: 150_000_001 })).toEqual(['requestedAmount']);
    expect(fields({ requestedAmount: 10_000_000.5 })).toEqual(['requestedAmount']);
  });

  it('UT-LON-029 tenor boundaries 6 and 60 pass, 5 and 61 fail (LON-F04)', () => {
    expect(fields({ tenorMonths: 6 })).toEqual([]);
    expect(fields({ tenorMonths: 5 })).toEqual(['tenorMonths']);
    expect(fields({ tenorMonths: 60 })).toEqual([]);
    expect(fields({ tenorMonths: 61 })).toEqual(['tenorMonths']);
  });

  it('UT-LON-030 income must be above 0, obligations 0 or more, whole rupiah (LON-F04)', () => {
    expect(fields({ monthlyIncome: 1 })).toEqual([]);
    expect(fields({ monthlyIncome: 0 })).toEqual(['monthlyIncome']);
    expect(fields({ monthlyIncome: -1 })).toEqual(['monthlyIncome']);
    expect(fields({ monthlyObligations: 0 })).toEqual([]);
    expect(fields({ monthlyObligations: -1 })).toEqual(['monthlyObligations']);
    expect(fields({ monthlyObligations: 100.5 })).toEqual(['monthlyObligations']);
  });

  it('UT-LON-031 employment start must be a valid date that is not in the future, and purpose must be a known value (LON-F04)', () => {
    expect(fields({ employmentStartDate: '2026-03-10' })).toEqual([]);
    expect(fields({ employmentStartDate: '2026-03-11' })).toEqual(['employmentStartDate']);
    expect(fields({ employmentStartDate: 'yesterday' })).toEqual(['employmentStartDate']);
    expect(fields({ purpose: 'EDUCATION' })).toEqual([]);
    expect(fields({ purpose: 'HOLIDAY' })).toEqual(['purpose']);
  });
});

describe('applications.rules - submit completeness (BRL-18)', () => {
  it('UT-LON-032 a complete application with all five documents has no missing item (LON-F06)', () => {
    expect(completeness(complete, allDocs, BOUNDS, TODAY)).toEqual([]);
  });

  it('UT-LON-033 an empty application lists every mandatory field and every document as missing (LON-F06)', () => {
    const empty = { ...complete } as Record<string, unknown>;
    for (const k of Object.keys(empty)) if (!['id', 'applicationId', 'updatedAt'].includes(k)) empty[k] = null;
    const out = completeness(empty as unknown as ApplicantRow, new Set(), BOUNDS, TODAY);
    expect(out.filter((d) => d.issue === 'Required')).toHaveLength(15);
    expect(out.filter((d) => d.issue === 'Document missing').map((d) => d.field)).toEqual(
      ['ktp', 'npwpDocument', 'employmentLetter', 'payslip', 'bankStatement'],
    );
  });

  it('UT-LON-034 one missing document is reported by name and an invalid value is reported as well (LON-F06, LON-F05)', () => {
    const docs = new Set(allDocs);
    docs.delete('PAYSLIP');
    const out = completeness({ ...complete, nationalId: '123' }, docs, BOUNDS, TODAY);
    expect(out).toEqual([
      { field: 'nationalId', issue: 'Must be 16 digits' },
      { field: 'payslip', issue: 'Document missing' },
    ]);
  });
});
