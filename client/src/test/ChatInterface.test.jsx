import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { FloatingChatWidget } from '@/components/chat/FloatingChatWidget';
import { ChatInterface } from '@/components/chat/ChatInterface';
import { TransactionsPage } from '@/pages/TransactionsPage';
import { ToastProvider } from '@/components/ui';
import { chatApi } from '@/api/chatNotificationUser';
import { transactionApi, categoryApi, walletApi } from '@/api/finance';

vi.mock('@/api/finance', () => ({
  transactionApi: { list: vi.fn(), create: vi.fn() },
  categoryApi: { list: vi.fn() },
  walletApi: { list: vi.fn() }
}));

vi.mock('@/api/chatNotificationUser', () => ({
  chatApi: {
    listSessions: vi.fn(),
    getMessages: vi.fn(),
    createSession: vi.fn(),
    sendMessage: vi.fn(),
    suggest: vi.fn(),
    clearSession: vi.fn()
  }
}));

const timestamp = '2026-11-19T09:15:00.000Z';
const session = { id: 'first', title: 'Mua sách', updatedAt: timestamp, _count: { messages: 1 } };
const message = { id: 'question', role: 'user', content: 'Chi tiêu tháng này?', createdAt: timestamp };
const reply = (content) => ({ id: 'reply', role: 'assistant', content, createdAt: timestamp });
const comparison = 'So sánh tổng chi tháng này với tháng trước.';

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
    chatApi.suggest.mockResolvedValue({ data: { suggestion: null } });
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

  it('opens a prefilled draft and creates a transaction only after form confirmation', async () => {
    const draft = { type: 'EXPENSE', amount: 55000, walletId: 'cash', categoryId: 'food', date: '2026-11-19', note: 'Trưa nay ăn phở' };
    const answer = { ...reply('Mình đã soạn bản nháp.'), transactionDraft: draft, draftSavedAt: null };
    chatApi.getMessages.mockResolvedValue({ data: { messages: [message, answer] } });
    walletApi.list.mockResolvedValue({ data: { wallets: [{ id: 'cash', name: 'Tiền mặt', balance: 100000 }] } });
    categoryApi.list.mockResolvedValue({ data: { categories: [{ id: 'food', name: 'Ăn uống', type: 'EXPENSE' }] } });
    transactionApi.create.mockImplementation(async () => {
      chatApi.getMessages.mockResolvedValue({ data: { messages: [message, { ...answer, draftSavedAt: timestamp }] } });
      return { data: { transaction: { id: 'saved' } } };
    });
    await renderChat();
    fireEvent.click(await screen.findByRole('button', { name: 'Kiểm tra bản nháp' }));
    const amount = await screen.findByRole('spinbutton', { name: /Số tiền/ });
    expect(amount).toHaveValue(55000);
    expect(screen.getByLabelText(/Ví thanh toán/)).toHaveValue('cash');
    expect(screen.getByLabelText(/Danh mục/)).toHaveValue('food');
    expect(screen.getByLabelText(/Ngày giao dịch/)).toHaveValue('2026-11-19');
    expect(transactionApi.create).not.toHaveBeenCalled();
    fireEvent.change(amount, { target: { value: '50000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo giao dịch' }));
    await waitFor(() => expect(transactionApi.create).toHaveBeenCalledExactlyOnceWith({
      ...draft, amount: 50000, chatDraftId: answer.id
    }));
    expect(await screen.findByText('Đã lưu giao dịch')).toBeInTheDocument();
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

  it('lets the user rephrase a keyword suggestion or open its draft without sending or saving', async () => {
    const draft = {
      type: 'EXPENSE', amount: 50000, walletId: 'cash', categoryId: 'transport', date: '2026-11-19', note: '',
      confirmationPrompt: 'Thêm giao dịch chi tiêu 50000 VND bằng ví Tiền mặt, danh mục Di chuyển.'
    };
    const answer = { ...reply('Có phải bạn muốn tạo giao dịch chi tiêu 50.000 ₫ không?'), transactionDraft: draft };
    chatApi.getMessages.mockResolvedValue({ data: { messages: [message, answer] } });
    walletApi.list.mockResolvedValue({ data: { wallets: [{ id: 'cash', name: 'Tiền mặt', balance: 100000 }] } });
    categoryApi.list.mockResolvedValue({ data: { categories: [{ id: 'transport', name: 'Di chuyển', type: 'EXPENSE' }] } });

    const input = await renderChat();
    fireEvent.click(screen.getByRole('button', { name: 'Sửa câu gợi ý' }));
    expect(input).toHaveValue(draft.confirmationPrompt);
    expect(input).toHaveFocus();
    expect(chatApi.sendMessage).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Đúng, mở bản nháp' }));
    expect(await screen.findByRole('spinbutton', { name: /Số tiền/ })).toHaveValue(50000);
    expect(screen.getByLabelText(/Ví thanh toán/)).toHaveValue('cash');
    expect(screen.getByLabelText(/Danh mục/)).toHaveValue('transport');
    expect(transactionApi.create).not.toHaveBeenCalled();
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

  it('previews a contextual follow-up and inserts it with Tab without sending', async () => {
    chatApi.getMessages.mockResolvedValue({ data: { messages: [message, reply('Bạn đã chi tiêu trong tháng này.')] } });
    const input = await renderChat();
    expect(screen.getByText(comparison, { exact: false })).toBeVisible();
    expect(fireEvent.keyDown(input, { key: 'Tab', shiftKey: true })).toBe(true);
    expect(input).toHaveValue('');
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false);
    expect(input).toHaveValue(comparison);
    expect(input).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Gửi tin nhắn' })).toBeEnabled();
    expect(chatApi.sendMessage).not.toHaveBeenCalled();
  });

  it('uses the right arrow to insert a budget follow-up and leaves an existing draft alone', async () => {
    const budgetQuestion = { ...message, content: 'Ngân sách tháng này của mình thế nào?' };
    const suggestion = 'Mỗi ngày mình chi bao nhiêu để không vượt ngân sách?';
    chatApi.getMessages.mockResolvedValue({ data: { messages: [budgetQuestion, reply('Ngân sách của bạn vẫn trong hạn mức.')] } });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><ToastProvider><ChatInterface /></ToastProvider></QueryClientProvider>);
    await screen.findByText(budgetQuestion.content);
    const input = screen.getByRole('textbox', { name: 'Tin nhắn của bạn' });

    fireEvent.change(input, { target: { value: 'Bản nháp khác' } });
    expect(screen.queryByRole('button', { name: 'Chèn câu gợi ý' })).not.toBeInTheDocument();
    expect(fireEvent.keyDown(input, { key: 'ArrowRight' })).toBe(true);
    expect(input).toHaveValue('Bản nháp khác');

    fireEvent.change(input, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Chèn câu gợi ý' }));
    expect(input).toHaveValue(suggestion);
    expect(input).toHaveFocus();
    expect(chatApi.sendMessage).not.toHaveBeenCalled();
  });

  it('shows the new reply before its suggestion arrives and never overwrites a draft', async () => {
    const input = await renderChat();
    const userMessage = { ...message, id: 'new-question', content: 'Tổng chi tháng này của mình?' };
    const assistantMessage = reply('Mình tìm thấy một khoản chi trong tháng này.');
    const suggestion = 'Chi tiết khoản đó của mình?';
    let completeSuggestion;
    chatApi.suggest.mockImplementation(() => new Promise(resolve => { completeSuggestion = resolve; }));
    chatApi.sendMessage.mockImplementation(async () => {
      chatApi.getMessages.mockResolvedValue({ data: { messages: [message, userMessage, assistantMessage] } });
      return { data: { userMessage, assistantMessage } };
    });

    fireEvent.change(input, { target: { value: userMessage.content } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(await screen.findByText(assistantMessage.content)).toBeVisible();
    await waitFor(() => expect(chatApi.suggest).toHaveBeenCalledWith(session.id, assistantMessage.id, expect.any(AbortSignal)));
    expect(screen.getByText(comparison, { exact: false })).toBeVisible();

    fireEvent.change(input, { target: { value: 'Mình đang gõ' } });
    expect(screen.queryByRole('button', { name: 'Chèn câu gợi ý' })).not.toBeInTheDocument();
    completeSuggestion({ data: { suggestion } });
    expect(input).toHaveValue('Mình đang gõ');
    fireEvent.change(input, { target: { value: '' } });
    expect(await screen.findByText(suggestion, { exact: false })).toBeVisible();
    fireEvent.keyDown(input, { key: 'Tab' });
    expect(input).toHaveValue(suggestion);
    expect(chatApi.sendMessage).toHaveBeenCalledTimes(1);
  });

  it.each([
    { linkName: 'Xem giao dịch', compare: false },
    { linkName: 'Xem giao dịch · Ăn uống', compare: true }
  ])('opens the real transaction page from $linkName and closes the floating panel', async ({ linkName, compare }) => {
    const wallet = { id: 'cash', name: 'Tiền mặt' };
    const category = { id: 'food', name: 'Ăn uống', type: 'EXPENSE', icon: 'Tag' };
    const filters = { walletId: wallet.id, startDate: '2026-10-01', endDate: '2026-10-31', type: 'EXPENSE' };
    const expected = { ...filters, ...(compare && { categoryId: category.id }) };
    const tx = { id: 'tx', type: 'EXPENSE', note: 'Cà phê đúng bộ lọc', amount: 40000, date: '2026-10-12', wallet, category };
    const oldTx = { ...tx, id: 'old', type: 'INCOME', note: 'Khoản thu trước khi đổi bộ lọc' };
    transactionApi.list.mockImplementation(async applied => ({
      data: {
        transactions: applied.page === 7 ? [oldTx] : [tx],
        meta: { page: applied.page, total: 1, totalPages: applied.page === 7 ? 7 : 1 }
      }
    }));
    walletApi.list.mockResolvedValue({ data: { wallets: [wallet] } });
    categoryApi.list.mockResolvedValue({ data: { categories: [category] } });
    const transactionLinks = compare ? [
      { label: 'Tháng 10/2026', filters },
      { label: 'Tháng 9/2026', filters: { ...filters, startDate: '2026-09-01', endDate: '2026-09-30' } },
      { label: category.name, filters: expected },
      { label: 'Đi lại', filters: { ...filters, categoryId: 'travel' } }
    ] : [{ filters }];
    chatApi.getMessages.mockResolvedValue({ data: { messages: [
      message, reply('Lịch sử cũ chưa có liên kết.'),
      { ...reply('Đã tìm thấy một khoản chi.'), id: 'new-reply', transactionLinks }
    ] } });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <MemoryRouter initialEntries={['/transactions?page=7&type=INCOME']}>
        <QueryClientProvider client={client}>
          <ToastProvider>
            <Routes><Route path="/transactions" element={<TransactionsPage />} /></Routes>
            <FloatingChatWidget />
          </ToastProvider>
        </QueryClientProvider>
      </MemoryRouter>
    );
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Chọn ' + oldTx.note }));
    expect(screen.getByText(/Đã chọn/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Mở chat nhanh' }));
    const link = await screen.findByRole('link', { name: linkName });
    if (compare) expect(screen.getByRole('link', { name: 'Xem giao dịch · Đi lại' })).toBeVisible();
    fireEvent.click(link);
    await waitFor(() => expect(transactionApi.list).toHaveBeenLastCalledWith(expect.objectContaining({ ...expected, page: 1 })));
    expect(await screen.findByText(tx.note)).toBeVisible();
    expect(screen.queryByText(/Đã chọn/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mở chat nhanh' })).toHaveAttribute('aria-expanded', 'false');
    for (const label of ['Chi tiêu', 'Tiền mặt', 'Từ 01/10/2026', 'Đến 31/10/2026', ...(compare ? [category.name] : [])]) {
      expect(screen.getByRole('button', { name: 'Bỏ lọc ' + label })).toBeVisible();
    }
  });

  it('handles ArrowRight only after a reply in the current conversation', async () => {
    chatApi.getMessages.mockImplementation(async () => ({ data: { messages: [message, reply('Đây là chi tiêu của bạn.')] } }));
    const input = await renderChat();
    expect(fireEvent.keyDown(input, { key: 'ArrowRight' })).toBe(false);
    expect(input).toHaveValue(comparison);

    fireEvent.click(screen.getAllByRole('button', { name: 'Trò chuyện mới' })[0]);
    expect(input).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Chèn câu gợi ý' })).not.toBeInTheDocument();
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(true);
    expect(chatApi.createSession).not.toHaveBeenCalled();
  });

  it('shows five spending questions and sends only the selected question on a separate Enter', async () => {
    chatApi.sendMessage.mockResolvedValue({});
    const input = await renderChat();
    fireEvent.change(input, { target: { value: '/chi' } });
    const list = screen.getByRole('listbox', { name: 'Câu hỏi nhanh về chi tiêu' });
    const options = within(list).getAllByRole('option');
    expect(options).toHaveLength(5);
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: 'Gửi tin nhắn' })).toBeDisabled();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(options[1]).toHaveAttribute('aria-selected', 'true');
    expect(input).toHaveAttribute('aria-activedescendant', options[1].id);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input).toHaveValue('Khoản chi lớn nhất tháng này là khoản nào?');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(chatApi.sendMessage).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'Enter', repeat: true });
    expect(chatApi.sendMessage).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(chatApi.sendMessage).toHaveBeenCalledWith(session.id, 'Khoản chi lớn nhất tháng này là khoản nào?'));
  });

  it('discovers finance shortcuts with slash and inserts questions with the pointer', async () => {
    const input = await renderChat();
    fireEvent.change(input, { target: { value: '/' } });
    const commands = screen.getByRole('listbox', { name: 'Lệnh hỏi nhanh' });
    expect(within(commands).getAllByRole('option')).toHaveLength(8);
    fireEvent.click(within(commands).getByRole('option', { name: '/ngansach Ngân sách' }));
    expect(input).toHaveValue('/ngansach');
    expect(within(screen.getByRole('listbox', { name: 'Câu hỏi nhanh về ngân sách' })).getAllByRole('option')).toHaveLength(5);

    fireEvent.change(input, { target: { value: '/số dư' } });
    const wallets = screen.getByRole('listbox', { name: 'Câu hỏi nhanh về ví tiền và số dư' });
    fireEvent.click(within(wallets).getByRole('option', { name: 'Cho mình xem số dư hiện tại của tất cả ví.' }));
    expect(input).toHaveValue('Cho mình xem số dư hiện tại của tất cả ví.');
    expect(input).toHaveFocus();
    expect(chatApi.sendMessage).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: 'Mình muốn hỏi về /chi' } });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gửi tin nhắn' })).toBeEnabled();
  });

  it('dismisses the shortcut menu before Escape collapses quick chat', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><ToastProvider><FloatingChatWidget /></ToastProvider></QueryClientProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Mở chat nhanh' }));
    await screen.findByText(message.content);
    const input = screen.getByRole('textbox', { name: 'Tin nhắn của bạn' });
    fireEvent.change(input, { target: { value: '/thu' } });
    expect(screen.getByRole('listbox', { name: 'Câu hỏi nhanh về thu nhập' })).toBeVisible();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Chat nhanh' })).toBeVisible();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(chatApi.sendMessage).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getByRole('listbox', { name: 'Câu hỏi nhanh về thu nhập' })).toBeVisible();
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
