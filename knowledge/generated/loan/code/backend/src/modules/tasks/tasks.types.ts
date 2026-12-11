/**
 * Implements: TC-21, LON-F32, LON-F33, LON-F34, ENT-20
 */
import type { Role, TaskType } from '../../common/types';

export type TaskStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE';

export interface TaskRow {
  id: number;
  applicationId: number;
  taskType: TaskType;
  role: Role;
  tierRequired: number | null;
  assigneeId: number | null;
  status: TaskStatus;
  dueAt: string;
  assignedAt: string | null;
  createdAt: string;
  doneAt: string | null;
  doneBy: number | null;
  note: string | null;
}

export interface TaskView extends TaskRow {
  applicationNo: string;
  assigneeName: string | null;
  overdue: boolean;
}

export interface NewTask {
  applicationId: number;
  taskType: TaskType;
  role: Role;
  tierRequired?: number | null;
  /** User ids that must not receive the task (segregation of duties). */
  excludeUserIds?: number[];
  /** Target-hours parameter key, e.g. TARGET_HOURS_REVIEW. */
  hoursKey: string;
}
