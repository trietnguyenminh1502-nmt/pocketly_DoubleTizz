import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { reportApi, budgetApi, savingGoalApi, transactionApi, categoryApi, walletApi } from '@/api/finance';
import {
  PageHeader,
  Money,
  Button,
  ProgressBar,
  Skeleton,
  EmptyState,
  CategoryIcon,
  ChartCard,
  ChartTooltip
} from '@/components/ui';
import { FinanceMetrics } from '@/components/finance/FinanceMetrics';
import { WalletIcon } from '@/components/finance/WalletIcon';
import { TransactionFormModal } from '@/components/finance/TransactionFormModal';
import { formatCompactVND, formatDate, formatPercent } from '../../../shared/formatters.js';
import { chartTheme, getCategoryColorInfo } from '@/utils/chartTheme';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend
} from 'recharts';
import {
  Wallet,
  Plus,
  Clock,
  ChevronRight
} from 'lucide-react';
import { Link } from 'react-router-dom';

const DashboardLoadError = ({ label, onRetry }) => (
  <div role="alert" className="my-auto py-4 text-sm text-secondary">
    <p>{label}. Vui lòng thử lại.</p>
    <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>Thử lại</Button>
  </div>
);

export const DashboardPage = () => {
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);

  // 1. Fetch dữ liệu tài chính
  const { data: summaryRes, isLoading: loadingSummary, isError: errorSummary, refetch: retrySummary } = useQuery({
    queryKey: ['reportSummary'],
    queryFn: () => reportApi.getSummary()
  });

  const { data: categorySpendingRes, isLoading: loadingCategory, isError: errorCategory, refetch: retryCategory } = useQuery({
    queryKey: ['categorySpending'],
    queryFn: () => reportApi.getSpendingByCategory()
  });

  const { data: trendsRes, isLoading: loadingTrends, isError: errorTrends, refetch: retryTrends } = useQuery({
    queryKey: ['trends'],
    queryFn: () => reportApi.getTrends({ months: 6 })
  });

  const { data: budgetsRes, isLoading: loadingBudgets, isError: errorBudgets, refetch: retryBudgets } = useQuery({
    queryKey: ['budgets'],
    queryFn: () => budgetApi.list()
  });

  const { data: savingGoalsRes, isLoading: loadingGoals, isError: errorGoals, refetch: retryGoals } = useQuery({
    queryKey: ['savingGoals'],
    queryFn: () => savingGoalApi.list()
  });

  const { data: recentTxsRes, isLoading: loadingRecentTxs, isError: errorRecentTxs, refetch: retryRecentTxs } = useQuery({
    queryKey: ['transactions', { limit: 5 }],
    queryFn: () => transactionApi.list({ limit: 5, page: 1 })
  });

  const { data: categoriesRes } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoryApi.list()
  });

  const { data: walletsRes } = useQuery({
    queryKey: ['wallets'],
    queryFn: () => walletApi.list()
  });

  const summary = summaryRes?.data;
  const rawCategories = Array.isArray(categorySpendingRes?.data?.categories) ? categorySpendingRes.data.categories : [];
  const categoryData = rawCategories.map((cat, index) => ({
    ...cat,
    colorInfo: getCategoryColorInfo(cat, index)
  }));
  const trendsData = Array.isArray(trendsRes?.data?.trends) ? trendsRes.data.trends : [];
  const budgets = Array.isArray(budgetsRes?.data?.budgets) ? budgetsRes.data.budgets : [];
  const savingGoals = Array.isArray(savingGoalsRes?.data?.goals) ? savingGoalsRes.data.goals : [];
  const recentTransactions = Array.isArray(recentTxsRes?.data?.transactions) ? recentTxsRes.data.transactions : [];

  const categories = categoriesRes?.data?.categories || [];
  const wallets = walletsRes?.data?.wallets || [];

  const month = summary?.currentMonth;
  const comparison = summary?.momComparison;
  const metrics = [
    { name: 'Thu nhập', value: month?.income, type: 'income', showSign: true,
      detail: comparison?.lastMonthIncome ? <><span className="tabular-nums">{formatPercent(comparison.incomeGrowthPercentage)}</span> so với tháng trước</> : null },
    { name: 'Chi tiêu', value: month?.expense, type: 'expense', showSign: true,
      detail: comparison?.lastMonthExpense ? <><span className="tabular-nums">{formatPercent(comparison.expenseGrowthPercentage)}</span> so với tháng trước</> : null },
    { name: 'Tiết kiệm ròng', value: month?.netSavings, type: month?.netSavings < 0 ? 'expense' : 'income',
      detail: month?.income ? <><span className="tabular-nums">{formatPercent(month.savingsRate)}</span> thu nhập</> : null }
  ];

  return (
    <div className="dashboard space-y-5 sm:space-y-6">
      <PageHeader
        title="Tổng quan"
        className="flex-row flex-wrap items-center justify-between"
        actions={
          <Button icon={Plus} onClick={() => setIsQuickAddOpen(true)} className="px-3 sm:px-4">
            Thêm giao dịch
          </Button>
        }
      />

      {loadingSummary ? (
        <Skeleton className="h-40" />
      ) : errorSummary || !month ? (
        <DashboardLoadError label="Không tải được số dư" onRetry={() => retrySummary()} />
      ) : (
        <section aria-label="Số dư và dòng tiền" className="finance-panel dashboard-summary">
          <div className="dashboard-balance">
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <span>Số dư khả dụng</span>
              <Link className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-white/60 px-3 py-1 hover:bg-white dark:border-white/35 dark:bg-transparent dark:hover:bg-white/10" to="/wallets">
                <Wallet size={15} aria-hidden="true" />{wallets.length} ví<ChevronRight size={14} aria-hidden="true" />
              </Link>
            </div>
            <Money amount={summary.totalBalance}
              className="mt-2 block whitespace-normal dark:text-white [overflow-wrap:anywhere]" />
          </div>
          <div className="dashboard-month finance-panel min-w-0">
            <h2 className="px-4 pt-4 text-base sm:px-5">Tháng {month.month}/{month.year}</h2>
            <FinanceMetrics label="Dòng tiền trong tháng" items={metrics} />
          </div>
        </section>
      )}

      {/* 3. Charts Row: Donut Chart & Trends Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Donut Chart: Cơ cấu chi tiêu theo danh mục */}
        <ChartCard
          className="finance-panel lg:col-span-5 flex flex-col p-4 sm:p-5"
          chartClassName="flex flex-col flex-1"
          title="Chi tiêu theo danh mục"
          actions={<Link to="/reports" className="text-sm text-secondary hover:underline">Báo cáo</Link>}
        >
          {loadingCategory ? (
            <Skeleton className="h-64 my-auto" />
          ) : errorCategory || !Array.isArray(categorySpendingRes?.data?.categories) ? (
            <DashboardLoadError label="Không tải được chi tiêu theo danh mục" onRetry={() => retryCategory()} />
          ) : categoryData.length === 0 ? (
            <div className="my-auto py-3 text-sm sm:py-6">
              <p className="font-medium">Chưa có khoản chi tháng này.</p>
              <p className="mt-1 max-w-xs leading-relaxed text-secondary">Khi bạn ghi khoản chi đầu tiên, tỷ trọng từng danh mục sẽ hiện ở đây.</p>
              <button onClick={() => setIsQuickAddOpen(true)} className="mt-3 inline-flex items-center gap-1 font-semibold text-brand hover:underline dark:text-mint">
                <Plus size={16} />Ghi khoản chi
              </button>
            </div>
          ) : (
            <div className="flex flex-col flex-1 justify-between space-y-6">
              <div className="h-52 w-full min-w-0 sm:h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      isAnimationActive={false}
                      data={categoryData}
                      dataKey="amount"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={68}
                      outerRadius={98}
                      paddingAngle={4}
                      stroke="none"
                    >
                      {categoryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.colorInfo.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Legend List */}
              <div className="pt-4 border-t border-border/60">
                <div className="grid grid-cols-2 gap-y-3 gap-x-6 text-sm">
                  {categoryData.slice(0, 4).map((cat, idx) => {
                    const color = cat.colorInfo || getCategoryColorInfo(cat, idx);
                    return (
                      <div key={cat.categoryId || idx} className="flex items-center gap-2">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${color.className}`}
                          style={color.hasCustomColor ? { backgroundColor: color.color } : undefined}
                        />
                        <span className="truncate text-secondary text-xs sm:text-sm">{cat.name}:</span>
                        <strong className="shrink-0 text-xs font-semibold tabular-nums sm:text-sm">
                          {formatPercent(cat.percentage ?? 0)}
                        </strong>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </ChartCard>

        {/* Bar Chart: Thu Nhập vs Chi Tiêu (6 tháng) */}
        <ChartCard
          className="finance-panel order-first flex flex-col p-4 sm:p-5 lg:col-span-7"
          chartClassName="flex flex-col flex-1"
          title="Thu và chi 6 tháng gần đây"
        >
          {loadingTrends ? (
            <Skeleton className="h-64 my-auto" />
          ) : errorTrends || !Array.isArray(trendsRes?.data?.trends) ? (
            <DashboardLoadError label="Không tải được xu hướng thu chi" onRetry={() => retryTrends()} />
          ) : trendsData.length === 0 ? (
            <EmptyState title="Chưa đủ dữ liệu biểu đồ" className="my-auto py-8" />
          ) : (
            <div className="my-auto h-44 w-full sm:h-60 lg:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendsData} margin={{ top: 10, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid {...chartTheme.grid} />
                  <XAxis
                    dataKey="label"
                    tickFormatter={(label) => label.split('/')[0]}
                    interval={0}
                    tick={chartTheme.axis.xTick}
                    tickLine={chartTheme.axis.tickLine}
                    axisLine={chartTheme.axis.axisLine}
                  />
                  <YAxis
                    tick={chartTheme.axis.yTick}
                    width={48}
                    tickFormatter={(amount) => amount === 0 ? '0' : formatCompactVND(amount)}
                    tickLine={chartTheme.axis.tickLine}
                    axisLine={chartTheme.axis.axisLine}
                  />
                  <Tooltip cursor={{ fill: 'var(--finance-hover)' }} content={<ChartTooltip />} />
                  <Legend
                    itemSorter={(entry) => entry.dataKey === 'income' ? 0 : 1}
                    iconSize={10}
                    verticalAlign="top"
                    align="right"
                    wrapperStyle={chartTheme.legend.wrapperStyle}
                  />
                  <Bar isAnimationActive={false} dataKey="income" maxBarSize={36} name="Thu nhập" fill={chartTheme.colors.primary} radius={[6, 6, 0, 0]} />
                  <Bar isAnimationActive={false} dataKey="expense" maxBarSize={36} name="Chi tiêu" fill={chartTheme.colors.expense} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </div>

      {/* 4. Bottom Row: Budgets, Goals, Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Budgets & Saving Goals Column */}
        <div className="min-w-0 space-y-6 lg:col-span-6">
          <section className="finance-panel p-4 sm:p-5">
            <header className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Tiến độ ngân sách</h2>
              <Link to="/budgets" className="inline-flex items-center gap-1 text-sm text-secondary hover:text-primary">
                Xem tất cả <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </header>

            {loadingBudgets ? (
              <div className="space-y-4">
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </div>
            ) : errorBudgets || !Array.isArray(budgetsRes?.data?.budgets) ? (
              <DashboardLoadError label="Không tải được tiến độ ngân sách" onRetry={() => retryBudgets()} />
            ) : budgets.length === 0 ? (
              <EmptyState title="Chưa có ngân sách tháng này" description="Tạo hạn mức để theo dõi chi tiêu." className="border-b-0 pb-0 pt-5" />
            ) : (
              <div className="divide-y divide-border border-t border-border">
                {budgets.slice(0, 3).map((b) => (
                  <div key={b.id} className="space-y-2 py-3">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium text-primary">
                        {b.category?.name || 'Ngân sách tổng toàn tháng'}
                      </span>
                      <span className="tabular-nums text-secondary">{formatPercent(b.percentage ?? 0)}</span>
                    </div>
                    <ProgressBar
                      progress={b.percentage}
                      label={'Đã dùng ngân sách ' + (b.category?.name || 'tổng')}
                      color="auto"
                      threshold={b.alertThreshold ?? 80}
                      showThreshold
                    />
                    <p className="text-xs text-secondary">
                      <Money amount={b.spent} type="neutral" /> / <Money amount={b.limit} type="neutral" />
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="finance-panel p-4 sm:p-5">
            <header className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Mục tiêu tiết kiệm</h2>
              <Link to="/goals" className="inline-flex items-center gap-1 text-sm text-secondary hover:text-primary">
                Xem tất cả <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </header>

            {loadingGoals ? (
              <div className="space-y-4">
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </div>
            ) : errorGoals || !Array.isArray(savingGoalsRes?.data?.goals) ? (
              <DashboardLoadError label="Không tải được mục tiêu tiết kiệm" onRetry={() => retryGoals()} />
            ) : savingGoals.length === 0 ? (
              <EmptyState title="Chưa có mục tiêu tiết kiệm" description="Tạo mục tiêu để theo dõi khoản đang dành dụm." className="border-b-0 pb-0 pt-5" />
            ) : (
              <div className="divide-y divide-border border-t border-border">
                {savingGoals.slice(0, 2).map((g) => (
                  <div key={g.id} className="space-y-2 py-3">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="min-w-0 font-medium [overflow-wrap:anywhere]">
                        {g.title}
                      </span>
                      <span className="tabular-nums text-secondary">{formatPercent(g.progress ?? 0)}</span>
                    </div>
                    <ProgressBar progress={g.progress} label={g.title} color="primary" showThreshold={false} />
                    <p className="text-xs text-secondary">
                      <Money amount={g.currentAmount} type="neutral" /> / <Money amount={g.targetAmount} type="neutral" />
                    </p>
                    {g.projectedCompletionDate && (
                      <p className="flex flex-wrap items-center gap-1 pt-1 text-xs text-secondary">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {g.isCompleted || g.projectedCompletionDate === 'COMPLETED' ? 'Đã hoàn thành' : (
                          <>Dự kiến hoàn thành <time dateTime={g.projectedCompletionDate}>{formatDate(g.projectedCompletionDate)}</time></>
                        )}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Recent Transactions Column */}
        <section className="finance-panel min-w-0 p-4 sm:p-5 lg:col-span-6">
            <header className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Giao dịch gần đây</h2>
              <Link to="/transactions" className="inline-flex items-center gap-1 text-sm text-secondary hover:text-primary">
                Tất cả <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </header>

            {loadingRecentTxs ? (
              <div className="space-y-3 flex-1">
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
              </div>
            ) : errorRecentTxs || !Array.isArray(recentTxsRes?.data?.transactions) ? (
              <DashboardLoadError label="Không tải được giao dịch gần đây" onRetry={() => retryRecentTxs()} />
            ) : recentTransactions.length === 0 ? (
              <EmptyState title="Chưa có giao dịch" description="Thêm giao dịch đầu tiên để xem lịch sử tại đây." className="border-b-0 py-8" />
            ) : (
              <div className="divide-y divide-border border-t border-border">
                {recentTransactions.map((tx) => (
                  <div key={tx.id} className="dashboard-transaction">
                    <CategoryIcon category={tx.category} />
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-sm font-semibold [overflow-wrap:anywhere]" title={tx.note}>
                        {tx.note || tx.category?.name || 'Giao dịch'}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-secondary">
                        <time dateTime={tx.date}>{formatDate(tx.date)}</time>
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <WalletIcon icon={tx.wallet?.icon} compact />
                          <span className="[overflow-wrap:anywhere]">{tx.wallet?.name || 'Ví đã xóa'}</span>
                        </span>
                      </p>
                    </div>
                    <div className="min-w-0 text-right">
                      <Money amount={tx.amount} type={tx.type === 'INCOME' ? 'income' : 'expense'} showSign
                        className="whitespace-normal text-sm [overflow-wrap:anywhere]" />
                      <span className="mt-1 block text-xs text-secondary [overflow-wrap:anywhere]">{tx.category?.name}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
        </section>
      </div>

      {/* Quick Add Modal */}
      <TransactionFormModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        categories={categories}
        wallets={wallets}
      />
    </div>
  );
};
