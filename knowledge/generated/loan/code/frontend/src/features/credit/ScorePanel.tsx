/** Implements: TC-04, SC-07, API-31, LON-F18, BRL-43, BRL-45 */
import type { CreditView } from '../../api/types';
import { Alert } from '../../components/Alert';
import { Details } from '../../components/Details';

interface ScorePanelProps {
  credit: CreditView;
  canRetry: boolean;
  busy: boolean;
  onRetry: () => void;
}

export function ScorePanel({ credit, canRetry, busy, onRetry }: ScorePanelProps) {
  return (
    <section className="card stack" aria-label="Score">
      <h2 className="card__title">Score and tier</h2>
      {credit.scoreError ? (
        <Alert kind="error">The scoring service returned an error. Request the score again before sending to approval.</Alert>
      ) : (
        <Details items={[['Score', credit.score ?? '-'], ['Risk band', credit.riskBand ?? '-'], ['Approval tier', credit.tier ?? '-']]} />
      )}
      {canRetry && (
        <div><button type="button" className="btn btn--secondary" disabled={busy} onClick={onRetry}>Retry scoring</button></div>
      )}
    </section>
  );
}
