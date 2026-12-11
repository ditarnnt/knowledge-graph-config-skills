/** Implements: TC-06, SC-14, API-52, LON-F30, BRL-param */
import { useState } from 'react';
import type { ParameterItem } from '../../api/types';
import { useAction } from '../../hooks/useAction';
import { formatDateTime } from '../../utils/format';
import { parametersApi } from './api';

export function ParameterRow({ item, onSaved }: { item: ParameterItem; onSaved: () => void }) {
  const [value, setValue] = useState(item.value);
  const { run, busy } = useAction();
  const numeric = item.valueType === 'INTEGER' || item.valueType === 'NUMBER' || item.valueType === 'DECIMAL';
  const dirty = value !== item.value;

  return (
    <li className="card param">
      <div className="param__info">
        <strong className="mono">{item.key}</strong>
        <p>{item.description}</p>
        <span className="cell-sub">
          {item.minValue !== null && item.maxValue !== null ? `Allowed ${item.minValue} - ${item.maxValue}. ` : ''}
          Last change {formatDateTime(item.updatedAt)}
        </span>
      </div>
      <div className="param__control">
        <input
          className="input"
          aria-label={item.key}
          type={numeric ? 'number' : 'text'}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          disabled={busy || !dirty}
          onClick={async () => { if (await run(() => parametersApi.update(item.key, numeric ? Number(value) : value), `${item.key} updated`)) onSaved(); }}
        >
          Save
        </button>
      </div>
    </li>
  );
}
