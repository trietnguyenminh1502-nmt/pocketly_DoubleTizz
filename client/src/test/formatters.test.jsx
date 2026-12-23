import React from 'react';

import {formatCompactVND} from '../../../shared/formatters.js';
it.each([[0,'0'],[750,'750'],[7000,'7k'],[28000,'28k'],[-28000,'-28k'],[1200000,'1,2M'],[1200000000,'1,2 tỷ']])('[DASH-005 SYS-003] compact chart amount %p remains distinguishable',(amount,label)=>{
 expect(formatCompactVND(amount)).toBe(label);
});

import { render } from '@testing-library/react';
import { Money } from '@/components/ui/Money';
import { describe, expect, it } from 'vitest';
import { formatDate, formatPercent, formatVND } from '../../../shared/formatters.js';

describe('shared locale formatters', () => {
  it('formats VND with a space before the currency symbol', () => {
    expect(formatVND(3305000)).toBe('3.305.000 ₫');
  });

  it('formats dates as day/month/year', () => {
    expect(formatDate(new Date(2026, 10, 27, 12))).toBe('27/11/2026');
  });

  it('formats percentages with a decimal comma', () => {
    expect(formatPercent(41.7)).toBe('41,7%');
  });
  it.each(['income', 'expense'])('renders a neutral zero for %s', (type) => {
    const { container } = render(<Money type={type} amount={0} showSign />);
    expect(container.textContent).toBe('0 ₫');
  });
});
