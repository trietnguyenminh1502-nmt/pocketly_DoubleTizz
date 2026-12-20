import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FloatingChatWidget } from '@/components/chat/FloatingChatWidget';
import { ChatInterface } from '@/components/chat/ChatInterface';
import { ToastProvider } from '@/components/ui';
import { chatApi } from '@/api/chatNotificationUser';

vi.mock('@/api/chatNotificationUser', () => ({
  chatApi: {
    listSessions: vi.fn(),
    getMessages: vi.fn(),
    createSession: vi.fn(),
    sendMessage: vi.fn(),
    clearSession: vi.fn()
  }
}));

const timestamp = '2026-11-19T09:15:00.000Z';
const session = { id: 'first', title: 'Mua sách', updatedAt: timestamp, _count: { messages: 1 } };
const message = { id: 'question', role: 'user', content: 'Chi tiêu tháng này?', createdAt: timestamp };

const renderChat = async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ToastProvider><ChatInterface /></ToastProvider>
    </QueryClientProvider>
  );
  await screen.findByText(message.content);
  return screen.getByRole('textbox', { name: 'Tin nhắn của bạn' });
};

describe('Trợ lý tài chính', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    chatApi.listSessions.mockResolvedValue({ data: { sessions: [session] } });
    chatApi.getMessages.mockImplementation(async (id) => ({ data: { messages: id === session.id ? [message] : [] } }));
  });

  it('opens quick chat on demand and preserves drafts when collapsed with Escape', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <ToastProvider><FloatingChatWidget /></ToastProvider>
      </QueryClientProvider>
    );
    expect(chatApi.listSessions).not.toHaveBeenCalled();
    const toggle = screen.getByRole('button', { name: 'Mở chat nhanh' });
    fireEvent.click(toggle);
    await screen.findByText(message.content);
    const input = screen.getByRole('textbox', { name: 'Tin nhắn của bạn' });
    fireEvent.change(input, { target: { value: 'Bản nháp' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(toggle).toHaveFocus();
    fireEvent.click(toggle);
    expect(screen.getByRole('textbox')).toHaveValue('Bản nháp');
    fireEvent.click(screen.getByRole('button', { name: 'Đóng chat' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(chatApi.sendMessage).not.toHaveBeenCalled();
  });

  it('focuses the existing composer on the full chat page', async () => {
    const input = await renderChat();
    fireEvent.click(screen.getByRole('button', { name: 'Về tin nhắn mới nhất và nhập tin nhắn' }));
    expect(input).toHaveFocus();
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
  });

  it('keeps drafts separate and waits for a first message before creating a session', async () => {
    const input = await renderChat();
    fireEvent.change(input, { target: { value: 'Bản nháp' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Trò chuyện mới' })[0]);
    expect(input).toHaveValue('');
    expect(chatApi.createSession).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Mua sách/ }));
    expect(input).toHaveValue('Bản nháp');
  });

  it('preserves the message after an error and ignores Shift+Enter', async () => {
    chatApi.sendMessage.mockRejectedValue(new Error('Chưa kết nối'));
    const input = await renderChat();
    fireEvent.change(input, { target: { value: 'Số dư hôm nay?' } });
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    expect(chatApi.sendMessage).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    await screen.findByText('Chưa kết nối');
    expect(chatApi.sendMessage).toHaveBeenCalledWith(session.id, 'Số dư hôm nay?');
    expect(input).toHaveValue('Số dư hôm nay?');
  });

  it('allows cancelling before clearing a conversation', async () => {
    await renderChat();
    const clear = screen.getByRole('button', { name: 'Xóa nội dung trò chuyện' });
    fireEvent.click(clear);
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Hủy bỏ' }));
    expect(chatApi.clearSession).not.toHaveBeenCalled();
    fireEvent.click(clear);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa tin nhắn' }));
    await waitFor(() => expect(chatApi.clearSession).toHaveBeenCalledWith(session.id));
  });
});
