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
  ChartCard,
  ChartTooltip
} from '@/components/ui';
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

export const DashboardPage = () => {
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);

  // 1. Fetch dữ liệu tài chính
  const { data: summaryRes, isLoading: loadingSummary, refetch: retrySummary } = useQuery({
    queryKey: ['reportSummary'],
    queryFn: () => reportApi.getSummary()
  });

  const { data: categorySpendingRes, isLoading: loadingCategory } = useQuery({
    queryKey: ['categorySpending'],
    queryFn: () => reportApi.getSpendingByCategory()
  });

  const { data: trendsRes, isLoading: loadingTrends } = useQuery({
    queryKey: ['trends'],
    queryFn: () => reportApi.getTrends({ months: 6 })
  });

  const { data: budgetsRes, isLoading: loadingBudgets } = useQuery({
    queryKey: ['budgets'],
    queryFn: () => budgetApi.list()
  });

  const { data: savingGoalsRes, isLoading: loadingGoals } = useQuery({
    queryKey: ['savingGoals'],
    queryFn: () => savingGoalApi.list()
  });

  const { data: recentTxsRes, isLoading: loadingRecentTxs } = useQuery({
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
  const rawCategories = categorySpendingRes?.data?.categories || [];
  const categoryData = rawCategories.map((cat, index) => ({
    ...cat,
    colorInfo: getCategoryColorInfo(cat, index)
  }));
  const trendsData = trendsRes?.data?.trends || [];
  const budgets = budgetsRes?.data?.budgets || [];
  const savingGoals = savingGoalsRes?.data?.goals || [];
  const recentTransactions = recentTxsRes?.data?.transactions || [];

  const categories = categoriesRes?.data?.categories || [];
  const wallets = walletsRes?.data?.wallets || [];

  const month = summary?.currentMonth;
  const comparison = summary?.momComparison;
  const metrics = [
    { label: 'Thu nhập', amount: month?.income, type: 'income',
      detail: comparison?.lastMonthIncome ? formatPercent(comparison.incomeGrowthPercentage) + ' so với tháng trước' : null },
    { label: 'Chi tiêu', amount: month?.expense, type: 'expense',
      detail: comparison?.lastMonthExpense ? formatPercent(comparison.expenseGrowthPercentage) + ' so với tháng trước' : null },
    { label: 'Tiết kiệm ròng', amount: month?.netSavings, type: 'neutral',
      detail: month?.income ? formatPercent(month.savingsRate) + ' thu nhập' : null }
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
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
      ) : !month ? (
        <Button variant="outline" onClick={() => retrySummary()}>Thử tải lại số dư</Button>
      ) : (
        <section aria-label="Số dư và dòng tiền" className="grid overflow-hidden rounded-card border border-border bg-surface lg:grid-cols-[minmax(17rem,1fr)_2fr]">
          <div className="flex flex-col justify-center bg-primary px-5 py-4 text-white sm:p-6">
            <div className="flex items-center justify-between gap-2 text-sm text-mint">
              <span>Số dư khả dụng</span>
              <Link className="inline-flex items-center gap-1.5 rounded hover:underline" to="/wallets">
                <Wallet size={15} />{wallets.length} ví<ChevronRight size={14} />
              </Link>
            </div>
            <Money amount={summary.totalBalance} className="mt-2 whitespace-normal text-[clamp(1.5rem,2.5vw,2rem)] tracking-tight text-white [overflow-wrap:anywhere]" />
          </div>
          <div className="min-w-0 px-5 py-4 sm:p-6">
            <h2 className="mb-3 text-sm font-semibold">Tháng {month.month}/{month.year}</h2>
            <dl className="grid gap-2 sm:grid-cols-3 sm:gap-4">
              {metrics.map((metric) => (
                <div key={metric.label} className="grid min-w-0 grid-cols-[1fr_auto] items-center gap-x-2 sm:block">
                  <dt className="text-sm text-secondary">{metric.label}</dt>
                  <dd>
                    <Money amount={metric.amount} type={metric.type} showSign={metric.type !== 'neutral'}
                      className="whitespace-normal text-base sm:text-lg [overflow-wrap:anywhere]" />
                  </dd>
                  {metric.detail && <dd className="col-span-2 text-right text-xs text-secondary sm:text-left">{metric.detail}</dd>}
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}

      {/* 3. Charts Row: Donut Chart & Trends Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Donut Chart: Cơ cấu chi tiêu theo danh mục */}
        <ChartCard
          className="lg:col-span-5 flex flex-col p-4 sm:p-5"
          chartClassName="flex flex-col flex-1"
          title="Chi tiêu theo danh mục"
          actions={<Link to="/reports" className="text-sm text-secondary hover:underline">Báo cáo</Link>}
        >
          {loadingCategory ? (
            <Skeleton className="h-64 my-auto" />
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
              <div className="h-60 sm:h-64 w-full flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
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
                        <strong className="text-primary text-xs sm:text-sm font-bold shrink-0">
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
          className="order-first flex flex-col p-4 sm:p-5 lg:col-span-7"
          chartClassName="flex flex-col flex-1"
          title="Thu và chi 6 tháng gần đây"
        >
          {loadingTrends ? (
            <Skeleton className="h-64 my-auto" />
          ) : trendsData.length === 0 ? (
            <EmptyState title="Chưa đủ dữ liệu biểu đồ" className="my-auto py-8" />
          ) : (
            <div className="my-auto h-52 w-full sm:h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendsData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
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
                    tickFormatter={formatCompactVND}
                    tickLine={chartTheme.axis.tickLine}
                    axisLine={chartTheme.axis.axisLine}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    wrapperStyle={chartTheme.legend.wrapperStyle}
                  />
                  <Bar dataKey="income" name="Thu nhập" fill={chartTheme.colors.primary} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expense" name="Chi tiêu" fill={chartTheme.colors.expense} radius={[6, 6, 0, 0]} />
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
          <section>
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
            ) : budgets.length === 0 ? (
              <EmptyState title="Chưa có ngân sách tháng này" description="Tạo hạn mức để theo dõi chi tiêu." className="py-6" />
            ) : (
              <div className="divide-y divide-border border-y border-border">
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

          <section>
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
            ) : savingGoals.length === 0 ? (
              <EmptyState title="Chưa có mục tiêu tiết kiệm" description="Tạo mục tiêu để theo dõi khoản đang dành dụm." className="py-6" />
            ) : (
              <div className="divide-y divide-border border-y border-border">
                {savingGoals.slice(0, 2).map((g) => (
                  <div key={g.id} className="space-y-2 py-3">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium text-primary truncate max-w-[200px]">
                        {g.title}
                      </span>
                      <span className="tabular-nums text-secondary">{formatPercent(g.progress ?? 0)}</span>
                    </div>
                    <ProgressBar progress={g.progress} color="primary" showThreshold={false} />
                    <p className="text-xs text-secondary">
                      <Money amount={g.currentAmount} type="neutral" /> / <Money amount={g.targetAmount} type="neutral" />
                    </p>
                    {g.projectedCompletionDate && (
                      <p className="text-xs text-secondary flex items-center gap-1 pt-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Dự kiến hoàn thành {g.projectedCompletionDate}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Recent Transactions Column */}
        <section className="min-w-0 lg:col-span-6">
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
            ) : recentTransactions.length === 0 ? (
              <EmptyState title="Chưa có giao dịch" description="Thêm giao dịch đầu tiên để xem lịch sử tại đây." className="my-auto py-8" />
            ) : (
              <div className="divide-y divide-border border-y border-border">
                {recentTransactions.map((tx) => {
                  const color = getCategoryColorInfo(tx.category);
                  return (
                    <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div className="overflow-hidden">
                          <p className="text-sm font-medium text-primary truncate">
                            {tx.note || tx.category?.name || 'Giao dịch'}
                          </p>
                          <p className="flex items-center gap-1.5 text-xs text-secondary">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${color.className}`}
                              style={color.hasCustomColor ? { backgroundColor: color.color } : undefined}
                              aria-hidden="true"
                            />
                            {formatDate(tx.date)} • {tx.wallet?.name || 'Ví đã xóa'}
                          </p>
                        </div>
                      </div>

                      <div className="max-w-[53%] shrink-0 text-right">
                        <Money
                          amount={Number(tx.amount)}
                          type={tx.type === 'INCOME' ? 'income' : 'expense'}
                          showSign
                          className="whitespace-normal text-sm [overflow-wrap:anywhere]"
                        />
                        <span className="block truncate text-xs text-secondary">{tx.category?.name}</span>
                      </div>
                    </div>
                  );
                })}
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
