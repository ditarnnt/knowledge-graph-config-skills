import { useState } from 'react';
import type { TicketDetail } from '../../api/types';
import { useToast } from '../../components/Toast';
import { useAsync } from '../../hooks/useAsync';
import { adminApi } from '../admin/api';
import { ticketsApi } from './api';

/** Supervisor: assign a NEW ticket or move an open ticket to another agent. */
export function AssignPanel({ ticket, onChanged }: { ticket: TicketDetail; onChanged: (t: TicketDetail) => void }) {
  const { notify, notifyError } = useToast();
  const agents = useAsync(() => adminApi.users({ role: 'AGENT', isActive: true, pageSize: 100 }), []);
  const [assigneeId, setAssigneeId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);

  if (!ticket.permissions.canAssign) return null;

  async function submit() {
    if (!assigneeId) return;
    setBusy(true);
    try {
      const updated = await ticketsApi.assign(ticket.id, Number(assigneeId), remarks.trim());
      notify('success', `${ticket.ticketNo} assigned to ${updated.assigneeName}`);
      setAssigneeId('');
      setRemarks('');
      onChanged(updated);
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card" aria-labelledby="assign-title">
      <h2 id="assign-title" className="card__title">
        {ticket.assigneeId ? 'Reassign' : 'Assign'}
      </h2>
      <div className="stack">
        <select className="input" aria-label="Agent" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
          <option value="">Select an agent…</option>
          {(agents.data?.data ?? [])
            .filter((a) => a.id !== ticket.assigneeId)
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.fullName}
              </option>
            ))}
        </select>
        <input className="input" placeholder="Remarks (optional)" aria-label="Assignment remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
        <button type="button" className="btn btn--secondary" disabled={busy || !assigneeId} onClick={submit}>
          {ticket.assigneeId ? 'Reassign' : 'Assign'}
        </button>
      </div>
    </section>
  );
}
