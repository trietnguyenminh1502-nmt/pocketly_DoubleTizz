import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { savingGoalApi, walletApi } from '@/api/finance';
import {
  PageHeader,
  Button,
  Input,
  Select,
  Money,
  IconButton,
  Modal,
  FormModal,
  ConfirmDialog,
  Skeleton,
  EmptyState,
  useToast
} from '@/components/ui';
import { formatDate, formatPercent, formatVND } from '../../../shared/formatters.js';
import { MAX_VND_AMOUNT } from '../../../shared/validationLimits.js';
import {
  Plus,
  Coins,
  Calendar,
  Clock,
  CircleCheck
} from 'lucide-react';
import { useCrudModal } from '@/hooks/useCrudModal';

// Component Vòng Tròn Tiến Độ SVG (Progress Ring)
const ProgressRing = ({ progress = 0, size = 80, strokeWidth = 8, color = 'rgb(var(--color-chart-primary))' }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const clampedProgress = Math.min(100, Math.max(0, progress));
  const strokeDashoffset = circumference - (clampedProgress / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0">
      <svg aria-hidden="true" width={size} height={size} className="transform -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="rgb(var(--color-chart-border))"
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="transparent"
          className="transition-all duration-150 ease-out"
        />
      </svg>
      <div className="absolute text-center">
        <span className="text-xs font-semibold tabular-nums">{formatPercent(clampedProgress)}</span>
      </div>
    </div>
  );
};

export const SavingGoalsPage = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const crudModal = useCrudModal({
    initialFormData: {
      title: '',
      targetAmount: '',
      currentAmount: '',
      deadline: ''
    },
    mapRecordToForm: (goal) => ({
      title: goal.title,
      targetAmount: goal.targetAmount,
      currentAmount: goal.currentAmount,
      deadline: goal.deadline ? new Date(goal.deadline).toISOString().split('T')[0] : ''
    })
  });

  const [isContributeOpen, setIsContributeOpen] = useState(false);
  const [contributeGoal, setContributeGoal] = useState(null);

  const [refundWalletId, setRefundWalletId] = useState('');

  const [contributeData, setContributeData] = useState({
    amount: '',
    walletId: ''
  });

  const { data: res, isLoading, isError, refetch } = useQuery({
    queryKey: ['savingGoals'],
    queryFn: () => savingGoalApi.list()
  });

  const { data: walletsRes } = useQuery({
    queryKey: ['wallets'],
    queryFn: () => walletApi.list()
  });

  const goals = res?.data?.goals || [];
  const wallets = walletsRes?.data?.wallets || [];

  const saveMutation = useMutation({
    mutationFn: ({ data, record, mode }) => {
      if (mode === 'edit') {
        return savingGoalApi.update(record.id, {
          ...data,
          targetAmount: data.targetAmount === Number(record.targetAmount) ? undefined : data.targetAmount
        });
      }
      return savingGoalApi.create(data);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['savingGoals'] });
      addToast({
        message: `${variables.mode === 'edit' ? 'Đã cập nhật' : 'Đã tạo'} mục tiêu tiết kiệm.`,
        type: 'success'
      });
      crudModal.close();
    }
  });

  const contributeMutation = useMutation({
    mutationFn: ({ goalId, data }) => savingGoalApi.contribute(goalId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['savingGoals'] });
      queryClient.invalidateQueries({ queryKey: ['wallets'] });
      queryClient.invalidateQueries({ queryKey: ['reportSummary'] });
      addToast({ message: 'Đã cập nhật khoản tích lũy.', type: 'success' });
      setIsContributeOpen(false);
      setContributeGoal(null);
      setContributeData({ amount: '', walletId: '' });
    },
    onError: (err) => {
      addToast({ message: err.message || 'Lỗi khi tích lũy tiền', type: 'error' });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id, refundWalletId }) => savingGoalApi.delete(id, refundWalletId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['savingGoals'] });
      queryClient.invalidateQueries({ queryKey: ['wallets'] });
      queryClient.invalidateQueries({ queryKey: ['reportSummary'] });
      addToast({
        message: res?.message || 'Đã xóa mục tiêu tiết kiệm.',
        type: 'success'
      });
      crudModal.cancelDelete();
    },
    onError: (err) => {
      addToast({ message: err.message || 'Không thể xóa mục tiêu', type: 'error' });
    }
  });

  const unchangedTargetAmount = Number(crudModal.formData.targetAmount) === Number(crudModal.record?.targetAmount);

  const handleSave = async (event) => {
    event.preventDefault();
    const data = {
      ...crudModal.formData,
      targetAmount: parseFloat(crudModal.formData.targetAmount),
      currentAmount: parseFloat(crudModal.formData.currentAmount) || 0,
      deadline: crudModal.formData.deadline || null
    };

    try {
      await crudModal.submit((_, record, mode) =>
        saveMutation.mutateAsync({ data, record, mode })
      );
    } catch (error) {
      addToast({ message: error.message || 'Lỗi khi lưu mục tiêu', type: 'error' });
    }
  };

  const openContributeModal = (g) => {
    setContributeGoal(g);
    setContributeData({
      amount: '',
      walletId: wallets[0]?.id || ''
    });
    setIsContributeOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tiết kiệm"
        description={goals.length > 0 && `Đã hoàn thành ${goals.filter((goal) => goal.isCompleted).length} trong ${goals.length} mục tiêu`}
        actions={
          <Button variant="primary" size="md" icon={Plus} onClick={() => crudModal.openCreate()}>
            Tạo mục tiêu
          </Button>
        }
      />

      {isLoading ? (
        <div className="savings-list" role="status" aria-label="Đang tải mục tiêu">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      ) : isError ? (
        <EmptyState title="Không tải được mục tiêu" actionLabel="Thử lại" onAction={() => refetch()} className="finance-panel py-16" />
      ) : goals.length === 0 ? (
        <EmptyState
          title="Chưa có mục tiêu tiết kiệm"
          description="Đặt số tiền cần dành dụm và thời hạn cho mục tiêu đầu tiên."
          className="finance-panel px-4 py-16"
        />
      ) : (
        <div className="savings-list">
          {goals.map((g) => {
            const isFinished = g.isCompleted;
            const projected = g.projectedCompletionDate;

            return (
              <article key={g.id} className="finance-panel goal-card">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="mb-2 text-lg [overflow-wrap:anywhere]">{g.title}</h2>
                    {isFinished && (
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-success">
                        <CircleCheck size={16} aria-hidden="true" />Đã hoàn thành
                      </p>
                    )}
                    {g.deadline && (
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-secondary">
                        <Calendar size={14} aria-hidden="true" />
                        Hạn chót <time dateTime={g.deadline}>{formatDate(g.deadline)}</time>
                      </p>
                    )}
                    {!isFinished && projected && projected !== 'COMPLETED' && (
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-secondary">
                        <Clock size={14} aria-hidden="true" />
                        Dự kiến <time dateTime={projected}>{formatDate(projected)}</time>
                      </p>
                    )}
                  </div>
                  <ProgressRing progress={g.progress} size={72} strokeWidth={6} />
                </div>

                <div className="goal-amounts grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-2 text-sm">
                  <span className="goal-label goal-saved text-secondary">Đã tích lũy</span>
                  <Money amount={g.currentAmount} type="income" className="goal-saved text-lg" />
                  <span className="goal-label text-secondary">Mục tiêu</span>
                  <Money amount={g.targetAmount} type="neutral" className="goal-target" />
                  <span className="goal-label text-secondary">Còn thiếu</span>
                  <Money amount={g.remainingAmount} type="neutral" className="goal-remaining" />
                </div>

                <div className="row-actions border-t border-border pt-3">
                  <Button variant="secondary" size="sm" className="goal-contribute mr-auto" icon={Coins} onClick={() => openContributeModal(g)}>
                    Tích lũy
                  </Button>
                  <IconButton
                    variant="edit"
                    aria-label={`Sửa mục tiêu ${g.title}`}
                    onClick={() => crudModal.openEdit(g)}
                  />
                  <IconButton
                    variant="delete"
                    aria-label={`Xóa mục tiêu ${g.title}`}
                    onClick={() => {
                      crudModal.requestDelete(g);
                      setRefundWalletId(wallets[0]?.id || '');
                    }}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Tạo / Sửa Mục Tiêu */}
      <FormModal
        isOpen={crudModal.isOpen}
        onClose={crudModal.close}
        onSubmit={handleSave}
        title={crudModal.mode === 'edit' ? 'Chỉnh sửa mục tiêu' : 'Tạo mục tiêu tiết kiệm'}
        maxWidth="max-w-md"
        isSubmitting={crudModal.isSubmitting}
        submitText={crudModal.mode === 'edit' ? 'Lưu thay đổi' : 'Tạo mục tiêu'}
      >
          <Input
            label="Tên mục tiêu (*)"
            placeholder="VD: Đổi Laptop làm đồ án, Đi du lịch Đà Lạt..."
            value={crudModal.formData.title}
            onChange={(e) => crudModal.setField('title', e.target.value)}
            required
          />

          <Input
            label="Số tiền mục tiêu (VND) (*)"
            type="number"
            min={unchangedTargetAmount ? 0 : 1}
            max={MAX_VND_AMOUNT}
            step={unchangedTargetAmount ? 'any' : 1}
            placeholder="VD: 15.000.000"
            value={crudModal.formData.targetAmount}
            onChange={(e) => crudModal.setField('targetAmount', e.target.value)}
            required
          />

          {crudModal.mode === 'create' && (
            <Input
              label="Số tiền đã có sẵn (VND)"
              type="number"
              min={0}
              max={MAX_VND_AMOUNT}
              step={1}
              placeholder="0"
              value={crudModal.formData.currentAmount}
              onChange={(e) => crudModal.setField('currentAmount', e.target.value)}
            />
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-secondary">
              Hạn chót dự kiến hoàn thành
            </label>
            <input
              type="date"
              className="w-full bg-surface text-primary border border-border rounded-16 px-4 py-2.5 text-sm outline-none focus:border-primary dark:focus:border-lime"
              value={crudModal.formData.deadline}
              onChange={(e) => crudModal.setField('deadline', e.target.value)}
            />
          </div>
      </FormModal>

      {/* Modal Tích Lũy Thêm (Add Contribution) */}
      <Modal
        isOpen={isContributeOpen}
        onClose={() => setIsContributeOpen(false)}
        title={`Tích lũy cho “${contributeGoal?.title}”`}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            contributeMutation.mutate({
              goalId: contributeGoal.id,
              data: {
                amount: parseFloat(contributeData.amount),
                walletId: contributeData.walletId || undefined
              }
            });
          }}
          className="space-y-4"
        >
          <Input
            label="Số tiền nạp thêm (VND) (*)"
            type="number"
            min={1}
            max={MAX_VND_AMOUNT}
            step={1}
            placeholder="VD: 500.000"
            value={contributeData.amount}
            onChange={(e) => setContributeData({ ...contributeData, amount: e.target.value })}
            required
          />

          <Select
            label="Trừ tiền từ ví (Tùy chọn)"
            value={contributeData.walletId}
            onChange={(e) => setContributeData({ ...contributeData, walletId: e.target.value })}
            helperText="Nếu chọn ví, số dư ví tương ứng sẽ được trừ tự động"
          >
            <option value="">Không trừ ví (Nạp từ nguồn ngoài)</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} (Khả dụng: {formatVND(w.balance)})
              </option>
            ))}
          </Select>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="secondary" size="sm" onClick={() => setIsContributeOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={contributeMutation.isPending} icon={Coins}>
              Xác nhận nạp tiền
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Xóa có hoàn tiền (nếu mục tiêu đã có tiền tích lũy) */}
      <Modal
        isOpen={crudModal.isDeleteConfirmationOpen && Boolean(crudModal.deleteTarget && Number(crudModal.deleteTarget.currentAmount) > 0)}
        onClose={crudModal.cancelDelete}
        title="Xóa mục tiêu & Hoàn tiền tích lũy"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-20 bg-coral/10 border border-coral/20 text-xs sm:text-sm text-primary space-y-1.5">
            <p className="font-bold text-coral">
              Bạn đang chuẩn bị xóa mục tiêu: &ldquo;{crudModal.deleteTarget?.title}&rdquo;
            </p>
            <p className="text-xs text-secondary">
              Mục tiêu này đang có số tiền đã tích lũy là{' '}
              <strong className="text-primary font-extrabold text-sm">
                <Money amount={crudModal.deleteTarget?.currentAmount || 0} type="neutral" className="text-primary font-extrabold text-sm" />
              </strong>
              . Bạn có muốn hoàn trả số tiền này về lại một trong các ví của bạn không?
            </p>
          </div>

          <Select
            label="Hoàn trả tiền về ví"
            value={refundWalletId}
            onChange={(e) => setRefundWalletId(e.target.value)}
            helperText="Số tiền tích lũy sẽ được cộng trực tiếp vào số dư ví bạn chọn"
          >
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                Hoàn về: {w.name} (Số dư hiện tại: {formatVND(w.balance)})
              </option>
            ))}
            <option value="">Không hoàn trả (Hủy bỏ số tiền tích lũy)</option>
          </Select>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={crudModal.cancelDelete}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              isLoading={deleteMutation.isPending}
              onClick={() => {
                if (crudModal.deleteTarget) {
                  deleteMutation.mutate({
                    id: crudModal.deleteTarget.id,
                    refundWalletId: refundWalletId || undefined
                  });
                }
              }}
            >
              Xác nhận xóa {refundWalletId ? '& Hoàn tiền' : ''}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirm Dialog Xóa thông thường (nếu currentAmount === 0) */}
      <ConfirmDialog
        isOpen={crudModal.isDeleteConfirmationOpen && Boolean(crudModal.deleteTarget && Number(crudModal.deleteTarget.currentAmount) <= 0)}
        onClose={crudModal.cancelDelete}
        onConfirm={() => {
          if (crudModal.deleteTarget) {
            deleteMutation.mutate({ id: crudModal.deleteTarget.id, refundWalletId: undefined });
          }
        }}
        title="Xóa mục tiêu tiết kiệm"
        message={`Bạn có chắc chắn muốn xóa mục tiêu "${crudModal.deleteTarget?.title}"? Thao tác này không thể hoàn tác.`}
        confirmText="Xóa mục tiêu"
        isDanger
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
