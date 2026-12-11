/** Implements: TC-03, SC-04, LON-F11, LON-F32 */
import type { TaskType } from '../../api/types';

/** Screen that handles the work of each task type (SC-04 "Open" action). */
export function routeForTask(applicationId: number, taskType: TaskType): string {
  const base = `/applications/${applicationId}`;
  switch (taskType) {
    case 'VERIFY_DOCUMENT':
    case 'VERIFY_INCOME':
    case 'VERIFY_PHONE':
    case 'VERIFY_SLIK':
    case 'VERIFY_SITE':
    case 'VERIFY_OTHER':
      return `${base}/verification`;
    case 'CREDIT':
      return `${base}/credit`;
    case 'APPROVAL':
      return `${base}/approval`;
    case 'RECONTEST_DECISION':
      return `${base}/recontest`;
    case 'SKK_OFFICER':
    case 'SKK_LEADER':
    case 'PK_OFFICER':
    case 'PK_LEADER':
      return `${base}/letters`;
    case 'DISBURSEMENT':
      return `${base}/disbursement`;
    default:
      return base;
  }
}
