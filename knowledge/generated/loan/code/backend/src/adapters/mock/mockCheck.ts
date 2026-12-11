/**
 * Implements: TC-25, INT-02, INT-03, INT-04, INT-05, INT-06, INT-07, INT-08, INT-09, INT-10, LON-F08, LON-F09
 * Deterministic mock of the nine check systems. No network call.
 */
import type { CheckType } from '../../common/types';
import type { ApplicantRef, CheckPort, CheckResponse } from '../ports';
import { checkOutcome } from './mockOutcome';

const HIT_MESSAGE: Readonly<Record<CheckType, string>> = {
  DHN: 'Applicant found on the blacklist (mock)',
  AML: 'Name matched on a screening list (mock)',
  CENTRAL_DEDUP: 'Duplicate customer record found (mock)',
  ICR_INTERNAL: 'Adverse internal credit record (mock)',
  DUKCAPIL: 'Identity not confirmed by the civil registry (mock)',
  NPWP: 'Tax identity not confirmed (mock)',
  SLIK_DEDUP: 'Duplicate found in the credit bureau (mock)',
  SLIK_RULES: 'Credit bureau rule triggered (mock)',
  ICR_EXTERNAL: 'Adverse external credit record (mock)',
};

export class MockCheckAdapter implements CheckPort {
  run(type: CheckType, applicant: ApplicantRef, attempt: number): CheckResponse {
    const result = checkOutcome(type, applicant.nationalId, attempt);
    const reference = `${type}-${String(applicant.applicationId).padStart(6, '0')}`;
    const message =
      result === 'CLEAR' ? 'No match (mock)' : result === 'HIT' ? HIT_MESSAGE[type] : 'Service unavailable (mock)';
    return { result, reference, message };
  }
}
