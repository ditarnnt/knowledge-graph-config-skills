import { describe, expect, it } from 'vitest';
import { formatBytes, formatDate, formatDateTime, formatIdr, humanize, today } from '../../src/utils/format';

describe('Format helpers (utils/format.ts)', () => {
  it('CT-LON-001 formatIdr shows thousands separators and a dash for a missing amount (LON-F28, LON-NF08)', () => {
    expect(formatIdr(20_000_000)).toBe('IDR 20,000,000');
    expect(formatIdr(1_412_204.4)).toBe('IDR 1,412,204');
    expect(formatIdr(0)).toBe('IDR 0');
    expect(formatIdr(null)).toBe('-');
    expect(formatIdr(undefined)).toBe('-');
  });

  it('CT-LON-002 formatBytes switches unit at 1 KB and 1 MB (LON-F05)', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.0 MB');
  });

  it('CT-LON-003 humanize turns a status code into readable text (LON-F04)', () => {
    expect(humanize('SKK_REVIEW')).toBe('Skk review');
    expect(humanize('DATA_CHECK')).toBe('Data check');
    expect(humanize('OK')).toBe('Ok');
  });

  it('CT-LON-004 dates show a dash when empty and day, month and year otherwise (LON-F38)', () => {
    expect(formatDate(null)).toBe('-');
    expect(formatDateTime(undefined)).toBe('-');
    expect(formatDate('2026-03-10T05:00:00Z')).toMatch(/10 Mar 2026/);
    expect(formatDateTime('2026-03-10T05:00:00Z')).toMatch(/Mar 2026/);
  });

  it('CT-LON-005 today returns the local date as YYYY-MM-DD (LON-F36)', () => {
    expect(today()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
