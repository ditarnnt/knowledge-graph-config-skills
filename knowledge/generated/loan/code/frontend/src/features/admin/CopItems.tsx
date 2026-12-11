/** Implements: TC-06, SC-14, API-55, API-56, API-57, LON-F34, BRL-56 */
import { useState, type FormEvent } from 'react';
import type { CopItem } from '../../api/types';
import { FormField } from '../../components/FormField';
import { Table } from '../../components/Table';
import { useAction } from '../../hooks/useAction';
import { parametersApi } from './api';

export function CopItems({ rows, onSaved }: { rows: CopItem[]; onSaved: () => void }) {
  const [label, setLabel] = useState('');
  const { run, busy } = useAction();

  async function add(e: FormEvent) {
    e.preventDefault();
    if (await run(() => parametersApi.addCop(label.trim()), 'Checklist item added')) {
      setLabel('');
      onSaved();
    }
  }

  return (
    <div className="stack">
      <Table
        caption="COP checklist items"
        rows={rows}
        rowKey={(r) => r.id}
        columns={[
          { key: 'order', header: 'Order', render: (r) => r.sortOrder },
          { key: 'label', header: 'Item', render: (r) => r.label },
          { key: 'active', header: 'Active', render: (r) => (r.isActive ? 'Yes' : 'No') },
          {
            key: 'toggle',
            header: '',
            render: (r) => (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                disabled={busy}
                onClick={async () => { if (await run(() => parametersApi.updateCop(r.id, { isActive: !r.isActive }))) onSaved(); }}
              >
                {r.isActive ? 'Deactivate' : 'Activate'}
              </button>
            ),
          },
        ]}
      />
      <form className="inline-form" onSubmit={add} aria-label="Add checklist item">
        <FormField label="New checklist item" htmlFor="cop-label" required>
          <input id="cop-label" className="input" maxLength={150} value={label} onChange={(e) => setLabel(e.target.value)} />
        </FormField>
        <button type="submit" className="btn btn--secondary" disabled={busy || !label.trim()}>Add item</button>
      </form>
    </div>
  );
}
