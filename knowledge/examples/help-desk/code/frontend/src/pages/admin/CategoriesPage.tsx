import { useState } from 'react';
import type { Category } from '../../api/types';
import { ErrorAlert } from '../../components/Alert';
import { PageHeader } from '../../components/PageHeader';
import { PriorityBadge } from '../../components/StatusBadge';
import { Table } from '../../components/Table';
import { useToast } from '../../components/Toast';
import { adminApi } from '../../features/admin/api';
import { CategoryForm } from '../../features/admin/CategoryForm';
import { useAsync } from '../../hooks/useAsync';

/** Admin CRUD for ticket categories. CONFLICT errors (duplicates / in use) are surfaced as-is. */
export function CategoriesPage() {
  const categories = useAsync(() => adminApi.categories(true), []);
  const { notify, notifyError } = useToast();
  const [editing, setEditing] = useState<Category | 'new' | null>(null);

  async function toggleActive(c: Category) {
    try {
      await adminApi.updateCategory(c.id, { isActive: !c.isActive });
      notify('success', `${c.code} ${c.isActive ? 'deactivated' : 'activated'}`);
      categories.reload();
    } catch (err) {
      notifyError(err);
    }
  }

  async function remove(c: Category) {
    if (!window.confirm(`Delete category ${c.code}? This cannot be undone.`)) return;
    try {
      await adminApi.deleteCategory(c.id);
      notify('success', `${c.code} deleted`);
      categories.reload();
    } catch (err) {
      notifyError(err); // 409 when tickets still reference the category
    }
  }

  return (
    <>
      <PageHeader
        title="Categories"
        subtitle="Default priority and SLA used when tickets are created"
        actions={
          <button type="button" className="btn btn--primary" onClick={() => setEditing('new')}>
            + New category
          </button>
        }
      />
      {editing && (
        <CategoryForm
          key={editing === 'new' ? 'new' : editing.id}
          initial={editing === 'new' ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSubmit={async (input) => {
            if (editing === 'new') await adminApi.createCategory(input);
            else await adminApi.updateCategory(editing.id, input);
            notify('success', 'Category saved');
            setEditing(null);
            categories.reload();
          }}
        />
      )}
      <ErrorAlert error={categories.error} />
      <div className="card card--flush">
        <Table<Category>
          caption="Categories"
          rows={categories.data ?? []}
          rowKey={(c) => c.id}
          loading={categories.loading}
          columns={[
            { key: 'code', header: 'Code', render: (c) => <span className="mono">{c.code}</span> },
            {
              key: 'name',
              header: 'Name',
              render: (c) => (
                <div>
                  <div className="cell-title">{c.name}</div>
                  <div className="cell-sub">{c.description}</div>
                </div>
              ),
            },
            { key: 'priority', header: 'Default priority', render: (c) => <PriorityBadge priority={c.defaultPriority} /> },
            { key: 'sla', header: 'SLA', render: (c) => `${c.slaHours} h` },
            { key: 'active', header: 'Status', render: (c) => <span className={`tag ${c.isActive ? 'tag--ok' : ''}`}>{c.isActive ? 'Active' : 'Inactive'}</span> },
            {
              key: 'actions',
              header: '',
              className: 'num',
              render: (c) => (
                <div className="button-row button-row--end">
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditing(c)}>
                    Edit
                  </button>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => toggleActive(c)}>
                    {c.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <button type="button" className="btn btn--ghost btn--sm text-danger" onClick={() => remove(c)}>
                    Delete
                  </button>
                </div>
              ),
            },
          ]}
        />
      </div>
    </>
  );
}
