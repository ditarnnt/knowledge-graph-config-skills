/** Implements: TC-04, SC-09, API-37, LON-F21, LON-F23, LON-F24 */
import type { Letter } from '../../api/types';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDateTime, humanize } from '../../utils/format';

const TITLES = { SKK: 'Offering letter (SKK)', PK: 'Credit agreement (PK)', INSURANCE: 'Insurance order letter' } as const;

export function LetterView({ letter, children }: { letter: Letter; children?: React.ReactNode }) {
  return (
    <article className="card stack" aria-label={TITLES[letter.letterType]}>
      <h2 className="card__title">
        {TITLES[letter.letterType]} - version {letter.version} <StatusBadge status={letter.status} />
      </h2>
      <pre className="letter">{letter.content}</pre>
      {letter.reviews.length > 0 && (
        <ul className="checklist" aria-label="Reviews">
          {letter.reviews.map((r) => (
            <li key={r.id} className="checklist__item">
              <span>{humanize(r.step)}: {r.reviewerName} - {formatDateTime(r.reviewedAt)}{r.remarks ? ` - ${r.remarks}` : ''}</span>
              <StatusBadge status={r.decision === 'APPROVE' ? 'APPROVED' : 'RETURNED'} />
            </li>
          ))}
        </ul>
      )}
      {children}
    </article>
  );
}
