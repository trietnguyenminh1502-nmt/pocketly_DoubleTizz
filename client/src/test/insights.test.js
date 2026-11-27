import { describe, expect, it } from 'vitest';
import {
  buildWeeklySpending,
  calculateBudgetUsage,
  forecastMonthEndSpend,
  getDaysRemainingInMonth,
  getTopSpendingCategory
} from '@/utils/insights';

describe('data insight calculations', () => {
  it('calculates budget usage without capping overspending', () => {
    expect(calculateBudgetUsage(600, 1000)).toBe(60);
    expect(calculateBudgetUsage(1200, 1000)).toBe(120);
    expect(calculateBudgetUsage(100, 0)).toBe(0);
  });

  it('counts calendar days after the given day in the current month', () => {
    expect(getDaysRemainingInMonth(new Date(2026, 10, 27))).toBe(3);
    expect(getDaysRemainingInMonth(new Date(2026, 1, 28))).toBe(0);
  });

  it('forecasts month-end spending using the current daily rate', () => {
    expect(forecastMonthEndSpend(2700, new Date(2026, 10, 9))).toBe(9000);
    expect(forecastMonthEndSpend(Number.NaN, new Date(2026, 10, 9))).toBe(0);
  });

  it('groups spending into calendar weeks and highlights the current week', () => {
    const weeklySpending = buildWeeklySpending([
      { type: 'EXPENSE', amount: 120, date: '2026-11-02T12:00:00' },
      { type: 'EXPENSE', amount: 80, date: '2026-11-09T12:00:00' },
      { type: 'INCOME', amount: 500, date: '2026-11-10T12:00:00' },
      { type: 'EXPENSE', amount: 25, date: '2026-12-01T12:00:00' }
    ], 11, 2026, new Date(2026, 10, 10));

    expect(weeklySpending).toEqual([
      { week: 1, label: 'Tuần 1', spent: 0, isCurrentWeek: false },
      { week: 2, label: 'Tuần 2', spent: 120, isCurrentWeek: false },
      { week: 3, label: 'Tuần 3', spent: 80, isCurrentWeek: true },
      { week: 4, label: 'Tuần 4', spent: 0, isCurrentWeek: false },
      { week: 5, label: 'Tuần 5', spent: 0, isCurrentWeek: false },
      { week: 6, label: 'Tuần 6', spent: 0, isCurrentWeek: false }
    ]);
  });

  it('aggregates expense transactions by category and ignores income', () => {
    const topCategory = getTopSpendingCategory([
      { type: 'EXPENSE', amount: 120, category: { id: 'food', name: 'Ăn uống' } },
      { type: 'EXPENSE', amount: 80, category: { id: 'food', name: 'Ăn uống' } },
      { type: 'EXPENSE', amount: 150, category: { id: 'rent', name: 'Tiền trọ' } },
      { type: 'INCOME', amount: 10000, category: { id: 'pay', name: 'Lương' } }
    ]);

    expect(topCategory).toEqual({
      category: { id: 'food', name: 'Ăn uống' },
      amount: 200
    });
    expect(getTopSpendingCategory([])).toBeNull();
  });
});
