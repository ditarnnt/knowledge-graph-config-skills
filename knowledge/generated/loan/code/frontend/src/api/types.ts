/**
 * Implements: TC-07, LON-F01, LON-F31
 * Wire types shared by the UI. They mirror the API response bodies in the TSD (section 6) and the
 * backend module types; the UI never invents fields.
 */

export type Role =
  | 'SALES_OFFICER'
  | 'SALES_SUPERVISOR'
  | 'EDD_OFFICER'
  | 'VERIFICATION_OFFICER'
  | 'CREDIT_ANALYST'
  | 'APPROVER'
  | 'LETTER_OFFICER'
  | 'LETTER_TEAM_LEADER'
  | 'DISBURSEMENT_OFFICER'
  | 'BUSINESS_ADMIN'
  | 'USER_ADMIN'
  | 'MONITORING_USER';

export type ApplicationStatus =
  | 'DRAFT' | 'SUBMITTED' | 'RETURNED' | 'DATA_CHECK' | 'VERIFICATION' | 'CREDIT' | 'APPROVAL'
  | 'SKK_REVIEW' | 'OFFER_SENT' | 'PK_REVIEW' | 'PRE_DISB' | 'DISBURSED' | 'REJECTED' | 'RECONTEST'
  | 'DECLINED' | 'EXPIRED';

export type CheckType =
  | 'DHN' | 'CENTRAL_DEDUP' | 'ICR_INTERNAL' | 'DUKCAPIL' | 'NPWP' | 'SLIK_DEDUP' | 'SLIK_RULES' | 'AML' | 'ICR_EXTERNAL';

export type VerificationType = 'DOCUMENT' | 'INCOME' | 'PHONE' | 'SLIK' | 'SITE' | 'OTHER';

export type TaskType =
  | 'REVIEW' | 'CHECK_DECISION' | 'EDD' | 'VERIFY_DOCUMENT' | 'VERIFY_INCOME' | 'VERIFY_PHONE' | 'VERIFY_SLIK'
  | 'VERIFY_SITE' | 'VERIFY_OTHER' | 'CREDIT' | 'APPROVAL' | 'RECONTEST_DECISION' | 'SKK_OFFICER' | 'SKK_LEADER'
  | 'PK_OFFICER' | 'PK_LEADER' | 'DISBURSEMENT';

export interface ErrorDetail {
  field: string;
  issue: string;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
}

export interface SessionUser {
  id: number;
  userId: string;
  name: string;
  role: Role;
  approverTier: number | null;
}

export interface LoginResult {
  token: string;
  tokenType: string;
  expiresIn: string;
  user: SessionUser;
}

/* ---------- Leads ---------- */
export interface Lead {
  id: number;
  fullName: string;
  nationalId: string;
  mobilePhone: string;
  employerName: string;
  status: 'NEW' | 'APPLIED';
  applicationId: number | null;
  ownerId: number;
  createdAt: string;
}

export interface RejectedLeadRow {
  row: number;
  fullName: string;
  nationalId: string;
  mobilePhone: string;
  employerName: string;
  reason: string;
}

export interface UploadResult {
  uploadId: number;
  fileName: string;
  totalRows: number;
  loadedRows: number;
  rejectedRows: number;
  rejected: RejectedLeadRow[];
}

/* ---------- Applications ---------- */
export type AllowedAction =
  | 'SAVE' | 'UPLOAD_DOCUMENT' | 'SUBMIT'
  | 'REVIEW_FORWARD' | 'REVIEW_RETURN'
  | 'RETRY_CHECK' | 'DECIDE_HIT' | 'REJECT_CHECK' | 'EDD_UPLOAD' | 'EDD_COMPLETE'
  | 'RECORD_VERIFICATION' | 'ADD_OPTIONAL_VERIFICATION' | 'FINALISE_VERIFICATION'
  | 'ADJUST_LIMIT' | 'ADJUST_STRUCTURE' | 'RETRY_SCORE' | 'SEND_TO_APPROVAL' | 'REJECT_CREDIT'
  | 'APPROVE' | 'REJECT_APPROVAL' | 'RETURN_APPROVAL'
  | 'REVIEW_LETTER' | 'TICK_COP' | 'DISBURSE'
  | 'START_RECONTEST' | 'DECIDE_RECONTEST';

export interface Applicant {
  fullName: string;
  nationalId: string;
  dateOfBirth: string;
  mobilePhone: string;
  email: string;
  residentialAddress: string;
  npwp: string;
  employerName: string;
  position: string;
  employmentStartDate: string;
  monthlyIncome: number;
  monthlyObligations: number;
  requestedAmount: number;
  tenorMonths: number;
  purpose: string;
}

export interface ApplicationDetail {
  id: number;
  applicationNo: string;
  status: ApplicationStatus;
  product: string;
  requestType: string;
  segment: string;
  channel: string;
  ownerId: number;
  ownerName: string;
  adverseFlag: boolean;
  verificationResult: string | null;
  tier: number | null;
  rejectReason: string | null;
  rejectedAt: string | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  applicant: Partial<Applicant> | null;
  allowedActions: AllowedAction[];
  permissions: { canEdit: boolean };
}

export interface StatusHistory {
  id: number;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  actorName: string | null;
  remarks: string | null;
  createdAt: string;
}

export interface AuditEvent {
  id: number;
  entityType: string;
  entityId: string;
  applicationId: number | null;
  action: string;
  actorId: number | null;
  actorName: string | null;
  changes: string | null;
  remarks: string | null;
  createdAt: string;
}

export interface Notification {
  id: number;
  applicationId: number;
  event: string;
  channel: string;
  recipient: string;
  text: string;
  createdAt: string;
}

export interface DocumentItem {
  id: number;
  docType: 'KTP' | 'NPWP' | 'EMPLOYMENT_LETTER' | 'PAYSLIP' | 'BANK_STATEMENT' | 'EDD';
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  isCurrent: boolean;
  uploadedBy: number;
  createdAt: string;
}

/* ---------- Checks, verification ---------- */
export interface CheckRow {
  id: number;
  checkType: CheckType;
  result: 'CLEAR' | 'HIT' | 'ERROR';
  reference: string | null;
  message: string | null;
  retryCount: number;
  checkedAt: string;
  hitDecision: 'PROCEED' | 'REJECT' | null;
  hitReason: string | null;
  decidedBy: number | null;
  decidedAt: string | null;
  retriesLeft: number;
}

export interface ChecksView {
  adverseFlag: boolean;
  maxRetries: number;
  eddRequired: boolean;
  eddCompleted: boolean;
  canProceed: boolean;
  checks: CheckRow[];
}

export type VerificationResult = 'PASSED' | 'FAILED' | 'INCONCLUSIVE';

export interface VerificationItem {
  id: number;
  verificationType: VerificationType;
  requirement: 'REQUIRED' | 'OPTIONAL' | 'NOT_USED';
  result: VerificationResult | null;
  note: string | null;
  verifierName: string | null;
  recordedAt: string | null;
}

export interface VerificationView {
  overallResult: string | null;
  referReason: string | null;
  allRecorded: boolean;
  items: VerificationItem[];
}

/* ---------- Credit, approval ---------- */
export interface TobCriterion {
  criterion: string;
  value: number;
  rule: string;
  result: 'PASS' | 'FAIL';
  message: string;
}

export interface CreditView {
  tob: { result: 'PASS' | 'FAIL'; criteria: TobCriterion[] };
  calculatedLimit: number;
  adjustedLimit: number | null;
  effectiveLimit: number;
  limitAdjustReason: string | null;
  limitRange: { min: number; max: number };
  structure: { amount: number; tenorMonths: number };
  instalment: number;
  annualRate: number;
  score: number | null;
  riskBand: string | null;
  scoreError: boolean;
  tier: number | null;
  canSendToApproval: boolean;
  blockers: string[];
}

/* ---------- Letters, offer, disbursement ---------- */
export type LetterStep = 'OFFICER' | 'TEAM_LEADER';

export interface LetterReview {
  id: number;
  step: LetterStep;
  decision: 'APPROVE' | 'RETURN';
  remarks: string | null;
  reviewerName: string;
  reviewedAt: string;
}

export interface Letter {
  id: number;
  applicationId: number;
  letterType: 'SKK' | 'PK' | 'INSURANCE';
  version: number;
  content: string;
  status: 'IN_REVIEW' | 'APPROVED' | 'SUPERSEDED' | 'GENERATED';
  generatedAt: string;
  reviews: LetterReview[];
  nextStep: LetterStep | null;
}

export interface OfferSummary {
  applicationNo: string;
  applicantName: string;
  amount: number;
  tenorMonths: number;
  instalment: number;
  annualRate: number;
  validUntil: string;
}

export interface DisbursementView {
  requirements: Array<{ code: string; label: string; met: boolean }>;
  allMet: boolean;
  copItems: Array<{ itemId: number; label: string; ticked: boolean; tickedBy: string | null; tickedAt: string | null }>;
  disbursement: {
    loanAccountNo: string;
    cemtexRef: string;
    cemtexRecord: string;
    amount: number;
    tenorMonths: number;
    disbursedAt: string;
  } | null;
}

export interface Simulation {
  amount: number;
  tenorMonths: number;
  annualRate: number;
  instalment: number;
  totalPayment: number;
  totalInterest: number;
}

/* ---------- Tasks, admin, search, reports ---------- */
export interface Task {
  id: number;
  applicationId: number;
  applicationNo: string;
  taskType: TaskType;
  role: Role;
  tierRequired: number | null;
  assigneeId: number | null;
  assigneeName: string | null;
  status: 'OPEN' | 'IN_PROGRESS' | 'DONE';
  dueAt: string | null;
  createdAt: string;
  doneAt: string | null;
  overdue: boolean;
}

export interface ParameterItem {
  key: string;
  value: string;
  valueType: string;
  minValue: number | null;
  maxValue: number | null;
  description: string;
  updatedBy: number | null;
  updatedAt: string;
}

export interface StrategyRow {
  segment: string;
  verificationType: VerificationType;
  requirement: 'REQUIRED' | 'OPTIONAL' | 'NOT_USED';
}

export interface CopItem {
  id: number;
  label: string;
  sortOrder: number;
  isActive: boolean;
}

export interface UserRow {
  id: number;
  userId: string;
  fullName: string;
  email: string;
  role: Role;
  approverTier: number | null;
  isActive: boolean;
}

export interface SearchRow {
  id: number;
  applicationNo: string;
  applicantName: string;
  nationalId: string;
  mobilePhone: string;
  status: ApplicationStatus;
  requestedAmount: number;
  ownerName: string;
  assigneeName: string | null;
  riskBand: string | null;
  tier: number | null;
  createdAt: string;
}

export interface ReportData {
  code: string;
  from: string;
  to: string;
  generatedAt: string;
  title: string;
  columns: string[];
  rows: Array<Array<string | number | null>>;
}
