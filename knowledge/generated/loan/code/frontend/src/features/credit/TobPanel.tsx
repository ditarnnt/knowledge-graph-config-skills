/** Implements: TC-04, SC-07, API-30, LON-F15, BRL-37, BRL-38 */
import type { CreditView } from '../../api/types';
import { StatusBadge } from '../../components/StatusBadge';
import { Table } from '../../components/Table';
import { humanize } from '../../utils/format';

export function TobPanel({ credit }: { credit: CreditView }) {
  return (
    <section className="card stack" aria-label="TOB result">
      <h2 className="card__title">Terms of business (TOB) <StatusBadge status={credit.tob.result} /></h2>
      <Table
        caption="TOB criteria"
        rows={credit.tob.criteria}
        rowKey={(c) => c.criterion}
        columns={[
          { key: 'c', header: 'Criterion', render: (c) => humanize(c.criterion) },
          { key: 'v', header: 'Value', render: (c) => c.value.toLocaleString('en-US') },
          { key: 'r', header: 'Rule', render: (c) => c.rule },
          { key: 'res', header: 'Result', render: (c) => <StatusBadge status={c.result} /> },
          { key: 'm', header: 'Message', render: (c) => c.message },
        ]}
      />
    </section>
  );
}
