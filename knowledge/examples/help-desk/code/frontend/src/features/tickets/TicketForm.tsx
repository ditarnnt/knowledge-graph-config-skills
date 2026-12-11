import { useState, type FormEvent } from 'react';
import { ApiError } from '../../api/client';
import { PRIORITIES, type Category } from '../../api/types';
import { FormField } from '../../components/FormField';
import { humanize } from '../../utils/format';
import type { NewTicketInput } from './api';
import { TICKET_RULES, validateTicketForm, type TicketFormErrors, type TicketFormValues } from './rules';

interface TicketFormProps {
  categories: Category[];
  onSubmit: (input: NewTicketInput) => Promise<void>;
}

const EMPTY: TicketFormValues = { title: '', description: '', categoryId: '', priority: '' };

/** "New ticket" form: validates on submit, then shows server-side field errors if any. */
export function TicketForm({ categories, onSubmit }: TicketFormProps) {
  const [values, setValues] = useState<TicketFormValues>(EMPTY);
  const [errors, setErrors] = useState<TicketFormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const set = (field: keyof TicketFormValues) => (value: string) => setValues((v) => ({ ...v, [field]: value }));
  const selectedCategory = categories.find((c) => String(c.id) === values.categoryId);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const clientErrors = validateTicketForm(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) return;
    setSubmitting(true);
    try {
      await onSubmit({
        title: values.title.trim(),
        description: values.description.trim(),
        categoryId: Number(values.categoryId),
        priority: (values.priority || undefined) as NewTicketInput['priority'],
      });
      setValues(EMPTY);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'VALIDATION_ERROR') setErrors(err.fieldErrors());
      else throw err;
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="form card" onSubmit={handleSubmit} noValidate aria-label="New ticket">
      <FormField label="Title" htmlFor="title" required error={errors.title} hint={`${TICKET_RULES.titleMin}–${TICKET_RULES.titleMax} characters`}>
        <input id="title" className="input" value={values.title} onChange={(e) => set('title')(e.target.value)} maxLength={TICKET_RULES.titleMax + 20} />
      </FormField>

      <FormField
        label="Description"
        htmlFor="description"
        required
        error={errors.description}
        hint={`${values.description.trim().length}/${TICKET_RULES.descriptionMax} characters (min ${TICKET_RULES.descriptionMin})`}
      >
        <textarea id="description" className="input" rows={6} value={values.description} onChange={(e) => set('description')(e.target.value)} />
      </FormField>

      <div className="form__row">
        <FormField label="Category" htmlFor="categoryId" required error={errors.categoryId}>
          <select id="categoryId" className="input" value={values.categoryId} onChange={(e) => set('categoryId')(e.target.value)}>
            <option value="">Select a category…</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          label="Priority"
          htmlFor="priority"
          error={errors.priority}
          hint={selectedCategory ? `Default for this category: ${humanize(selectedCategory.defaultPriority)} · SLA ${selectedCategory.slaHours} h` : 'Defaults to the category priority'}
        >
          <select id="priority" className="input" value={values.priority} onChange={(e) => set('priority')(e.target.value)}>
            <option value="">Category default</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {humanize(p)}
              </option>
            ))}
          </select>
        </FormField>
      </div>

      <div className="form__actions">
        <button type="submit" className="btn btn--primary" disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit ticket'}
        </button>
      </div>
    </form>
  );
}
