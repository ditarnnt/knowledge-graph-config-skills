/**
 * Implements: TC-01, BRL-62
 * Small form used for every action that needs a mandatory reason / note (reject, return, adjust, recontest...).
 * The server re-validates; the UI only blocks an empty reason before sending.
 */
import { useState, type FormEvent } from 'react';
import { FormField } from './FormField';

interface ReasonFormProps {
  id: string;
  label?: string;
  submitLabel: string;
  danger?: boolean;
  required?: boolean;
  busy?: boolean;
  onSubmit: (reason: string) => Promise<boolean> | boolean | void;
}

export function ReasonForm({ id, label = 'Reason', submitLabel, danger, required = true, busy, onSubmit }: ReasonFormProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (required && !reason.trim()) {
      setError('Required');
      return;
    }
    setError(undefined);
    const ok = await onSubmit(reason.trim());
    if (ok !== false) setReason('');
  }

  return (
    <form onSubmit={submit} className="stack" aria-label={submitLabel}>
      <FormField label={label} htmlFor={id} required={required} error={error}>
        <textarea id={id} className="input" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </FormField>
      <div>
        <button type="submit" className={`btn ${danger ? 'btn--danger' : 'btn--primary'}`} disabled={busy}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
