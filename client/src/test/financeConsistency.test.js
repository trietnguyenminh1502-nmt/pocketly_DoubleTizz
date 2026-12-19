import { describe, expect, it } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { invalidateRelated } from '@/api/invalidate';
import { summarizeBudgets } from '../../../shared/budgets.js';

describe('monthly budget totals', () => {
  const categories = [
    { categoryId: 'food', limit: 100, spent: 130 },
    { categoryId: 'travel', limit: 200, spent: 40 }
  ];

  it('prioritizes the overall budget instead of double counting categories', () => {
    const overall = { categoryId: null, limit: 400, spent: 180 };
    expect(summarizeBudgets([...categories, overall])).toEqual({ limit: 400, spent: 180, remaining: 220 });
  });

  it('uses only budgeted categories without an overall budget', () => {
    expect(summarizeBudgets(categories)).toEqual({ limit: 300, spent: 170, remaining: 130 });
    expect(summarizeBudgets([])).toEqual({ limit: 0, spent: 0, remaining: 0 });
  });
});

it('invalidates filtered reports and monthly data without flushing unrelated queries', async () => {
  const client = new QueryClient();
  const keys = ['transactions', 'categorySpending', 'trends', 'topCategories', 'budgets',
    'budget-month-expenses', 'reportSummary', 'wallets', 'notifications', 'notificationsUnreadCount'];
  const filters = { month: 6, year: 2026 };
  for (const key of [...keys, 'chatSessions']) client.setQueryData([key, filters], []);
  await invalidateRelated(client, 'transactions');
  for (const key of keys) expect(client.getQueryState([key, filters]).isInvalidated).toBe(true);
  expect(client.getQueryState(['chatSessions', filters]).isInvalidated).toBe(false);
  client.clear();
});
