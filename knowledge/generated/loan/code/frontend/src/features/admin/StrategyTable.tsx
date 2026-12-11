/** Implements: TC-06, SC-14, API-53, API-54, LON-F34, BRL-31 */
import type { StrategyRow } from '../../api/types';
import { Table } from '../../components/Table';
import { useAction } from '../../hooks/useAction';
import { humanize } from '../../utils/format';
import { parametersApi } from './api';

export function StrategyTable({ rows, onSaved }: { rows: StrategyRow[]; onSaved: () => void }) {
  const { run, busy } = useAction();
  return (
    <Table
      caption="Verification strategy"
      rows={rows}
      rowKey={(r) => `${r.segment}-${r.verificationType}`}
      columns={[
        { key: 'segment', header: 'Segment', render: (r) => humanize(r.segment) },
        { key: 'type', header: 'Verification type', render: (r) => humanize(r.verificationType) },
        {
          key: 'req',
          header: 'Requirement',
          render: (r) => (
            <select
              className="input"
              aria-label={`Requirement for ${r.verificationType}`}
              value={r.requirement}
              disabled={busy}
              onChange={async (e) => {
                if (await run(() => parametersApi.setStrategy(r.verificationType, e.target.value as StrategyRow['requirement']), 'Strategy updated')) onSaved();
              }}
            >
              <option value="REQUIRED">Required</option>
              <option value="OPTIONAL">Optional</option>
              <option value="NOT_USED">Not used</option>
            </select>
          ),
        },
      ]}
    />
  );
}
