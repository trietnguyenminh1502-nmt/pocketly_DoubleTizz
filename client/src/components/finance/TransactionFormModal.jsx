import { invalidateRelated } from '@/api/invalidate';
import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { transactionApi } from '@/api/finance';
import { Modal, Button, Input, Select, Textarea, useToast, SegmentedControl } from '@/components/ui';
import { formatVND, formatDateInput } from '../../../../shared/formatters.js';
import { Plus, Edit2 } from 'lucide-react';
import { MAX_VND_AMOUNT, TRANSACTION_NOTE_LIMIT } from '../../../../shared/validationLimits.js';

const transactionSchema = z.object({
  type: z.enum(['EXPENSE', 'INCOME']),
  amount: z.coerce.number().finite(),
  categoryId: z.string().min(1, 'Vui lòng chọn danh mục'),
  walletId: z.string().min(1, 'Vui lòng chọn ví thanh toán'),
  date: z.string().min(1, 'Vui lòng chọn ngày giao dịch'),
  note: z.string().max(TRANSACTION_NOTE_LIMIT).optional().nullable()
});

export const TransactionFormModal = ({
  isOpen,
  onClose,
  onSaved,
  initialData = null,
  draft = null,
  categories = [],
  wallets = []
}) => {
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const isEdit = !!initialData;
  const originalAmount = Number(initialData?.amount);
  const legacyAmount = isEdit && (!Number.isInteger(originalAmount) || originalAmount <= 0);

  const defaultValues = {
    type: initialData?.type || 'EXPENSE',
    amount: initialData ? Number(initialData.amount) : '',
    categoryId: initialData?.categoryId || (categories[0]?.id || ''),
    walletId: isEdit ? initialData.walletId ?? 'deleted' : wallets[0]?.id || '',
    date: initialData?.date
      ? formatDateInput(initialData.date)
      : formatDateInput(new Date()),
    note: initialData?.note || ''
  };

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    reset,
    formState: { errors }
  } = useForm({
    resolver: zodResolver(transactionSchema),
    defaultValues
  });

  const selectedType = watch('type');

  useEffect(() => {
    if (initialData) {
      reset({
        type: initialData.type,
        amount: Number(initialData.amount),
        categoryId: initialData.categoryId,
        walletId: initialData.walletId ?? 'deleted',
        date: formatDateInput(initialData.date),
        note: initialData.note || ''
      });
    } else if (draft) {
      reset({
        type: draft.type,
        amount: draft.amount,
        categoryId: categories.some(item => item.id === draft.categoryId && item.type === draft.type) ? draft.categoryId : '',
        walletId: wallets.some(item => item.id === draft.walletId) ? draft.walletId : '',
        date: draft.date,
        note: draft.note
      });
    } else {
      reset({
        type: 'EXPENSE',
        amount: '',
        categoryId: categories.find((c) => c.type === 'EXPENSE')?.id || categories[0]?.id || '',
        walletId: wallets[0]?.id || '',
        date: formatDateInput(new Date()),
        note: ''
      });
    }
  }, [initialData, draft, categories, wallets, reset, isOpen]);

  // Lọc danh mục theo loại Thu/Chi
  const filteredCategories = categories.filter((c) => c.type === selectedType);

  const mutation = useMutation({
    mutationFn: (data) => {
      if (isEdit) {
        return transactionApi.update(initialData.id, {
          ...data,
          amount: legacyAmount && data.amount === originalAmount ? undefined : data.amount,
          walletId: data.walletId === 'deleted' ? undefined : data.walletId
        });
      }
      return transactionApi.create(draft ? { ...data, chatDraftId: draft.id } : data);
    },
    onSuccess: () => {
      invalidateRelated(queryClient, 'transactions');

      addToast({
        message: `Đã ${isEdit ? 'cập nhật' : 'thêm'} giao dịch.`,
        type: 'success'
      });
      onSaved?.();
      onClose();
    },
    onError: (err) => {
      addToast({
        message: err.message || 'Không thể lưu giao dịch. Vui lòng kiểm tra lại.',
        type: 'error'
      });
    }
  });

  const onSubmit = (data) => {
    if (!(legacyAmount && data.amount === originalAmount)) {
      if (data.amount <= 0) {
        setError('amount', { message: 'Số tiền phải lớn hơn 0' });
        return;
      }
      if (!Number.isInteger(data.amount) || data.amount > MAX_VND_AMOUNT) {
        setError('amount', { message: 'Nhập số tiền nguyên từ 1 đến 9.999.999.999.999 ₫' });
        return;
      }
    }
    mutation.mutate(data);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={draft && mutation.isPending ? undefined : onClose}
      title={draft ? 'Kiểm tra bản nháp giao dịch' : isEdit ? 'Sửa giao dịch' : 'Thêm giao dịch'}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {mutation.isError && (
          <p role="alert" className="text-sm text-danger">
            {mutation.error?.message || 'Không thể lưu giao dịch. Vui lòng kiểm tra kết nối và thử lại.'}
          </p>
        )}
        {/* Toggle Loại giao dịch: Chi tiêu / Thu nhập */}
        <SegmentedControl
          variant="filter"
          activeTab={selectedType}
          onChange={(type) => {
            setValue('type', type);
            const firstMatchingCategory = categories.find((category) => category.type === type);
            if (draft) setValue('categoryId', '');
            else if (firstMatchingCategory) setValue('categoryId', firstMatchingCategory.id);
          }}
          tabs={[
            { id: 'EXPENSE', label: 'Chi tiêu' },
            { id: 'INCOME', label: 'Thu nhập' }
          ]}
        />

        {/* Số tiền */}
        <Input
          label="Số tiền (VND) (*)"
          type="number"
          min={legacyAmount ? 0 : 1}
          max={MAX_VND_AMOUNT}
          step={legacyAmount ? 'any' : 1}
          placeholder="VD: 50.000"
          error={errors.amount?.message}
          {...register('amount')}
          required
        />

        {/* Chọn Danh mục */}
        <Select
          label="Danh mục (*)"
          error={errors.categoryId?.message}
          {...register('categoryId')}
        >
          {draft && <option value="">Chọn danh mục</option>}
          {filteredCategories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </Select>

        {/* Chọn Ví thanh toán */}
        <Select
          label="Ví thanh toán (*)"
          error={errors.walletId?.message}
          {...register('walletId')}
        >
          {draft && <option value="">Chọn ví</option>}
          {isEdit && !initialData.walletId && <option value="deleted">Ví đã xóa</option>}
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name} (Số dư: {formatVND(w.balance)})
            </option>
          ))}
        </Select>

        {/* Ngày giao dịch */}
        <div className="flex flex-col gap-1.5 w-full">
          <label htmlFor="transaction-date" className="text-sm font-medium text-secondary">
            Ngày giao dịch (*)
          </label>
          <input
            type="date"
            id="transaction-date"
            className="w-full bg-surface text-primary border border-border rounded-16 px-4 py-2.5 text-sm outline-none focus:border-primary dark:focus:border-lime"
            {...register('date')}
            required
          />
          {errors.date?.message && (
            <span className="text-xs text-coral font-medium">{errors.date.message}</span>
          )}
        </div>

        {/* Ghi chú */}
        <Textarea
          label="Ghi chú chi tiết"
          placeholder="VD: Cơm trưa với bạn bè, tiền mua giáo trình..."
          rows={2}
          maxLength={TRANSACTION_NOTE_LIMIT}
          helperText={`Tối đa ${TRANSACTION_NOTE_LIMIT} ký tự`}
          error={errors.note?.message}
          {...register('note')}
        />

        {/* Nút hành động */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
          <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={mutation.isPending}>
            Hủy
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={mutation.isPending}
            icon={isEdit ? Edit2 : Plus}
          >
            {isEdit ? 'Lưu thay đổi' : 'Tạo giao dịch'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
