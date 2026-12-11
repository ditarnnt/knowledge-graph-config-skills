/**
 * Implements: TC-25, INT-15, LON-F27
 * Mock notification channel: writes one row to `notifications`; nothing is sent (ASM-021).
 */
import type { NotificationsRepository } from '../../modules/notifications/notifications.repository';
import type { Clock } from '../../common/types';
import type { NotificationEvent, NotificationPort } from '../ports';

export class MockNotificationAdapter implements NotificationPort {
  constructor(
    private readonly repo: NotificationsRepository,
    private readonly now: Clock,
  ) {}

  send(applicationId: number, event: NotificationEvent, recipient: string, text: string): void {
    this.repo.insert({ applicationId, event, channel: 'SMS', recipient, text }, this.now().toISOString());
  }
}
