import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationApi } from '@/api/chatNotificationUser';
import { formatDate } from '../../../../shared/formatters.js';
import { Bell, CheckCheck, Info, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { NotificationTransactionLinks } from './NotificationTransactionLinks';

export const NotificationBellDropdown = () => {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  // 1. Fetch số lượng chưa đọc
  const { data: countRes } = useQuery({
    queryKey: ['notificationsUnreadCount'],
    queryFn: () => notificationApi.getUnreadCount(),
    refetchInterval: 15000 // tự động refresh mỗi 15s
  });

  // 2. Fetch danh sách 5 thông báo mới nhất khi mở dropdown
  const { data: notifsRes, isLoading } = useQuery({
    queryKey: ['notifications', { limit: 5 }],
    queryFn: () => notificationApi.list({ limit: 5, page: 1 }),
    enabled: isOpen
  });

  const unreadCount = countRes?.data?.unreadCount || 0;
  const notifications = notifsRes?.data?.notifications || [];

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAllMutation = useMutation({
    mutationFn: () => notificationApi.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notificationsUnreadCount'] });
    }
  });

  const markOneMutation = useMutation({
    mutationFn: (id) => notificationApi.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notificationsUnreadCount'] });
    }
  });

  return (
    <div className="relative inline-block" ref={dropdownRef} onKeyDown={(event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        dropdownRef.current.querySelector('button')?.focus();
      }
    }}>
      {/* Nút Bell */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative rounded-md border border-border bg-surface p-2 text-secondary transition-colors duration-150 hover:text-primary"
        aria-label="Thông báo"
        aria-expanded={isOpen}
        title="Xem thông báo"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Box */}
      {isOpen && (
        <div className="fixed inset-x-3 top-14 z-50 mt-2 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-card border border-border bg-surface p-3 shadow-modal sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:w-96">
          <div className="flex items-center justify-between border-b border-border px-2 pb-2">
            <span className="text-sm font-medium text-primary">
              Thông báo ({unreadCount} chưa đọc)
            </span>
            {unreadCount > 0 && (
              <button
                onClick={() => markAllMutation.mutate()}
                className="flex items-center gap-1 text-xs text-secondary transition-colors duration-150 hover:text-primary"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Đọc tất cả
              </button>
            )}
          </div>

          <div className="max-h-80 divide-y divide-border overflow-y-auto py-1">
            {isLoading ? (
              <div className="py-4 text-center text-xs text-secondary">Đang tải...</div>
            ) : notifications.length === 0 ? (
              <div className="py-6 text-center text-xs text-secondary">Không có thông báo nào</div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => !n.isRead && markOneMutation.mutate(n.id)}
                  className={`flex cursor-pointer items-start gap-2.5 py-3 transition-colors duration-150 ${
                    !n.isRead ? 'border-l-2 border-primary pl-2 font-medium' : 'pl-2 hover:bg-sand/20 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {n.type === 'BUDGET_ALERT' ? (
                      <AlertTriangle className="h-4 w-4 text-warning" />
                    ) : (
                      <Info className="h-4 w-4 text-secondary" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-primary leading-snug">{n.title}</p>
                    <p className="text-[11px] text-secondary line-clamp-2 mt-0.5 font-normal">{n.message}</p>
                    <NotificationTransactionLinks links={n.transactionLinks} weekly={n.type === 'WEEKLY_DIGEST'}
                      onNavigate={() => setIsOpen(false)} />
                    <span className="mt-1 block text-xs text-secondary">
                      {formatDate(n.createdAt)}
                    </span>
                  </div>

                  {!n.isRead && (
                    <span className="w-2 h-2 rounded-full bg-tangerine shrink-0 mt-1.5" />
                  )}
                </div>
              ))
            )}
          </div>

          <div className="border-t border-border px-2 pt-2 text-center">
            <Link
              to="/notifications"
              onClick={() => setIsOpen(false)}
              className="block py-1 text-xs font-medium text-secondary transition-colors duration-150 hover:text-primary"
            >
              Xem tất cả thông báo →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};
