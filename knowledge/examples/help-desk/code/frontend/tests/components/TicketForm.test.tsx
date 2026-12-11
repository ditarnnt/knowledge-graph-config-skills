import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../src/api/client';
import type { Category } from '../../src/api/types';
import { TicketForm } from '../../src/features/tickets/TicketForm';
import { validateTicketForm } from '../../src/features/tickets/rules';

const categories: Category[] = [
  { id: 1, code: 'HARDWARE', name: 'Hardware', description: null, defaultPriority: 'MEDIUM', slaHours: 24, isActive: true, createdAt: '', updatedAt: '' },
];

describe('TicketForm', () => {
  it('[CT-HD-004] validateTicketForm mirrors the API rules (title 5-120, description 10-2000, category required)', () => {
    expect(validateTicketForm({ title: 'abc', description: 'short', categoryId: '', priority: '' })).toEqual({
      title: 'Must be at least 5 characters',
      description: 'Must be at least 10 characters',
      categoryId: 'Required',
    });
    expect(validateTicketForm({ title: 'x'.repeat(121), description: 'y'.repeat(2001), categoryId: '1', priority: '' })).toEqual({
      title: 'Must be at most 120 characters',
      description: 'Must be at most 2000 characters',
    });
    expect(validateTicketForm({ title: 'Valid title', description: 'A valid description', categoryId: '1', priority: '' })).toEqual({});
  });

  it('[CT-HD-005] shows field errors and does not submit when the form is invalid', async () => {
    const onSubmit = vi.fn();
    render(<TicketForm categories={categories} onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText(/title/i), 'abc');
    await userEvent.click(screen.getByRole('button', { name: /submit ticket/i }));
    expect(screen.getByText('Must be at least 5 characters')).toBeInTheDocument();
    expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(3);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('[CT-HD-006] submits trimmed values with a numeric categoryId, and maps server VALIDATION_ERROR details to fields', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(400, 'VALIDATION_ERROR', 'Invalid category', [{ field: 'categoryId', issue: 'Unknown or inactive category' }]))
      .mockResolvedValueOnce(undefined);
    render(<TicketForm categories={categories} onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText(/title/i), '  Laptop will not boot  ');
    await userEvent.type(screen.getByLabelText(/description/i), 'Black screen after the logo.');
    await userEvent.selectOptions(screen.getByLabelText(/category/i), '1');
    await userEvent.click(screen.getByRole('button', { name: /submit ticket/i }));

    expect(onSubmit).toHaveBeenCalledWith({ title: 'Laptop will not boot', description: 'Black screen after the logo.', categoryId: 1, priority: undefined });
    expect(await screen.findByText('Unknown or inactive category')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /submit ticket/i }));
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });
});
