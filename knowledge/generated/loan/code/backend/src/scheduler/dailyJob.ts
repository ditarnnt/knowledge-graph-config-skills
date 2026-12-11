/**
 * Implements: TC-27, LON-F22, LON-F36, BRL-53, BRL-73, API-64, ASM-043
 * Daily job: expire unanswered offers and create the four report snapshots. Started inside the server at 01:00
 * local time when SCHEDULER_ENABLED=true; API-64 runs the same function on demand.
 */
import type { Logger } from '../common/logger';
import type { OffersService } from '../modules/offers/offers.service';
import type { ReportsService } from '../modules/reports/reports.service';

export interface DailyJobResult {
  expiredOffers: number;
  snapshots: number;
}

export class DailyJob {
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly offers: OffersService,
    private readonly reports: ReportsService,
    private readonly logger: Logger,
    private readonly tzOffsetHours: number,
  ) {}

  run(): DailyJobResult {
    const result = { expiredOffers: this.offers.expireDue(), snapshots: this.reports.snapshotAll() };
    this.logger.info({ event: 'daily_job', ...result }, 'daily job finished');
    return result;
  }

  /** Milliseconds until the next 01:00 in the configured offset. */
  static msUntilNextRun(now: Date, tzOffsetHours: number): number {
    const local = new Date(now.getTime() + tzOffsetHours * 3_600_000);
    const next = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), 1, 0, 0));
    if (next <= local) next.setUTCDate(next.getUTCDate() + 1);
    return next.getTime() - local.getTime();
  }

  start(): void {
    const schedule = (): void => {
      this.timer = setTimeout(() => {
        try { this.run(); } catch (err) { this.logger.error({ err }, 'daily job failed'); }
        schedule();
      }, DailyJob.msUntilNextRun(new Date(), this.tzOffsetHours));
      this.timer.unref();
    };
    schedule();
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
