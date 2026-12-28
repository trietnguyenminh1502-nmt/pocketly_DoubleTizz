import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { chatApi, notificationApi } from '@/api/chatNotificationUser';
import { ToastProvider } from '@/components/ui';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { ChatPage } from '@/pages/ChatPage';

vi.mock('@/api/chatNotificationUser', () => ({
  notificationApi: {
    list: vi.fn(), getWeeklyDigest: vi.fn(), setWeeklyDigest: vi.fn(),
    markAsRead: vi.fn(), markAllAsRead: vi.fn(), delete: vi.fn()
  },
  chatApi: { listSessions: vi.fn(), createSession: vi.fn(), sendMessage: vi.fn() }
}));

describe('Tổng kết thu chi hằng tuần', () => {
  it('enables weekly delivery and exposes filtered links in the notification inbox', async () => {
    let enabled = false;
    chatApi.listSessions.mockResolvedValue({ data: { sessions: [] } });
    const filters = { type: 'EXPENSE', categoryId: 'food', startDate: '2026-11-09', endDate: '2026-11-15' };
    notificationApi.getWeeklyDigest.mockResolvedValue({ data: { enabled: false } });
    notificationApi.setWeeklyDigest.mockImplementation(async value => {
      enabled = value;
      return { data: { enabled } };
    });
    notificationApi.list.mockImplementation(async () => ({ data: { notifications: enabled ? [{
      id: 'weekly', userId: 'owner', title: 'Tổng kết thu chi', type: 'WEEKLY_DIGEST',
      message: 'Thu 120.000 ₫ · Chi 55.000 ₫', isRead: false, createdAt: '2026-11-16T00:10:00Z',
      transactionLinks: [{ label: 'Ăn uống', filters }]
    }] : [], meta: { unreadCount: Number(enabled), totalPages: 1 } } }));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <Routes>
              <Route path="/" element={<NotificationsPage />} />
              <Route path="/chat" element={<ChatPage />} />
            </Routes>
          </ToastProvider>
        </QueryClientProvider>
      </MemoryRouter>
    );
    const toggle = screen.getByRole('switch', { name: 'Tổng kết thu chi hằng tuần' });
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(toggle);
    expect(await screen.findByRole('link', { name: 'Xem giao dịch' })).toHaveAttribute(
      'href', '/transactions?' + new URLSearchParams(filters)
    );
    expect(notificationApi.setWeeklyDigest).toHaveBeenCalledTimes(1);
    expect(notificationApi.setWeeklyDigest.mock.calls[0][0]).toBe(true);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('link', { name: 'Hỏi trợ lý' }));
    expect(await screen.findByRole('textbox', { name: 'Tin nhắn của bạn' }))
      .toHaveValue('Tổng kết thu chi tuần từ 09/11/2026 đến 15/11/2026 giúp mình.');
    expect(chatApi.createSession).not.toHaveBeenCalled();
    expect(chatApi.sendMessage).not.toHaveBeenCalled();
  });
});
