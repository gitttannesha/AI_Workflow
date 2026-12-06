import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusBadge } from '../StatusBadge';

describe('StatusBadge', () => {
  it('shows a human label instead of the raw status', () => {
    render(<StatusBadge status="awaiting_approval" />);
    expect(screen.getByText('Needs approval')).toBeInTheDocument();
  });
});
