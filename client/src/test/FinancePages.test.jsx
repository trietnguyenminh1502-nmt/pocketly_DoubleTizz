import React from 'react';

it('[TX-038 SYS-009] ledger explains invalid filter fields instead of a generic load failure',async()=>{
 transactionApi.list.mockRejectedValue({message:'Dữ liệu không hợp lệ',errors:[{field:'endDate',message:'Ngày kết thúc phải từ ngày bắt đầu trở đi'}]});
 renderPage(<TransactionsPage />);
 expect(await screen.findByRole('alert')).toHaveTextContent('Ngày kết thúc phải từ ngày bắt đầu trở đi');
});


describe('P1 dashboard fault variants',()=>{
 const targets=[
  ['summary',reportApi,'getSummary','Không tải được số dư'],
  ['categories',reportApi,'getSpendingByCategory','Không tải được chi tiêu theo danh mục'],
  ['trends',reportApi,'getTrends','Không tải được xu hướng thu chi'],
  ['budgets',budgetApi,'list','Không tải được tiến độ ngân sách'],
  ['goals',savingGoalApi,'list','Không tải được mục tiêu tiết kiệm'],
  ['transactions',transactionApi,'list','Không tải được giao dịch gần đây']
 ];
 const healthy=()=>{
  reportApi.getSummary.mockResolvedValue({data:{totalBalance:1000,currentMonth:{month:12,year:2026,income:0,expense:0,netSavings:0,savingsRate:0}}});
  reportApi.getSpendingByCategory.mockResolvedValue({data:{categories:[]}});
  reportApi.getTrends.mockResolvedValue({data:{trends:[]}});
  budgetApi.list.mockResolvedValue({data:{budgets:[]}});
  savingGoalApi.list.mockResolvedValue({data:{goals:[]}});
  transactionApi.list.mockResolvedValue({data:{transactions:[],meta:{totalPages:1}}});
 };
 it.each(targets.flatMap(target=>[400,500,'timeout','empty'].map(error=>[...target,error])))('[DASH-010 SYS-009] %s error variant',async(_id,service,method,message,error)=>{
  healthy();
  if(error==='empty')service[method].mockResolvedValue({data:{}});
  else service[method].mockRejectedValue(Object.assign(new Error('QA '+error),{response:{status:error}}));
  renderPage(<DashboardPage />);
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(screen.getByRole('heading',{name:'Tổng quan'})).toBeVisible();
 });
});


describe('P1 dashboard API recovery', () => {
  const defaults = () => {
    reportApi.getSummary.mockResolvedValue({ data: {totalBalance: 1000000,currentMonth:{month:12,year:2026,income:0,expense:0,netSavings:0,savingsRate:0},momComparison:{lastMonthIncome:0,lastMonthExpense:0}}});
    reportApi.getSpendingByCategory.mockResolvedValue({ data: {categories:[]} });
    reportApi.getTrends.mockResolvedValue({ data: {trends:[]} });
    budgetApi.list.mockResolvedValue({ data: {budgets:[]} });
    savingGoalApi.list.mockResolvedValue({ data: {goals:[]} });
  };
  it.each([
    ['getSpendingByCategory','Không tải được chi tiêu theo danh mục'],
    ['getTrends','Không tải được xu hướng thu chi']
  ])('[DASH-010] %s failure does not masquerade as an empty dataset', async (method,message) => {
    defaults();reportApi[method].mockRejectedValue(new Error('QA API 500'));
    renderPage(<DashboardPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('region',{name:'Số dư và dòng tiền'})).toHaveTextContent('1.000.000');
    fireEvent.click(within(screen.getByRole('alert')).getByRole('button',{name:'Thử lại'}));
    await waitFor(()=>expect(reportApi[method]).toHaveBeenCalledTimes(2));
  });
  it('[DASH-010] summary failure leaves other data visible and supports recovery', async () => {
    defaults();
    reportApi.getSummary.mockRejectedValueOnce(new Error('QA timeout')).mockResolvedValueOnce({data:{totalBalance:1500000,currentMonth:{month:12,year:2026,income:0,expense:0,netSavings:0,savingsRate:0}}});
    renderPage(<DashboardPage />);
    const alert=await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Không tải được số dư');
    fireEvent.click(within(alert).getByRole('button',{name:'Thử lại'}));
    expect(await screen.findByRole('region',{name:'Số dư và dòng tiền'})).toHaveTextContent('1.500.000');
  });
});


describe('P1 transaction recovery', () => {
  it('[TX-041] returns from an empty page to the remaining last page', async () => {
    transactionApi.list.mockImplementation(async filters => ({
      data: {transactions: [], meta: {total: 1, page: filters.page, totalPages: 1}}
    }));
    renderPage(<TransactionsPage />, '/transactions?page=2');
    await waitFor(() => expect(transactionApi.list).toHaveBeenCalledWith(expect.objectContaining({page:1})));
  });
  it('[TX-027] cancelling delete never sends a delete request', async () => {
    transactionApi.list.mockResolvedValue({data:{transactions:[
      {id:'qa-delete',type:'EXPENSE',amount:100,date:'2026-12-01',note:'P1 hủy xóa'}
    ],meta:{total:1,totalPages:1}}});
    renderPage(<TransactionsPage />);
    fireEvent.click(await screen.findByRole('button',{name:'Xóa giao dịch P1 hủy xóa'}));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:/Hủy/}));
    expect(transactionApi.delete).not.toHaveBeenCalled();
    expect(screen.getByText('P1 hủy xóa')).toBeVisible();
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@/context/ThemeContext';
import { AppLayout } from '@/layouts/AppLayout';
import { DashboardPage } from '@/pages/DashboardPage';
import { ToastProvider } from '@/components/ui/Toast';
import { budgetApi, categoryApi, reportApi, savingGoalApi, transactionApi, walletApi } from '@/api/finance';
import { CategoriesPage } from '@/pages/CategoriesPage';
import { TransactionsPage } from '@/pages/TransactionsPage';
import { WalletsPage } from '@/pages/WalletsPage';
import { SavingGoalsPage } from '@/pages/SavingGoalsPage';
import { BudgetsPage } from '@/pages/BudgetsPage';
import { ReportsPage } from '@/pages/ReportsPage';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { fullName: 'Test' } }) }));
vi.mock('@/components/notifications/NotificationBellDropdown', () => ({ NotificationBellDropdown: () => null }));

vi.mock('@/api/finance', () => ({
  transactionApi: { list: vi.fn(), delete: vi.fn(), bulkDelete: vi.fn() },
  walletApi: { list: vi.fn(), create: vi.fn() },
  categoryApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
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

describe('Categories', () => {
  beforeEach(() => {
    categoryApi.list.mockResolvedValue({ data: { categories: [
      { id: 'food', name: 'Ăn uống', type: 'EXPENSE', icon: 'Utensils', isDefault: true },
      { id: 'gift', name: 'Quà tặng', type: 'INCOME', icon: 'Award', userId: null },
      { id: 'bike', name: 'Đi xe đạp', type: 'EXPENSE', icon: 'Bus', color: '#3B82F6', userId: 'owner' }
    ] } });
  });

  it('keeps system categories read-only and filters Vietnamese labels without accents', async () => {
    renderPage(<CategoriesPage />);
    const defaults = within(await screen.findByRole('region', { name: 'Mặc định' }));
    expect(defaults.getAllByRole('link')).toHaveLength(2);
    expect(defaults.queryByRole('button')).toBeNull();
    expect(screen.getByRole('button', { name: 'Sửa danh mục Đi xe đạp' })).toBeVisible();
    const search = screen.getByRole('searchbox', { name: 'Tìm danh mục' });
    fireEvent.change(search, { target: { value: ' AN UONG ' } });
    expect(screen.getByRole('link', { name: 'Xem giao dịch của Ăn uống' })).toHaveAttribute('href', '/transactions?categoryId=food');
    expect(screen.queryByText('Đi xe đạp')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Thu nhập' }));
    fireEvent.click(screen.getByRole('button', { name: 'Xóa tìm kiếm' }));
    expect(screen.getByText('Quà tặng')).toBeVisible();
    expect(screen.queryByText('Ăn uống')).toBeNull();
  });

  it('previews and saves the selected category icon, color and type', async () => {
    categoryApi.create.mockResolvedValue({ data: {} });
    renderPage(<CategoriesPage />);
    await screen.findByText('Quà tặng');
    fireEvent.click(screen.getByRole('button', { name: 'Thu nhập' }));
    fireEvent.click(screen.getByRole('button', { name: 'Thêm danh mục' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('combobox')).toHaveValue('INCOME');
    fireEvent.change(dialog.getByRole('textbox'), { target: { value: 'Thưởng' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Học bổng' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Chọn màu tím' }));
    expect(dialog.getByLabelText('Xem trước danh mục')).toHaveTextContent('Thưởng');
    expect(dialog.getByRole('button', { name: 'Chọn màu tím' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(dialog.getByRole('button', { name: 'Tạo danh mục' }));
    await waitFor(() => expect(categoryApi.create).toHaveBeenCalledWith({
      name: 'Thưởng', type: 'INCOME', icon: 'Award', color: '#8B5CF6'
    }));
  });

  it('names the selected category in the confirmation and passes just its ID to the API', async () => {
    categoryApi.delete.mockResolvedValue({ data: {} });
    renderPage(<CategoriesPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Xóa danh mục Đi xe đạp' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Đi xe đạp');
    expect(categoryApi.delete).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Xóa danh mục' }));
    await waitFor(() => expect(categoryApi.delete).toHaveBeenCalledWith('bike'));
  });
});

describe('Finance pages', () => {
  it('keeps the finance theme when navigating from categories to the dashboard in dark mode', async () => {
    reportApi.getSummary.mockResolvedValue({ data: {
      totalBalance: 1250000,
      currentMonth: { month: 6, year: 2026, income: 250000, expense: 100000, netSavings: 150000, savingsRate: 60 }
    } });
    reportApi.getSpendingByCategory.mockResolvedValue({ data: { categories: [] } });
    reportApi.getTrends.mockResolvedValue({ data: { trends: [] } });
    budgetApi.list.mockResolvedValue({ data: { budgets: [] } });
    savingGoalApi.list.mockResolvedValue({ data: { goals: [] } });

    renderPage(
      <ThemeProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
          </Route>
        </Routes>
      </ThemeProvider>,
      '/categories'
    );
    const appearance = screen.getByRole('button', { name: 'Tùy chỉnh giao diện' });
    const changeAppearance = (selection, name) => {
      fireEvent.click(appearance);
      const dialog = within(screen.getByRole('dialog', { name: 'Tùy chỉnh giao diện' }));
      fireEvent.click(dialog.getByRole(selection, { name }));
      fireEvent.click(dialog.getByRole('button', { name: 'Đóng hộp thoại' }));
    };
    expect(screen.queryByRole('button', { name: 'Đổi giao diện' })).not.toBeInTheDocument();
    changeAppearance('radio', 'Gặp gỡ bạn bè');
    changeAppearance('button', 'Tối');
    const navigation = within(screen.getByRole('navigation', { name: 'Điều hướng chính' }));
    fireEvent.click(navigation.getByRole('link', { name: 'Tổng quan' }));
    const summary = await screen.findByRole('region', { name: 'Số dư và dòng tiền' });
    expect(document.documentElement).toHaveClass('dark');
    expect(document.documentElement.style.getPropertyValue('--workspace-photo')).toContain('friends-2048.webp');
    expect(summary.closest('.finance-ui')).not.toBeNull();
    expect(summary).toHaveClass('finance-panel');
    expect(summary).toHaveTextContent('1.250.000 ₫');
    expect(summary).toHaveTextContent('+250.000 ₫');
    expect(summary).toHaveTextContent('-100.000 ₫');
    changeAppearance('button', 'Sáng');
    expect(document.documentElement).not.toHaveClass('dark');
    expect(summary.closest('.finance-ui')).not.toBeNull();
  });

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

  it('accepts typed whole VND and rejects a negative or oversized opening balance when creating a wallet', async () => {
    const user = userEvent.setup();
    walletApi.create.mockResolvedValue({ data: {} });
    renderPage(<WalletsPage />);
    await user.click(screen.getByRole('button', { name: 'Thêm ví', exact: true }));
    const dialog = within(screen.getByRole('dialog', { name: 'Thêm ví mới' }));
    await user.type(dialog.getByRole('textbox', { name: /Tên ví/ }), 'Vietcombank');
    const balance = dialog.getByRole('textbox', { name: /Số dư ban đầu/ });
    expect(balance).toHaveValue('');
    expect(balance).toHaveAttribute('inputmode', 'numeric');

    await user.click(balance);
    await user.paste('-5000000');
    expect(balance).toHaveValue('');
    expect(balance).toHaveAttribute('aria-invalid', 'true');
    await user.click(dialog.getByRole('button', { name: 'Tạo ví ngay' }));
    expect(walletApi.create).not.toHaveBeenCalled();

    await user.type(balance, '10000000000000');
    expect(balance).toHaveAttribute('aria-invalid', 'true');
    await user.click(dialog.getByRole('button', { name: 'Tạo ví ngay' }));
    expect(walletApi.create).not.toHaveBeenCalled();

    await user.clear(balance);
    await user.type(balance, '005000000');
    expect(balance).toHaveValue('5000000');
    expect(balance).toHaveAttribute('aria-invalid', 'false');
    await user.click(dialog.getByRole('button', { name: 'Tạo ví ngay' }));
    await waitFor(() => expect(walletApi.create).toHaveBeenCalledExactlyOnceWith({
      name: 'Vietcombank', icon: 'Wallet', balance: 5000000
    }));
  });

  it('creates a wallet with zero balance when the opening balance is left blank', async () => {
    const user = userEvent.setup();
    walletApi.create.mockResolvedValue({ data: {} });
    renderPage(<WalletsPage />);
    await user.click(screen.getByRole('button', { name: 'Thêm ví', exact: true }));
    const dialog = within(screen.getByRole('dialog', { name: 'Thêm ví mới' }));
    await user.type(dialog.getByRole('textbox', { name: /Tên ví/ }), 'Ví mới');
    await user.click(dialog.getByRole('button', { name: 'Tạo ví ngay' }));
    await waitFor(() => expect(walletApi.create).toHaveBeenCalledExactlyOnceWith({
      name: 'Ví mới', icon: 'Wallet', balance: 0
    }));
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
