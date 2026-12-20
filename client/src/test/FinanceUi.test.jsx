import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { WalletIcon } from '@/components/finance/WalletIcon';
import { CategoryIcon, Pagination } from '@/components/ui';

describe('Finance UI', () => {
  it.each([
    ['Banknote', 'banknote'],
    ['CreditCard', 'credit-card'],
    ['Smartphone', 'smartphone'],
    [undefined, 'wallet']
  ])('renders the same wallet symbol for %s in the list and the ledger', (icon, symbol) => {
    const { container } = render(<><WalletIcon icon={icon} /><WalletIcon compact icon={icon} /></>);
    expect(container.querySelectorAll('.lucide-' + symbol)).toHaveLength(2);
  });

  it('preserves a custom category color in the icon', () => {
    const { container } = render(<CategoryIcon category={{ icon: 'Bus', color: '#648ca3' }} />);
    expect(container.firstChild.style.getPropertyValue('--category-color')).toBe('#648ca3');
  });

  it('uses the existing pagination callback for shortcuts and arrows', () => {
    const onPageChange = vi.fn();
    render(<Pagination currentPage={5} totalPages={10} numbered onPageChange={onPageChange} />);
    expect(screen.getByRole('button', { name: 'Trang 5' })).toHaveAttribute('aria-current', 'page');
    for (const name of ['Trang 1', 'Trang trước', 'Trang sau', 'Trang 10']) {
      fireEvent.click(screen.getByRole('button', { name }));
    }
    expect(onPageChange.mock.calls).toEqual([[1], [4], [6], [10]]);
  });

  it('only displays a single-page footer for the numbered variant', () => {
    const { rerender, container } = render(<Pagination totalPages={1} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<Pagination totalPages={1} numbered />);
    expect(screen.getByRole('button', { name: 'Trang trước' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
    expect(screen.getAllByRole('button', { name: 'Trang 1' })).toHaveLength(1);
  });
});
