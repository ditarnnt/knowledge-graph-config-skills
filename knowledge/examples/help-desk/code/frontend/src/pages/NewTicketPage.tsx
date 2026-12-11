import { useNavigate } from 'react-router-dom';
import { ErrorAlert } from '../components/Alert';
import { PageHeader } from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { adminApi } from '../features/admin/api';
import { ticketsApi } from '../features/tickets/api';
import { TicketForm } from '../features/tickets/TicketForm';
import { useAsync } from '../hooks/useAsync';

export function NewTicketPage() {
  const categories = useAsync(() => adminApi.categories(), []);
  const navigate = useNavigate();
  const { notify } = useToast();

  return (
    <>
      <PageHeader title="New ticket" subtitle="Describe the problem; the SLA starts when you submit." />
      <ErrorAlert error={categories.error} />
      <TicketForm
        categories={categories.data ?? []}
        onSubmit={async (input) => {
          const ticket = await ticketsApi.create(input);
          notify('success', `Ticket ${ticket.ticketNo} created`);
          navigate(`/tickets/${ticket.id}`);
        }}
      />
    </>
  );
}
