import { invalidateRelated } from '@/api/invalidate';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/api/admin';
import {
  PageHeader,
  Button,
  Input,
  Textarea,
  Select,
  Skeleton,
  useToast,
  StatCard,
  ChartCard,
  ChartTooltip
} from '@/components/ui';
import { chartTheme, formatChartCount } from '@/utils/chartTheme';
import {
  Users,
  ReceiptText,
  Bot,
  UserCheck,
  Bell
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell
} from 'recharts';

export const AdminDashboardPage = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const [broadcastData, setBroadcastData] = useState({
    title: '',
    message: '',
    type: 'SYSTEM'
  });

  // 1. Fetch Thống kê Dashboard Quản trị
  const { data: statsRes, isLoading } = useQuery({
    queryKey: ['adminDashboardStats'],
    queryFn: () => adminApi.getDashboardStats()
  });

  const stats = statsRes?.data;

  // 2. Mutation Phát sóng thông báo hệ thống
  const broadcastMutation = useMutation({
    mutationFn: (data) => adminApi.broadcastNotification(data),
    onSuccess: () => {
      addToast({
        message: 'Đã gửi thông báo đến người dùng.',
        type: 'success'
      });
      setBroadcastData({ title: '', message: '', type: 'SYSTEM' });
      invalidateRelated(queryClient, 'broadcast');
    },
    onError: (err) => {
      addToast({ message: err.message || 'Lỗi khi gửi thông báo', type: 'error' });
    }
  });

  const chartData = [
    { name: 'Người dùng hoạt động', count: stats?.users?.active || 0, fill: chartTheme.colors.accent },
    { name: 'Người dùng bị khóa', count: stats?.users?.locked || 0, fill: chartTheme.colors.danger },
    { name: 'Đăng ký tuần qua', count: stats?.users?.newThisWeek || 0, fill: chartTheme.colors.warning },
    { name: 'Có giao dịch tháng qua', count: stats?.users?.transactingPast30Days || 0, fill: 'rgb(var(--color-info))' }
  ];

  return (
    <div className="space-y-8">
      <PageHeader title="Quản trị hệ thống" description="Hoạt động người dùng và thông báo." />

      {/* 2. Top Metric Cards */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Tổng người dùng"
            labelClassName="text-sm font-medium"
            value={stats?.users?.total || 0}
            valueFormatter={formatChartCount}
            valueClassName="text-2xl font-semibold text-primary"
            icon={Users}
            iconClassName="text-secondary"
            trend={(stats?.users?.newThisWeek || 0) > 0 ? 'up' : 'neutral'}
            comparison={`+${formatChartCount(stats?.users?.newThisWeek || 0)} sinh viên đăng ký tuần qua`}
            comparisonClassName="text-[11px] font-semibold"
            className="p-5"
          />
          <StatCard
            label="Người dùng Active"
            labelClassName="text-sm font-medium"
            value={stats?.users?.active || 0}
            valueFormatter={formatChartCount}
            valueClassName="text-2xl font-semibold text-primary"
            icon={UserCheck}
            iconClassName="text-secondary"
            comparison="Tài khoản đang hoạt động"
            comparisonClassName="text-[11px]"
            className="p-5"
          />
          <StatCard
            label="Tổng giao dịch"
            labelClassName="text-sm font-medium"
            value={stats?.transactions?.total || 0}
            valueFormatter={formatChartCount}
            valueClassName="text-2xl font-semibold text-primary"
            icon={ReceiptText}
            iconClassName="text-secondary"
            comparison={`${formatChartCount(stats?.users?.transactingPast30Days || 0)} user có phát sinh chi tiêu gần đây`}
            comparisonClassName="text-[11px]"
            className="p-5"
          />
          <StatCard
            label="Lượt hỏi AI Chatbot"
            labelClassName="text-sm font-medium"
            value={stats?.chatbot?.totalMessages || 0}
            valueFormatter={formatChartCount}
            valueClassName="text-2xl font-semibold text-primary"
            icon={Bot}
            iconClassName="text-secondary"
            comparison={`Qua ${formatChartCount(stats?.chatbot?.totalSessions || 0)} phiên tư vấn tài chính`}
            comparisonClassName="text-[11px]"
            className="p-5"
          />
        </div>
      )}

      {/* 3. Chart & System Announcement Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Biểu đồ phân bổ người dùng */}
        <ChartCard
          className="lg:col-span-7 flex flex-col p-4 sm:p-6"
          chartClassName="flex flex-col flex-1"
          title="Người dùng theo trạng thái"
          description="Số lượng theo từng nhóm."
        >
          {isLoading ? (
            <Skeleton className="h-64 my-auto" />
          ) : (
            <div className="h-64 w-full my-auto pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart layout="vertical" data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid {...chartTheme.grid} horizontal={false} vertical />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={chartTheme.axis.xTick}
                    tickLine={chartTheme.axis.tickLine}
                    axisLine={chartTheme.axis.axisLine}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    interval={0}
                    tick={chartTheme.axis.yTick}
                    tickLine={chartTheme.axis.tickLine}
                    axisLine={chartTheme.axis.axisLine}
                  />
                  <Tooltip cursor={{ fill: 'var(--finance-hover)' }} content={<ChartTooltip valueFormatter={formatChartCount} />} />
                  <Bar isAnimationActive={false} dataKey="count" name="Số lượng" maxBarSize={26} radius={[0, 6, 6, 0]}>
                    {chartData.map((item) => (
                      <Cell key={item.name} fill={item.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        {/* Form Phát Sóng Thông Báo Hệ Thống */}
        <section className="finance-panel lg:col-span-5 p-4 sm:p-6">
          <div>
            <header className="mb-4 border-b border-border pb-3">
              <h2 className="text-base font-semibold">Gửi thông báo</h2>
              <p className="mt-1 text-sm text-secondary">Thông báo sẽ được gửi đến toàn bộ người dùng.</p>
            </header>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                broadcastMutation.mutate(broadcastData);
              }}
              className="space-y-3.5"
            >
              <Input
                label="Tiêu đề thông báo"
                placeholder="VD: Cập nhật tính năng mới / Lịch bảo trì..."
                value={broadcastData.title}
                onChange={(e) => setBroadcastData({ ...broadcastData, title: e.target.value })}
                required
              />

              <Select
                label="Loại thông báo"
                value={broadcastData.type}
                onChange={(e) => setBroadcastData({ ...broadcastData, type: e.target.value })}
              >
                <option value="SYSTEM">Hệ thống (SYSTEM)</option>
                <option value="INFO">Thông tin (INFO)</option>
                <option value="WARNING">Cảnh báo bảo trì (WARNING)</option>
              </Select>

              <Textarea
                label="Nội dung thông báo"
                placeholder="Nhập nội dung chi tiết gửi tới toàn thể người dùng..."
                rows={3}
                value={broadcastData.message}
                onChange={(e) => setBroadcastData({ ...broadcastData, message: e.target.value })}
                required
              />

              <Button
                type="submit"
                variant="primary"
                size="sm"
                icon={Bell}
                className="w-full mt-2"
                isLoading={broadcastMutation.isPending}
              >
                Gửi thông báo
              </Button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
};
