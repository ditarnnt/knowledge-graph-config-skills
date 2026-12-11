/**
 * Implements: TC-19, LON-F27, ENT-18
 */
import type { NotificationEvent } from '../../adapters/ports';

export interface NotificationRow {
  id: number;
  applicationId: number;
  event: NotificationEvent;
  channel: string;
  recipient: string;
  text: string;
  createdAt: string;
}
