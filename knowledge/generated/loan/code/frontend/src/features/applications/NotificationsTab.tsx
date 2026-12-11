/** Implements: TC-03, SC-05, API-44, LON-F27 */
import { ErrorAlert } from '../../components/Alert';
import { Table } from '../../components/Table';
import { useAsync } from '../../hooks/useAsync';
import { formatDateTime, humanize } from '../../utils/format';
import { applicationsApi } from './api';

export function NotificationsTab({ applicationId }: { applicationId: number }) {
  const list = useAsync(() => applicationsApi.notifications(applicationId), [applicationId]);
  return (
    <div className="stack">
      <ErrorAlert error={list.error} />
      <Table
        caption="Notifications"
        rows={list.data?.data ?? []}
        loading={list.loading}
        rowKey={(n) => n.id}
        emptyText="No notifications sent."
        columns={[
          { key: 'at', header: 'Time', render: (n) => formatDateTime(n.createdAt) },
          { key: 'event', header: 'Event', render: (n) => humanize(n.event) },
          { key: 'channel', header: 'Channel', render: (n) => n.channel },
          { key: 'to', header: 'To', render: (n) => <span className="mono">{n.recipient}</span> },
          { key: 'text', header: 'Message', render: (n) => n.text },
        ]}
      />
    </div>
  );
}
