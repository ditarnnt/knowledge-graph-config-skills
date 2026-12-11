/** Implements: TC-02, SC-03, API-12, API-13, LON-F04, LON-F06, BRL-12, BRL-13, BRL-18 */
import { useState, type FormEvent } from 'react';
import { ApiError } from '../../api/client';
import type { ApplicationDetail } from '../../api/types';
import { Alert } from '../../components/Alert';
import { FormField } from '../../components/FormField';
import { useAction } from '../../hooks/useAction';
import { applicationsApi } from './api';
import { PURPOSES, quickChecks, toForm, toPayload, type FormState } from './rules';
import { humanize } from '../../utils/format';

interface ApplicationFormProps {
  detail: ApplicationDetail;
  onSaved: () => void;
  onSubmitted: () => void;
}

const TEXT_FIELDS: Array<{ key: keyof FormState; label: string; type?: string; hint?: string }> = [
  { key: 'fullName', label: 'Full name', hint: '3-100 characters' },
  { key: 'nationalId', label: 'National ID', hint: '16 digits' },
  { key: 'dateOfBirth', label: 'Date of birth', type: 'date' },
  { key: 'mobilePhone', label: 'Mobile phone', hint: '08xxxxxxxxxx' },
  { key: 'email', label: 'E-mail', type: 'email' },
  { key: 'residentialAddress', label: 'Residential address', hint: '10-200 characters' },
  { key: 'npwp', label: 'NPWP', hint: '15 or 16 digits' },
  { key: 'employerName', label: 'Employer' },
  { key: 'position', label: 'Position' },
  { key: 'employmentStartDate', label: 'Employment start date', type: 'date' },
  { key: 'monthlyIncome', label: 'Monthly income (IDR)', type: 'number' },
  { key: 'monthlyObligations', label: 'Monthly obligations (IDR)', type: 'number' },
  { key: 'requestedAmount', label: 'Requested amount (IDR)', type: 'number' },
  { key: 'tenorMonths', label: 'Tenor (months)', type: 'number' },
];

export function ApplicationForm({ detail, onSaved, onSubmitted }: ApplicationFormProps) {
  const [form, setForm] = useState<FormState>(() => toForm(detail.applicant));
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState<string[]>([]);
  const { run, busy } = useAction();
  const readOnly = !detail.permissions.canEdit;
  const local = quickChecks(form);
  const errors = { ...local, ...serverErrors };

  const set = (key: keyof FormState, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setServerErrors((e) => {
      const { [key]: _removed, ...rest } = e;
      return rest;
    });
  };

  async function save(e?: FormEvent) {
    e?.preventDefault();
    setMissing([]);
    return run(async () => {
      try {
        await applicationsApi.save(detail.id, toPayload(form));
        setServerErrors({});
        onSaved();
      } catch (err) {
        if (err instanceof ApiError) setServerErrors(err.fieldErrors());
        throw err;
      }
    }, 'Draft saved');
  }

  async function submit() {
    if (!(await save())) return;
    await run(async () => {
      try {
        await applicationsApi.submit(detail.id);
        onSubmitted();
      } catch (err) {
        if (err instanceof ApiError && err.details.length > 0) setMissing(err.details.map((d) => `${d.field}: ${d.issue}`));
        throw err;
      }
    }, 'Application submitted for review');
  }

  return (
    <form className="form" onSubmit={save} aria-label="Application form">
      {readOnly && <Alert kind="info">This application is read-only in status {humanize(detail.status)}.</Alert>}
      {TEXT_FIELDS.map(({ key, label, type, hint }) => (
        <FormField key={key} label={label} htmlFor={key} hint={hint} error={errors[key]} required>
          <input id={key} className="input" type={type ?? 'text'} value={form[key]} disabled={readOnly} onChange={(e) => set(key, e.target.value)} />
        </FormField>
      ))}
      <FormField label="Purpose" htmlFor="purpose" error={errors.purpose} required>
        <select id="purpose" className="input" value={form.purpose} disabled={readOnly} onChange={(e) => set('purpose', e.target.value)}>
          <option value="">Select a purpose</option>
          {PURPOSES.map((p) => (
            <option key={p} value={p}>{humanize(p)}</option>
          ))}
        </select>
      </FormField>
      {missing.length > 0 && (
        <Alert kind="warning">
          <strong>Missing or invalid items</strong>
          <ul className="alert__details">
            {missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </Alert>
      )}
      {!readOnly && (
        <div className="form__actions">
          <button type="submit" className="btn btn--secondary" disabled={busy}>Save draft</button>
          <button type="button" className="btn btn--primary" disabled={busy} onClick={submit}>Submit for review</button>
        </div>
      )}
    </form>
  );
}
