/** Implements: TC-05, SC-11, API-41, LON-F25, LON-F26, BRL-57 */
import type { DisbursementView } from '../../api/types';

export function RequirementsPanel({ view }: { view: DisbursementView }) {
  return (
    <section className="card stack" aria-label="Disbursement requirements">
      <h2 className="card__title">Requirements</h2>
      <ul className="checklist">
        {view.requirements.map((r) => (
          <li key={r.code} className="checklist__item">
            <span className={r.met ? 'req--met' : 'req--unmet'}>{r.label}</span>
            <span className={r.met ? 'tag tag--ok' : 'tag tag--danger'}>{r.met ? 'Met' : 'Not met'}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
