import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../src/api/client';
import { Alert, ErrorAlert } from '../../src/components/Alert';
import { Details } from '../../src/components/Details';
import { FormField } from '../../src/components/FormField';
import { Pagination } from '../../src/components/Pagination';
import { ReasonForm } from '../../src/components/ReasonForm';
import { StatusBadge } from '../../src/components/StatusBadge';
import { Table } from '../../src/components/Table';
import { Tabs } from '../../src/components/Tabs';

describe('StatusBadge', () => {
  it('CT-LON-006 shows the readable status and a colour class per status (LON-F04)', () => {
    render(<StatusBadge status="SKK_REVIEW" />);
    const badge = screen.getByTestId('status-badge');
    expect(badge).toHaveTextContent('Skk review');
    expect(badge).toHaveClass('badge--skk_review');
  });
});

describe('Pagination', () => {
  it('CT-LON-007 shows the range, the page count and disables Previous on the first page (LON-F35)', () => {
    render(<Pagination page={1} pageSize={20} total={57} onChange={() => undefined} />);
    expect(screen.getByText('1-20 of 57')).toBeInTheDocument();
    expect(screen.getByText('Page 1 / 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
  });

  it('CT-LON-008 Next and Previous report the new page number (LON-F35)', async () => {
    const onChange = vi.fn();
    render(<Pagination page={2} pageSize={20} total={57} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(onChange).toHaveBeenNthCalledWith(1, 3);
    expect(onChange).toHaveBeenNthCalledWith(2, 1);
  });

  it('CT-LON-009 the last page disables Next and an empty list shows 0-0 of 0 on page 1 / 1 (LON-F35)', () => {
    const { rerender } = render(<Pagination page={3} pageSize={20} total={57} onChange={() => undefined} />);
    expect(screen.getByText('41-57 of 57')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    rerender(<Pagination page={1} pageSize={20} total={0} onChange={() => undefined} />);
    expect(screen.getByText('0-0 of 0')).toBeInTheDocument();
    expect(screen.getByText('Page 1 / 1')).toBeInTheDocument();
  });
});

describe('FormField', () => {
  it('CT-LON-010 links the label to the control and marks a required field (LON-NF04)', () => {
    render(
      <FormField label="User ID" htmlFor="uid" required>
        <input id="uid" />
      </FormField>,
    );
    expect(screen.getByLabelText(/User ID/)).toBeInTheDocument();
    expect(screen.getByText('*')).toBeInTheDocument();
  });

  it('CT-LON-011 an error replaces the hint and is announced as an alert (LON-NF04)', () => {
    const { rerender } = render(
      <FormField label="Amount" htmlFor="a" hint="Between 5M and 150M">
        <input id="a" />
      </FormField>,
    );
    expect(screen.getByText('Between 5M and 150M')).toBeInTheDocument();
    rerender(
      <FormField label="Amount" htmlFor="a" hint="Between 5M and 150M" error="Too low">
        <input id="a" />
      </FormField>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Too low');
    expect(screen.queryByText('Between 5M and 150M')).not.toBeInTheDocument();
  });
});

describe('Alert and ErrorAlert', () => {
  it('CT-LON-012 an error alert uses the alert role and an info alert uses the status role (LON-NF04)', () => {
    const { rerender } = render(<Alert kind="error">Broken</Alert>);
    expect(screen.getByRole('alert')).toHaveTextContent('Broken');
    rerender(<Alert>Note</Alert>);
    expect(screen.getByRole('status')).toHaveTextContent('Note');
  });

  it('CT-LON-013 ErrorAlert shows the API message, each field detail and the request reference (LON-NF06)', () => {
    const error = new ApiError(400, 'VALIDATION_ERROR', 'Invalid input', [{ field: 'amount', issue: 'Too low' }], 'req-123');
    render(<ErrorAlert error={error} />);
    expect(screen.getByText('Invalid input')).toBeInTheDocument();
    expect(screen.getByText('Too low', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('Reference: req-123')).toBeInTheDocument();
  });

  it('CT-LON-014 ErrorAlert handles a plain Error and renders nothing without an error (LON-NF06)', () => {
    const { container, rerender } = render(<ErrorAlert error={new Error('Boom')} />);
    expect(screen.getByText('Boom')).toBeInTheDocument();
    rerender(<ErrorAlert error={undefined} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('ReasonForm', () => {
  it('CT-LON-015 an empty reason is blocked with "Required" and nothing is sent (LON-F19, BRL-62)', async () => {
    const onSubmit = vi.fn();
    render(<ReasonForm id="r" submitLabel="Reject" onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Required');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('CT-LON-016 the reason is trimmed, sent once and the box is cleared after success (LON-F19)', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ReasonForm id="r" label="Note" submitLabel="Reject" onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText(/Note/), '  Income too low  ');
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith('Income too low');
    expect(screen.getByLabelText(/Note/)).toHaveValue('');
  });

  it('CT-LON-017 the text is kept when the action fails so the user can retry (LON-F19)', async () => {
    const onSubmit = vi.fn().mockResolvedValue(false);
    render(<ReasonForm id="r" submitLabel="Reject" onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText(/Reason/), 'Keep me');
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(screen.getByLabelText(/Reason/)).toHaveValue('Keep me');
  });

  it('CT-LON-018 a form with required=false submits an empty reason (LON-F19)', async () => {
    const onSubmit = vi.fn();
    render(<ReasonForm id="r" submitLabel="Go" required={false} onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(onSubmit).toHaveBeenCalledWith('');
  });
});

describe('Table, Tabs and Details', () => {
  interface Row { id: number; name: string }
  const rows: Row[] = [{ id: 1, name: 'First' }, { id: 2, name: 'Second' }];
  const columns = [{ key: 'name', header: 'Name', render: (r: Row) => r.name }];

  it('CT-LON-019 Table shows the rows, an empty text and a loading text (LON-F35)', () => {
    const { rerender } = render(<Table caption="T" columns={columns} rows={rows} rowKey={(r) => r.id} />);
    expect(screen.getAllByRole('row')).toHaveLength(3);
    rerender(<Table caption="T" columns={columns} rows={[]} rowKey={(r: Row) => r.id} emptyText="Nothing here" />);
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
    rerender(<Table caption="T" columns={columns} rows={[]} rowKey={(r: Row) => r.id} loading />);
    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });

  it('CT-LON-020 a row click and the Enter key both open the row (LON-NF04)', async () => {
    const onRowClick = vi.fn();
    render(<Table columns={columns} rows={rows} rowKey={(r) => r.id} onRowClick={onRowClick} />);
    await userEvent.click(screen.getByText('First'));
    const second = screen.getByText('Second').closest('tr') as HTMLElement;
    second.focus();
    await userEvent.keyboard('{Enter}');
    expect(onRowClick).toHaveBeenNthCalledWith(1, rows[0]);
    expect(onRowClick).toHaveBeenNthCalledWith(2, rows[1]);
  });

  it('CT-LON-021 Tabs shows the active panel and reports a tab change (LON-F37)', async () => {
    const onChange = vi.fn();
    render(
      <Tabs
        active="a"
        onChange={onChange}
        tabs={[{ key: 'a', label: 'Details', content: <p>Panel A</p> }, { key: 'b', label: 'Audit', content: <p>Panel B</p> }]}
      />,
    );
    expect(screen.getByRole('tab', { name: 'Details' })).toHaveAttribute('aria-selected', 'true');
    expect(within(screen.getByRole('tabpanel')).getByText('Panel A')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Audit' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('CT-LON-022 Details lists labels with values and a dash for an empty value (LON-F37)', () => {
    render(<Details items={[['Tenor', '24 months'], ['Score', null]]} />);
    expect(screen.getByText('Tenor').nextSibling).toHaveTextContent('24 months');
    expect(screen.getByText('Score').nextSibling).toHaveTextContent('-');
  });
});
