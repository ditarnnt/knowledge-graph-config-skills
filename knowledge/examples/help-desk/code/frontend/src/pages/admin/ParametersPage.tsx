import { useEffect, useState } from 'react';
import type { SystemParameter } from '../../api/types';
import { ErrorAlert } from '../../components/Alert';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { adminApi } from '../../features/admin/api';
import { useAsync } from '../../hooks/useAsync';
import { formatDateTime } from '../../utils/format';

function ParameterRow({ param, onSaved }: { param: SystemParameter; onSaved: () => void }) {
  const { notify, notifyError } = useToast();
  const [value, setValue] = useState(param.value);
  const [busy, setBusy] = useState(false);
  useEffect(() => setValue(param.value), [param.value]);

  async function save() {
    setBusy(true);
    try {
      await adminApi.updateParameter(param.key, value);
      notify('success', `${param.key} saved (audited)`);
      onSaved();
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="param card">
      <div className="param__info">
        <div className="mono cell-title">{param.key}</div>
        <p className="muted">{param.description}</p>
        <div className="cell-sub">
          Last changed {formatDateTime(param.updatedAt)} by {param.updatedByName ?? 'system (seed)'}
        </div>
      </div>
      <div className="param__control">
        {param.valueType === 'BOOLEAN' ? (
          <label className="switch">
            <input type="checkbox" aria-label={param.key} checked={value === 'true'} onChange={(e) => setValue(String(e.target.checked))} />
            <span>{value === 'true' ? 'Enabled' : 'Disabled'}</span>
          </label>
        ) : (
          <input
            className="input input--narrow"
            aria-label={param.key}
            type={param.valueType === 'INTEGER' ? 'number' : 'text'}
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        )}
        <button type="button" className="btn btn--primary btn--sm" disabled={busy || value === param.value} onClick={save}>
          Save
        </button>
      </div>
    </li>
  );
}

/** Admin: runtime business parameters (validated + audited by the API). */
export function ParametersPage() {
  const params = useAsync(() => adminApi.parameters(), []);
  return (
    <>
      <PageHeader title="System parameters" subtitle="Changes take effect immediately and are written to the audit log" />
      <ErrorAlert error={params.error} />
      <ul className="params">
        {params.data?.map((p) => (
          <ParameterRow key={p.key} param={p} onSaved={params.reload} />
        ))}
      </ul>
    </>
  );
}
