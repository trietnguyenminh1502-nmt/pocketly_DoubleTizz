import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { budgetApi, categoryApi } from '@/api/finance';
import {
  PageHeader,
  Button,
  Input,
  Select,
  Money,
  ProgressBar,
  StatusPill,
  IconButton,
  FormModal,
  ConfirmDialog,
  Skeleton,
  EmptyState,
  useToast
} from '@/components/ui';
import { formatPercent } from '../../../shared/formatters.js';
import {
  Plus
} from 'lucide-react';
import { useCrudModal } from '@/hooks/useCrudModal';

export const BudgetsPage = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const [now] = useState(() => new Date());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear] = useState(now.getFullYear());

  const crudModal = useCrudModal({
    initialFormData: () => ({
      categoryId: '',
      amount: '',
      alertThreshold: 80,
      month: selectedMonth,
      year: selectedYear
    }),
    mapRecordToForm: (budget) => ({
      categoryId: budget.categoryId || '',
      amount: budget.limit,
      alertThreshold: budget.alertThreshold || 80,
      month: budget.month,
      year: budget.year
    })
  });

  // 1. Fetch Danh sách Ngân sách
  const { data: res, isLoading } = useQuery({
    queryKey: ['budgets', { month: selectedMonth, year: selectedYear }],
    queryFn: () => budgetApi.list({ month: selectedMonth, year: selectedYear })
  });

  // 2. Fetch Categories (loại EXPENSE)
  const { data: catRes } = useQuery({
    queryKey: ['categories', 'EXPENSE'],
    queryFn: () => categoryApi.list('EXPENSE')
  });

  const budgets = res?.data?.budgets || [];
  const expenseCategories = catRes?.data?.categories || [];

  const saveMutation = useMutation({
    mutationFn: ({ data, record, mode }) => {
      if (mode === 'edit') {
        return budgetApi.update(record.id, {
          amount: data.amount,
          alertThreshold: data.alertThreshold
        });
      }
      return budgetApi.create(data);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      addToast({
        message: `Đã ${variables.mode === 'edit' ? 'cập nhật' : 'thiết lập'} ngân sách.`,
        type: 'success'
      });
      crudModal.close();
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => budgetApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      addToast({ message: 'Đã xóa ngân sách.', type: 'success' });
      crudModal.cancelDelete();
    },
    onError: (err) => {
      addToast({ message: err.message || 'Không thể xóa ngân sách', type: 'error' });
    }
  });

  const handleSave = async (event) => {
    event.preventDefault();
    const data = {
      ...crudModal.formData,
      amount: parseFloat(crudModal.formData.amount),
      alertThreshold: parseInt(crudModal.formData.alertThreshold, 10),
      categoryId: crudModal.formData.categoryId || null
    };

    try {
      await crudModal.submit((_, record, mode) =>
        saveMutation.mutateAsync({ data, record, mode })
      );
    } catch (error) {
      addToast({ message: error.message || 'Lỗi khi lưu ngân sách', type: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ngân sách"
        description="Hạn mức và khoản đã chi trong tháng."
        actions={
          <div className="flex items-center gap-2">
          <Select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
            containerClassName="w-32 sm:w-36"
            className="py-2 text-sm"
          >
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                Tháng {i + 1}
              </option>
            ))}
          </Select>

          <Button variant="primary" size="md" icon={Plus} onClick={() => crudModal.openCreate()} className="whitespace-nowrap">
            Tạo ngân sách
          </Button>
          </div>
        }
      />

      {/* Ngân sách theo tháng */}
      {isLoading ? (
        <div className="divide-y divide-border border-y border-border">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : budgets.length === 0 ? (
        <EmptyState
          title={`Chưa có ngân sách tháng ${selectedMonth}/${selectedYear}`}
          description="Tạo hạn mức tổng hoặc theo từng danh mục."
          action={
            <Button variant="primary" size="md" icon={Plus} onClick={() => crudModal.openCreate()}>
              Tạo ngân sách
            </Button>
          }
          className="py-16"
        />
      ) : (
        <div className="divide-y divide-border border-y border-border">
          {budgets.map((b) => {
            const isExceeded = b.status === 'EXCEEDED';
            const isWarning = b.status === 'WARNING';

            return (
              <article key={b.id} className="group py-5">
                <div className="grid gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(240px,1fr)_auto] md:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-primary">
                        {b.category?.name || 'Ngân sách tổng'}
                      </h3>
                      <StatusPill status={isExceeded ? 'danger' : isWarning ? 'warning' : 'safe'}>
                        {isExceeded ? 'Vượt hạn mức' : isWarning ? 'Gần hạn mức' : 'Trong hạn mức'}
                      </StatusPill>
                    </div>
                    <p className="mt-1 text-sm text-secondary">
                      Tháng {b.month}/{b.year} · Báo ở {formatPercent(b.alertThreshold ?? 0)}
                    </p>
                  </div>

                  <div>
                    <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium text-primary">
                        <Money amount={b.spent} type={isExceeded ? 'expense' : 'neutral'} />
                      </span>
                      <span className="text-secondary">/ <Money amount={b.limit} type="neutral" /></span>
                      <span className="ml-auto tabular-nums text-secondary">{formatPercent(b.percentage ?? 0)}</span>
                    </div>
                    <ProgressBar
                      progress={b.percentage}
                      color="auto"
                      threshold={b.alertThreshold ?? 80}
                      showThreshold
                      label={`Đã dùng ngân sách ${b.category?.name || 'tổng'}`}
                    />
                    <p className="mt-1 text-xs text-secondary">
                      Còn lại: <Money amount={b.remaining} type="neutral" className="font-medium" />
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-1">
                    <IconButton
                      variant="edit"
                      aria-label={`Sửa ngân sách ${b.category?.name || 'tổng'}`}
                      onClick={() => crudModal.openEdit(b)}
                    />
                    <IconButton
                      variant="delete"
                      aria-label={`Xóa ngân sách ${b.category?.name || 'tổng'}`}
                      onClick={() => crudModal.requestDelete(b.id)}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Thiết Lập / Sửa Ngân Sách */}
      <FormModal
        isOpen={crudModal.isOpen}
        onClose={crudModal.close}
        onSubmit={handleSave}
        title={crudModal.mode === 'edit' ? 'Chỉnh Sửa Ngân Sách' : 'Thiết Lập Ngân Sách Mới'}
        maxWidth="max-w-md"
        isSubmitting={crudModal.isSubmitting}
        submitText={crudModal.mode === 'edit' ? 'Lưu thay đổi' : 'Lưu ngân sách'}
      >
          {crudModal.mode === 'create' && (
            <Select
              label="Hạng mục áp dụng (*)"
              value={crudModal.formData.categoryId}
              onChange={(e) => crudModal.setField('categoryId', e.target.value)}
            >
              <option value="">Ngân sách tổng toàn tháng (Tất cả chi tiêu)</option>
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}

          <Input
            label="Hạn mức số tiền (VND) (*)"
            type="number"
            step="10000"
            placeholder="VD: 2.000.000"
            value={crudModal.formData.amount}
            onChange={(e) => crudModal.setField('amount', e.target.value)}
            required
          />

          <Input
            label="Ngưỡng cảnh báo sớm (%)"
            type="number"
            min="10"
            max="100"
            value={crudModal.formData.alertThreshold}
            onChange={(e) => crudModal.setField('alertThreshold', e.target.value)}
            helperText="Pocketly sẽ tự động gửi thông báo khi chi tiêu chạm ngưỡng này (VD: 80%)"
            required
          />

      </FormModal>

      {/* Confirm Dialog Xóa Ngân Sách */}
      <ConfirmDialog
        isOpen={crudModal.isDeleteConfirmationOpen}
        onClose={crudModal.cancelDelete}
        onConfirm={() => deleteMutation.mutate(crudModal.deleteTarget)}
        title="Xóa ngân sách"
        message="Bạn có chắc chắn muốn xóa ngân sách này? Dữ liệu các giao dịch thực tế sẽ không bị ảnh hưởng."
        confirmText="Xóa ngân sách"
        isDanger
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
