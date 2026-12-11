/**
 * Implements: TC-17, LON-F21, LON-F23, BRL-49, BRL-54
 * Plain-text letter templates for the SKK (offering letter) and the PK (credit agreement). Pure functions.
 */
import type { LetterData } from './letters.types';

const idr = (n: number): string => `IDR ${n.toLocaleString('en-US')}`;

export function skkText(d: LetterData): string {
  return [
    'OFFERING LETTER (SKK) - Fleksi Aktif',
    `Date: ${d.date}`,
    `Application: ${d.applicationNo}`,
    `Applicant: ${d.applicantName}`,
    '',
    `We offer you a loan of ${idr(d.amount)} with a tenor of ${d.tenorMonths} months.`,
    `Annual interest rate: ${d.annualRate}%`,
    `Monthly instalment: ${idr(d.instalment)}`,
    '',
    'This offer is valid for the period stated in the link sent to you. (POC sample text)',
  ].join('\n');
}

export function pkText(d: LetterData): string {
  return [
    'CREDIT AGREEMENT (PK) - Fleksi Aktif',
    `Date: ${d.date}`,
    `Application: ${d.applicationNo}`,
    `Borrower: ${d.applicantName}`,
    '',
    `Loan amount: ${idr(d.amount)}`,
    `Tenor: ${d.tenorMonths} months`,
    `Annual interest rate: ${d.annualRate}%`,
    `Monthly instalment: ${idr(d.instalment)}`,
    '',
    'The borrower agrees to repay the loan in monthly instalments. (POC sample text)',
  ].join('\n');
}
