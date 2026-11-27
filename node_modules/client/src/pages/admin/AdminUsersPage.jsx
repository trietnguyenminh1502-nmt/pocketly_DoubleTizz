import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/api/admin';
import {
  PageHeader,
  Input,
  Select,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Pagination,
  Badge,
  Avatar,
  Money,
  ConfirmDialog,
  Skeleton,
  EmptyState,
  useToast,
  IconButton
} from '@/components/ui';
import { formatDate } from '../../../../shared/formatters.js';
import {
  Search,
  Lock,
  Unlock,
  Shield,
  Eye,
  X,
} from 'lucide-react';

export const AdminUsersPage = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const [filters, setFilters] = useState({
    search: '',
    role: '',
    status: '',
    page: 1,
    limit: 10
  });

  const [selectedUser, setSelectedUser] = useState(null);
  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);

  // Dialog states
  const [confirmAction, setConfirmAction] = useState(null); // { type, user }

  // 1. Fetch danh sách người dùng
  const { data: usersRes, isLoading } = useQuery({
    queryKey: ['adminUsers', filters],
    queryFn: () => adminApi.listUsers(filters)
  });

  const users = usersRes?.data?.users || [];
  const meta = usersRes?.data?.meta || { total: 0, totalPages: 1 };

  // 2. Fetch chi tiết người dùng khi mở Drawer
  const { data: userDetailRes, isLoading: loadingDetail } = useQuery({
    queryKey: ['adminUserDetail', selectedUser?.id],
    queryFn: () => adminApi.getUserDetail(selectedUser.id),
    enabled: !!selectedUser && detailDrawerOpen
  });

  const userDetail = userDetailRes?.data?.user;

  // Mutation Khóa / Mở Khóa User
  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => adminApi.updateUserStatus(id, status),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      queryClient.invalidateQueries({ queryKey: ['adminDashboardStats'] });
      addToast({
        message: `Đã ${res.data.user.status === 'LOCKED' ? 'khóa' : 'mở khóa'} tài khoản.`,
        type: 'success'
      });
      setConfirmAction(null);
    },
    onError: (err) => {
      addToast({       message: err.message || 'Không thể cập nhật trạng thái tài khoản.', type: 'error' });
    }
  });

  // Mutation Đổi Role (USER / ADMIN)
  const roleMutation = useMutation({
    mutationFn: ({ id, role }) => adminApi.updateUserRole(id, role),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      addToast({
        message: `Đã đổi vai trò thành ${res.data.user.role}.`,
        type: 'success'
      });
      setConfirmAction(null);
    },
    onError: (err) => {
      addToast({ message: err.message || 'Không thể đổi vai trò người dùng.', type: 'error' });
    }
  });

  // Mutation Xóa User
  const deleteMutation = useMutation({
    mutationFn: (id) => adminApi.deleteUser(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      queryClient.invalidateQueries({ queryKey: ['adminDashboardStats'] });
      addToast({ message: 'Đã xóa người dùng khỏi hệ thống.', type: 'success' });
      setConfirmAction(null);
      if (detailDrawerOpen) setDetailDrawerOpen(false);
    },
    onError: (err) => {
      addToast({ message: err.message || 'Không thể xóa người dùng này', type: 'error' });
    }
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Người dùng"
        description="Tìm tài khoản, cập nhật vai trò hoặc trạng thái."
      />

      {/* 2. Filter & Search Bar */}
      <section className="border-y border-border py-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            placeholder="Tìm theo tên hoặc email..."
            icon={Search}
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
          />

          <Select
            value={filters.role}
            onChange={(e) => setFilters({ ...filters, role: e.target.value, page: 1 })}
          >
            <option value="">Tất cả vai trò</option>
            <option value="USER">Sinh viên (USER)</option>
            <option value="ADMIN">Quản trị viên (ADMIN)</option>
          </Select>

          <Select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Hoạt động (ACTIVE)</option>
            <option value="LOCKED">Bị khóa (LOCKED)</option>
          </Select>
        </div>
      </section>

      {/* 3. Users Table */}
      <section className="overflow-hidden border-y border-border">
        {isLoading ? (
          <div className="p-6 space-y-3">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        ) : users.length === 0 ? (
          <EmptyState title="Không tìm thấy người dùng nào" className="py-16" />
        ) : (
          <div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Người dùng</TableHead>
                  <TableHead>Vai trò</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Ngày đăng ký</TableHead>
                  <TableHead className="text-center">Số giao dịch</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar
                          src={u.avatarUrl ? `http://localhost:5000${u.avatarUrl}` : null}
                          fallback={u.fullName?.charAt(0) || 'U'}
                          size="sm"
                        />
                        <div>
                          <p className="text-xs font-bold text-primary">{u.fullName}</p>
                          <p className="text-[11px] text-secondary">{u.email}</p>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <Badge variant={u.role === 'ADMIN' ? 'tangerine' : 'primary'}>
                        {u.role}
                      </Badge>
                    </TableCell>

                    <TableCell>
                      <Badge variant={u.status === 'ACTIVE' ? 'lime' : 'coral'}>
                        {u.status === 'ACTIVE' ? 'Hoạt động' : 'Đã khóa'}
                      </Badge>
                    </TableCell>

                    <TableCell className="text-xs text-secondary">
                      {formatDate(u.createdAt)}
                    </TableCell>

                    <TableCell className="text-center font-bold text-xs">
                      {u._count?.transactions || 0}
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <IconButton
                          variant="edit"
                          icon={Eye}
                          aria-label={`Xem hồ sơ ${u.fullName}`}
                          onClick={() => {
                            setSelectedUser(u);
                            setDetailDrawerOpen(true);
                          }}
                        />

                        <IconButton
                          variant="edit"
                          icon={u.status === 'ACTIVE' ? Lock : Unlock}
                          aria-label={u.status === 'ACTIVE' ? `Khóa ${u.fullName}` : `Mở khóa ${u.fullName}`}
                          onClick={() => setConfirmAction({ type: 'STATUS', user: u })}
                          className={u.status === 'ACTIVE' ? 'text-danger' : 'text-success'}
                        />

                        <IconButton
                          variant="edit"
                          icon={Shield}
                          aria-label={`Đổi vai trò ${u.fullName}`}
                          onClick={() => setConfirmAction({ type: 'ROLE', user: u })}
                        />

                        <IconButton
                          variant="delete"
                          aria-label={`Xóa ${u.fullName}`}
                          onClick={() => setConfirmAction({ type: 'DELETE', user: u })}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="p-4 border-t border-border">
              <Pagination
                currentPage={filters.page}
                totalPages={meta.totalPages}
                onPageChange={(p) => setFilters({ ...filters, page: p })}
              />
            </div>
          </div>
        )}
      </section>

      {/* 4. User Detail Drawer (Side Panel) */}
      {detailDrawerOpen && selectedUser && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setDetailDrawerOpen(false)}
          />

          <div className="relative z-10 h-full w-full max-w-md space-y-6 overflow-y-auto border-l border-border bg-surface p-6">
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <h3 className="text-base font-bold text-primary">
                Chi tiết người dùng
              </h3>
              <button
                onClick={() => setDetailDrawerOpen(false)}
                aria-label="Đóng hồ sơ"
                className="rounded-md p-1 text-secondary transition-colors duration-150 hover:text-primary"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingDetail ? (
              <div className="space-y-4">
                <Skeleton className="h-16" />
                <Skeleton className="h-24" />
                <Skeleton className="h-32" />
              </div>
            ) : userDetail ? (
              <div className="space-y-6">
                {/* Profile header */}
                <div className="flex items-center gap-3.5 border-b border-border pb-4">
                  <Avatar
                    src={userDetail.avatarUrl ? `http://localhost:5000${userDetail.avatarUrl}` : null}
                    fallback={userDetail.fullName?.charAt(0) || 'U'}
                    size="md"
                  />
                  <div>
                    <h4 className="text-sm font-bold text-primary">{userDetail.fullName}</h4>
                    <p className="text-xs text-secondary">{userDetail.email}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant={userDetail.role === 'ADMIN' ? 'tangerine' : 'primary'}>
                        {userDetail.role}
                      </Badge>
                      <Badge variant={userDetail.status === 'ACTIVE' ? 'lime' : 'coral'}>
                        {userDetail.status}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Thống kê hoạt động */}
                <div className="grid grid-cols-2 divide-x divide-border border-y border-border py-3 text-center">
                  <div className="px-3">
                    <span className="text-xs text-secondary block">Tổng giao dịch</span>
                    <strong className="text-lg text-brand dark:text-lime">
                      {userDetail._count?.transactions || 0}
                    </strong>
                  </div>
                  <div className="px-3">
                    <span className="text-xs text-secondary block">Phiên Chatbot AI</span>
                    <strong className="text-lg text-tangerine">
                      {userDetail._count?.chatSessions || 0}
                    </strong>
                  </div>
                </div>

                {/* Danh sách ví */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-secondary">
                    Ví cá nhân ({userDetail.wallets?.length || 0})
                  </span>
                  <div className="divide-y divide-border border-t border-border">
                    {userDetail.wallets?.map((w) => (
                      <div
                        key={w.id}
                        className="flex items-center justify-between py-2.5 text-xs"
                      >
                        <span className="font-semibold">{w.name}</span>
                        <strong className="text-brand dark:text-lime">
                          <Money amount={w.balance} type="neutral" className="text-brand dark:text-lime" />
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Mục tiêu tiết kiệm */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-secondary">
                    Mục tiêu tiết kiệm ({userDetail.savingGoals?.length || 0})
                  </span>
                  <div className="divide-y divide-border border-t border-border">
                    {userDetail.savingGoals?.map((g) => (
                      <div
                        key={g.id}
                        className="flex items-center justify-between py-2.5 text-xs"
                      >
                        <span className="font-semibold truncate max-w-[180px]">{g.title}</span>
                        <span>
                          <Money amount={g.currentAmount} type="neutral" /> / <Money amount={g.targetAmount} type="neutral" />
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Confirm Action Dialog */}
      {confirmAction && (
        <ConfirmDialog
          isOpen={!!confirmAction}
          onClose={() => setConfirmAction(null)}
          onConfirm={() => {
            const { type, user } = confirmAction;
            if (type === 'STATUS') {
              const newStatus = user.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
              statusMutation.mutate({ id: user.id, status: newStatus });
            } else if (type === 'ROLE') {
              const newRole = user.role === 'ADMIN' ? 'USER' : 'ADMIN';
              roleMutation.mutate({ id: user.id, role: newRole });
            } else if (type === 'DELETE') {
              deleteMutation.mutate(user.id);
            }
          }}
          title={
            confirmAction.type === 'STATUS'
              ? `${confirmAction.user.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'} tài khoản`
              : confirmAction.type === 'ROLE'
              ? 'Đổi vai trò người dùng'
              : 'Xóa người dùng vĩnh viễn'
          }
          message={
            confirmAction.type === 'STATUS'
              ? `Bạn có chắc chắn muốn ${confirmAction.user.status === 'ACTIVE' ? 'khóa' : 'mở khóa'} tài khoản "${confirmAction.user.fullName}"?`
              : confirmAction.type === 'ROLE'
              ? `Chuyển vai trò của "${confirmAction.user.fullName}" thành ${confirmAction.user.role === 'ADMIN' ? 'USER' : 'ADMIN'}?`
              : `Hành động này sẽ xóa vĩnh viễn tài khoản "${confirmAction.user.fullName}" cùng toàn bộ dữ liệu giao dịch liên kết. Không thể hoàn tác.`
          }
          confirmText="Xác nhận thực hiện"
          isDanger={confirmAction.type === 'DELETE' || (confirmAction.type === 'STATUS' && confirmAction.user.status === 'ACTIVE')}
          isLoading={statusMutation.isPending || roleMutation.isPending || deleteMutation.isPending}
        />
      )}
    </div>
  );
};
