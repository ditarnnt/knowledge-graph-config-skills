import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Pagination } from '../../src/components/Pagination';

describe('Pagination', () => {
  it('[CT-HD-002] shows the range from API meta, disables Previous on page 1 and calls onChange for Next', async () => {
    const onChange = vi.fn();
    render(<Pagination page={1} pageSize={20} total={57} onChange={onChange} />);
    expect(screen.getByText('1–20 of 57')).toBeInTheDocument();
    expect(screen.getByText('Page 1 / 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /previous/i })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('[CT-HD-003] disables Next on the last page and handles an empty result', () => {
    const { rerender } = render(<Pagination page={3} pageSize={20} total={57} onChange={() => undefined} />);
    expect(screen.getByText('41–57 of 57')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /next/i })).toBeDisabled();
    rerender(<Pagination page={1} pageSize={20} total={0} onChange={() => undefined} />);
    expect(screen.getByText('0–0 of 0')).toBeInTheDocument();
  });
});
