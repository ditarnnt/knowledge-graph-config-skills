import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../src/api/client';
import type { AllowedAction, CheckRow, ChecksView, Letter, Task } from '../../src/api/types';
import { ApprovalPanel } from '../../src/features/credit/ApprovalPanel';
import { ChecksPanel } from '../../src/features/applications/ChecksPanel';
import { ReviewPanel } from '../../src/features/applications/ReviewPanel';
import { LetterReviewPanel } from '../../src/features/letters/LetterReviewPanel';
import { TaskList } from '../../src/features/tasks/TaskList';
import { routeForTask } from '../../src/features/tasks/stageRoute';
import { renderApp } from '../helpers/render';
import { ToastProvider, useToast } from '../../src/components/Toast';

vi.mock('../../src/features/applications/api', () => ({
  applicationsApi: { review: vi.fn(), retryCheck: vi.fn(), decideHit: vi.fn(), rejectAtCheck: vi.fn() },
}));
vi.mock('../../src/features/credit/api', () => ({ approvalApi: { decide: vi.fn() } }));
vi.mock('../../src/features/letters/api', () => ({ lettersApi: { review: vi.fn() } }));

import { applicationsApi } from '../../src/features/applications/api';
import { approvalApi } from '../../src/features/credit/api';
import { lettersApi } from '../../src/features/letters/api';

beforeEach(() => {
  vi.mocked(applicationsApi.review).mockResolvedValue({ data: {} });
  vi.mocked(applicationsApi.retryCheck).mockResolvedValue({ data: {} as ChecksView });
  vi.mocked(applicationsApi.decideHit).mockResolvedValue({ data: {} });
  vi.mocked(applicationsApi.rejectAtCheck).mockResolvedValue({ data: {} });
  vi.mocked(approvalApi.decide).mockResolvedValue({ data: {} });
  vi.mocked(lettersApi.review).mockResolvedValue({ data: {} });
});

describe('Supervisor review panel (SC-05)', () => {
  it('CT-LON-039 the panel is hidden when neither Forward nor Return is allowed (LON-F07)', () => {
    const { container } = renderApp(<ReviewPanel applicationId={1} actions={['SAVE']} onChanged={() => undefined} />);
    expect(container.querySelector('[aria-label="Supervisor review"]')).toBeNull();
  });

  it('CT-LON-040 Forward calls the API once and refreshes the page (LON-F07)', async () => {
    const onChanged = vi.fn();
    renderApp(<ReviewPanel applicationId={7} actions={['REVIEW_FORWARD', 'REVIEW_RETURN']} onChanged={onChanged} />);
    await userEvent.click(screen.getByRole('button', { name: 'Forward' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
    expect(applicationsApi.review).toHaveBeenCalledExactlyOnceWith(7, 'FORWARD');
  });

  it('CT-LON-041 Return needs a reason and sends it with the RETURN decision (LON-F07, BRL-20)', async () => {
    const onChanged = vi.fn();
    renderApp(<ReviewPanel applicationId={7} actions={['REVIEW_RETURN']} onChanged={onChanged} />);
    await userEvent.click(screen.getByRole('button', { name: 'Return' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Required');
    expect(applicationsApi.review).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText(/Reason/), 'Payslip is unreadable');
    await userEvent.click(screen.getByRole('button', { name: 'Return' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(applicationsApi.review).toHaveBeenCalledWith(7, 'RETURN', 'Payslip is unreadable');
  });

  it('CT-LON-042 a failed Forward shows the server message and does not refresh (LON-F07, LON-NF06)', async () => {
    vi.mocked(applicationsApi.review).mockRejectedValue(new ApiError(409, 'INVALID_STATE_TRANSITION', 'Action is not allowed in status DATA_CHECK'));
    const onChanged = vi.fn();
    renderApp(<ReviewPanel applicationId={7} actions={['REVIEW_FORWARD']} onChanged={onChanged} />);
    await userEvent.click(screen.getByRole('button', { name: 'Forward' }));
    expect(await screen.findByText(/not allowed in status DATA_CHECK/)).toBeInTheDocument();
    expect(onChanged).not.toHaveBeenCalled();
  });
});

describe('Approval panel (SC-08)', () => {
  it('CT-LON-043 a user who may not decide only sees an information message (LON-F20, BRL-47)', () => {
    renderApp(<ApprovalPanel applicationId={3} actions={['SAVE']} onDone={() => undefined} />);
    expect(screen.getByText('You cannot decide this application.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  });

  it('CT-LON-044 Approve sends APPROVE with an empty note (LON-F20)', async () => {
    const onDone = vi.fn();
    renderApp(<ApprovalPanel applicationId={3} actions={['APPROVE']} onDone={onDone} />);
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(approvalApi.decide).toHaveBeenCalledWith(3, 'APPROVE', '');
  });

  it('CT-LON-045 Reject and Return both require a note before anything is sent (LON-F20, BRL-48)', async () => {
    renderApp(<ApprovalPanel applicationId={3} actions={['APPROVE']} onDone={() => undefined} />);
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await userEvent.click(screen.getByRole('button', { name: 'Return for clarification' }));
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(approvalApi.decide).not.toHaveBeenCalled();
    const [rejectBox] = screen.getAllByLabelText(/Note/);
    await userEvent.type(rejectBox, 'Debt ratio too high');
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(approvalApi.decide).toHaveBeenCalledWith(3, 'REJECT', 'Debt ratio too high'));
  });
});

const letter = (over: Partial<Letter> = {}): Letter => ({
  id: 9, applicationId: 3, letterType: 'SKK', version: 1, content: 'text', status: 'IN_REVIEW', generatedAt: '2026-03-10T03:00:00Z',
  reviews: [], nextStep: 'OFFICER', ...over,
});

describe('Letter review panel (SC-09)', () => {
  it('CT-LON-046 the Letter Officer can approve a letter waiting for the Officer step (LON-F21, BRL-49)', async () => {
    const onDone = vi.fn();
    renderApp(<LetterReviewPanel letter={letter()} onDone={onDone} />, { role: 'LETTER_OFFICER' });
    await userEvent.click(screen.getByRole('button', { name: 'Approve letter' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(lettersApi.review).toHaveBeenCalledWith(9, 'APPROVE', '');
  });

  it('CT-LON-047 the Team Leader sees only a waiting message while the Officer step is open (LON-F21, BRL-50)', () => {
    renderApp(<LetterReviewPanel letter={letter()} onDone={() => undefined} />, { role: 'LETTER_TEAM_LEADER' });
    expect(screen.getByText(/Waiting for the Officer review/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve letter' })).not.toBeInTheDocument();
  });

  it('CT-LON-048 Return needs remarks and sends them (LON-F21, BRL-49)', async () => {
    renderApp(<LetterReviewPanel letter={letter({ nextStep: 'TEAM_LEADER' })} onDone={() => undefined} />, { role: 'LETTER_TEAM_LEADER' });
    await userEvent.click(screen.getByRole('button', { name: 'Return letter' }));
    expect(lettersApi.review).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText(/Remarks/), 'Wrong tenor');
    await userEvent.click(screen.getByRole('button', { name: 'Return letter' }));
    await waitFor(() => expect(lettersApi.review).toHaveBeenCalledWith(9, 'RETURN', 'Wrong tenor'));
  });

  it('CT-LON-049 a letter that is not in review shows no review controls (LON-F23, LON-F24)', () => {
    const { container } = renderApp(<LetterReviewPanel letter={letter({ letterType: 'INSURANCE', status: 'GENERATED', nextStep: null })} onDone={() => undefined} />, { role: 'LETTER_OFFICER' });
    expect(container.querySelector('button')).toBeNull();
  });
});

const check = (over: Partial<CheckRow> = {}): CheckRow => ({
  id: 1, checkType: 'DHN', result: 'CLEAR', reference: 'REF-1', message: null, retryCount: 0, checkedAt: '2026-03-10T03:00:00Z',
  hitDecision: null, hitReason: null, decidedBy: null, decidedAt: null, retriesLeft: 3, ...over,
});
const view = (checks: CheckRow[], over: Partial<ChecksView> = {}): ChecksView => ({
  adverseFlag: false, maxRetries: 3, eddRequired: false, eddCompleted: false, canProceed: true, checks, ...over,
});

describe('Checks panel (SC-05)', () => {
  const actions = (...a: AllowedAction[]) => a;

  it('CT-LON-050 shows each check with its result and warns when a Hit exists (LON-F08, LON-F09)', () => {
    renderApp(<ChecksPanel applicationId={1} actions={[]} onChanged={() => undefined} view={view([check(), check({ id: 2, checkType: 'AML', result: 'HIT' })], { adverseFlag: true })} />);
    expect(screen.getByText('Adverse result: at least one check returned a Hit.')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Check results' })).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getAllByTestId('status-badge').map((b) => b.textContent)).toEqual(['Clear', 'Hit']);
  });

  it('CT-LON-051 Retry is offered only for an Error, shows the retries left and re-runs the check (LON-F08, BRL-24)', async () => {
    const onChanged = vi.fn();
    renderApp(<ChecksPanel applicationId={5} actions={actions('RETRY_CHECK')} onChanged={onChanged} view={view([check({ id: 2, checkType: 'SLIK_RULES', result: 'ERROR', retriesLeft: 2 }), check()])} />);
    expect(screen.getAllByRole('button', { name: /Retry/ })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Retry (2 left)' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(applicationsApi.retryCheck).toHaveBeenCalledWith(5, 'SLIK_RULES');
  });

  it('CT-LON-052 Retry is disabled when no retries are left (LON-F08, BRL-24)', () => {
    renderApp(<ChecksPanel applicationId={5} actions={actions('RETRY_CHECK')} onChanged={() => undefined} view={view([check({ result: 'ERROR', retriesLeft: 0 })])} />);
    expect(screen.getByRole('button', { name: 'Retry (0 left)' })).toBeDisabled();
  });

  it('CT-LON-053 a Hit can be decided with a reason: Proceed sends the decision and closes the form (LON-F09, BRL-26)', async () => {
    const onChanged = vi.fn();
    renderApp(<ChecksPanel applicationId={5} actions={actions('DECIDE_HIT')} onChanged={onChanged} view={view([check({ checkType: 'AML', result: 'HIT' })])} />);
    await userEvent.click(screen.getByRole('button', { name: 'Decide' }));
    expect(screen.getByText('Hit decision - Aml')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Proceed' }));
    expect(applicationsApi.decideHit).not.toHaveBeenCalled();
    await userEvent.type(screen.getAllByLabelText(/Reason/)[0], 'Name match is a different person');
    await userEvent.click(screen.getByRole('button', { name: 'Proceed' }));
    await waitFor(() => expect(applicationsApi.decideHit).toHaveBeenCalledWith(5, 'AML', 'PROCEED', 'Name match is a different person'));
    await waitFor(() => expect(screen.queryByText('Hit decision - Aml')).not.toBeInTheDocument());
    expect(onChanged).toHaveBeenCalled();
  });

  it('CT-LON-054 a Hit that already has a decision shows the decision instead of the Decide button (LON-F09)', () => {
    renderApp(<ChecksPanel applicationId={5} actions={actions('DECIDE_HIT')} onChanged={() => undefined} view={view([check({ result: 'HIT', hitDecision: 'PROCEED', hitReason: 'False match' })])} />);
    expect(screen.queryByRole('button', { name: 'Decide' })).not.toBeInTheDocument();
    expect(screen.getByText('False match')).toBeInTheDocument();
  });

  it('CT-LON-055 the EDD notice says whether EDD is complete and rejecting at data check needs a reason (LON-F10, LON-F09)', async () => {
    const onChanged = vi.fn();
    renderApp(<ChecksPanel applicationId={5} actions={actions('REJECT_CHECK')} onChanged={onChanged} view={view([check({ result: 'HIT' })], { eddRequired: true })} />);
    expect(screen.getByText(/EDD required \(not yet completed\)/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reject application' }));
    expect(applicationsApi.rejectAtCheck).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText(/Reason/), 'Listed on the blacklist');
    await userEvent.click(screen.getByRole('button', { name: 'Reject application' }));
    await waitFor(() => expect(applicationsApi.rejectAtCheck).toHaveBeenCalledWith(5, 'Listed on the blacklist'));
    expect(onChanged).toHaveBeenCalled();
  });
});

const task = (over: Partial<Task> = {}): Task => ({
  id: 1, applicationId: 4, applicationNo: 'APP-2026-000004', taskType: 'CREDIT', role: 'CREDIT_ANALYST', tierRequired: null, assigneeId: null,
  assigneeName: null, status: 'OPEN', dueAt: '2026-03-10T09:00:00Z', createdAt: '2026-03-10T03:00:00Z', doneAt: null, overdue: false, ...over,
});

describe('Task list and routing (SC-04)', () => {
  it('CT-LON-056 each task type opens the screen of its stage (LON-F11, LON-F32)', () => {
    expect(routeForTask(4, 'VERIFY_SLIK')).toBe('/applications/4/verification');
    expect(routeForTask(4, 'CREDIT')).toBe('/applications/4/credit');
    expect(routeForTask(4, 'APPROVAL')).toBe('/applications/4/approval');
    expect(routeForTask(4, 'RECONTEST_DECISION')).toBe('/applications/4/recontest');
    expect(routeForTask(4, 'PK_LEADER')).toBe('/applications/4/letters');
    expect(routeForTask(4, 'DISBURSEMENT')).toBe('/applications/4/disbursement');
    expect(routeForTask(4, 'REVIEW')).toBe('/applications/4');
  });

  it('CT-LON-057 the list shows the pool label, the Overdue badge and opens the stage screen on click (LON-F32, LON-F34)', async () => {
    renderApp(
      <Routes>
        <Route path="/" element={<TaskList rows={[task(), task({ id: 2, assigneeName: 'Cici', overdue: true, status: 'IN_PROGRESS' })]} loading={false} />} />
        <Route path="/applications/:id/credit" element={<p>Credit screen</p>} />
      </Routes>,
      { role: 'SALES_SUPERVISOR' },
    );
    expect(screen.getByText('Pool (unassigned)')).toBeInTheDocument();
    expect(screen.getByText('Cici')).toBeInTheDocument();
    expect(screen.getAllByTestId('status-badge').map((b) => b.textContent)).toContain('Overdue');
    await userEvent.click(screen.getAllByText('APP-2026-000004')[0]);
    expect(await screen.findByText('Credit screen')).toBeInTheDocument();
  });

  it('CT-LON-058 an empty list shows "No tasks." (LON-F32)', () => {
    renderApp(<TaskList rows={[]} loading={false} />);
    expect(screen.getByText('No tasks.')).toBeInTheDocument();
  });
});

function ToastDemo() {
  const { notify, notifyError } = useToast();
  return (
    <>
      <button type="button" onClick={() => notify('success', 'Saved')}>ok</button>
      <button type="button" onClick={() => notifyError(new ApiError(400, 'VALIDATION_ERROR', 'Invalid input', [{ field: 'amount', issue: 'Too low' }]))}>fail</button>
      <button type="button" onClick={() => notifyError(new Error('internal detail'))}>crash</button>
    </>
  );
}

describe('Toast provider', () => {
  it('CT-LON-059 a success toast shows the message and can be dismissed (LON-NF04)', async () => {
    render(<ToastProvider><ToastDemo /></ToastProvider>);
    await userEvent.click(screen.getByRole('button', { name: 'ok' }));
    expect(screen.getByRole('status')).toHaveTextContent('Saved');
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
  });

  it('CT-LON-060 an API error toast shows the first field detail and an unknown error hides the internal text (LON-NF06)', async () => {
    render(<ToastProvider><ToastDemo /></ToastProvider>);
    await userEvent.click(screen.getByRole('button', { name: 'fail' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid input (amount: Too low)');
    await userEvent.click(screen.getByRole('button', { name: 'crash' }));
    expect(screen.getByText('Unexpected error')).toBeInTheDocument();
    expect(screen.queryByText(/internal detail/)).not.toBeInTheDocument();
  });

  it('CT-LON-061 useToast outside the provider is a programming error (LON-NF04)', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<ToastDemo />)).toThrow('useToast must be used inside <ToastProvider>');
    quiet.mockRestore();
  });
});
