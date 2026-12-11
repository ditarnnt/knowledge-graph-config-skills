/**
 * Implements: TC-02, SC-03, BRL-12, BRL-13, BRL-18
 * Light client-side checks that give early feedback. The server is the authority and repeats every rule.
 */
import type { Applicant } from '../../api/types';

export const PURPOSES = ['WORKING_CAPITAL', 'EDUCATION', 'HOME_IMPROVEMENT', 'VEHICLE', 'MEDICAL', 'OTHER'] as const;

export const DOC_TYPES = [
  { type: 'KTP', label: 'KTP (ID card)' },
  { type: 'NPWP', label: 'NPWP (tax card)' },
  { type: 'EMPLOYMENT_LETTER', label: 'Employment letter' },
  { type: 'PAYSLIP', label: 'Payslip' },
  { type: 'BANK_STATEMENT', label: 'Bank statement' },
] as const;

export type FormState = Record<keyof Applicant, string>;

export const EMPTY_FORM: FormState = {
  fullName: '', nationalId: '', dateOfBirth: '', mobilePhone: '', email: '', residentialAddress: '', npwp: '',
  employerName: '', position: '', employmentStartDate: '', monthlyIncome: '', monthlyObligations: '',
  requestedAmount: '', tenorMonths: '', purpose: '',
};

const NUMERIC: Array<keyof Applicant> = ['monthlyIncome', 'monthlyObligations', 'requestedAmount', 'tenorMonths'];

export function toForm(applicant: Partial<Applicant> | null | undefined): FormState {
  const form = { ...EMPTY_FORM };
  for (const key of Object.keys(EMPTY_FORM) as Array<keyof Applicant>) {
    const value = applicant?.[key];
    if (value !== undefined && value !== null) form[key] = String(value);
  }
  return form;
}

/** Only filled fields are sent, so a partial save never overwrites data with blanks. */
export function toPayload(form: FormState): Partial<Applicant> {
  const payload: Record<string, string | number> = {};
  for (const key of Object.keys(form) as Array<keyof Applicant>) {
    const raw = form[key].trim();
    if (raw === '') continue;
    payload[key] = NUMERIC.includes(key) ? Number(raw) : raw;
  }
  return payload as Partial<Applicant>;
}

/** Early feedback for obvious format errors (the server returns the full list). */
export function quickChecks(form: FormState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (form.nationalId && !/^\d{16}$/.test(form.nationalId.trim())) errors.nationalId = 'Must be 16 digits';
  if (form.mobilePhone && !/^08\d{8,12}$/.test(form.mobilePhone.trim())) errors.mobilePhone = 'Use 08xxxxxxxxxx';
  if (form.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) errors.email = 'Invalid e-mail address';
  if (form.npwp && !/^\d{15,16}$/.test(form.npwp.trim())) errors.npwp = 'Must be 15 or 16 digits';
  for (const key of NUMERIC) {
    if (form[key] && Number.isNaN(Number(form[key]))) errors[key] = 'Must be a number';
  }
  return errors;
}
