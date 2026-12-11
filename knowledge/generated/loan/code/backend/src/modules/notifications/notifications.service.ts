/**
 * Implements: TC-19, TC-25, LON-F27, BRL-60, API-44
 * Writes applicant notifications through the NotificationPort (mock: one row, nothing is sent) and lists the log.
 * The recipient phone is masked (SEC-11); the offer link appears only in the OFFER_ISSUED text (ASM-047).
 */
import type { NotificationEvent, NotificationPort } from '../../adapters/ports';
import { maskTail } from '../../common/mask';
import type { AuthUser } from '../../common/types';
import type { ApplicationsService } from '../applications/applications.service';
import type { NotificationsRepository } from './notifications.repository';
import type { NotificationRow } from './notifications.types';

export class NotificationsService {
  constructor(
    private readonly repo: NotificationsRepository,
    private readonly port: NotificationPort,
    private readonly applications: ApplicationsService,
  ) {}

  /** Runs inside the caller's transaction. */
  notify(applicationId: number, event: NotificationEvent, text: string): void {
    const applicant = this.applications.applicantOf(applicationId);
    this.port.send(applicationId, event, maskTail(applicant.mobilePhone ?? ''), text);
  }

  list(applicationId: number, user: AuthUser): NotificationRow[] {
    this.applications.getVisible(applicationId, user);
    return this.repo.listByApplication(applicationId);
  }
}
