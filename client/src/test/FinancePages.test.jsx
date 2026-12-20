import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '@/components/ui/Toast';
import { budgetApi, categoryApi, reportApi, savingGoalApi, transactionApi, walletApi } from '@/api/finance';
import { TransactionsPage } from '@/pages/TransactionsPage';
import { WalletsPage } from '@/pages/WalletsPage';
import { SavingGoalsPage } from '@/pages/SavingGoalsPage';
import { BudgetsPage } from '@/pages/BudgetsPage';
import { ReportsPage } from '@/pages/ReportsPage';

vi.mock('@/api/finance', () => ({
  transactionApi: { list: vi.fn() },
  walletApi: { list: vi.fn() },
  categoryApi: { list: vi.fn() },
  budgetApi: { list: vi.fn() },
  savingGoalApi: { list: vi.fn() },
  reportApi: {
    getSummary: vi.fn(),
    getTrends: vi.fn(),
    getSpendingByCategory: vi.fn(),
    getTopCategories: vi.fn()
  }
}));

vi.mock('recharts', async (importOriginal) => ({
  ...await importOriginal(),
  ResponsiveContainer: () => null
}));

const renderPage = (page, path = '/') => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={client}>
        <ToastProvider>{page}</ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  walletApi.list.mockResolvedValue({ data: { wallets: [] } });
  categoryApi.list.mockResolvedValue({ data: { categories: [] } });
  transactionApi.list.mockResolvedValue({ data: { transactions: [], meta: { totalPages: 1 } } });
});

describe('Finance pages', () => {
  it('removes a single filter, resets pagination, and keeps the search and sort', async () => {
    renderPage(<TransactionsPage />, '/transactions?search=bus&type=EXPENSE&page=3&order=asc&sortBy=amount');
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ lọc Chi tiêu' }));
    await waitFor(() => expect(transactionApi.list).toHaveBeenLastCalledWith(expect.objectContaining({
      page: 1, type: '', search: 'bus', sortBy: 'amount', order: 'asc'
    })));
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ lọc Số tiền thấp nhất' }));
    await waitFor(() => expect(transactionApi.list).toHaveBeenLastCalledWith(expect.objectContaining({
      sortBy: 'date', order: 'desc', search: 'bus'
    })));
    fireEvent.click(await screen.findByRole('button', { name: 'Xóa tất cả bộ lọc' }));
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(screen.queryByRole('group', { name: 'Bộ lọc đang áp dụng' })).toBeNull();
  });

  it('groups wallets of the same type without counting a balance twice', async () => {
    walletApi.list.mockResolvedValue({ data: { wallets: [
      { id: 1, name: 'A', balance: '100000', icon: 'CreditCard' },
      { id: 2, name: 'B', balance: '200000', icon: 'CreditCard' },
      { id: 3, name: 'C', balance: '100000', icon: 'Banknote' }
    ] } });
    renderPage(<WalletsPage />);
    const overview = within(await screen.findByRole('region', { name: 'Tổng quan số dư' }));
    expect(overview.getByText('400.000 ₫')).toBeVisible();
    expect(overview.getByText('300.000 ₫')).toBeVisible();
    expect(overview.getByText('75%')).toBeVisible();
    expect(overview.getByText('25%')).toBeVisible();
  });

  it('avoids reporting misleading percentages when a wallet is negative', async () => {
    walletApi.list.mockResolvedValue({ data: { wallets: [
      { id: 1, name: 'A', balance: 100000, icon: 'Banknote' },
      { id: 2, name: 'B', balance: -20000, icon: 'CreditCard' }
    ] } });
    renderPage(<WalletsPage />);
    expect(await screen.findByText('80.000 ₫')).toBeVisible();
    expect(screen.queryByText(/%/)).toBeNull();
  });

  it('formats projected dates and translates completed goal status', async () => {
    savingGoalApi.list.mockResolvedValue({ data: { goals: [
      { id: 1, title: 'Laptop', progress: 100, isCompleted: true, projectedCompletionDate: 'COMPLETED' },
      { id: 2, title: 'Xe', progress: 40, projectedCompletionDate: '2027-01-13' }
    ] } });
    renderPage(<SavingGoalsPage />);
    expect(await screen.findByText('Đã hoàn thành')).toBeVisible();
    expect(screen.getByText('13/01/2027')).toHaveAttribute('datetime', '2027-01-13');
    expect(screen.queryByText(/COMPLETED/)).toBeNull();
  });

  it('provides a single create action for an empty month', async () => {
    budgetApi.list.mockResolvedValue({ data: { budgets: [] } });
    renderPage(<BudgetsPage />);
    await screen.findByText(/Chưa có ngân sách tháng/);
    expect(screen.getAllByRole('button', { name: 'Tạo ngân sách' })).toHaveLength(1);
  });

  it('shows overspending even if the remaining amount is zero', async () => {
    budgetApi.list.mockResolvedValue({ data: { budgets: [
      { id: 1, limit: 100000, spent: 125000, status: 'EXCEEDED' }
    ] } });
    renderPage(<BudgetsPage />);
    expect(await screen.findByText(/Vượt hạn mức/)).toHaveTextContent('Vượt hạn mức 25%');
    expect(screen.getByRole('button', { name: 'Sửa ngân sách tổng' })).toBeVisible();
  });

  it('keeps the monthly snapshot separate when the selected report period changes', async () => {
    reportApi.getSummary.mockResolvedValue({ data: {
      currentMonth: { month: 6, year: 2026, income: 400000, expense: 50000, netSavings: 350000, savingsRate: 87.5 }
    } });
    reportApi.getTopCategories.mockResolvedValue({ data: { topCategories: [] } });
    reportApi.getSpendingByCategory.mockResolvedValue({ data: {} });
    reportApi.getTrends.mockImplementation(({ fromMonth }) => Promise.resolve({ data: { trends: [
      { label: 'T1', income: fromMonth * 1000, expense: 1000 },
      { label: 'T2', income: 20000, expense: 5000 }
    ] } }));
    renderPage(<ReportsPage />);
    const summary = await screen.findByRole('region', { name: 'Tổng quan tháng 6/2026' });
    fireEvent.click(screen.getByRole('button', { name: 'Quý 2' }));
    expect(await screen.findByText('24.000 ₫')).toBeVisible();
    expect(screen.getByText('6.000 ₫')).toBeVisible();
    expect(summary).toHaveTextContent('400.000 ₫');
    expect(reportApi.getSummary).toHaveBeenCalledTimes(1);
  });
});
