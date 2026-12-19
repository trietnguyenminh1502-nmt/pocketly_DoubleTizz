import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supportApi } from '@/api/support';
import { PageHeader, StatCard, Button, Input, Select, Modal, Textarea, useToast, Pagination, Badge, IconButton } from '@/components/ui';
import {
  MessageSquare,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Trash2,
  Eye,
  Mail,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { formatDateTime } from '../../../../shared/formatters.js';
import { formatChartCount } from '@/utils/chartTheme';

const TOPIC_LABELS = {
  general: 'Hỏi đáp chung',
  account: 'Sự cố tài khoản',
  transaction: 'Giao dịch & Ví tiền',
  ai: 'Trợ lý AI',
  feedback: 'Góp ý cải tiến',
  other: 'Khác'
};

const TOPIC_COLORS = {
  general: 'text-secondary',
  account: 'text-danger',
  transaction: 'text-primary',
  ai: 'text-secondary',
  feedback: 'text-success',
  other: 'text-secondary'
};

const STATUS_LABELS = {
  PENDING: { label: 'Chờ xử lý', color: 'text-warning' },
  IN_PROGRESS: { label: 'Đang xử lý', color: 'text-secondary' },
  RESOLVED: { label: 'Đã giải quyết', color: 'text-success' }
};

export const AdminSupportPage = () => {
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  // Filters State
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [topic, setTopic] = useState('ALL');
  const [page, setPage] = useState(1);

  // Selected Ticket for Modal
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [editNotes, setEditNotes] = useState('');
  const [editStatus, setEditStatus] = useState('PENDING');

  // Query: Danh sách support tickets
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['admin-support-tickets', { search, status, topic, page }],
    queryFn: () => supportApi.listTickets({ search, status, topic, page, limit: 10 }),
    keepPreviousData: true
  });

  const tickets = data?.data?.tickets || data?.tickets || [];
  const pagination = data?.data?.pagination || data?.pagination || { page: 1, totalPages: 1, total: 0 };
  const stats = data?.data?.stats || data?.stats || { total: 0, pending: 0, in_progress: 0, resolved: 0 };

  // Mutation: Cập nhật trạng thái / ghi chú
  const updateMutation = useMutation({
    mutationFn: ({ id, status, notes }) => supportApi.updateTicket(id, { status, notes }),
    onSuccess: (res) => {
      addToast({ message: 'Đã cập nhật yêu cầu hỗ trợ.', type: 'success' });
      queryClient.invalidateQueries({ queryKey: ['admin-support-tickets'] });
      if (selectedTicket) {
        setSelectedTicket(res?.data?.ticket || res?.ticket || null);
      }
    },
    onError: (err) => {
      addToast({ message: err.message || 'Lỗi khi cập nhật yêu cầu', type: 'error' });
    }
  });

  // Mutation: Xóa ticket
  const deleteMutation = useMutation({
    mutationFn: (id) => supportApi.deleteTicket(id),
    onSuccess: () => {
      addToast({ message: 'Đã xóa yêu cầu hỗ trợ.', type: 'info' });
      queryClient.invalidateQueries({ queryKey: ['admin-support-tickets'] });
      if (selectedTicket) setSelectedTicket(null);
    },
    onError: (err) => {
      addToast({ message: err.message || 'Lỗi khi xóa yêu cầu', type: 'error' });
    }
  });

  const handleOpenDetail = (ticket) => {
    setSelectedTicket(ticket);
    setEditNotes(ticket.notes || '');
    setEditStatus(ticket.status);
  };

  const handleSaveModal = () => {
    if (!selectedTicket) return;
    updateMutation.mutate({
      id: selectedTicket.id,
      status: editStatus,
      notes: editNotes
    });
  };

  const handleDelete = (id) => {
    if (window.confirm('Bạn có chắc chắn muốn xóa yêu cầu hỗ trợ này không?')) {
      deleteMutation.mutate(id);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Yêu cầu hỗ trợ"
        description="Theo dõi và phản hồi yêu cầu từ người dùng."
        actions={
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={() => refetch()} disabled={isFetching}>
            Làm mới
          </Button>
        }
      />

      {/* 2. Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Tổng yêu cầu" value={stats.total} valueFormatter={formatChartCount} icon={MessageSquare} />
        <StatCard label="Chờ xử lý" value={stats.pending} valueFormatter={formatChartCount} icon={Clock} />
        <StatCard label="Đang xử lý" value={stats.in_progress} valueFormatter={formatChartCount} icon={AlertCircle} />
        <StatCard label="Đã giải quyết" value={stats.resolved} valueFormatter={formatChartCount} icon={CheckCircle2} />
      </div>

      {/* 3. Filter Bar */}
      <section className="flex flex-col gap-3 border-y border-border py-4 md:flex-row md:items-center">
        <div className="w-full md:flex-1 relative">
          <Input
            placeholder="Tìm theo họ tên, email hoặc từ khóa nội dung..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            icon={Search}
          />
        </div>

        <div className="w-full md:w-48">
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Tất cả trạng thái' },
              { value: 'PENDING', label: 'Chờ xử lý' },
              { value: 'IN_PROGRESS', label: 'Đang xử lý' },
              { value: 'RESOLVED', label: 'Đã giải quyết' }
            ]}
          />
        </div>

        <div className="w-full md:w-52">
          <Select
            value={topic}
            onChange={(e) => {
              setTopic(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Tất cả chủ đề' },
              { value: 'general', label: 'Hỏi đáp chung' },
              { value: 'account', label: 'Sự cố tài khoản' },
              { value: 'transaction', label: 'Giao dịch & Ví tiền' },
              { value: 'ai', label: 'Trợ lý AI' },
              { value: 'feedback', label: 'Góp ý cải tiến' },
              { value: 'other', label: 'Khác' }
            ]}
          />
        </div>
      </section>

      {/* 4. Tickets Table */}
      <section className="overflow-hidden border-y border-border">
        {isLoading ? (
          <div role="status" className="p-12 text-center text-secondary text-sm">
            Đang tải danh sách yêu cầu hỗ trợ...
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <MessageSquare className="w-10 h-10 text-secondary mx-auto opacity-40" />
            <h3 className="text-base font-bold text-primary">Không có yêu cầu hỗ trợ nào</h3>
            <p className="text-xs text-secondary">
              {search || status !== 'ALL' || topic !== 'ALL'
                ? 'Không tìm thấy kết quả phù hợp với bộ lọc hiện tại.'
                : 'Chưa có sinh viên nào gửi yêu cầu hỗ trợ.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs font-medium text-secondary">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Người gửi</th>
                  <th className="py-3.5 px-4 font-semibold">Chủ đề</th>
                  <th className="py-3.5 px-4 font-semibold">Nội dung</th>
                  <th className="py-3.5 px-4 font-semibold">Thời gian</th>
                  <th className="py-3.5 px-4 font-semibold">Trạng thái</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tickets.map((t) => {
                  const statusInfo = STATUS_LABELS[t.status] || STATUS_LABELS.PENDING;
                  const topicLabel = TOPIC_LABELS[t.topic] || t.topic;
                  const topicColor = TOPIC_COLORS[t.topic] || TOPIC_COLORS.other;

                  return (
                    <tr
                      key={t.id}
                      className="group cursor-pointer transition-colors duration-150 hover:bg-sand/20 dark:hover:bg-white/5"
                      onClick={() => handleOpenDetail(t)}
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-primary">{t.fullName}</div>
                        <div className="text-xs text-secondary">{t.email}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <Badge className={topicColor}>
                          {topicLabel}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="text-xs text-primary line-clamp-2">
                          {t.message}
                        </p>
                        {t.notes && (
                          <span className="text-[10px] text-brand dark:text-lime font-mono block mt-0.5">
                            Ghi chú: {t.notes}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-secondary whitespace-nowrap">
                        {formatDateTime(t.createdAt)}
                      </td>

                      <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={t.status}
                          onChange={(e) => updateMutation.mutate({ id: t.id, status: e.target.value })}
                          className={cn(
                            'text-xs font-medium px-2.5 py-1 rounded-control border border-border outline-none cursor-pointer bg-surface',
                            statusInfo.color
                          )}
                        >
                          <option value="PENDING">Chờ xử lý</option>
                          <option value="IN_PROGRESS">Đang xử lý</option>
                          <option value="RESOLVED">Đã giải quyết</option>
                        </select>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <IconButton
                            variant="edit"
                            icon={Eye}
                            aria-label={`Xem yêu cầu của ${t.fullName}`}
                            onClick={() => handleOpenDetail(t)}
                          />

                          <IconButton
                            variant="delete"
                            aria-label={`Xóa yêu cầu của ${t.fullName}`}
                            onClick={() => handleDelete(t.id)}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="p-4 border-t border-border flex justify-between items-center">
            <span className="text-xs text-secondary">
              Hiển thị {tickets.length} trên tổng số {pagination.total} yêu cầu
            </span>
            <Pagination
              currentPage={pagination.page}
              totalPages={pagination.totalPages}
              onPageChange={(p) => setPage(p)}
            />
          </div>
        )}
      </section>

      {/* 5. Modal Xem Chi Tiết & Xử Lý */}
      {selectedTicket && (
        <Modal
          isOpen={!!selectedTicket}
          onClose={() => setSelectedTicket(null)}
          title="Chi tiết yêu cầu hỗ trợ"
        >
          <div className="space-y-5">
            {/* Người gửi & Thông tin cơ bản */}
            <div className="space-y-2.5 border-b border-border pb-4">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-bold text-primary text-base">{selectedTicket.fullName}</h3>
                  <a
                    href={`mailto:${selectedTicket.email}?subject=[Pocketly Support] Phản hồi yêu cầu của bạn`}
                    className="text-xs font-semibold text-brand dark:text-lime hover:underline flex items-center gap-1 mt-0.5"
                  >
                    <Mail className="w-3.5 h-3.5" /> {selectedTicket.email} <ExternalLink className="w-3 h-3 ml-0.5" />
                  </a>
                </div>

                <Badge className={TOPIC_COLORS[selectedTicket.topic]}>
                  {TOPIC_LABELS[selectedTicket.topic] || selectedTicket.topic}
                </Badge>
              </div>

              <div className="text-xs text-secondary">
                Thời gian gửi: {formatDateTime(selectedTicket.createdAt)}
              </div>
            </div>

            {/* Nội dung tin nhắn người dùng */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-secondary block">
                Nội dung yêu cầu
              </label>
              <div className="border-y border-border py-3 text-sm text-primary whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto font-sans">
                {selectedTicket.message}
              </div>
            </div>

            {/* Thao tác xử lý */}
            <div className="space-y-3 pt-2 border-t border-border">
              <Select
                label="Trạng thái giải quyết"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
                options={[
                  { value: 'PENDING', label: 'Chờ xử lý' },
                  { value: 'IN_PROGRESS', label: 'Đang xử lý' },
                  { value: 'RESOLVED', label: 'Đã giải quyết' }
                ]}
              />

              <Textarea
                label="Ghi chú nội bộ"
                placeholder="Ghi lại nội dung đã xử lý hoặc phản hồi đã gửi."
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
              />
            </div>

            {/* Modal Actions */}
            <div className="flex justify-between items-center pt-2">
              <Button
                variant="danger"
                size="sm"
                icon={Trash2}
                onClick={() => handleDelete(selectedTicket.id)}
              >
                Xóa vé
              </Button>

              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => setSelectedTicket(null)}>
                  Đóng
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={updateMutation.isPending}
                  onClick={handleSaveModal}
                >
                  Lưu cập nhật
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
