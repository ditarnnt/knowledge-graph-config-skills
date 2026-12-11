import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TicketDetail } from '../../src/api/types';
import { ToastProvider } from '../../src/components/Toast';
import { TransitionPanel } from '../../src/features/tickets/TransitionPanel';
import { jsonResponse, mockFetch } from '../helpers';

const ticket: TicketDetail = {
  id: 7,
  ticketNo: 'HD-000007',
  title: 'VPN certificate error',
  description: 'VPN fails',
  categoryId: 1,
  categoryName: 'Network & VPN',
  priority: 'HIGH',
  status: 'IN_PROGRESS',
  requesterId: 1,
  requesterName: 'Alice Requester',
  assigneeId: 3,
  assigneeName: 'Andi Agent',
  dueAt: '2026-01-01T00:00:00Z',
  assignedAt: null,
  resolvedAt: null,
  closedAt: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  isOverdue: false,
  allowedTransitions: [
    { to: 'ON_HOLD', requiresRemarks: true },
    { to: 'RESOLVED', requiresRemarks: true },
  ],
  permissions: { canAssign: false, canComment: true, canUpload: true },
};

describe('TransitionPanel', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('[CT-HD-013] renders only server-allowed transitions and requires remarks before calling the API', async () => {
    const fetchMock = mockFetch(jsonResponse(200, { data: { ...ticket, status: 'ON_HOLD', allowedTransitions: [] } }));
    const onChanged = vi.fn();
    render(
      <ToastProvider>
        <TransitionPanel ticket={ticket} onChanged={onChanged} />
      </ToastProvider>,
    );
    expect(screen.queryByRole('button', { name: /close ticket/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /put on hold/i }));
    const confirm = screen.getByRole('button', { name: /confirm/i });
    expect(confirm).toBeDisabled();
    expect(fetchMock).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText(/remarks/i), 'Waiting for vendor');
    await userEvent.click(confirm);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/tickets/7/transitions');
    expect(JSON.parse(String(init?.body))).toEqual({ toStatus: 'ON_HOLD', remarks: 'Waiting for vendor' });
    expect(onChanged).toHaveBeenCalledWith(expect.objectContaining({ status: 'ON_HOLD' }));
  });
});
