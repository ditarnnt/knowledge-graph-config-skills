import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../src/api/client';
import type { DisbursementView, ParameterItem, Task, UserRow } from '../../src/api/types';
import { ToastProvider } from '../../src/components/Toast';
import { CopItems } from '../../src/features/admin/CopItems';
import { ParameterRow } from '../../src/features/admin/ParameterRow';
import { CopChecklist } from '../../src/features/disbursement/CopChecklist';
import { ReassignDialog } from '../../src/features/tasks/ReassignDialog';
import { LoginPage } from '../../src/pages/LoginPage';
import { OfferPage } from '../../src/pages/OfferPage';
import { SimulationPage } from '../../src/pages/SimulationPage';
import { renderApp } from '../helpers/render';

vi.mock('../../src/features/letters/api', () => ({ lettersApi: { review: vi.fn() }, offerApi: { summary: vi.fn(), answer: vi.fn() } }));
vi.mock('../../src/features/disbursement/api', () => ({ simulationApi: { run: vi.fn() }, disbursementApi: {}, recontestApi: {} }));
vi.mock('../../src/features/admin/api', () => ({ parametersApi: { update: vi.fn(), addCop: vi.fn(), updateCop: vi.fn() } }));
vi.mock('../../src/features/tasks/api', () => ({ tasksApi: { reassign: vi.fn() } }));

import { parametersApi } from '../../src/features/admin/api';
import { simulationApi } from '../../src/features/disbursement/api';
import { offerApi } from '../../src/features/letters/api';
import { tasksApi } from '../../src/features/tasks/api';

const offer = { applicationNo: 'APP-2026-000001', applicantName: 'Budi Santoso', amount: 30_000_000, tenorMonths: 24, instalment: 1_412_204, annualRate: 12, validUntil: '2026-03-17T03:00:00Z' };

beforeEach(() => {
  vi.mocked(offerApi.summary).mockResolvedValue({ data: offer });
  vi.mocked(offerApi.answer).mockResolvedValue({ data: {} });
  vi.mocked(parametersApi.update).mockResolvedValue({ data: {} as ParameterItem });
  vi.mocked(parametersApi.addCop).mockResolvedValue({ data: { id: 9, label: 'x', sortOrder: 9, isActive: true } });
  vi.mocked(parametersApi.updateCop).mockResolvedValue({ data: { id: 1, label: 'x', sortOrder: 1, isActive: false } });
  vi.mocked(tasksApi.reassign).mockResolvedValue({ data: {} });
});

describe('Login page (SC-01)', () => {
  it('CT-LON-062 Sign in stays disabled until both fields are filled and demo buttons fill the user ID (LON-F01)', async () => {
    renderApp(<LoginPage />, { role: null, route: '/login', stubLogin: false });
    const submit = screen.getByRole('button', { name: 'Sign in' });
    expect(submit).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Credit Analyst' }));
    expect(screen.getByLabelText(/User ID/)).toHaveValue('credit.01');
    expect(submit).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Password/), 'x');
    expect(submit).toBeEnabled();
  });

  it('CT-LON-063 a correct sign in goes to the home page of the role (LON-F01, LON-F31)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ data: { token: 't', tokenType: 'Bearer', expiresIn: '8h', user: { id: 2, userId: 'bizadmin', name: 'Admin', role: 'BUSINESS_ADMIN', approverTier: null } } }), { status: 200 }),
      ),
    );
    renderApp(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/admin/parameters" element={<p>Parameters page</p>} />
      </Routes>,
      { role: null, route: '/login', stubLogin: false },
    );
    await userEvent.type(screen.getByLabelText(/User ID/), 'bizadmin');
    await userEvent.type(screen.getByLabelText(/Password/), 'anything');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByTestId('location')).toHaveTextContent('/admin/parameters');
    vi.unstubAllGlobals();
  });

  it('CT-LON-064 a wrong password shows the server message and stays on the login page (LON-F01, SEC-01)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 'INVALID_CREDENTIALS', message: 'Wrong user ID or password', details: [] } }), { status: 401 })),
    );
    renderApp(<Routes><Route path="/login" element={<LoginPage />} /></Routes>, { role: null, route: '/login', stubLogin: false });
    await userEvent.type(screen.getByLabelText(/User ID/), 'sales.01');
    await userEvent.type(screen.getByLabelText(/Password/), 'bad');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Wrong user ID or password')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/login');
    vi.unstubAllGlobals();
  });

  it('CT-LON-065 a user who is already signed in is sent to the home page without seeing the form (LON-F01)', () => {
    renderApp(<Routes><Route path="/login" element={<LoginPage />} /><Route path="/leads" element={<p>Leads page</p>} /></Routes>, { role: 'SALES_OFFICER', route: '/login', stubLogin: false });
    expect(screen.getByText('Leads page')).toBeInTheDocument();
  });
});

describe('Simulation page (SC-12)', () => {
  it('CT-LON-066 Calculate shows the instalment, interest and total payment (LON-F28)', async () => {
    vi.mocked(simulationApi.run).mockResolvedValue({ data: { amount: 20_000_000, tenorMonths: 24, annualRate: 12, instalment: 941_469, totalPayment: 22_595_256, totalInterest: 2_595_256 } });
    renderApp(<SimulationPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Calculate' }));
    expect(await screen.findByLabelText('Simulation result')).toHaveTextContent('IDR 941,469');
    expect(screen.getByText('IDR 2,595,256')).toBeInTheDocument();
    expect(screen.getByText('IDR 22,595,256')).toBeInTheDocument();
    expect(simulationApi.run).toHaveBeenCalledWith(20_000_000, 24);
  });

  it('CT-LON-067 server validation messages appear next to the amount and tenor fields and the result is cleared (LON-F28)', async () => {
    vi.mocked(simulationApi.run).mockRejectedValue(
      new ApiError(400, 'VALIDATION_ERROR', 'Simulation input is outside the product range', [
        { field: 'amount', issue: 'Must be between 5000000 and 150000000' },
        { field: 'tenor', issue: 'Must be between 6 and 60 months' },
      ]),
    );
    renderApp(<SimulationPage />);
    await userEvent.clear(screen.getByLabelText(/Amount/));
    await userEvent.type(screen.getByLabelText(/Amount/), '1');
    await userEvent.click(screen.getByRole('button', { name: 'Calculate' }));
    expect(await screen.findByText('Must be between 5000000 and 150000000')).toBeInTheDocument();
    expect(screen.getByText('Must be between 6 and 60 months')).toBeInTheDocument();
    expect(screen.queryByLabelText('Simulation result')).not.toBeInTheDocument();
  });

  it('CT-LON-068 Calculate is disabled when a field is empty (LON-F28)', async () => {
    renderApp(<SimulationPage />);
    await userEvent.clear(screen.getByLabelText(/Tenor/));
    expect(screen.getByRole('button', { name: 'Calculate' })).toBeDisabled();
  });
});

describe('Offer page (SC-10)', () => {
  const renderOffer = () =>
    render(
      <ToastProvider>
        <Routes><Route path="/offer/:token" element={<OfferPage />} /></Routes>
      </ToastProvider>,
      { wrapper: ({ children }) => <MemoryRouterAt path="/offer/abc123">{children}</MemoryRouterAt> },
    );

  it('CT-LON-069 the applicant sees amount, tenor, rate, instalment and validity without signing in (LON-F22)', async () => {
    renderOffer();
    expect(await screen.findByText('Dear Budi Santoso, we are pleased to offer you the following loan.')).toBeInTheDocument();
    expect(screen.getByText('IDR 30,000,000')).toBeInTheDocument();
    expect(screen.getByText('24 months')).toBeInTheDocument();
    expect(screen.getByText('12%')).toBeInTheDocument();
    expect(screen.getByText('IDR 1,412,204')).toBeInTheDocument();
    expect(offerApi.summary).toHaveBeenCalledWith('abc123');
  });

  it('CT-LON-070 Accept sends ACCEPT and replaces the offer with a thank-you message (LON-F22)', async () => {
    renderOffer();
    await userEvent.click(await screen.findByRole('button', { name: 'Accept offer' }));
    expect(await screen.findByText(/We received your acceptance/)).toBeInTheDocument();
    expect(offerApi.answer).toHaveBeenCalledWith('abc123', 'ACCEPT', undefined);
    expect(screen.queryByRole('button', { name: 'Accept offer' })).not.toBeInTheDocument();
  });

  it('CT-LON-071 Decline sends the optional reason (LON-F22)', async () => {
    renderOffer();
    await userEvent.type(await screen.findByLabelText(/Reason/), '  Found a cheaper loan  ');
    await userEvent.click(screen.getByRole('button', { name: 'Decline offer' }));
    expect(await screen.findByText(/decision to decline/)).toBeInTheDocument();
    expect(offerApi.answer).toHaveBeenCalledWith('abc123', 'DECLINE', 'Found a cheaper loan');
  });

  it('CT-LON-072 a link that is no longer valid shows a single neutral message and no offer data (LON-F22, BRL-51)', async () => {
    vi.mocked(offerApi.summary).mockRejectedValue(new ApiError(410, 'LINK_INVALID', 'This link is no longer valid'));
    renderOffer();
    expect(await screen.findByText(/This link is no longer valid\. It may have expired or already been used/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Accept offer' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Budi/)).not.toBeInTheDocument();
  });

  it('CT-LON-073 when answering fails the offer stays visible and the error is shown (LON-F22, LON-NF06)', async () => {
    vi.mocked(offerApi.answer).mockRejectedValue(new ApiError(410, 'LINK_INVALID', 'This link is no longer valid'));
    renderOffer();
    await userEvent.click(await screen.findByRole('button', { name: 'Accept offer' }));
    await waitFor(() => expect(offerApi.answer).toHaveBeenCalled());
    expect(await screen.findByRole('alert')).toHaveTextContent('This link is no longer valid');
    expect(screen.getByRole('button', { name: 'Accept offer' })).toBeEnabled();
  });
});

import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
function MemoryRouterAt({ path, children }: { path: string; children: ReactNode }) {
  return <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>{children}</MemoryRouter>;
}

const param = (over: Partial<ParameterItem> = {}): ParameterItem => ({
  key: 'OFFER_VALID_DAYS', value: '7', valueType: 'INTEGER', minValue: 1, maxValue: 30, description: 'Validity of the offer link (days)',
  updatedBy: null, updatedAt: '2026-03-10T03:00:00Z', ...over,
});

describe('Parameter row (SC-14)', () => {
  it('CT-LON-074 shows key, allowed range and keeps Save disabled until the value changes (LON-F30)', async () => {
    renderApp(<ParameterRow item={param()} onSaved={() => undefined} />, { role: 'BUSINESS_ADMIN' });
    expect(screen.getByText('OFFER_VALID_DAYS')).toBeInTheDocument();
    expect(screen.getByText(/Allowed 1 - 30/)).toBeInTheDocument();
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();
    await userEvent.clear(screen.getByLabelText('OFFER_VALID_DAYS'));
    await userEvent.type(screen.getByLabelText('OFFER_VALID_DAYS'), '10');
    expect(save).toBeEnabled();
  });

  it('CT-LON-075 Save sends a number for numeric parameters and text for text parameters (LON-F30, LON-F34)', async () => {
    const onSaved = vi.fn();
    const { unmount } = renderApp(<ParameterRow item={param()} onSaved={onSaved} />, { role: 'BUSINESS_ADMIN' });
    await userEvent.clear(screen.getByLabelText('OFFER_VALID_DAYS'));
    await userEvent.type(screen.getByLabelText('OFFER_VALID_DAYS'), '10');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(parametersApi.update).toHaveBeenCalledWith('OFFER_VALID_DAYS', 10);
    unmount();
    renderApp(<ParameterRow item={param({ key: 'WORK_HOURS', value: '08:00-17:00', valueType: 'TEXT', minValue: null, maxValue: null })} onSaved={onSaved} />, { role: 'BUSINESS_ADMIN' });
    await userEvent.clear(screen.getByLabelText('WORK_HOURS'));
    await userEvent.type(screen.getByLabelText('WORK_HOURS'), '09:00-18:00');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(parametersApi.update).toHaveBeenCalledWith('WORK_HOURS', '09:00-18:00'));
  });

  it('CT-LON-076 when the server rejects the value the error is shown and onSaved is not called (LON-F30, LON-NF06)', async () => {
    vi.mocked(parametersApi.update).mockRejectedValue(new ApiError(400, 'VALIDATION_ERROR', 'Invalid parameter value', [{ field: 'value', issue: 'Must be at most 30' }]));
    const onSaved = vi.fn();
    renderApp(<ParameterRow item={param()} onSaved={onSaved} />, { role: 'BUSINESS_ADMIN' });
    await userEvent.clear(screen.getByLabelText('OFFER_VALID_DAYS'));
    await userEvent.type(screen.getByLabelText('OFFER_VALID_DAYS'), '99');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Invalid parameter value (value: Must be at most 30)')).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
  });
});

describe('COP items and checklist (SC-11, SC-14)', () => {
  const view = (): DisbursementView =>
    ({
      requirements: [], allMet: false, disbursement: null,
      copItems: [
        { itemId: 1, label: 'Signed agreement', ticked: true, tickedBy: 'Dewi', tickedAt: '2026-03-10T03:00:00Z' },
        { itemId: 2, label: 'ID checked', ticked: false, tickedBy: null, tickedAt: null },
      ],
    }) as DisbursementView;

  it('CT-LON-077 a ticked item is locked and shows who ticked it; an open item can be ticked by an allowed user (LON-F25)', async () => {
    const onTick = vi.fn();
    render(<CopChecklist view={view()} canTick busy={false} onTick={onTick} />);
    expect(screen.getByLabelText('Signed agreement')).toBeDisabled();
    expect(screen.getByText(/Dewi/)).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('ID checked'));
    expect(onTick).toHaveBeenCalledExactlyOnceWith(2);
  });

  it('CT-LON-078 a user without the Tick right cannot tick any item (LON-F25, SEC-04)', () => {
    render(<CopChecklist view={view()} canTick={false} busy={false} onTick={() => undefined} />);
    expect(screen.getByLabelText('ID checked')).toBeDisabled();
  });

  it('CT-LON-079 admin can add an item and switch one off; Add stays disabled for a blank label (LON-F25, LON-F30)', async () => {
    const onSaved = vi.fn();
    renderApp(<CopItems rows={[{ id: 1, label: 'Signed agreement', sortOrder: 1, isActive: true }]} onSaved={onSaved} />, { role: 'BUSINESS_ADMIN' });
    const add = screen.getByRole('button', { name: 'Add item' });
    expect(add).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/New checklist item/), '  Customer signature  ');
    await userEvent.click(add);
    await waitFor(() => expect(parametersApi.addCop).toHaveBeenCalledWith('Customer signature'));
    await userEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    await waitFor(() => expect(parametersApi.updateCop).toHaveBeenCalledWith(1, { isActive: false }));
    expect(onSaved).toHaveBeenCalledTimes(2);
  });
});

describe('Reassign dialog (SC-16)', () => {
  const task: Task = {
    id: 5, applicationId: 4, applicationNo: 'APP-2026-000004', taskType: 'CREDIT', role: 'CREDIT_ANALYST', tierRequired: null, assigneeId: 10,
    assigneeName: 'Cici', status: 'OPEN', dueAt: null, createdAt: '2026-03-10T03:00:00Z', doneAt: null, overdue: false,
  };
  const user = (id: number, userId: string, role: UserRow['role'], isActive = true): UserRow =>
    ({ id, userId, fullName: `Name ${userId}`, email: `${userId}@example.com`, role, approverTier: null, isActive });
  const candidates = [user(10, 'credit.01', 'CREDIT_ANALYST'), user(11, 'credit.02', 'CREDIT_ANALYST'), user(12, 'credit.03', 'CREDIT_ANALYST', false), user(13, 'verif.01', 'VERIFICATION_OFFICER')];

  it('CT-LON-080 only active users of the same role, other than the current assignee, are offered (LON-F33, BRL-70)', () => {
    renderApp(<ReassignDialog task={task} candidates={candidates} onClose={() => undefined} onDone={() => undefined} />, { role: 'SALES_SUPERVISOR' });
    const options = screen.getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['Select a user', 'Name credit.02 (credit.02)']);
  });

  it('CT-LON-081 Reassign needs both an assignee and a reason, then sends them and closes (LON-F33)', async () => {
    const onDone = vi.fn();
    renderApp(<ReassignDialog task={task} candidates={candidates} onClose={() => undefined} onDone={onDone} />, { role: 'SALES_SUPERVISOR' });
    const submit = screen.getByRole('button', { name: 'Reassign' });
    expect(submit).toBeDisabled();
    await userEvent.selectOptions(screen.getByLabelText(/New assignee/), '11');
    expect(submit).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Reason/), 'Workload balance');
    await userEvent.click(submit);
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(tasksApi.reassign).toHaveBeenCalledWith(5, 11, 'Workload balance');
  });

  it('CT-LON-082 Cancel closes the dialog without calling the API (LON-F33)', async () => {
    const onClose = vi.fn();
    renderApp(<ReassignDialog task={task} candidates={candidates} onClose={onClose} onDone={() => undefined} />, { role: 'SALES_SUPERVISOR' });
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
    expect(tasksApi.reassign).not.toHaveBeenCalled();
  });
});
