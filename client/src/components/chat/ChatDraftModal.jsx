import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { categoryApi, walletApi } from '@/api/finance';
import { TransactionFormModal } from '@/components/finance/TransactionFormModal';
import { Button, Modal } from '@/components/ui';

export function ChatDraftModal({ draft, onClose, onSaved }) {
  const categories = useQuery({ queryKey: ['categories'], queryFn: () => categoryApi.list() });
  const wallets = useQuery({ queryKey: ['wallets'], queryFn: () => walletApi.list() });
  if (categories.isSuccess && wallets.isSuccess) {
    return <TransactionFormModal isOpen draft={draft} onClose={onClose} onSaved={onSaved}
      categories={categories.data?.data?.categories ?? []} wallets={wallets.data?.data?.wallets ?? []} />;
  }
  const error = categories.isError || wallets.isError;
  return (
    <Modal isOpen onClose={onClose} title="Kiểm tra bản nháp giao dịch">
      {error ? (
        <>
          <p role="alert" className="mb-3 text-sm text-danger">Không tải được ví hoặc danh mục.</p>
          <Button onClick={() => { categories.refetch(); wallets.refetch(); }}>Thử lại</Button>
        </>
      ) : <p role="status" className="text-sm text-secondary">Đang tải ví và danh mục…</p>}
    </Modal>
  );
}
