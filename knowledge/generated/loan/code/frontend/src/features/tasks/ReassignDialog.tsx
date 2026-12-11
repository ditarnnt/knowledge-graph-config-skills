/** Implements: TC-03, SC-16, API-50, API-04, LON-F33, BRL-70 */
import { useState, type FormEvent } from 'react';
import type { Task, UserRow } from '../../api/types';
import { FormField } from '../../components/FormField';
import { useAction } from '../../hooks/useAction';
import { tasksApi } from './api';
import { humanize } from '../../utils/format';

interface ReassignDialogProps {
  task: Task;
  candidates: UserRow[];
  onClose: () => void;
  onDone: () => void;
}

export function ReassignDialog({ task, candidates, onClose, onDone }: ReassignDialogProps) {
  const [assigneeId, setAssigneeId] = useState('');
  const [reason, setReason] = useState('');
  const { run, busy } = useAction();
  const eligible = candidates.filter((u) => u.role === task.role && u.isActive && u.id !== task.assigneeId);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const ok = await run(() => tasksApi.reassign(task.id, Number(assigneeId), reason.trim()), 'Task reassigned');
    if (ok) onDone();
  }

  return (
    <form className="card stack" onSubmit={submit} aria-label="Reassign task">
      <h2 className="card__title">Reassign {task.applicationNo} - {humanize(task.taskType)}</h2>
      <FormField label="New assignee" htmlFor="assignee" required>
        <select id="assignee" className="input" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
          <option value="">Select a user</option>
          {eligible.map((u) => (
            <option key={u.id} value={u.id}>{u.fullName} ({u.userId})</option>
          ))}
        </select>
      </FormField>
      <FormField label="Reason" htmlFor="reassign-reason" required>
        <textarea id="reassign-reason" className="input" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </FormField>
      <div className="button-row">
        <button type="submit" className="btn btn--primary" disabled={busy || !assigneeId || !reason.trim()}>Reassign</button>
        <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}
