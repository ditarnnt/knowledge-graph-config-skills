/**
 * Implements: TC-19, LON-F25, BRL-57
 * Pure rule: the four requirements shown to the Disbursement Officer. Disburse is enabled only when all are Met.
 */
import type { Requirement } from './disbursement.types';

export interface RequirementFacts {
  pkApproved: boolean;
  insuranceGenerated: boolean;
  copTotal: number;
  copTicked: number;
  offerAccepted: boolean;
  offerExpiredBeforeAnswer: boolean;
}

export function requirements(f: RequirementFacts): Requirement[] {
  return [
    { code: 'PK_APPROVED', label: 'Credit agreement (PK) approved', met: f.pkApproved },
    { code: 'INSURANCE_GENERATED', label: 'Insurance order letter generated', met: f.insuranceGenerated },
    { code: 'COP_COMPLETE', label: 'Pre-disbursement checklist complete', met: f.copTotal > 0 && f.copTicked === f.copTotal },
    { code: 'OFFER_ACCEPTED', label: 'Offer accepted and not expired', met: f.offerAccepted && !f.offerExpiredBeforeAnswer },
  ];
}

export const allMet = (list: Requirement[]): boolean => list.every((r) => r.met);
