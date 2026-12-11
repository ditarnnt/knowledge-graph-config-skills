/**
 * Implements: TC-25, INT-13, LON-F26
 * Deterministic mock of the CEMTEX disbursement file: reference 'CMX-' + year + 6-digit sequence and the
 * record text; Error when the national ID ends '20' (ASM-045).
 */
import type { CemtexPort, CemtexRequest, CemtexResponse } from '../ports';
import { cemtexFails } from './mockOutcome';

export class MockCemtexAdapter implements CemtexPort {
  writeRecord(request: CemtexRequest): CemtexResponse {
    if (cemtexFails(request.nationalId)) {
      return { ok: false, message: 'CEMTEX did not accept the record' };
    }
    const reference = `CMX-${request.year}-${String(request.sequence).padStart(6, '0')}`;
    const record = `${reference}|${request.loanAccountNo}|${request.amount}|IDR`;
    return { ok: true, reference, record };
  }
}
