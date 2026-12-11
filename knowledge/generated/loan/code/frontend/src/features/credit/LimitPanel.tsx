/** Implements: TC-04, SC-07, API-32, LON-F16, LON-F17, BRL-39, BRL-40 */
import { useState } from 'react';
import type { CreditView } from '../../api/types';
import { Details } from '../../components/Details';
import { FormField } from '../../components/FormField';
import { formatIdr } from '../../utils/format';

interface LimitPanelProps {
  credit: CreditView;
  canAdjust: boolean;
  busy: boolean;
  onAdjust: (limit: number, reason: string) => Promise<boolean>;
}

export function LimitPanel({ credit, canAdjust, busy, onAdjust }: LimitPanelProps) {
  const [limit, setLimit] = useState('');
  const [reason, setReason] = useState('');
  const { min, max } = credit.limitRange;

  return (
    <section className="card stack" aria-label="Limit">
      <h2 className="card__title">Limit</h2>
      <Details
        items={[
          ['Calculated limit', formatIdr(credit.calculatedLimit)],
          ['Adjusted limit', credit.adjustedLimit === null ? '-' : formatIdr(credit.adjustedLimit)],
          ['Effective limit', formatIdr(credit.effectiveLimit)],
          ['Allowed range', `${formatIdr(min)} - ${formatIdr(max)}`],
        ]}
      />
      {canAdjust && (
        <form
          className="inline-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await onAdjust(Number(limit), reason.trim())) { setLimit(''); setReason(''); }
          }}
        >
          <FormField label="New limit (IDR)" htmlFor="new-limit" required>
            <input id="new-limit" className="input" type="number" value={limit} onChange={(e) => setLimit(e.target.value)} />
          </FormField>
          <FormField label="Reason" htmlFor="limit-reason" required>
            <input id="limit-reason" className="input" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </FormField>
          <button type="submit" className="btn btn--secondary" disabled={busy || !limit || !reason.trim()}>Adjust limit</button>
        </form>
      )}
    </section>
  );
}
