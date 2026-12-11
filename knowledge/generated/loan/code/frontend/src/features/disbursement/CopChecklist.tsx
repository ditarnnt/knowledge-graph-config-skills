/** Implements: TC-05, SC-11, API-42, LON-F26, BRL-56 */
import type { DisbursementView } from '../../api/types';
import { formatDateTime } from '../../utils/format';

interface CopChecklistProps {
  view: DisbursementView;
  canTick: boolean;
  busy: boolean;
  onTick: (itemId: number) => void;
}

export function CopChecklist({ view, canTick, busy, onTick }: CopChecklistProps) {
  return (
    <section className="card stack" aria-label="Pre-disbursement checklist">
      <h2 className="card__title">Pre-disbursement checklist (COP)</h2>
      <ul className="checklist">
        {view.copItems.map((i) => (
          <li key={i.itemId} className="checklist__item">
            <label className="checkbox">
              <input type="checkbox" checked={i.ticked} disabled={!canTick || i.ticked || busy} onChange={() => onTick(i.itemId)} />
              {i.label}
            </label>
            {i.ticked && <span className="cell-sub">{i.tickedBy} - {formatDateTime(i.tickedAt)}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
