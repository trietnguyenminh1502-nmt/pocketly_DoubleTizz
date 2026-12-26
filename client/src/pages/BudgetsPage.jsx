import React, { useState } from 'react';
import { FinanceMetrics } from '@/components/finance/FinanceMetrics';
import { summarizeBudgets } from '../../../shared/budgets.js';
import { MAX_VND_AMOUNT } from '../../../shared/validationLimits.js';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { budgetApi, categoryApi, transactionApi } from '@/api/finance';
import {
  PageHeader,
  Button,
  Input,
  Select,
  Money,
  ProgressBar,
  StatusPill,
  IconButton,
  FormModal,
  ConfirmDialog,
  Card,
  CardHeader,
  Table,
  InsightPanel,
  CategoryIcon,
  ChartTooltip,
  Skeleton,
  EmptyState,
  useToast
} from '@/components/ui';
import { formatCompactVND, formatPercent, formatVND } from '../../../shared/formatters.js';
import { Plus, RefreshCw, Wallet, Gauge } from 'lucide-react';
import { useCrudModal } from '@/hooks/useCrudModal';
import { chartTheme } from '@/utils/chartTheme';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import {
  buildWeeklySpending,
  calculateBudgetUsage,
  forecastMonthEndSpend,
  getDaysRemainingInMonth
} from '@/utils/insights';

const fetchMonthExpenseTransactions = async (year, month) => {
  const startDate = new Date(year, month - 1, 1).toISOString();
  const endDate = new Date(year, month, 0, 23, 59, 59, 999).toISOString();
  const transactions = [];
  let page = 1;
  let totalPages = 1;

  do {
    const response = await transactionApi.list({
      type: 'EXPENSE',
      startDate,
      endDate,
      page,
      limit: 100,
      sortBy: 'date',
      order: 'asc'
    });
    const result = response?.data;

    if (!Array.isArray(result?.transactions) || !Number.isInteger(result?.meta?.totalPages)) {
      throw new Error('Dữ liệu giao dịch theo tháng không hợp lệ.');
    }

    transactions.push(...result.transactions);
    totalPages = result.meta.totalPages;
    page += 1;
  } while (page <= totalPages);

  return transactions;
};

const formatWeeklyAxisTick = (value) => {
  const amount = Number(value) || 0;
  if (amount === 0) return 0;
  return amount >= 1_000_000
    ? formatCompactVND(amount)
    : `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(amount / 1000)}k`;
};

export const BudgetsPage = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const [now] = useState(() => new Date());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear] = useState(now.getFullYear());

  const crudModal = useCrudModal({
    initialFormData: () => ({
      categoryId: '',
      amount: '',
      alertThreshold: 80,
      month: selectedMonth,
      year: selectedYear
    }),
    mapRecordToForm: (budget) => ({
      categoryId: budget.categoryId || '',
      amount: budget.limit,
      alertThreshold: budget.alertThreshold || 80,
      month: budget.month,
      year: budget.year
    })
  });

  // 1. Fetch Danh sách Ngân sách
  const { data: res, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['budgets', { month: selectedMonth, year: selectedYear }],
    queryFn: () => budgetApi.list({ month: selectedMonth, year: selectedYear })
  });

  // 2. Fetch Categories (loại EXPENSE)
  const { data: catRes } = useQuery({
    queryKey: ['categories', 'EXPENSE'],
    queryFn: () => categoryApi.list('EXPENSE')
  });

  const {
    data: expenseTransactions = [],
    isLoading: isTransactionsLoading,
    isError: isTransactionsError,
    error: transactionsError
  } = useQuery({
    queryKey: ['budget-month-expenses', { month: selectedMonth, year: selectedYear }],
    queryFn: () => fetchMonthExpenseTransactions(selectedYear, selectedMonth),
    enabled: Boolean(res?.data?.budgets?.length)
  });

  const budgets = res?.data?.budgets || [];
  const expenseCategories = catRes?.data?.categories || [];
  const {
    limit: budgetLimit,
    spent: budgetSpent,
    remaining: budgetRemaining
  } = summarizeBudgets(budgets);
  const usage = calculateBudgetUsage(budgetSpent, budgetLimit);
  const overallBudget = budgets.find((budget) => !budget.categoryId);
  const usageColor = usage > 100 ? 'danger' : overallBudget?.status === 'WARNING' ? 'warning' : 'primary';
  const monthlySpent = expenseTransactions.reduce(
    (sum, transaction) => sum + Math.abs(Number(transaction.amount) || 0),
    0
  );
  const weeklySpending = buildWeeklySpending(
    expenseTransactions,
    selectedMonth,
    selectedYear,
    now
  );
  const isCurrentMonth =
    selectedMonth === now.getMonth() + 1 &&
    selectedYear === now.getFullYear();
  const isFutureMonth =
    selectedYear > now.getFullYear() ||
    (selectedYear === now.getFullYear() && selectedMonth > now.getMonth() + 1);
  const daysRemaining = isCurrentMonth
    ? getDaysRemainingInMonth(now)
    : isFutureMonth
      ? new Date(selectedYear, selectedMonth, 0).getDate()
      : 0;
  const monthObservations = isTransactionsLoading
    ? ['Đang tải dữ liệu chi tiêu trong tháng.']
    : isTransactionsError
      ? ['Chưa thể tính nhận xét vì dữ liệu chi tiêu chưa tải được.']
      : isCurrentMonth
        ? [
          `Tháng còn ${daysRemaining} ngày.`,
          expenseTransactions.length > 0
            ? `Theo tốc độ chi hiện tại, dự kiến cuối tháng là ${formatVND(forecastMonthEndSpend(monthlySpent, now))}.`
            : 'Chưa có chi tiêu trong tháng để dự báo.'
        ]
        : isFutureMonth
          ? ['Tháng chưa bắt đầu.', 'Chưa có dữ liệu chi tiêu để dự báo.']
          : ['Tháng đã kết thúc.', `Tổng chi trong tháng là ${formatVND(monthlySpent)}.`];

  const budgetColumns = [
    {
      key: 'category',
      header: 'Danh mục',
      className: 'min-w-[146px]',
      render: (budget) => (
        <div className="flex items-center gap-2">
          {budget.category ? (
            <CategoryIcon category={budget.category} size="sm" />
          ) : (
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sand/30 text-secondary">
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </span>
          )}
          <span className="font-semibold [overflow-wrap:anywhere]">{budget.category?.name || 'Ngân sách tổng'}</span>
        </div>
      )
    },
    {
      key: 'amount',
      header: 'Đã chi / Hạn mức',
      align: 'right',
      className: 'min-w-[134px]',
      render: (budget) => (
        <div className="budget-amounts space-y-0.5 tabular-nums">
          <Money amount={budget.spent} type="expense" className="block text-sm" />
          <span className="text-xs text-secondary">/ <Money amount={budget.limit} type="neutral" /></span>
        </div>
      )
    },
    {
      key: 'progress',
      header: 'Tiến độ',
      className: 'min-w-[110px]',
      render: (budget) => {
        const progress = budget.percentage ?? calculateBudgetUsage(budget.spent, budget.limit);
        return (
          <div className="space-y-1.5">
            <ProgressBar
              progress={progress}
              color="auto"
              threshold={budget.alertThreshold ?? 80}
              showThreshold
              label={`Đã dùng ngân sách ${budget.category?.name || 'tổng'}`}
            />
            <span className="block text-right text-xs tabular-nums text-secondary">{formatPercent(progress)}</span>
          </div>
        );
      }
    },
    {
      key: 'status',
      header: 'Trạng thái',
      className: 'min-w-[98px]',
      render: (budget) => {
        const isExceeded = budget.status === 'EXCEEDED';
        const isWarning = budget.status === 'WARNING';
        return (
          <StatusPill status={isExceeded ? 'danger' : isWarning ? 'warning' : 'safe'}>
            {isExceeded ? 'Đã vượt' : isWarning ? 'Sắp vượt' : 'An toàn'}
          </StatusPill>
        );
      }
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      className: 'w-20',
      cellClassName: 'w-20',
      render: (budget) => (
        <div className="row-actions">
          <IconButton
            variant="edit"
            aria-label={`Sửa ngân sách ${budget.category?.name || 'tổng'}`}
            onClick={() => crudModal.openEdit(budget)}
          />
          <IconButton
            variant="delete"
            aria-label={`Xóa ngân sách ${budget.category?.name || 'tổng'}`}
            onClick={() => crudModal.requestDelete(budget.id)}
          />
        </div>
      )
    }
  ];

  const saveMutation = useMutation({
    mutationFn: ({ data, record, mode }) => {
      if (mode === 'edit') {
        return budgetApi.update(record.id, {
          amount: data.amount === Number(record.amount) ? undefined : data.amount,
          alertThreshold: data.alertThreshold
        });
      }
      return budgetApi.create(data);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      addToast({
        message: `Đã ${variables.mode === 'edit' ? 'cập nhật' : 'thiết lập'} ngân sách.`,
        type: 'success'
      });
      crudModal.close();
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => budgetApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      addToast({ message: 'Đã xóa ngân sách.', type: 'success' });
      crudModal.cancelDelete();
    },
    onError: (err) => {
      addToast({ message: err.message || 'Không thể xóa ngân sách', type: 'error' });
    }
  });

  const unchangedBudgetAmount = Number(crudModal.formData.amount) === Number(crudModal.record?.amount);

  const handleSave = async (event) => {
    event.preventDefault();
    const data = {
      ...crudModal.formData,
      amount: parseFloat(crudModal.formData.amount),
      alertThreshold: parseInt(crudModal.formData.alertThreshold, 10),
      categoryId: crudModal.formData.categoryId || null
    };

    try {
      await crudModal.submit((_, record, mode) =>
        saveMutation.mutateAsync({ data, record, mode })
      );
    } catch (error) {
      addToast({ message: error.message || 'Lỗi khi lưu ngân sách', type: 'error' });
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <PageHeader
        title="Ngân sách"
        actions={
          <div className="budget-actions flex items-center gap-2">
            <Select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
              containerClassName="w-32 sm:w-36"
              className="py-2 text-sm"
              aria-label="Chọn tháng"
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  Tháng {i + 1}
                </option>
              ))}
            </Select>
            {(isLoading || isError || budgets.length > 0) && (
              <Button icon={Plus} onClick={() => crudModal.openCreate()} className="whitespace-nowrap">
                Tạo ngân sách
              </Button>
            )}
          </div>
        }
      />

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
          <Skeleton className="h-72" />
        </div>
      ) : isError ? (
        <EmptyState
          title="Không tải được ngân sách"
          description={error?.message || 'Kiểm tra kết nối rồi thử lại.'}
          action={
            <Button variant="secondary" size="md" icon={RefreshCw} onClick={() => refetch()}>
              Thử lại
            </Button>
          }
          className="finance-panel py-16"
        />
      ) : budgets.length === 0 ? (
        <EmptyState
          icon={Gauge}
          title={`Chưa có ngân sách tháng ${selectedMonth}/${selectedYear}`}
          description="Đặt hạn mức cho cả tháng hoặc từng danh mục. Pocketly sẽ nhắc khi bạn chạm ngưỡng cảnh báo."
          action={
            <Button variant="primary" size="md" icon={Plus} onClick={() => crudModal.openCreate()}>
              Tạo ngân sách
            </Button>
          }
          className="finance-panel budget-empty px-5 py-16"
        />
      ) : (
        <>
          <section className="finance-panel budget-overview" aria-label="Tổng quan ngân sách">
            <FinanceMetrics label="Ngân sách tháng" items={[
              { name: 'Hạn mức', value: budgetLimit },
              { name: 'Đã chi', value: budgetSpent, type: 'expense' },
              { name: 'Còn lại', value: budgetRemaining, type: 'income' }
            ]} />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border px-4 py-3 sm:px-5">
              <ProgressBar
                progress={usage}
                label="Tỷ lệ ngân sách đã chi"
                threshold={overallBudget?.alertThreshold}
                showThreshold={overallBudget?.alertThreshold != null}
                color={usageColor}
                className="min-w-24 flex-1"
              />
              <span className="text-xs font-medium text-secondary">
                {usage > 100 ? 'Vượt hạn mức ' : 'Đã dùng '}
                <strong className={usage > 100 ? 'tabular-nums text-danger' : 'tabular-nums text-primary'}>
                  {formatPercent(usage > 100 ? usage - 100 : usage)}
                </strong>
              </span>
            </div>
          </section>

          <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.95fr)_minmax(0,1fr)]">
            <Card className="budget-table min-w-0 overflow-hidden p-0">
              <CardHeader
                title="Chi tiết ngân sách"
                subtitle={`Tháng ${selectedMonth}/${selectedYear}`}
                className="mx-5 mt-5 mb-0 border-b-0"
              />
              <div>
                <Table columns={budgetColumns} data={budgets} headerVariant="emphasis" />
              </div>
            </Card>

            <InsightPanel className="budget-insights" title="Chi tiêu theo tuần" observations={monthObservations}>
              {isTransactionsLoading ? (
                <Skeleton className="h-52 w-full" />
              ) : isTransactionsError ? (
                <p className="text-sm text-danger" role="alert">
                  {transactionsError?.message || 'Không tải được biểu đồ chi tiêu theo tuần.'}
                </p>
              ) : (
                <div>
                  <div className="h-52" role="img" aria-label="Biểu đồ chi tiêu theo tuần trong tháng">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={weeklySpending} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                        <CartesianGrid {...chartTheme.grid} />
                        <XAxis
                          dataKey="label"
                          tickFormatter={(label) => label.replace(/^Tuần /, '')}
                          tick={chartTheme.axis.xTick}
                          tickLine={chartTheme.axis.tickLine}
                          axisLine={chartTheme.axis.axisLine}
                        />
                        <YAxis
                          width={48}
                          tick={chartTheme.axis.yTick}
                          tickLine={chartTheme.axis.tickLine}
                          axisLine={chartTheme.axis.axisLine}
                          tickFormatter={formatWeeklyAxisTick}
                        />
                        <Tooltip cursor={{ fill: 'var(--finance-hover)' }} content={<ChartTooltip />} />
                        <Bar dataKey="spent" maxBarSize={44} name="Đã chi" radius={[5, 5, 0, 0]}>
                          {weeklySpending.map((week) => (
                            <Cell
                              key={week.week}
                              fill={week.isCurrentWeek ? chartTheme.colors.primary : chartTheme.colors.expense}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  {weeklySpending.some((week) => week.isCurrentWeek) && (
                    <p className="mt-2 flex items-center gap-2 text-xs text-secondary">
                      <span className="h-2 w-2 rounded-sm bg-primary" aria-hidden="true" />
                      Tuần hiện tại
                    </p>
                  )}
                </div>
              )}
            </InsightPanel>
          </div>
        </>
      )}

      <FormModal
        isOpen={crudModal.isOpen}
        onClose={crudModal.close}
        onSubmit={handleSave}
        title={crudModal.mode === 'edit' ? 'Chỉnh sửa ngân sách' : 'Thiết lập ngân sách mới'}
        maxWidth="max-w-md"
        isSubmitting={crudModal.isSubmitting}
        submitText={crudModal.mode === 'edit' ? 'Lưu thay đổi' : 'Lưu ngân sách'}
      >
          {crudModal.mode === 'create' && (
            <Select
              label="Hạng mục áp dụng (*)"
              value={crudModal.formData.categoryId}
              onChange={(e) => crudModal.setField('categoryId', e.target.value)}
            >
              <option value="">Ngân sách tổng toàn tháng (Tất cả chi tiêu)</option>
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}

          <Input
            label="Hạn mức số tiền (VND) (*)"
            type="number"
            min={unchangedBudgetAmount ? 0 : 1}
            max={MAX_VND_AMOUNT}
            step={unchangedBudgetAmount ? 'any' : 1}
            placeholder="VD: 2.000.000"
            value={crudModal.formData.amount}
            onChange={(e) => crudModal.setField('amount', e.target.value)}
            required
          />

          <Input
            label="Ngưỡng cảnh báo sớm (%)"
            type="number"
            min="10"
            max="100"
            value={crudModal.formData.alertThreshold}
            onChange={(e) => crudModal.setField('alertThreshold', e.target.value)}
            helperText="Pocketly sẽ tự động gửi thông báo khi chi tiêu chạm ngưỡng này (VD: 80%)"
            required
          />

      </FormModal>

      <ConfirmDialog
        isOpen={crudModal.isDeleteConfirmationOpen}
        onClose={crudModal.cancelDelete}
        onConfirm={() => deleteMutation.mutate(crudModal.deleteTarget)}
        title="Xóa ngân sách"
        message="Bạn có chắc chắn muốn xóa ngân sách này? Dữ liệu các giao dịch thực tế sẽ không bị ảnh hưởng."
        confirmText="Xóa ngân sách"
        isDanger
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
