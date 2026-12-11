import { describe, expect, it } from 'vitest';
import { escapeCsvCell, toCsv } from '../../src/common/csv';

describe('common/csv', () => {
  it('[UT-HD-031] quotes cells containing commas, quotes or line breaks (RFC 4180)', () => {
    expect(escapeCsvCell('plain')).toBe('plain');
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell(null)).toBe('');
    expect(toCsv(['A', 'B'], [[1, 'x\ny']])).toBe('A,B\r\n1,"x\ny"\r\n');
  });

  it('[UT-HD-032] neutralises spreadsheet formula injection (= + - @ prefixes)', () => {
    expect(escapeCsvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(escapeCsvCell('+1')).toBe("'+1");
    expect(escapeCsvCell('@cmd')).toBe("'@cmd");
    expect(escapeCsvCell(-5)).toBe('-5'); // numbers are not text formulas
  });
});
