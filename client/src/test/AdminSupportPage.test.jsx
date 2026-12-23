import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { supportApi } from '@/api/support';
import { ToastProvider } from '@/components/ui/Toast';
import { AdminSupportPage } from '@/pages/admin/AdminSupportPage';

vi.mock('@/api/support', () => ({
  supportApi: { listTickets: vi.fn(), updateTicket: vi.fn() }
}));

const ticket = {
  id: 'ticket-1', fullName: 'Nguyễn An', email: 'an@example.com',
  topic: 'general', message: 'Cần hỗ trợ cập nhật giao dịch.',
  status: 'PENDING', notes: '', createdAt: '2026-12-20T09:00:00Z'
};
const otherTicket = { ...ticket, id: 'ticket-2', fullName: 'Trần Bình' };

const renderPage = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider><AdminSupportPage /></ToastProvider>
    </QueryClientProvider>
  );
};

const openTicket = async (name = ticket.fullName) => {
  fireEvent.click(await screen.findByRole('button', { name: `Xem yêu cầu của ${name}` }));
  return within(screen.getByRole('dialog', { name: 'Chi tiết yêu cầu hỗ trợ' }));
};

beforeEach(() => {
  vi.resetAllMocks();
  supportApi.listTickets.mockResolvedValue({ data: { tickets: [ticket, otherTicket] } });
});

afterEach(cleanup);

describe('Admin support ticket updates', () => {
  it('closes the detail dialog after saving and refreshes the ticket list', async () => {
    let finishSave;
    supportApi.updateTicket.mockImplementation(() => new Promise((resolve) => { finishSave = resolve; }));
    renderPage();
    const dialog = await openTicket();
    fireEvent.change(dialog.getByLabelText('Trạng thái giải quyết'), { target: { value: 'RESOLVED' } });
    fireEvent.change(dialog.getByLabelText('Ghi chú nội bộ'), { target: { value: 'Đã hỗ trợ.' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Lưu cập nhật' }));
    await waitFor(() => expect(supportApi.updateTicket).toHaveBeenCalledWith(ticket.id, {
      status: 'RESOLVED', notes: 'Đã hỗ trợ.'
    }));
    expect(dialog.getByRole('button', { name: 'Lưu cập nhật' })).toBeDisabled();
    const updated = { ...ticket, status: 'RESOLVED', notes: 'Đã hỗ trợ.' };
    supportApi.listTickets.mockResolvedValue({ data: { tickets: [updated, otherTicket] } });
    await act(async () => finishSave({ data: { ticket: updated } }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('Ghi chú: Đã hỗ trợ.')).toBeVisible();
    expect(screen.getByText('Đã cập nhật yêu cầu hỗ trợ.')).toBeVisible();
    expect(document.body.style.overflow).not.toBe('hidden');
    expect(supportApi.listTickets.mock.calls.length).toBeGreaterThan(1);
  });

  it('keeps the dialog and edited values when saving fails', async () => {
    supportApi.updateTicket.mockRejectedValue(new Error('Không thể kết nối máy chủ.'));
    renderPage();
    const dialog = await openTicket();
    fireEvent.change(dialog.getByLabelText('Ghi chú nội bộ'), { target: { value: 'Ghi chú chưa lưu' } });
    fireEvent.change(dialog.getByLabelText('Trạng thái giải quyết'), { target: { value: 'IN_PROGRESS' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Lưu cập nhật' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Không thể kết nối máy chủ.');
    expect(dialog.getByLabelText('Ghi chú nội bộ')).toHaveValue('Ghi chú chưa lưu');
    expect(dialog.getByLabelText('Trạng thái giải quyết')).toHaveValue('IN_PROGRESS');
    expect(dialog.getByRole('button', { name: 'Lưu cập nhật' })).toBeEnabled();
  });

  it('keeps another ticket open when an earlier save finishes', async () => {
    let finishSave;
    supportApi.updateTicket.mockImplementation(() => new Promise((resolve) => { finishSave = resolve; }));
    renderPage();
    const dialog = await openTicket();
    fireEvent.click(dialog.getByRole('button', { name: 'Lưu cập nhật' }));
    await waitFor(() => expect(supportApi.updateTicket).toHaveBeenCalled());
    fireEvent.click(dialog.getByRole('button', { name: 'Đóng', exact: true }));
    const nextDialog = await openTicket(otherTicket.fullName);
    fireEvent.change(nextDialog.getByLabelText('Ghi chú nội bộ'), { target: { value: 'Đang kiểm tra' } });
    await act(async () => finishSave({ data: { ticket } }));
    await waitFor(() => expect(nextDialog.getByRole('button', { name: 'Lưu cập nhật' })).toBeEnabled());
    expect(nextDialog.getByRole('heading', { name: otherTicket.fullName })).toBeVisible();
    expect(nextDialog.getByLabelText('Ghi chú nội bộ')).toHaveValue('Đang kiểm tra');
  });
});
