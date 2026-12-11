/**
 * Implements: TC-25, INT-14, LON-F24
 * Mock of the insurance partner: no call is made, only the order-letter text is produced (ASM-016).
 */
import type { InsuranceOrder, InsurancePort } from '../ports';

export class MockInsuranceAdapter implements InsurancePort {
  orderLetterText(order: InsuranceOrder): string {
    return [
      'INSURANCE ORDER LETTER (SIMULATED - POC)',
      `Application: ${order.applicationNo}`,
      `Insured: ${order.applicantName}`,
      `Insured amount: IDR ${order.insuredAmount.toLocaleString('en-US')}`,
      `Cover period: ${order.tenorMonths} months`,
      'This text is generated for demonstration only. No insurer has been contacted.',
    ].join('\n');
  }
}
