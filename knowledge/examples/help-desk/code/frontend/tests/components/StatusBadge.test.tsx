import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PriorityBadge, StatusBadge } from '../../src/components/StatusBadge';

describe('StatusBadge / PriorityBadge', () => {
  it('[CT-HD-001] renders a human label and a status-specific CSS modifier', () => {
    render(
      <>
        <StatusBadge status="IN_PROGRESS" />
        <PriorityBadge priority="CRITICAL" />
      </>,
    );
    const badge = screen.getByText('In progress');
    expect(badge).toHaveClass('badge', 'badge--in_progress');
    expect(screen.getByText('Critical').closest('span')).toHaveClass('priority--critical');
  });
});
