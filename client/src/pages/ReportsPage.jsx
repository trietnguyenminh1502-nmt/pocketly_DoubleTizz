import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FinanceMetrics } from '@/components/finance/FinanceMetrics';
import { reportApi } from '@/api/finance';
import {
  PageHeader,
  Button,
  Money,
  Select,
  Skeleton,
  EmptyState,
  useToast,
  ProgressBar,
  ChartCard,
  ChartTooltip,
  SegmentedControl
} from '@/components/ui';
import { formatCompactVND, formatPercent } from '../../../shared/formatters.js';
import { chartTheme, getCategoryColorInfo } from '@/utils/chartTheme';
import { FileSpreadsheet } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';

export const ReportsPage = () => {
  const { addToast } = useToast();
  const [now] = useState(() => new Date());

  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [fromMonth, setFromMonth] = useState(Math.max(1, now.getMonth() - 4));
  const [toMonth, setToMonth] = useState(now.getMonth() + 1);

  // 1. Fetch dữ liệu Thống kê Báo cáo
  const { data: summaryRes, isLoading: loadingSummary, isError: summaryError, refetch: retrySummary } = useQuery({
    queryKey: ['reportSummary'],
    queryFn: () => reportApi.getSummary()
  });

  useQuery({
    queryKey: ['categorySpending', { year: selectedYear, fromMonth, toMonth }],
    queryFn: () => reportApi.getSpendingByCategory({ year: selectedYear, fromMonth, toMonth })
  });

  const { data: trendsRes, isLoading: loadingTrends, isError: trendsError, refetch: retryTrends } = useQuery({
    queryKey: ['trends', { year: selectedYear, fromMonth, toMonth }],
    queryFn: () => reportApi.getTrends({ year: selectedYear, fromMonth, toMonth })
  });

  const { data: topCategoriesRes, isLoading: loadingTop, isError: topError, refetch: retryTop } = useQuery({
    queryKey: ['topCategories', { year: selectedYear, fromMonth, toMonth }],
    queryFn: () => reportApi.getTopCategories({ limit: 5, year: selectedYear, fromMonth, toMonth })
  });

  const summary = summaryRes?.data;
  const trendsData = trendsRes?.data?.trends || [];
  const current = summary?.currentMonth;
  const previous = summary?.momComparison;
  const period = fromMonth === toMonth
    ? `Tháng ${fromMonth}/${selectedYear}`
    : `Tháng ${fromMonth}–${toMonth}/${selectedYear}`;
  const totalIncome = trendsData.reduce((total, trend) => total + Number(trend.income), 0);
  const totalExpense = trendsData.reduce((total, trend) => total + Number(trend.expense), 0);
  const rawTop = topCategoriesRes?.data?.topCategories || [];
  const topCategories = rawTop.map((cat, index) => ({
    ...cat,
    colorInfo: getCategoryColorInfo(cat, index)
  }));

  // Export Báo cáo Excel theo khoảng thời gian đã lọc
  const handleExportReportExcel = async () => {
    try {
      addToast({
        message: `Đang khởi tạo tệp báo cáo tài chính T${fromMonth}-T${toMonth}/${selectedYear}...`,
        type: 'info'
      });
      const res = await reportApi.exportReportExcel({
        year: selectedYear,
        fromMonth,
        toMonth
      });

      const blob = new Blob([res], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pocketly-report-T${fromMonth}-T${toMonth}-${selectedYear}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      addToast({ message: 'Đã xuất báo cáo Excel.', type: 'success' });
    } catch {
      addToast({ message: 'Không thể xuất tệp báo cáo', type: 'error' });
    }
  };

  const setQuarter = (start, end) => {
    setFromMonth(start);
    setToMonth(end);
  };

  const periodOptions = [
    { id: '1-3', label: 'Quý 1', start: 1, end: 3 },
    { id: '4-6', label: 'Quý 2', start: 4, end: 6 },
    { id: '7-9', label: 'Quý 3', start: 7, end: 9 },
    { id: '10-12', label: 'Quý 4', start: 10, end: 12 },
    { id: '1-12', label: 'Cả năm', start: 1, end: 12 }
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Báo cáo"
        className="flex-row items-center justify-between"
        actions={
          <Button title={`Xuất Excel · ${period}`} variant="secondary" size="sm" icon={FileSpreadsheet} onClick={handleExportReportExcel}>
            Xuất Excel
          </Button>
        }
      />

      {loadingSummary ? (
        <Skeleton className="h-40" />
      ) : summaryError || !current ? (
        <EmptyState title="Không tải được tổng quan tháng" actionLabel="Thử lại"
          onAction={() => retrySummary()} className="finance-panel" />
      ) : (
        <section aria-labelledby="report-month" className="finance-panel report-summary">
          <h2 id="report-month" className="px-4 pt-4 text-base sm:px-5">Tổng quan tháng {current.month}/{current.year}</h2>
          <FinanceMetrics label="Thu chi tháng hiện tại" items={[
            { name: 'Thu nhập', value: current.income, type: 'income', showSign: true,
              detail: <>Tháng trước <Money amount={previous?.lastMonthIncome} className="font-medium text-secondary" /></> },
            { name: 'Chi tiêu', value: current.expense, type: 'expense', showSign: true,
              detail: <>Tháng trước <Money amount={previous?.lastMonthExpense} className="font-medium text-secondary" /></> },
            { name: 'Tiết kiệm ròng', value: current.netSavings, showSign: true,
              type: current.netSavings >= 0 ? 'income' : 'expense', detail: 'Thu nhập trừ chi tiêu' },
            { name: 'Tỷ lệ tiết kiệm', value: current.savingsRate ?? 0, formatter: formatPercent,
              detail: <>Mục tiêu gợi ý <span className="tabular-nums">≥ 20%</span></> }
          ]} />
        </section>
      )}

      <section aria-label="Kỳ báo cáo" className="report-period">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="period-fields">
            <Select
              aria-label="Năm báo cáo" label="Năm"
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
              className="py-1.5 text-xs font-bold"
            >
              {[2024, 2025, 2026, 2027].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Từ tháng" label="Từ"
              value={fromMonth}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                setFromMonth(val);
                if (val > toMonth) setToMonth(val);
              }}
              className="py-1.5 text-xs"
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  Tháng {i + 1}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Đến tháng" label="Đến"
              value={toMonth}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                setToMonth(val);
                if (val < fromMonth) setFromMonth(val);
              }}
              className="py-1.5 text-xs"
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  Tháng {i + 1}
                </option>
              ))}
            </Select>
          </div>

          {/* Chọn nhanh theo Quý (3 tháng) và Cả năm */}
          <SegmentedControl
            variant="filter"
            activeTab={periodOptions.find((option) => option.start === fromMonth && option.end === toMonth)?.id}
            onChange={(id) => {
              const period = periodOptions.find((option) => option.id === id);
              if (period) setQuarter(period.start, period.end);
            }}
            tabs={periodOptions}
            className="period-options max-w-full overflow-x-auto"
          />
        </div>
      </section>

      <div className="report-grid">
        <ChartCard
          className="report-chart flex flex-col p-4 sm:p-5"
          chartClassName="flex flex-1 flex-col"
          title="Thu nhập và chi tiêu"
          description={period}
        >
          {loadingTrends ? (
            <Skeleton className="h-72 my-auto" />
          ) : trendsError ? (
            <EmptyState title="Không tải được biểu đồ" actionLabel="Thử lại" onAction={() => retryTrends()} className="my-auto border-0" />
          ) : totalIncome === 0 && totalExpense === 0 ? (
            <EmptyState title="Chưa có thu chi trong kỳ này" className="my-auto border-0" />
          ) : (
            <>
              <div className="trend-totals">
                <div>
                  <span>Tổng thu</span>
                  <Money amount={totalIncome} />
                </div>
                <div>
                  <span>Tổng chi</span>
                  <Money amount={totalExpense} />
                </div>
              </div>
              <table className="sr-only">
                <caption>Thu chi theo tháng</caption>
                <thead><tr><th>Tháng</th><th>Thu nhập</th><th>Chi tiêu</th></tr></thead>
                <tbody>
                  {trendsData.map((trend) => (
                    <tr key={trend.label}>
                      <th scope="row">{trend.label}</th>
                      <td><Money amount={trend.income} /></td>
                      <td><Money amount={trend.expense} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="h-64 w-full flex-auto">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trendsData} margin={{ top: 16, right: 4, left: 0, bottom: 0 }} barGap={3}>
                    <CartesianGrid {...chartTheme.grid} />
                    <XAxis
                      dataKey="label"
                      tickFormatter={(label) => String(label).split('/')[0]}
                      minTickGap={6}
                      tick={chartTheme.axis.xTick}
                      tickLine={chartTheme.axis.tickLine}
                      axisLine={chartTheme.axis.axisLine}
                    />
                    <YAxis
                      tick={chartTheme.axis.yTick}
                      width={48}
                      tickFormatter={(amount) => amount >= 1_000_000 ? formatCompactVND(amount)
                        : amount >= 1000 ? `${amount / 1000}k` : amount}
                      tickLine={chartTheme.axis.tickLine}
                      axisLine={chartTheme.axis.axisLine}
                    />
                    <Tooltip cursor={{ fill: 'var(--finance-hover)' }} content={<ChartTooltip />} />
                    <Bar isAnimationActive={false} dataKey="income" name="Thu nhập" maxBarSize={36} fill={chartTheme.colors.primary} radius={[5, 5, 0, 0]} />
                    <Bar isAnimationActive={false} dataKey="expense" name="Chi tiêu" maxBarSize={36} fill={chartTheme.colors.expense} radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </ChartCard>

        <ChartCard
          className="report-ranking flex flex-col p-4 sm:p-5"
          chartClassName="flex flex-col flex-1"
          title="5 danh mục chi nhiều nhất"
          description={period}
        >
          {loadingTop ? (
            <div className="space-y-3 my-auto">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : topError ? (
            <EmptyState title="Không tải được danh mục" actionLabel="Thử lại" onAction={() => retryTop()} className="my-auto border-0" />
          ) : topCategories.length === 0 ? (
            <EmptyState title="Chưa có khoản chi trong kỳ này" className="my-auto border-0 py-8" />
          ) : (
            <ol className="grid flex-1 content-start gap-4">
              {topCategories.map((category) => (
                <li key={category.categoryId}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
                    <span className="font-medium [overflow-wrap:anywhere]">{category.name}</span>
                    <Money amount={category.amount} className="ml-auto" />
                  </div>
                  <div className="mt-1 flex items-center gap-3">
                    <ProgressBar
                      progress={category.percentage}
                      showThreshold={false}
                      barStyle={{ backgroundColor: category.colorInfo.color }}
                      label={`Tỷ trọng chi tiêu ${category.name}`}
                    />
                    <span className="min-w-[6ch] text-right text-xs tabular-nums text-secondary">
                      {formatPercent(category.percentage ?? 0)}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </ChartCard>
      </div>
    </div>
  );
};
