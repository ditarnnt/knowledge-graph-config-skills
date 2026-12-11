/**
 * Implements: TC-12, DEC-010, LON-F04, LON-F37
 * allowedActions: what the signed-in user may do on an application in its current status. The UI shows
 * buttons from this list only; the server re-checks every action (SEC-02, SEC-03, SEC-04).
 */
import type { AuthUser } from '../../common/types';
import type { ApplicationRow } from './applications.types';

export type AllowedAction =
  | 'SAVE' | 'UPLOAD_DOCUMENT' | 'SUBMIT'
  | 'REVIEW_FORWARD' | 'REVIEW_RETURN'
  | 'RETRY_CHECK' | 'DECIDE_HIT' | 'REJECT_CHECK' | 'EDD_UPLOAD' | 'EDD_COMPLETE'
  | 'RECORD_VERIFICATION' | 'ADD_OPTIONAL_VERIFICATION' | 'FINALISE_VERIFICATION'
  | 'ADJUST_LIMIT' | 'ADJUST_STRUCTURE' | 'RETRY_SCORE' | 'SEND_TO_APPROVAL' | 'REJECT_CREDIT'
  | 'APPROVE' | 'REJECT_APPROVAL' | 'RETURN_APPROVAL'
  | 'REVIEW_LETTER' | 'TICK_COP' | 'DISBURSE'
  | 'START_RECONTEST' | 'DECIDE_RECONTEST';

export function allowedActions(app: ApplicationRow, user: AuthUser): AllowedAction[] {
  const owner = app.ownerId === user.id;
  const role = user.role;
  const out: AllowedAction[] = [];
  switch (app.status) {
    case 'DRAFT':
    case 'RETURNED':
      if (role === 'SALES_OFFICER' && owner) out.push('SAVE', 'UPLOAD_DOCUMENT', 'SUBMIT');
      break;
    case 'SUBMITTED':
      if (role === 'SALES_SUPERVISOR' && !owner) out.push('REVIEW_FORWARD', 'REVIEW_RETURN');
      break;
    case 'DATA_CHECK':
      if (role === 'SALES_SUPERVISOR' || role === 'CREDIT_ANALYST') out.push('RETRY_CHECK');
      if (role === 'CREDIT_ANALYST') out.push('DECIDE_HIT', 'REJECT_CHECK');
      if (role === 'EDD_OFFICER') out.push('EDD_UPLOAD', 'EDD_COMPLETE');
      break;
    case 'VERIFICATION':
      if (role === 'VERIFICATION_OFFICER' && app.verificationResult !== 'REFER') out.push('RECORD_VERIFICATION', 'ADD_OPTIONAL_VERIFICATION');
      if (role === 'CREDIT_ANALYST' && app.verificationResult === 'REFER') out.push('FINALISE_VERIFICATION');
      break;
    case 'CREDIT':
      if (role === 'CREDIT_ANALYST') out.push('ADJUST_LIMIT', 'ADJUST_STRUCTURE', 'RETRY_SCORE', 'SEND_TO_APPROVAL', 'REJECT_CREDIT');
      break;
    case 'APPROVAL':
      if (role === 'APPROVER' && (user.tier ?? 0) >= (app.tier ?? 1) && !owner) out.push('APPROVE', 'REJECT_APPROVAL', 'RETURN_APPROVAL');
      break;
    case 'SKK_REVIEW':
    case 'PK_REVIEW':
      if (role === 'LETTER_OFFICER' || role === 'LETTER_TEAM_LEADER') out.push('REVIEW_LETTER');
      break;
    case 'PRE_DISB':
      if (role === 'DISBURSEMENT_OFFICER') out.push('TICK_COP', 'DISBURSE');
      break;
    case 'REJECTED':
      if (role === 'SALES_SUPERVISOR' || role === 'CREDIT_ANALYST') out.push('START_RECONTEST');
      break;
    case 'RECONTEST':
      if (role === 'APPROVER') out.push('DECIDE_RECONTEST');
      break;
    default:
      break;
  }
  return out;
}
