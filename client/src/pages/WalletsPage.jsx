import { invalidateRelated } from '@/api/invalidate';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { walletApi } from '@/api/finance';
import { formatPercent, formatVND } from '../../../shared/formatters.js';
import { MAX_VND_AMOUNT } from '../../../shared/validationLimits.js';
import {
  Button,
  PageHeader,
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
import { Plus, ArrowRightLeft } from 'lucide-react';
import { WALLET_ICONS } from '@/components/finance/walletIcons';
import { WalletIcon } from '@/components/finance/WalletIcon';

const WalletOverview = ({ wallets, total, showShares }) => {
  const totals = new Map(WALLET_ICONS.map(({ name }) => [name, 0]));
  for (const wallet of wallets) {
    const type = totals.has(wallet.icon) ? wallet.icon : 'Wallet';
    totals.set(type, totals.get(type) + wallet.balance);
  }
  const byType = WALLET_ICONS
    .map(({ name, label }) => ({ name, label, balance: totals.get(name) }))
    .filter((type) => type.balance !== 0)
    .sort((left, right) => right.balance - left.balance);

  return (
    <section className="finance-panel wallet-overview" aria-label="Tổng quan số dư">
      <div className="wallet-total">
        <h2 className="text-base text-secondary">Tổng số dư</h2>
        <Money amount={total} type={total < 0 ? 'expense' : 'income'} className="mt-2 block font-semibold" />
        <p className="mt-2 text-sm text-secondary">{wallets.length} ví</p>
      </div>
      {byType.length > 0 && (
        <div className="wallet-distribution">
          <h2 className="text-base">Phân bổ theo loại ví</h2>
          {showShares && (
            <div className="wallet-track" aria-hidden="true">
              {byType.map(({ name, balance }) => (
                <span key={name} data-wallet={name} style={{ flexGrow: balance / total }} />
              ))}
            </div>
          )}
          <dl className="mt-3 grid gap-2 text-sm">
            {byType.map(({ name, label, balance }) => (
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1" key={name}>
                <dt className="flex items-center gap-2 text-secondary"><WalletIcon compact icon={name} />{label}</dt>
                <dd className="ml-auto flex flex-wrap justify-end gap-x-3">
                  <Money amount={balance} type={balance < 0 ? 'expense' : 'neutral'} />
                  {showShares && <span className="w-[7ch] text-right tabular-nums text-secondary">{formatPercent(balance / total * 100)}</span>}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
};

export const WalletsPage = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const crudModal = useCrudModal({
    initialFormData: {
      name: '',
      balance: '',
      icon: 'Wallet'
    },
    mapRecordToForm: (wallet) => ({
      name: wallet.name,
      icon: wallet.icon
    })
  });

  const [invalidBalanceInput, setInvalidBalanceInput] = useState(false);
  const balanceError = invalidBalanceInput
    ? 'Số dư ban đầu phải là số nguyên không âm.'
    : Number(crudModal.formData.balance) > MAX_VND_AMOUNT
      ? `Số dư ban đầu không được vượt ${formatVND(MAX_VND_AMOUNT)}.`
      : '';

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
  const showShares = totalBalance > 0 && wallets.every((wallet) => Number(wallet.balance) >= 0);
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
    mutationFn: ({ data: { balance, ...wallet }, record, mode }) => {
      if (mode === 'edit') {
        return walletApi.update(record.id, wallet);
      }
      return walletApi.create({ ...wallet, balance: Number(balance) });
    },
    onSuccess: (_, variables) => {
      invalidateRelated(queryClient, 'wallets');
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
      invalidateRelated(queryClient, 'wallets');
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
      invalidateRelated(queryClient, 'wallets');
      addToast({ message: 'Đã xóa ví thành công.', type: 'success' });
      crudModal.cancelDelete();
    },
    onError: (err) => {
      addToast({ message: err.message || 'Không thể xóa ví này', type: 'error' });
    }
  });

  const handleSave = async (event) => {
    event.preventDefault();
    if (crudModal.mode === 'create' && balanceError) return;
    try {
      await crudModal.submit((data, record, mode) =>
        saveMutation.mutateAsync({ data, record, mode })
      );
    } catch (error) {
      addToast({ message: error.message || 'Lỗi khi lưu ví tài khoản', type: 'error' });
    }
  };

  const openCreateModal = () => {
    setInvalidBalanceInput(false);
    crudModal.openCreate();
  };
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
        title="Ví tiền"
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
          {wallets.length > 0 && <WalletOverview wallets={allocatedWallets} total={totalBalance} showShares={showShares} />}

          <section aria-labelledby="wallet-list-title">
            <h2 id="wallet-list-title" className="mb-3 text-lg">Danh sách ví</h2>
            {wallets.length === 0 ? (
              <EmptyState
                title="Chưa có ví"
                description="Tạo ví để theo dõi số dư tiền mặt, ngân hàng hoặc ví điện tử."
                className="finance-panel py-10"
              />
            ) : (
              <div className="finance-panel finance-list wallet-list divide-y divide-border">
                {allocatedWallets.map((w) => (
                  <article key={w.id} className="group px-4 py-5 sm:px-5">
                    <div className="wallet-row">
                      <div className="flex min-w-0 items-center gap-3">
                        <WalletIcon icon={w.icon} />
                        <div className="min-w-0">
                          <h3 className="text-base [overflow-wrap:anywhere]">{w.name}</h3>
                          <p className="mt-1 text-xs text-secondary">
                            {w._count?.transactions || 0} giao dịch
                          </p>
                        </div>
                      </div>
                      <div className="wallet-balance">
                        <Money amount={w.balance} type={w.balance < 0 ? 'expense' : 'neutral'} className="text-base" />
                        {showShares && (
                          <span className="mt-1 block text-xs text-secondary">
                            <span className="tabular-nums">{formatPercent(w.pct)}</span> tổng số dư
                          </span>
                        )}
                      </div>
                      <div className="row-actions">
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
                ))}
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
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={crudModal.formData.balance}
              error={balanceError}
              aria-invalid={Boolean(balanceError)}
              onChange={(event) => {
                const value = event.target.value;
                const invalid = !/^\d*$/.test(value);
                setInvalidBalanceInput(invalid);
                if (!invalid) crudModal.setField('balance', value.replace(/^0+(?=\d)/, ''));
              }}
            />
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-secondary">
              Biểu tượng loại ví
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {WALLET_ICONS.map((item) => {
                const Icon = item.icon;
                const isSelected = crudModal.formData.icon === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    aria-pressed={crudModal.formData.icon === item.name}
                    onClick={() => crudModal.setField('icon', item.name)}
                    className={`flex flex-col items-center gap-1 rounded-control border p-3 transition-colors duration-150 ${
                      isSelected
                        ? 'border-primary text-primary'
                        : 'border-border text-secondary hover:bg-sand/30 dark:hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-xs font-medium">{item.label}</span>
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
            min={1}
            max={MAX_VND_AMOUNT}
            step={1}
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

