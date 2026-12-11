/** Implements: TC-04, SC-07, API-33, LON-F17, BRL-41, BRL-42 */
import { useState } from 'react';
import type { CreditView } from '../../api/types';
import { Details } from '../../components/Details';
import { FormField } from '../../components/FormField';
import { formatIdr } from '../../utils/format';

interface StructurePanelProps {
  credit: CreditView;
  canAdjust: boolean;
  busy: boolean;
  onAdjust: (amount: number, tenor: number, reason: string) => Promise<boolean>;
}

export function StructurePanel({ credit, canAdjust, busy, onAdjust }: StructurePanelProps) {
  const [amount, setAmount] = useState('');
  const [tenor, setTenor] = useState('');
  const [reason, setReason] = useState('');

  return (
    <section className="card stack" aria-label="Credit structure">
      <h2 className="card__title">Credit structure</h2>
      <Details
        items={[
          ['Amount', formatIdr(credit.structure.amount)],
          ['Tenor', `${credit.structure.tenorMonths} months`],
          ['Annual rate', `${credit.annualRate}%`],
          ['Monthly instalment', formatIdr(credit.instalment)],
        ]}
      />
      {canAdjust && (
        <form
          className="inline-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await onAdjust(Number(amount), Number(tenor), reason.trim())) { setAmount(''); setTenor(''); setReason(''); }
          }}
        >
          <FormField label="Amount (IDR)" htmlFor="struct-amount" required>
            <input id="struct-amount" className="input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </FormField>
          <FormField label="Tenor (months)" htmlFor="struct-tenor" required>
            <input id="struct-tenor" className="input" type="number" value={tenor} onChange={(e) => setTenor(e.target.value)} />
          </FormField>
          <FormField label="Reason" htmlFor="struct-reason" required>
            <input id="struct-reason" className="input" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </FormField>
          <button type="submit" className="btn btn--secondary" disabled={busy || !amount || !tenor || !reason.trim()}>Adjust structure</button>
        </form>
      )}
    </section>
  );
}
