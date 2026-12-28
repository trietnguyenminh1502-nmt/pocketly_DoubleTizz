import { invalidateRelated } from '@/api/invalidate';
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { transactionApi, categoryApi, walletApi } from '@/api/finance';
import {
  PageHeader,
  CategoryIcon,
  Dropdown,
  Button,
  Input,
  Select,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Pagination,
  Money,
  Skeleton,
  EmptyState,
  IconButton,
  ConfirmDialog,
  useToast
} from '@/components/ui';
import { WalletIcon } from '@/components/finance/WalletIcon';
import { TransactionFormModal } from '@/components/finance/TransactionFormModal';
import { formatDate, formatVND } from '../../../shared/formatters.js';
import { getCategoryColorInfo } from '@/utils/chartTheme';
import {
  Search,
  Plus,
  FileSpreadsheet,
  FileText,
  Filter,
  X,
  Download,
  Trash2
} from 'lucide-react';

const sortLabels = {
  'date-desc': 'Mới nhất trước',
  'date-asc': 'Cũ nhất trước',
  'amount-desc': 'Số tiền cao nhất',
  'amount-asc': 'Số tiền thấp nhất'
};

const filterDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : formatDate(date);
};

const CategoryBadge = ({ category }) => {
  const color = getCategoryColorInfo(category);
  return (
    <span className="category-badge" style={{ '--category-color': color.color }} title={category?.name}>
      <span className="line-clamp-2 [overflow-wrap:anywhere]">{category?.name || 'Chưa phân loại'}</span>
    </span>
  );
};

const WalletLabel = ({ wallet }) => (
  <span className="flex min-w-0 items-center gap-1.5 text-secondary" title={wallet?.name}>
    <WalletIcon icon={wallet?.icon} compact />
    <span className="[overflow-wrap:anywhere]">{wallet?.name || 'Ví đã xóa'}</span>
  </span>
);

export const TransactionsPage = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const [params, setParams] = useSearchParams();
  const [expanded, setExpanded] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [isBulkDeleteDialogOpen, setIsBulkDeleteDialogOpen] = useState(false);
  const scope = params.toString();
  const [selectionScope, setSelectionScope] = useState(scope);
  if (selectionScope !== scope) {
    setSelectionScope(scope);
    setSelectedIds([]);
    setIsBulkDeleteDialogOpen(false);
  }
  const filters = {
    search: params.get('search') || '',
    type: params.get('type') || '',
    categoryId: params.get('categoryId') || '',
    walletId: params.get('walletId') || '',
    walletIds: params.get('walletIds') || undefined,
    excludeCategoryIds: params.get('excludeCategoryIds') || undefined,
    startDate: params.get('startDate') || '',
    endDate: params.get('endDate') || '',
    minAmount: params.get('minAmount') || undefined,
    maxAmount: params.get('maxAmount') || undefined,
    minExclusive: params.get('minExclusive') || undefined,
    maxExclusive: params.get('maxExclusive') || undefined,
    sortBy: params.get('sortBy') === 'amount' ? 'amount' : 'date',
    order: params.get('order') === 'asc' ? 'asc' : 'desc',
    page: Math.max(1, parseInt(params.get('page'), 10) || 1),
    limit: 15
  };

  const setFilters = (values) => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) {
      if (!value || key === 'limit' || (key === 'page' && value === 1) ||
          (key === 'sortBy' && value === 'date') || (key === 'order' && value === 'desc')) continue;
      next.set(key, value);
    }
    setParams(next, { replace: true });
    setSelectedIds([]);
  };
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const invalidDateRange = filters.startDate && filters.endDate &&
    Date.parse(filters.startDate) > Date.parse(filters.endDate);

  // 1. Fetch Danh sách Giao dịch
  const { data: txRes, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['transactions', filters],
    queryFn: () => transactionApi.list(filters),
    enabled: !invalidDateRange
  });

  // 2. Fetch Categories & Wallets cho Form và Filter Select
  const { data: categoriesRes } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoryApi.list()
  });

  const { data: walletsRes } = useQuery({
    queryKey: ['wallets'],
    queryFn: () => walletApi.list()
  });

  const transactions = txRes?.data?.transactions || [];
  const meta = txRes?.data?.meta || { total: 0, page: 1, totalPages: 1 };
  const categories = categoriesRes?.data?.categories || [];
  const wallets = walletsRes?.data?.wallets || [];

  useEffect(() => {
    const lastPage = Math.max(1, meta.totalPages || 0);
    if (txRes && !isLoading && filters.page > lastPage) {
      const next = new URLSearchParams(params);
      if (lastPage === 1) next.delete('page');
      else next.set('page', String(lastPage));
      setParams(next, { replace: true });
    }
  }, [txRes, isLoading, filters.page, meta.totalPages, params, setParams]);

  const sortKey = filters.sortBy + '-' + filters.order;
  const namesFor = (ids, options, fallback) => ids.split(',')
    .map(id => options.find(option => String(option.id) === id)?.name || fallback).join(', ');
  const activeFilters = [
    filters.type && {
      key: 'type',
      label: { EXPENSE: 'Chi tiêu', INCOME: 'Thu nhập' }[filters.type] || filters.type
    },
    filters.categoryId && {
      key: 'categoryId',
      label: categories.find((category) => String(category.id) === filters.categoryId)?.name || 'Danh mục'
    },
    filters.walletId && {
      key: 'walletId',
      label: wallets.find((wallet) => String(wallet.id) === filters.walletId)?.name || 'Ví tiền'
    },
    filters.walletIds && { key: 'walletIds', label: namesFor(filters.walletIds, wallets, 'Ví tiền') },
    filters.excludeCategoryIds && {
      key: 'excludeCategoryIds', label: 'Không tính ' + namesFor(filters.excludeCategoryIds, categories, 'Danh mục')
    },
    filters.startDate && { key: 'startDate', label: 'Từ ' + filterDate(filters.startDate) },
    filters.endDate && { key: 'endDate', label: 'Đến ' + filterDate(filters.endDate) },
    filters.minAmount && {
      key: 'minAmount', label: (filters.minExclusive === 'true' ? 'Trên ' : 'Từ ') + formatVND(filters.minAmount)
    },
    filters.maxAmount && {
      key: 'maxAmount', label: (filters.maxExclusive === 'true' ? 'Dưới ' : 'Đến ') + formatVND(filters.maxAmount)
    },
    sortKey !== 'date-desc' && { key: 'sortBy', label: sortLabels[sortKey] }
  ].filter(Boolean);
  const hasFilters = activeFilters.length > 0 || Boolean(filters.search);

  const removeFilter = (key) => {
    const reset = {
      sortBy: { sortBy: 'date', order: 'desc' },
      minAmount: { minAmount: '', minExclusive: '' },
      maxAmount: { maxAmount: '', maxExclusive: '' }
    }[key] ?? { [key]: '' };
    setFilters({ ...filters, ...reset, page: 1 });
  };

  // Mutation Xóa 1 giao dịch
  const deleteMutation = useMutation({
    mutationFn: (id) => transactionApi.delete(id),
    onSuccess: () => {
      invalidateRelated(queryClient, 'transactions');
      addToast({ message: 'Đã xóa giao dịch.', type: 'success' });
      setIsDeleteDialogOpen(false);
      setDeletingId(null);
      setSelectedIds((ids) => ids.filter((id) => id !== deletingId));
    },
    onError: (err) => {
      addToast({ message: err.message || 'Không thể xóa giao dịch', type: 'error' });
    }
  });

  // Mutation Bulk Delete
  const bulkDeleteMutation = useMutation({
    mutationFn: (ids) => transactionApi.bulkDelete(ids),
    onSuccess: (res) => {
      invalidateRelated(queryClient, 'transactions');
      addToast({ message: `Đã xóa ${res.data?.deletedCount} giao dịch.`, type: 'success' });
      setSelectedIds([]);
      setIsBulkDeleteDialogOpen(false);
    },
    onError: (err) => {
      addToast({ message: err.message || 'Lỗi khi xóa hàng loạt giao dịch', type: 'error' });
    }
  });

  // Export Excel & CSV
  const handleExport = async (type) => {
    if (invalidDateRange) return;
    try {
      addToast({ message: `Đang xuất file ${type.toUpperCase()}...`, type: 'info' });
      const res =
        type === 'excel'
          ? await transactionApi.exportExcel(filters)
          : await transactionApi.exportCSV(filters);

      const blob = new Blob([res], {
        type:
          type === 'excel'
            ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            : 'text/csv; charset=utf-8'
      });

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pocketly-transactions-${Date.now()}.${type === 'excel' ? 'xlsx' : 'csv'}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      addToast({ message: `Đã xuất file ${type.toUpperCase()}.`, type: 'success' });
    } catch {
      addToast({ message: 'Có lỗi xảy ra khi tải file', type: 'error' });
    }
  };

  // Checkbox Select All
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(transactions.map((t) => t.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const editTransaction = (transaction) => {
    setEditingTransaction(transaction);
    setIsFormModalOpen(true);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Giao dịch"
        actions={
          <>
            <Dropdown
              align="left"
              trigger={<Button disabled={invalidDateRange} variant="outline" className="bg-surface px-3" icon={Download}>Xuất file</Button>}
              items={[
                { label: 'Xuất Excel', icon: FileSpreadsheet, onClick: () => handleExport('excel') },
                { label: 'Xuất CSV', icon: FileText, onClick: () => handleExport('csv') }
              ]}
            />
            <Button icon={Plus} className="px-3" onClick={() => editTransaction(null)}>Thêm giao dịch</Button>
          </>
        }
      />

      <section className="finance-panel ledger">
        <section aria-label="Tìm và lọc giao dịch" className="ledger-tools space-y-3 border-b border-border p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="search" placeholder="Tìm ghi chú" aria-label="Tìm theo ghi chú"
              icon={Search} value={filters.search} containerClassName="min-w-0 flex-1 sm:max-w-sm"
              className="h-10 placeholder:text-secondary"
              onChange={(event) => setFilters({ ...filters, search: event.target.value, page: 1 })}
            />
            <Button icon={Filter} variant="outline" aria-expanded={expanded} aria-controls="transaction-filters"
              className="filter-trigger bg-surface px-3" onClick={() => setExpanded(!expanded)}>
              Bộ lọc{activeFilters.length > 0 && <span className="tabular-nums">{activeFilters.length}</span>}
            </Button>
          </div>
          <div id="transaction-filters" hidden={!expanded}>
            <div className="grid gap-3 pt-1 sm:grid-cols-2 lg:grid-cols-3">
              <Select label="Loại giao dịch" value={filters.type}
                onChange={(event) => setFilters({ ...filters, type: event.target.value, page: 1 })}>
                <option value="">Tất cả</option>
                <option value="EXPENSE">Chi tiêu</option>
                <option value="INCOME">Thu nhập</option>
              </Select>
              <Select label="Danh mục" value={filters.categoryId}
                onChange={(event) => setFilters({ ...filters, categoryId: event.target.value, page: 1 })}>
                <option value="">Tất cả danh mục</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name} ({category.type === 'INCOME' ? 'Thu' : 'Chi'})
                  </option>
                ))}
              </Select>
              <Select label="Ví tiền" value={filters.walletId}
                onChange={(event) => setFilters({ ...filters, walletIds: '', walletId: event.target.value, page: 1 })}>
                {filters.walletIds ? <option value="">Đang lọc nhiều ví</option> : <option value="">Tất cả các ví</option>}
                {wallets.map((wallet) => <option key={wallet.id} value={wallet.id}>{wallet.name}</option>)}
              </Select>
              <Input label="Từ ngày" type="date" value={filters.startDate} max={filters.endDate || undefined}
                onChange={(event) => setFilters({ ...filters, startDate: event.target.value, page: 1 })} />
              <Input label="Đến ngày" type="date" value={filters.endDate} min={filters.startDate || undefined}
                onChange={(event) => setFilters({ ...filters, endDate: event.target.value, page: 1 })} />
              <Select label="Sắp xếp" value={sortKey}
                onChange={(event) => {
                  const [sortBy, order] = event.target.value.split('-');
                  setFilters({ ...filters, sortBy, order, page: 1 });
                }}>
                {Object.entries(sortLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </Select>
            </div>
          </div>
          {invalidDateRange && (
            <p role="alert" className="text-sm text-danger">Ngày kết thúc phải từ ngày bắt đầu trở đi.</p>
          )}
          {hasFilters && (
            <div role="group" aria-label="Bộ lọc đang áp dụng" className="flex flex-wrap gap-2">
              {activeFilters.map(({ key, label }) => (
                <button type="button" key={key} aria-label={'Bỏ lọc ' + label} title={label}
                  className="filter-tag" onClick={() => removeFilter(key)}>
                  <span className="truncate">{label}</span>
                  <X size={15} aria-hidden="true" className="shrink-0" />
                </button>
              ))}
              <button type="button" className="min-h-8 px-2 text-sm font-medium text-secondary hover:underline"
                onClick={() => setFilters({})}>
                Đặt lại
              </button>
            </div>
          )}
        </section>

        {/* 3. Bulk Action Bar */}
        {selectedIds.length > 0 && (
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <span className="text-xs font-bold text-primary">
              Đã chọn <strong>{selectedIds.length}</strong> giao dịch
            </span>
            <Button
              variant="danger"
              size="sm"
              icon={Trash2}
              onClick={() => setIsBulkDeleteDialogOpen(true)}
            >
              Xóa đã chọn
            </Button>
          </div>
        )}

        {/* 4. Transactions Table */}
        {invalidDateRange ? null : isLoading ? (
          <div className="p-6 space-y-3">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        ) : isError ? (
            <div role="alert" className="py-12 px-6 text-center">
            <p className="text-sm text-coral font-medium">
                Không thể tải danh sách giao dịch: {Array.isArray(error?.errors)
                  ? error.errors.map(issue => issue.message).join('. ')
                  : error?.response?.data?.message || error?.message}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="mt-3"
            >
              Thử tải lại
            </Button>
          </div>
        ) : transactions.length === 0 ? (
          <EmptyState
            title={hasFilters ? 'Không có giao dịch phù hợp' : 'Chưa có giao dịch'}
            description={hasFilters ? 'Hãy thử từ khóa khác hoặc bỏ bớt bộ lọc.' : 'Thêm khoản thu hoặc chi để bắt đầu theo dõi.'}
            action={hasFilters && <Button variant="outline" onClick={() => setFilters({})}>Xóa tất cả bộ lọc</Button>}
            className="border-0 px-4 py-16"
          />
        ) : (
          <div>
            <Table className="block lg:table lg:table-fixed">
              <TableHeader className="block lg:table-header-group">
                <TableRow hover={false} className="flex items-center lg:table-row">
                  <TableHead className="w-10 px-0 py-1">
                    <label className="grid size-10 cursor-pointer place-items-center">
                      <input
                        type="checkbox" aria-label="Chọn tất cả giao dịch trên trang"
                        checked={selectedIds.length === transactions.length}
                        onChange={handleSelectAll}
                        className="size-4 cursor-pointer accent-primary"
                      />
                    </label>
                  </TableHead>
                  <TableHead className="flex-1 pl-0">
                    Giao dịch <span className="tabular-nums">({meta.total})</span>
                  </TableHead>
                  <TableHead className="hidden w-[19%] lg:table-cell">Danh mục</TableHead>
                  <TableHead className="hidden w-[16%] lg:table-cell">Ví tiền</TableHead>
                  <TableHead className="w-[7.25rem] text-right lg:w-[18%]">Số tiền</TableHead>
                  <TableHead className="hidden w-24 text-right lg:table-cell">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="block lg:table-row-group">
                {transactions.map((tx) => {
                  const label = tx.note || tx.category?.name || 'Giao dịch';
                  const selected = selectedIds.includes(tx.id);
                  return (
                    <TableRow key={tx.id} aria-selected={selected}
                      className="grid grid-cols-[2.5rem_minmax(0,1fr)_minmax(6rem,39%)] items-start aria-selected:bg-mint/20 dark:aria-selected:bg-mint/10 lg:table-row">
                      <TableCell className="row-span-2 px-0 py-1">
                        <label className="grid size-10 cursor-pointer place-items-center">
                          <input aria-label={'Chọn ' + label} type="checkbox" checked={selected}
                            onChange={() => handleSelectOne(tx.id)} className="size-4 cursor-pointer accent-primary" />
                        </label>
                      </TableCell>
                      <TableCell className="transaction-info row-span-2 min-w-0 pl-0">
                        <div className="flex min-w-0 items-center gap-2 lg:gap-3">
                          <CategoryIcon category={tx.category} />
                          <div className="min-w-0">
                            <p className="font-semibold [overflow-wrap:anywhere] lg:line-clamp-2" title={label}>{label}</p>
                            <time className="mt-1 block text-xs tabular-nums text-secondary" dateTime={tx.date}>{formatDate(tx.date)}</time>
                          </div>
                        </div>
                        <div className="transaction-meta mt-2 space-y-1 text-xs lg:hidden">
                          <CategoryBadge category={tx.category} />
                          <WalletLabel wallet={tx.wallet} />
                        </div>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <CategoryBadge category={tx.category} />
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <WalletLabel wallet={tx.wallet} />
                      </TableCell>
                      <TableCell className="transaction-amount min-w-0 pb-0 pl-0 text-right lg:py-3">
                        <Money amount={tx.amount} type={tx.type === 'INCOME' ? 'income' : 'expense'}
                          showSign className="whitespace-normal [overflow-wrap:anywhere]" />
                      </TableCell>
                      <TableCell className="px-1 pb-1 pt-0 lg:py-3">
                        <div className="flex justify-end">
                          <IconButton variant="edit" aria-label={'Sửa giao dịch ' + label}
                            className="size-10 md:opacity-100" onClick={() => editTransaction(tx)} />
                          <IconButton variant="delete" aria-label={'Xóa giao dịch ' + label}
                            className="size-10 md:opacity-100" onClick={() => {
                              setDeletingId(tx.id);
                              setIsDeleteDialogOpen(true);
                            }} />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            {/* Phân trang */}
            <div className="ledger-footer border-t border-border p-4">
              <Pagination
                numbered
                currentPage={filters.page}
                totalPages={meta.totalPages}
                onPageChange={(p) => setFilters({ ...filters, page: p })}
              />
            </div>
          </div>
        )}
      </section>

      {/* Modal Thêm / Chỉnh sửa Giao dịch */}
      <TransactionFormModal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setEditingTransaction(null);
        }}
        initialData={editingTransaction}
        categories={categories}
        wallets={wallets}
      />

      {/* Confirm Dialog Xóa 1 giao dịch */}
      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => {
          setIsDeleteDialogOpen(false);
          setDeletingId(null);
        }}
        onConfirm={() => deleteMutation.mutate(deletingId)}
        title="Xóa giao dịch"
        message="Số tiền của giao dịch này sẽ được tự động hoàn lại vào ví tương ứng. Bạn có chắc chắn muốn xóa không?"
        confirmText="Xóa giao dịch"
        isDanger
        isLoading={deleteMutation.isPending}
      />

      {/* Confirm Dialog Xóa hàng loạt */}
      <ConfirmDialog
        isOpen={isBulkDeleteDialogOpen && selectedIds.length > 0}
        onClose={() => setIsBulkDeleteDialogOpen(false)}
        onConfirm={() => bulkDeleteMutation.mutate(selectedIds)}
        title="Xóa hàng loạt giao dịch"
        message={`Bạn đang chọn xóa ${selectedIds.length} giao dịch. Số dư ví sẽ được cập nhật theo các giao dịch đã chọn. Thao tác này không thể hoàn tác.`}
        confirmText={`Xóa ${selectedIds.length} giao dịch`}
        isDanger
        isLoading={bulkDeleteMutation.isPending}
      />
    </div>
  );
};
