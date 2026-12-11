import { useState } from 'react';
import type { AllowedTransition, TicketDetail } from '../../api/types';
import { useToast } from '../../components/Toast';
import { humanize } from '../../utils/format';
import { ticketsApi } from './api';
import { TICKET_RULES, TRANSITION_LABELS } from './rules';

/**
 * Workflow buttons. The server sends `allowedTransitions` for the current user, so the UI
 * never re-implements the state machine - it only asks for remarks when required.
 */
export function TransitionPanel({ ticket, onChanged }: { ticket: TicketDetail; onChanged: (t: TicketDetail) => void }) {
  const { notify, notifyError } = useToast();
  const [pending, setPending] = useState<AllowedTransition | null>(null);
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);

  if (ticket.allowedTransitions.length === 0) return null;

  async function apply(transition: AllowedTransition, text?: string) {
    setBusy(true);
    try {
      const updated = await ticketsApi.transition(ticket.id, transition.to, text);
      notify('success', `${ticket.ticketNo} is now ${humanize(updated.status)}`);
      setPending(null);
      setRemarks('');
      onChanged(updated);
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card" aria-labelledby="actions-title">
      <h2 id="actions-title" className="card__title">
        Actions
      </h2>
      <div className="button-row">
        {ticket.allowedTransitions.map((t) => (
          <button
            key={t.to}
            type="button"
            className={`btn ${t.to === 'REJECTED' ? 'btn--danger' : t.to === 'RESOLVED' || t.to === 'CLOSED' ? 'btn--primary' : 'btn--secondary'}`}
            disabled={busy}
            onClick={() => (t.requiresRemarks ? setPending(t) : apply(t))}
          >
            {TRANSITION_LABELS[t.to]}
          </button>
        ))}
      </div>
      {pending && (
        <form
          className="remarks"
          onSubmit={(e) => {
            e.preventDefault();
            if (remarks.trim()) void apply(pending, remarks.trim());
          }}
        >
          <label htmlFor="remarks" className="field__label">
            Remarks for “{TRANSITION_LABELS[pending.to]}” (required)
          </label>
          <textarea id="remarks" className="input" rows={3} maxLength={TICKET_RULES.remarksMax} value={remarks} onChange={(e) => setRemarks(e.target.value)} autoFocus />
          <div className="button-row">
            <button type="submit" className="btn btn--primary btn--sm" disabled={busy || !remarks.trim()}>
              Confirm
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPending(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
