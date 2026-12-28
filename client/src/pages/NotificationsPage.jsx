import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationApi } from '@/api/chatNotificationUser';
import { NotificationTransactionLinks } from '@/components/notifications/NotificationTransactionLinks';
import { formatDateTime } from '../../../shared/formatters.js';
import {
  PageHeader,
  Button,
  Badge,
  Pagination,
  Skeleton,
  EmptyState,
  useToast,
  IconButton
} from '@/components/ui';
import {
  CheckCheck,
  AlertTriangle,
  Info,
  Check
} from 'lucide-react';

export const NotificationsPage = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [page, setPage] = useState(1);
  const weeklyDigest = useQuery({ queryKey: ['weeklyDigestPreference'], queryFn: notificationApi.getWeeklyDigest });
  const digestEnabled = weeklyDigest.data?.data?.enabled ?? false;
  const setDigest = useMutation({
    mutationFn: notificationApi.setWeeklyDigest,
    onSuccess: response => {
      queryClient.setQueryData(['weeklyDigestPreference'], response);
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notificationsUnreadCount'] });
    },
    onError: error => addToast({ message: error.message || 'Chưa lưu được cài đặt bản tin.', type: 'error' })
  });

  const { data: res, isLoading } = useQuery({
    queryKey: ['notifications', { page, limit: 15 }],
    queryFn: () => notificationApi.list({ page, limit: 15 })
  });

  const notifications = res?.data?.notifications || [];
  const meta = res?.data?.meta || { total: 0, totalPages: 1, unreadCount: 0 };

  const markAllMutation = useMutation({
    mutationFn: () => notificationApi.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notificationsUnreadCount'] });
      addToast({ message: 'Đã đánh dấu tất cả là đã đọc.', type: 'success' });
    }
  });

  const markOneMutation = useMutation({
    mutationFn: (id) => notificationApi.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notificationsUnreadCount'] });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => notificationApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notificationsUnreadCount'] });
      addToast({ message: 'Đã xóa thông báo.', type: 'info' });
    }
  });

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeader
        title="Thông báo"
        actions={meta.unreadCount > 0 && (
          <Button
            variant="secondary"
            size="sm"
            icon={CheckCheck}
            onClick={() => markAllMutation.mutate()}
            isLoading={markAllMutation.isPending}
          >
            Đánh dấu đã đọc
          </Button>
        )}
      />

      <section className="finance-panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="text-sm font-semibold text-primary">Tổng kết thu chi hằng tuần</h2>
          <p className="mt-1 text-xs text-secondary">Nhận tổng kết tuần trước khi mở Pocketly, kèm liên kết xem giao dịch.</p>
          {weeklyDigest.isError && <p role="alert" className="mt-1 text-xs text-danger">Chưa tải được cài đặt bản tin.</p>}
        </div>
        {weeklyDigest.isError
          ? <Button type="button" size="sm" variant="outline" onClick={() => weeklyDigest.refetch()}>Tải lại cài đặt</Button>
          : <Button type="button" size="sm" role="switch" aria-label="Tổng kết thu chi hằng tuần"
              aria-checked={digestEnabled} variant="outline" disabled={weeklyDigest.isPending}
              isLoading={setDigest.isPending} onClick={() => setDigest.mutate(!digestEnabled)}>
              {digestEnabled ? 'Đang bật' : 'Đang tắt'}
            </Button>}
      </section>

      {/* 2. Notifications List Card */}
      <section className="finance-panel overflow-hidden px-4 sm:px-5">
        {isLoading ? (
          <div className="p-6 space-y-4">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        ) : notifications.length === 0 ? (
          <EmptyState
            title="Hộp thư thông báo trống"
            description="Thông báo mới sẽ xuất hiện tại đây."
            className="py-16"
          />
        ) : (
          <div>
            <div className="divide-y divide-border">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start justify-between gap-4 py-4 transition-colors duration-150 ${
                    !n.isRead ? 'border-l-2 border-primary pl-3' : 'pl-4'
                  }`}
                >
                  <div className="flex flex-1 items-start gap-3">
                    <div className={`mt-0.5 shrink-0 ${n.type === 'BUDGET_ALERT' ? 'text-warning' : 'text-secondary'}`}>
                      {n.type === 'BUDGET_ALERT' ? (
                        <AlertTriangle className="w-5 h-5" />
                      ) : (
                        <Info className="w-5 h-5" />
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-primary">
                          {n.title}
                        </h4>
                        {!n.isRead && (
                          <Badge variant="neutral">Mới</Badge>
                        )}
                        {!n.userId && (
                          <Badge variant="neutral">Hệ thống</Badge>
                        )}
                      </div>

                      <p className="whitespace-pre-line text-xs text-secondary leading-relaxed">{n.message}</p>
                      <NotificationTransactionLinks links={n.transactionLinks} weekly={n.type === 'WEEKLY_DIGEST'} />
                      <span className="block pt-1 text-xs text-secondary">
                        {formatDateTime(n.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!n.isRead && (
                      <IconButton
                        variant="edit"
                        icon={Check}
                        aria-label={`Đánh dấu đã đọc: ${n.title}`}
                        onClick={() => markOneMutation.mutate(n.id)}
                      />
                    )}
                    <IconButton
                      variant="delete"
                      aria-label={`Xóa thông báo: ${n.title}`}
                      onClick={() => deleteMutation.mutate(n.id)}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-border">
              <Pagination
                currentPage={page}
                totalPages={meta.totalPages}
                onPageChange={setPage}
              />
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
