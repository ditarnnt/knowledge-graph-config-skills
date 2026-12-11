/**
 * Implements: TC-19, TC-26, LON-F27, ENT-18
 */
import { BaseRepository } from '../../db/base';
import type { NotificationEvent } from '../../adapters/ports';
import type { NotificationRow } from './notifications.types';

export class NotificationsRepository extends BaseRepository {
  insert(n: { applicationId: number; event: NotificationEvent; channel: string; recipient: string; text: string }, nowIso: string): void {
    this.run(
      'INSERT INTO notifications (application_id, event, channel, recipient, text, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      n.applicationId, n.event, n.channel, n.recipient, n.text, nowIso,
    );
  }

  listByApplication(applicationId: number): NotificationRow[] {
    return this.all<NotificationRow>('SELECT * FROM notifications WHERE application_id = ? ORDER BY id DESC', applicationId);
  }
}
