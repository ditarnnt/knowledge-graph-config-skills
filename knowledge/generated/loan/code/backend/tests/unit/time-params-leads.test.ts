import { describe, expect, it } from 'vitest';
import { parseCsv, checkHeader, validateLeadRow, LEAD_HEADER } from '../../src/modules/leads/leads.rules';
import { PARAMETER_DEFINITIONS } from '../../src/modules/parameters/parameters.definitions';
import { parseWorkHours, type WorkTime } from '../../src/modules/parameters/parameters.service';
import { dueAt, workingHoursBetween } from '../../src/modules/tasks/tasks.time';

// Working time: Monday-Friday 08:00-17:00 local, UTC+7 (so 01:00Z-10:00Z)
const WT: WorkTime = { workDays: ['MON', 'TUE', 'WED', 'THU', 'FRI'], startMinutes: 480, endMinutes: 1020 };
const TZ = 7;
const at = (iso: string) => new Date(iso);

describe('tasks.time - due time in working hours (LON-F34, BRL-68)', () => {
  it('UT-LON-076 a task created inside working hours is due after the target hours on the same day (LON-F34)', () => {
    // Tue 2026-03-10 10:00 local (03:00Z) + 4 h = 14:00 local (07:00Z)
    expect(dueAt(at('2026-03-10T03:00:00Z'), 4, WT, TZ).toISOString()).toBe('2026-03-10T07:00:00.000Z');
  });

  it('UT-LON-077 hours that run past closing time continue the next working day (LON-F34)', () => {
    // Tue 15:00 local + 4 h: 2 h left today, 2 h next morning -> Wed 10:00 local (03:00Z)
    expect(dueAt(at('2026-03-10T08:00:00Z'), 4, WT, TZ).toISOString()).toBe('2026-03-11T03:00:00.000Z');
  });

  it('UT-LON-078 a task created after hours or at the weekend starts counting at the next opening (LON-F34)', () => {
    // Tue 20:00 local (13:00Z) + 1 h -> Wed 09:00 local (02:00Z)
    expect(dueAt(at('2026-03-10T13:00:00Z'), 1, WT, TZ).toISOString()).toBe('2026-03-11T02:00:00.000Z');
    // Sat 2026-03-14 12:00 local + 1 h -> Mon 09:00 local (02:00Z)
    expect(dueAt(at('2026-03-14T05:00:00Z'), 1, WT, TZ).toISOString()).toBe('2026-03-16T02:00:00.000Z');
  });

  it('UT-LON-079 a full working week spans the weekend (LON-F34)', () => {
    // Fri 2026-03-13 09:00 local (02:00Z) + 9 h = whole Friday; +9 h more = Monday 08:00-17:00 -> Mon 17:00 local (10:00Z)
    expect(dueAt(at('2026-03-13T02:00:00Z'), 17, WT, TZ).toISOString()).toBe('2026-03-16T10:00:00.000Z');
  });

  it('UT-LON-080 with no working day configured time is treated as continuous and does not hang (LON-F34)', () => {
    const none: WorkTime = { workDays: [], startMinutes: 480, endMinutes: 1020 };
    const due = dueAt(at('2026-03-10T03:00:00Z'), 2, none, TZ);
    expect(Number.isNaN(due.getTime())).toBe(false);
  });

  it('UT-LON-081 counts only working hours between two moments (LON-F36)', () => {
    expect(workingHoursBetween(at('2026-03-10T03:00:00Z'), at('2026-03-10T06:00:00Z'), WT, TZ)).toBe(3);
    // Tue 15:00 local to Wed 10:00 local: 2 h + 2 h
    expect(workingHoursBetween(at('2026-03-10T08:00:00Z'), at('2026-03-11T03:00:00Z'), WT, TZ)).toBe(4);
    // Fri 16:00 local to Mon 09:00 local: 1 h + 1 h
    expect(workingHoursBetween(at('2026-03-13T09:00:00Z'), at('2026-03-16T02:00:00Z'), WT, TZ)).toBe(2);
  });

  it('UT-LON-082 the span is 0 when the end is not after the start (LON-F36)', () => {
    expect(workingHoursBetween(at('2026-03-10T03:00:00Z'), at('2026-03-10T03:00:00Z'), WT, TZ)).toBe(0);
    expect(workingHoursBetween(at('2026-03-10T06:00:00Z'), at('2026-03-10T03:00:00Z'), WT, TZ)).toBe(0);
  });
});

describe('parameters - definitions and work hours (LON-F30, LON-F34)', () => {
  it('UT-LON-083 parseWorkHours accepts HH:MM-HH:MM with the start before the end (LON-F34)', () => {
    expect(parseWorkHours('08:00-17:00')).toEqual({ start: 480, end: 1020 });
    expect(parseWorkHours('00:00-24:00')).toEqual({ start: 0, end: 1440 });
  });

  it('UT-LON-084 parseWorkHours rejects wrong formats, impossible times and a start that is not before the end (LON-F34)', () => {
    for (const bad of ['8:00-17:00', '17:00-08:00', '08:00-08:00', '25:00-26:00', '08:60-17:00', 'abc', '', '08:00-17:00 ']) {
      expect(parseWorkHours(bad), bad).toBeNull();
    }
  });

  it('UT-LON-085 every parameter has a default inside its own bounds and a description (LON-F30)', () => {
    const keys = Object.keys(PARAMETER_DEFINITIONS);
    expect(keys).toHaveLength(30);
    for (const [key, def] of Object.entries(PARAMETER_DEFINITIONS)) {
      expect(def.description.length, key).toBeGreaterThan(5);
      if (def.valueType !== 'TEXT') {
        const n = Number(def.defaultValue);
        expect(Number.isNaN(n), key).toBe(false);
        expect(n, key).toBeGreaterThanOrEqual(def.min as number);
        expect(n, key).toBeLessThanOrEqual(def.max as number);
      }
    }
  });

  it('UT-LON-086 the approval tier limits and the product limits are consistent by default (LON-F19)', () => {
    const n = (k: string) => Number(PARAMETER_DEFINITIONS[k].defaultValue);
    expect(n('TIER1_MAX')).toBeLessThan(n('TIER2_MAX'));
    expect(n('TIER2_MAX')).toBeLessThanOrEqual(n('PRODUCT_MAX_AMOUNT'));
    expect(n('PRODUCT_MIN_AMOUNT')).toBeLessThan(n('PRODUCT_MAX_AMOUNT'));
    expect(n('TENOR_MIN')).toBeLessThan(n('TENOR_MAX'));
    expect(n('AGE_MIN')).toBeLessThan(n('AGE_MAX'));
  });
});

describe('leads.rules - CSV parsing and validation (BRL-05, BRL-06, BRL-07)', () => {
  it('UT-LON-087 parses quoted cells, doubled quotes, CRLF line ends, a BOM and ignores blank lines (LON-F02)', () => {
    const text = '\uFEFFfull_name,national_id,mobile_phone,employer_name\r\n"Budi, S","3171010101900000",081200000000,"PT ""Maju"""\r\n\r\n';
    expect(parseCsv(text)).toEqual([
      ['full_name', 'national_id', 'mobile_phone', 'employer_name'],
      ['Budi, S', '3171010101900000', '081200000000', 'PT "Maju"'],
    ]);
    expect(parseCsv('')).toEqual([]);
    expect(parseCsv('a,b\nc,d')).toEqual([['a', 'b'], ['c', 'd']]);
  });

  it('UT-LON-088 the header must be exactly the four documented columns in order, ignoring case and spaces (LON-F02)', () => {
    expect(checkHeader([...LEAD_HEADER])).toBeNull();
    expect(checkHeader([' Full_Name ', 'NATIONAL_ID', 'mobile_phone', 'employer_name'])).toBeNull();
    expect(checkHeader(undefined)).toBe('The file is empty');
    expect(checkHeader(['national_id', 'full_name', 'mobile_phone', 'employer_name'])).toContain('Header must be');
    expect(checkHeader([...LEAD_HEADER, 'extra'])).toContain('Header must be');
    expect(checkHeader(['full_name'])).toContain('Header must be');
  });

  it('UT-LON-089 accepts a valid lead row (LON-F02)', () => {
    expect(validateLeadRow({ row: 2, fullName: 'Budi Santoso', nationalId: '3171010101900000', mobilePhone: '081200000000', employerName: 'PT Maju' })).toBeNull();
  });

  it('UT-LON-090 reports the first failing rule with a plain-language reason (LON-F02)', () => {
    const base = { row: 2, fullName: 'Budi Santoso', nationalId: '3171010101900000', mobilePhone: '081200000000', employerName: 'PT Maju' };
    expect(validateLeadRow({ ...base, fullName: 'Bu' })).toBe('Full name must be 3-100 characters');
    expect(validateLeadRow({ ...base, nationalId: '123' })).toBe('National ID must be 16 digits');
    expect(validateLeadRow({ ...base, mobilePhone: '0912345678' })).toBe('Mobile phone must be 10-13 digits starting with 08');
    expect(validateLeadRow({ ...base, employerName: '  ' })).toBe('Employer name must be 1-100 characters');
  });

  it('UT-LON-091 phone length boundaries: 10 and 13 digits pass, 9 and 14 fail (LON-F02)', () => {
    const base = { row: 2, fullName: 'Budi Santoso', nationalId: '3171010101900000', employerName: 'PT Maju' };
    expect(validateLeadRow({ ...base, mobilePhone: '0812345678' })).toBeNull();
    expect(validateLeadRow({ ...base, mobilePhone: '0812345678901' })).toBeNull();
    expect(validateLeadRow({ ...base, mobilePhone: '081234567' })).not.toBeNull();
    expect(validateLeadRow({ ...base, mobilePhone: '08123456789012' })).not.toBeNull();
  });
});
