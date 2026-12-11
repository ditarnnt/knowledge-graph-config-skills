/**
 * Implements: TC-25, INT-12, LON-F26
 * Deterministic mock of core banking: loan account 'LN' + 2-digit year + 8-digit application id;
 * Error when the national ID ends '10' (ASM-045).
 */
import type { CoreBankingPort, LoanAccountRequest, LoanAccountResponse } from '../ports';
import { coreBankingFails } from './mockOutcome';

export class MockCoreBankingAdapter implements CoreBankingPort {
  createLoanAccount(request: LoanAccountRequest): LoanAccountResponse {
    if (coreBankingFails(request.nationalId)) {
      return { ok: false, message: 'Core banking did not create the loan account' };
    }
    const yy = String(request.year % 100).padStart(2, '0');
    return { ok: true, loanAccountNo: `LN${yy}${String(request.applicationId).padStart(8, '0')}` };
  }
}
