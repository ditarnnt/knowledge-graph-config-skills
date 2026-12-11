/**
 * Implements: TC-11, LON-F02, BRL-05, BRL-06, BRL-07
 * Pure rules for the lead file: CSV parsing, header check, row validation.
 */
export const LEAD_MAX_ROWS = 500;
export const LEAD_HEADER = ['full_name', 'national_id', 'mobile_phone', 'employer_name'] as const;

export interface RawLeadRow {
  row: number;
  fullName: string;
  nationalId: string;
  mobilePhone: string;
  employerName: string;
}

/** Minimal RFC 4180 reader (quotes, escaped quotes, CRLF / LF). Returns rows of cells. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell); cell = '';
      rows.push(row); row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length > 0) { row.push(cell); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ''));
}

/** Returns an error message when the header is not the expected one, otherwise null. */
export function checkHeader(header: string[] | undefined): string | null {
  if (!header) return 'The file is empty';
  const normalised = header.map((h) => h.trim().toLowerCase());
  const ok = LEAD_HEADER.every((col, i) => normalised[i] === col) && normalised.length === LEAD_HEADER.length;
  return ok ? null : `Header must be: ${LEAD_HEADER.join(',')}`;
}

/** Validates one data row; returns the reason or null (BRL-06). */
export function validateLeadRow(r: RawLeadRow): string | null {
  const name = r.fullName.trim();
  if (name.length < 3 || name.length > 100) return 'Full name must be 3-100 characters';
  if (!/^\d{16}$/.test(r.nationalId.trim())) return 'National ID must be 16 digits';
  if (!/^08\d{8,11}$/.test(r.mobilePhone.trim())) return 'Mobile phone must be 10-13 digits starting with 08';
  const employer = r.employerName.trim();
  if (employer.length < 1 || employer.length > 100) return 'Employer name must be 1-100 characters';
  return null;
}
