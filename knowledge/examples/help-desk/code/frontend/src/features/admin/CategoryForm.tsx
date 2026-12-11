import { useState, type FormEvent } from 'react';
import { ApiError } from '../../api/client';
import { PRIORITIES, type Category, type Priority } from '../../api/types';
import { FormField } from '../../components/FormField';
import { humanize } from '../../utils/format';
import type { CategoryInput } from './api';

interface Props {
  initial?: Category;
  onSubmit: (input: CategoryInput) => Promise<void>;
  onCancel?: () => void;
}

/** Create / edit a category. `code` is editable only on create (immutable afterwards). */
export function CategoryForm({ initial, onSubmit, onCancel }: Props) {
  const [code, setCode] = useState(initial?.code ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [defaultPriority, setDefaultPriority] = useState<Priority>(initial?.defaultPriority ?? 'MEDIUM');
  const [slaHours, setSlaHours] = useState(String(initial?.slaHours ?? 24));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await onSubmit({
        ...(initial ? {} : { code: code.trim() }),
        name: name.trim(),
        description: description.trim() || null,
        defaultPriority,
        slaHours: Number(slaHours),
      });
    } catch (err) {
      if (err instanceof ApiError && err.details.length > 0) setErrors(err.fieldErrors());
      else if (err instanceof ApiError) setErrors({ form: err.message });
      else throw err;
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form card" onSubmit={submit} noValidate aria-label={initial ? 'Edit category' : 'New category'}>
      <h2 className="card__title">{initial ? `Edit ${initial.code}` : 'New category'}</h2>
      {errors.form && <p className="field__error">{errors.form}</p>}
      <div className="form__row">
        <FormField label="Code" htmlFor="cat-code" required error={errors.code} hint="UPPER_SNAKE_CASE, cannot be changed later">
          <input id="cat-code" className="input" value={code} disabled={!!initial} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </FormField>
        <FormField label="Name" htmlFor="cat-name" required error={errors.name}>
          <input id="cat-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </FormField>
      </div>
      <FormField label="Description" htmlFor="cat-desc" error={errors.description}>
        <input id="cat-desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
      </FormField>
      <div className="form__row">
        <FormField label="Default priority" htmlFor="cat-priority" required error={errors.defaultPriority}>
          <select id="cat-priority" className="input" value={defaultPriority} onChange={(e) => setDefaultPriority(e.target.value as Priority)}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {humanize(p)}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="SLA (hours)" htmlFor="cat-sla" required error={errors.slaHours} hint="1–720">
          <input id="cat-sla" className="input" type="number" min={1} max={720} value={slaHours} onChange={(e) => setSlaHours(e.target.value)} />
        </FormField>
      </div>
      <div className="form__actions">
        <button type="submit" className="btn btn--primary" disabled={busy}>
          {initial ? 'Save changes' : 'Create category'}
        </button>
        {onCancel && (
          <button type="button" className="btn btn--ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
