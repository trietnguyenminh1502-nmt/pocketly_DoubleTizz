import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { walletApi } from '@/api/finance';
import { formatPercent, formatVND } from '../../../shared/formatters.js';
import {
  Button,
  PageHeader,
  ProgressBar,
  IconButton,
  EmptyState,
  Skeleton,
  Input,
  Select,
  Modal,
  FormModal,
  Money,
  ConfirmDialog,
  useToast
} from '@/components/ui';
import { useCrudModal } from '@/hooks/useCrudModal';
import {
  Wallet,
  Plus,
  ArrowRightLeft,
  CreditCard,
  Banknote,
  Smartphone
} from 'lucide-react';

const WALLET_ICONS = [
  { name: 'Banknote', icon: Banknote, label: 'Tiền mặt' },
  { name: 'CreditCard', icon: CreditCard, label: 'Thẻ ngân hàng' },
  { name: 'Smartphone', icon: Smartphone, label: 'Ví điện tử' },
  { name: 'Wallet', icon: Wallet, label: 'Ví chung' }
];

export const WalletsPage = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const crudModal = useCrudModal({
    initialFormData: {
      name: '',
      balance: 0,
      icon: 'Wallet'
    },
    mapRecordToForm: (wallet) => ({
      name: wallet.name,
      balance: Number(wallet.balance),
      icon: wallet.icon
    })
  });

  const [isTransferOpen, setIsTransferOpen] = useState(false);

  const [transferData, setTransferData] = useState({
    fromWalletId: '',
    toWalletId: '',
    amount: '',
    note: ''
  });

  const { data: res, isLoading, isError, refetch } = useQuery({
    queryKey: ['wallets'],
    queryFn: () => walletApi.list()
  });

  const wallets = res?.data?.wallets || [];
  const rawTotal = res?.data?.totalBalance;
  const totalBalance = typeof rawTotal === 'number'
    ? rawTotal
    : wallets.reduce((sum, w) => sum + Number(w.balance || 0), 0);

  // Sắp xếp ví theo số dư giảm dần
  const sortedWallets = [...wallets].sort((a, b) => Number(b.balance || 0) - Number(a.balance || 0));

  // Tính tỷ trọng phân bổ cho từng ví
  const allocatedWallets = sortedWallets.map((w) => {
    const balance = Number(w.balance || 0);
    const pct = totalBalance > 0 ? (Math.max(0, balance) / totalBalance) * 100 : 0;
    return {
      ...w,
      balance,
      pct
    };
  });

  const saveMutation = useMutation({
    mutationFn: ({ data, record, mode }) => {
      if (mode === 'edit') {
        return walletApi.update(record.id, data);
      }
      return walletApi.create(data);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['wallets'] });
      queryClient.invalidateQueries({ queryKey: ['reportSummary'] });
      addToast({
        message: `${variables.mode === 'edit' ? 'Cập nhật' : 'Thêm'} ví thành công.`,
        type: 'success'
      });
      crudModal.close();
    }
  });

  const transferMutation = useMutation({
    mutationFn: (data) => walletApi.transfer(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wallets'] });
      queryClient.invalidateQueries({ queryKey: ['reportSummary'] });
      addToast({ message: 'Chuyển tiền giữa các ví thành công.', type: 'success' });
      setIsTransferOpen(false);
      setTransferData({ fromWalletId: '', toWalletId: '', amount: '', note: '' });
    },
    onError: (err) => {
      addToast({ message: err.message || 'Lỗi khi chuyển tiền', type: 'error' });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => walletApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wallets'] });
      queryClient.invalidateQueries({ queryKey: ['reportSummary'] });
      addToast({ message: 'Đã xóa ví thành công.', type: 'success' });
      crudModal.cancelDelete();
    },
    onError: (err) => {
      addToast({ message: err.message || 'Không thể xóa ví này', type: 'error' });
    }
  });

  const handleSave = async (event) => {
    event.preventDefault();
    try {
      await crudModal.submit((data, record, mode) =>
        saveMutation.mutateAsync({ data, record, mode })
      );
    } catch (error) {
      addToast({ message: error.message || 'Lỗi khi lưu ví tài khoản', type: 'error' });
    }
  };

  const openCreateModal = () => crudModal.openCreate();
  const openEditModal = (wallet) => crudModal.openEdit(wallet);

  const openTransferModal = () => {
    if (wallets.length < 2) {
      addToast({ message: 'Bạn cần có ít nhất 2 ví để thực hiện chuyển tiền.', type: 'error' });
      return;
    }
    setTransferData({
      fromWalletId: wallets[0].id,
      toWalletId: wallets[1].id,
      amount: '',
      note: ''
    });
    setIsTransferOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ví"
        description="Số dư của các ví bạn đang dùng."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" size="sm" icon={ArrowRightLeft} onClick={openTransferModal}>
              Chuyển tiền
            </Button>
            <Button variant="primary" size="sm" icon={Plus} onClick={openCreateModal}>
              Thêm ví
            </Button>
          </div>
        }
      />

      {isLoading && (
        <div role="status" className="space-y-3">
          <p className="text-sm text-secondary">Đang tải danh sách ví…</p>
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      )}

      {!isLoading && isError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-4">
          <p className="text-sm text-danger">Không tải được danh sách ví.</p>
          <Button type="button" variant="secondary" size="sm" onClick={() => refetch()}>
            Tải lại
          </Button>
        </div>
      )}

      {!isLoading && !isError && (
        <>
          <section className="border-b border-border pb-6">
            <p className="text-sm font-medium text-secondary">Tổng số dư</p>
            <Money amount={totalBalance} type="neutral" className="mt-1 text-4xl font-semibold tabular-nums" />
            <p className="mt-2 text-sm text-secondary">{wallets.length} ví</p>
          </section>

          <section aria-labelledby="wallet-list-title">
            <h2 id="wallet-list-title" className="mb-3 text-base font-semibold">Các ví</h2>
          {wallets.length === 0 ? (
            <EmptyState
              title="Chưa có ví"
              description="Tạo ví để theo dõi số dư tiền mặt, ngân hàng hoặc ví điện tử."
              action={<Button variant="primary" size="sm" icon={Plus} onClick={openCreateModal}>Thêm ví</Button>}
              className="border-y border-border py-10"
            />
          ) : (
            <div className="divide-y divide-border border-y border-border">
              {allocatedWallets.map((w) => {
                const walletType = WALLET_ICONS.find((item) => item.name === w.icon);
                const WalletIcon = walletType?.icon || Wallet;

                return (
                  <article key={w.id} className="group py-4">
                    <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(220px,0.8fr)_auto] md:items-center">
                      <div className="flex min-w-0 items-center gap-3">
                        <WalletIcon className="h-5 w-5 shrink-0 text-secondary" aria-hidden="true" />
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-medium text-primary">{w.name}</h3>
                          <p className="mt-1 text-xs text-secondary">
                            {w._count?.transactions || 0} giao dịch
                          </p>
                        </div>
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between gap-3">
                          <Money amount={w.balance} type="neutral" className="text-base font-semibold" />
                          <span className="tabular-nums text-xs text-secondary">{formatPercent(w.pct)}</span>
                        </div>
                        <ProgressBar progress={w.pct} color="primary" showThreshold={false} label={`Tỷ trọng số dư ví ${w.name}`} />
                      </div>

                      <div className="flex items-center justify-end gap-1">
                        <IconButton
                          variant="edit"
                          aria-label={`Sửa ví ${w.name}`}
                          onClick={() => openEditModal(w)}
                        />
                        {wallets.length > 1 && (
                          <IconButton
                            variant="delete"
                            aria-label={`Xóa ví ${w.name}`}
                            onClick={() => crudModal.requestDelete(w)}
                          />
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          </section>
        </>
      )}

      {/* Modal Thêm / Sửa Ví */}
      <FormModal
        isOpen={crudModal.isOpen}
        onClose={crudModal.close}
        onSubmit={handleSave}
        title={crudModal.mode === 'edit' ? 'Chỉnh sửa ví' : 'Thêm ví mới'}
        maxWidth="max-w-md"
        isSubmitting={crudModal.isSubmitting}
        submitText={crudModal.mode === 'edit' ? 'Lưu thay đổi' : 'Tạo ví ngay'}
      >
          <Input
            label="Tên ví (*)"
            placeholder="Ví dụ: MB Bank, Tiền mặt, Ví MoMo..."
            value={crudModal.formData.name}
            onChange={(e) => crudModal.setField('name', e.target.value)}
            required
          />

          {crudModal.mode === 'create' && (
            <Input
              label="Số dư ban đầu (VND)"
              type="number"
              placeholder="0"
              value={crudModal.formData.balance}
              onChange={(e) => crudModal.setField('balance', parseFloat(e.target.value) || 0)}
            />
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-secondary">
              Biểu tượng loại ví
            </label>
            <div className="grid grid-cols-4 gap-2">
              {WALLET_ICONS.map((item) => {
                const Icon = item.icon;
                const isSelected = crudModal.formData.icon === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => crudModal.setField('icon', item.name)}
                    className={`flex flex-col items-center gap-1 rounded-control border p-3 transition-colors duration-150 ${
                      isSelected
                        ? 'border-primary text-primary'
                        : 'border-border text-secondary hover:bg-sand/30 dark:hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-[10px] font-bold">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
      </FormModal>

      {/* Modal Chuyển tiền giữa các ví (Transfer Modal) */}
      <Modal
        isOpen={isTransferOpen}
        onClose={() => setIsTransferOpen(false)}
        title="Chuyển tiền giữa các ví"
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            transferMutation.mutate({
              ...transferData,
              amount: parseFloat(transferData.amount)
            });
          }}
          className="space-y-4"
        >
          <Select
            label="Chuyển từ ví nguồn (*)"
            value={transferData.fromWalletId}
            onChange={(e) => setTransferData({ ...transferData, fromWalletId: e.target.value })}
            required
          >
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} (Khả dụng: {formatVND(w.balance)})
              </option>
            ))}
          </Select>

          <Select
            label="Chuyển đến ví đích (*)"
            value={transferData.toWalletId}
            onChange={(e) => setTransferData({ ...transferData, toWalletId: e.target.value })}
            required
          >
            {wallets
              .filter((w) => w.id !== transferData.fromWalletId)
              .map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} (Số dư: {formatVND(w.balance)})
                </option>
              ))}
          </Select>

          <Input
            label="Số tiền chuyển (VND) (*)"
            type="number"
            step="1000"
            placeholder="Ví dụ: 200.000"
            value={transferData.amount}
            onChange={(e) => setTransferData({ ...transferData, amount: e.target.value })}
            required
          />

          <Input
            label="Ghi chú chuyển khoản"
            placeholder="Ví dụ: Rút tiền ATM nạp ví tiền mặt"
            value={transferData.note}
            onChange={(e) => setTransferData({ ...transferData, note: e.target.value })}
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="secondary" size="sm" onClick={() => setIsTransferOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={transferMutation.isPending} icon={ArrowRightLeft}>
              Xác nhận chuyển tiền
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Dialog Xóa ví */}
      <ConfirmDialog
        isOpen={crudModal.isDeleteConfirmationOpen}
        onClose={crudModal.cancelDelete}
        onConfirm={() => {
          if (crudModal.deleteTarget) {
            deleteMutation.mutate(crudModal.deleteTarget.id);
          }
        }}
        title="Xóa ví tài khoản"
        message="Hành động này sẽ xóa vĩnh viễn ví. Các giao dịch trước đó vẫn được lưu lại nhưng sẽ không còn ví liên kết. Bạn có muốn xóa không?"
        confirmText="Xóa ví này"
        isDanger
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};

