import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { adminApi } from '@/api/admin';
import {
  PageHeader,
  Badge,
  Input,
  Select,
  Table,
  Pagination,
  Skeleton,
  EmptyState,
  Avatar
} from '@/components/ui';
import {
  ShieldAlert,
  Search,
  Copy,
  Check
} from 'lucide-react';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';

const ACTION_CONFIG = {
  USER_LOCKED: { label: 'Khóa tài khoản', variant: 'coral' },
  USER_UNLOCKED: { label: 'Mở khóa tài khoản', variant: 'lime' },
  USER_ACTIVE: { label: 'Mở khóa tài khoản', variant: 'lime' },
  USER_ROLE_CHANGED: { label: 'Thay đổi vai trò', variant: 'warning' },
  USER_DELETED: { label: 'Xóa tài khoản', variant: 'coral' },
  CHANGE_ROLE_TO_ADMIN: { label: 'Cấp quyền quản trị', variant: 'warning' },
  CHANGE_ROLE_TO_USER: { label: 'Chuyển sang người dùng', variant: 'neutral' },
  DELETE_USER: { label: 'Xóa tài khoản', variant: 'coral' },
  CREATE_DEFAULT_CATEGORY: { label: 'Tạo danh mục mẫu', variant: 'lime' },
  UPDATE_DEFAULT_CATEGORY: { label: 'Cập nhật danh mục', variant: 'neutral' },
  DELETE_DEFAULT_CATEGORY: { label: 'Xóa danh mục mẫu', variant: 'coral' },
  BROADCAST_NOTIFICATION: { label: 'Phát sóng thông báo', variant: 'tangerine' }
};

export const AdminAuditLogsPage = () => {
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  // Fetch Audit Logs
  const { data: auditRes, isLoading } = useQuery({
    queryKey: ['adminAuditLogs', page, actionFilter, searchQuery],
    queryFn: () => adminApi.listAuditLogs({ page, limit: 15,
      action: actionFilter === 'ALL' ? undefined : actionFilter,
      search: searchQuery.trim() || undefined }),
    keepPreviousData: true
  });

  const logs = auditRes?.data?.logs || [];
  const meta = auditRes?.data?.meta || { total: 0, totalPages: 1, page: 1 };

  // Filtering is performed before pagination by the backend.
  const filteredLogs = logs;

  const handleCopyTarget = (id) => {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const columns = [
    {
      header: 'Quản trị viên thực hiện',
      render: (log) => {
        const admin = log.admin;
        return (
          <div className="flex items-center gap-2.5">
            <Avatar
              fallback={admin?.fullName?.[0] || 'A'}
              size="sm"
              className="bg-tangerine text-white"
            />
            <div>
              <p className="font-bold text-xs text-primary line-clamp-1">
                {admin?.fullName || 'Admin hệ thống'}
              </p>
              <p className="text-[11px] text-secondary line-clamp-1">{admin?.email || 'N/A'}</p>
            </div>
          </div>
        );
      }
    },
    {
      header: 'Hành động',
      render: (log) => {
        const config = ACTION_CONFIG[log.action] || {
          label: log.action,
          variant: 'neutral'
        };
        return (
          <Badge variant={config.variant} size="sm" className="font-semibold">
            {config.label}
          </Badge>
        );
      }
    },
    {
      header: 'Mã đối tượng tác động (Target ID)',
      render: (log) => (
        <div className="flex items-center gap-1.5 font-mono text-xs text-secondary">
          <span className="bg-sand/30 dark:bg-white/5 px-2 py-1 rounded-8 line-clamp-1 max-w-[200px]">
            {log.targetId || 'N/A'}
          </span>
          {log.targetId && (
            <button
              onClick={() => handleCopyTarget(log.targetId)}
              title="Sao chép ID"
              aria-label="Sao chép mã đối tượng"
              className="rounded-md p-1 transition-colors duration-150 hover:text-primary"
            >
              {copiedId === log.targetId ? (
                <Check className="w-3.5 h-3.5 text-lime" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      )
    },
    {
      header: 'Thời điểm',
      render: (log) => (
        <span className="text-xs text-secondary whitespace-nowrap">
          {log.createdAt ? format(new Date(log.createdAt), 'dd/MM/yyyy HH:mm:ss', { locale: vi }) : 'N/A'}
        </span>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Nhật ký quản trị" description="Các thao tác quản trị gần đây." />

      {/* Filter and Search Bar */}
      <section className="border-y border-border py-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="w-full sm:w-80">
            <Input
              placeholder="Tìm theo tên Admin, email, Target ID..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              icon={Search}
            />
          </div>

          <div className="flex min-w-0 items-center gap-2 w-full sm:w-auto">
            <label htmlFor="audit-action-filter" className="text-sm text-secondary whitespace-nowrap">Hành động</label>
            <Select
              id="audit-action-filter"
              value={actionFilter}
              onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
              containerClassName="min-w-0 flex-1 sm:w-56"
              options={[
                { label: 'Tất cả hành động', value: 'ALL' },
                { label: 'Khóa tài khoản', value: 'USER_LOCKED' },
                { label: 'Mở khóa tài khoản', value: 'USER_ACTIVE' },
                { label: 'Cấp quyền quản trị', value: 'CHANGE_ROLE_TO_ADMIN' },
                { label: 'Chuyển sang người dùng', value: 'CHANGE_ROLE_TO_USER' },
                { label: 'Xóa tài khoản', value: 'DELETE_USER' },
                { label: 'Tạo danh mục hệ thống', value: 'CREATE_DEFAULT_CATEGORY' },
                { label: 'Cập nhật danh mục', value: 'UPDATE_DEFAULT_CATEGORY' },
                { label: 'Xóa danh mục', value: 'DELETE_DEFAULT_CATEGORY' },
                { label: 'Phát sóng thông báo', value: 'BROADCAST_NOTIFICATION' }
              ]}
              className="min-w-0 w-full"
            />
          </div>
        </div>
      </section>

      {/* Audit Log Table */}
      <section className="overflow-hidden border-y border-border">
        <div className="flex items-center justify-between border-b border-border py-3">
          <h2 className="text-sm font-medium text-primary">Sự kiện ({meta.total})</h2>
          <span className="text-xs text-secondary">Mới nhất trước</span>
        </div>

        {isLoading ? (
          <div className="divide-y divide-border">
            {[1, 2, 3, 4, 5].map((n) => <Skeleton key={n} className="h-12" />)}
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="py-8">
            <EmptyState
              icon={ShieldAlert}
              title="Không tìm thấy nhật ký kiểm tra"
              description="Chưa có hành động quản trị viên nào được thực hiện hoặc không khớp với bộ lọc."
            />
          </div>
        ) : (
          <div>
            <Table columns={columns} data={filteredLogs} />

            {/* Pagination */}
            {meta.totalPages > 1 && (
              <div className="border-t border-border py-4 flex justify-center">
                <Pagination
                  currentPage={page}
                  totalPages={meta.totalPages}
                  onPageChange={(p) => setPage(p)}
                />
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
