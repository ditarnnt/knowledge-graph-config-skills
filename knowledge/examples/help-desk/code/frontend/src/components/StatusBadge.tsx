import type { Priority, TicketStatus } from '../api/types';
import { humanize } from '../utils/format';

/** Coloured pill for a ticket status. Colour mapping lives in styles (badge--<status>). */
export function StatusBadge({ status }: { status: TicketStatus }) {
  return (
    <span className={`badge badge--${status.toLowerCase()}`} data-testid="status-badge">
      {humanize(status)}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span className={`priority priority--${priority.toLowerCase()}`}>
      <span className="priority__dot" aria-hidden="true" />
      {humanize(priority)}
    </span>
  );
}
