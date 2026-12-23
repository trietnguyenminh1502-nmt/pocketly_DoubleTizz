import React from 'react';

describe('P1 note compatibility',()=>{
 it.each([254,255,256,499,500])('[TX-011] note length %i is accepted without truncation',async length=>{
  transactionApi.create.mockResolvedValue({data:{}});
  renderComponent();
  fireEvent.change(screen.getByLabelText(/Số tiền/),{target:{value:'122000'}});
  fireEvent.change(screen.getByLabelText('Ghi chú chi tiết'),{target:{value:'á'.repeat(length)}});
  fireEvent.click(screen.getByRole('button',{name:'Tạo giao dịch'}));
  await waitFor(()=>expect(transactionApi.create).toHaveBeenCalledWith(expect.objectContaining({note:'á'.repeat(length)})));
 });
 it('[TX-011] keeps a historical 500-character note when changing another field',async()=>{
  transactionApi.update.mockResolvedValue({data:{}});
  renderComponent({initialData:{id:'qa-old',type:'EXPENSE',amount:122000,categoryId:'cat-1',walletId:'wal-1',date:'2026-12-01',note:'á'.repeat(500)}});
  fireEvent.click(screen.getByRole('button',{name:'Lưu thay đổi'}));
  await waitFor(()=>expect(transactionApi.update).toHaveBeenCalledWith('qa-old',expect.objectContaining({note:'á'.repeat(500)})));
 });
 it('[TX-011] schema rejects 501 characters even when native maxlength is bypassed',async()=>{
  renderComponent();
  fireEvent.change(screen.getByLabelText(/Số tiền/),{target:{value:'122000'}});
  fireEvent.change(screen.getByLabelText('Ghi chú chi tiết'),{target:{value:'á'.repeat(501)}});
  fireEvent.click(screen.getByRole('button',{name:'Tạo giao dịch'}));
  expect(await screen.findByText(/at most 500/)).toBeVisible();
  expect(transactionApi.create).not.toHaveBeenCalled();
 });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@/components/ui/Toast';
import { TransactionFormModal } from '@/components/finance/TransactionFormModal';
import { transactionApi } from '@/api/finance';
vi.mock('@/api/finance', () => ({ transactionApi: { create: vi.fn(), update: vi.fn() } }));
beforeEach(() => vi.clearAllMocks());

const mockCategories = [
  { id: 'cat-1', name: 'Ăn uống', type: 'EXPENSE', icon: 'Utensils', color: '#FF6A2B' },
  { id: 'cat-2', name: 'Lương làm thêm', type: 'INCOME', icon: 'Briefcase', color: '#D4F05A' }
];

const mockWallets = [
  { id: 'wal-1', name: 'Ví Tiền Mặt', balance: 500000 },
  { id: 'wal-2', name: 'Tài khoản MB Bank', balance: 2500000 }
];

const renderComponent = (props = {}) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <TransactionFormModal
          isOpen={true}
          onClose={vi.fn()}
          categories={mockCategories}
          wallets={mockWallets}
          {...props}
        />
      </ToastProvider>
    </QueryClientProvider>
  );
};

describe('TransactionForm Component', () => {
  it('renders form fields: type tabs, amount, category, wallet, date, note', () => {
    renderComponent();

    expect(screen.getByRole('button', { name: /chi tiêu/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /thu nhập/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/số tiền/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/danh mục/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/ví thanh toán/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/ngày giao dịch/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /tạo giao dịch/i })).toBeInTheDocument();
  });

  it('switches between Expense and Income tabs', () => {
    renderComponent();

    const expenseTab = screen.getByRole('button', { name: /chi tiêu/i });
    const incomeTab = screen.getByRole('button', { name: /thu nhập/i });

    expect(expenseTab).toHaveClass('bg-primary');

    fireEvent.click(incomeTab);
    expect(incomeTab).toHaveClass('bg-primary');
  });

  it('validates that amount must be positive', async () => {
    renderComponent();

    const amountInput = screen.getByLabelText(/số tiền/i);
    const submitBtn = screen.getByRole('button', { name: /tạo giao dịch/i });

    fireEvent.change(amountInput, { target: { value: '-1000' } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/số tiền phải lớn hơn 0/i)).toBeInTheDocument();
    });
  });

  it('does not silently assign a new wallet for historical transactions', () => {
    renderComponent({
      initialData: {
        id: 'tx-old', type: 'EXPENSE', amount: 1000, categoryId: 'cat-1',
        walletId: null, date: '2026-12-01'
      }
    });
    expect(screen.getByLabelText(/ví thanh toán/i)).toHaveDisplayValue('Ví đã xóa');
  });

  it('fills inputs when initialData is provided for edit mode', () => {
    const initialData = {
      id: 'tx-123',
      type: 'EXPENSE',
      amount: 45000,
      categoryId: 'cat-1',
      walletId: 'wal-1',
      date: '2026-11-16T08:00:00.000Z',
      note: 'Trà sữa trân châu'
    };

    renderComponent({ initialData });

    expect(screen.getByText(/sửa giao dịch/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/số tiền/i).value).toBe('45000');
    expect(screen.getByLabelText(/ghi chú/i).value).toBe('Trà sữa trân châu');
    expect(screen.getByRole('button', { name: /lưu thay đổi/i })).toBeInTheDocument();
  });

  it('[TX-015] preserves the local calendar day when editing a transaction near midnight', () => {
    const date = new Date(2026, 11, 1, 0, 15);
    renderComponent({ initialData: {
      id: 'tx-midnight', type: 'EXPENSE', amount: 1000, categoryId: 'cat-1',
      walletId: 'wal-1', date: date.toISOString(), note: 'Đầu tháng'
    } });
    expect(screen.getByLabelText(/ngày giao dịch/i)).toHaveValue('2026-12-01');
  });
});
