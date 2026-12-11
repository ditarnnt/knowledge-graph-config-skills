/** Implements: TC-01, LON-F04 */
import { humanize } from '../utils/format';

/** Coloured pill for an application status, result or task status. Colours live in styles (badge--<code>). */
export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`badge badge--${status.toLowerCase()}`} data-testid="status-badge">
      {humanize(status)}
    </span>
  );
}
