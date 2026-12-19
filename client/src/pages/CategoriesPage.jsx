import { invalidateRelated } from '@/api/invalidate';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { categoryApi } from '@/api/finance';
import {
  PageHeader,
  Button,
  Input,
  Select,
  Badge,
  FormModal,
  ConfirmDialog,
  SegmentedControl,
  Skeleton,
  EmptyState,
  useToast,
  IconButton
} from '@/components/ui';
import { CATEGORY_COLOR_OPTIONS, getCategoryColorInfo } from '@/utils/chartTheme';
import {
  Plus,
  Tag,
  Utensils,
  Bus,
  Home,
  GraduationCap,
  Gamepad2,
  ShoppingBag,
  HeartPulse,
  Briefcase,
  HandCoins,
  Laptop,
  Award,
  Coffee,
  BookOpen,
  MoreHorizontal
} from 'lucide-react';
import { useCrudModal } from '@/hooks/useCrudModal';

const ICON_OPTIONS = [
  { name: 'Utensils', icon: Utensils, label: 'Ăn uống' },
  { name: 'Coffee', icon: Coffee, label: 'Cà phê' },
  { name: 'Bus', icon: Bus, label: 'Di chuyển' },
  { name: 'Home', icon: Home, label: 'Nhà trọ' },
  { name: 'GraduationCap', icon: GraduationCap, label: 'Học tập' },
  { name: 'BookOpen', icon: BookOpen, label: 'Sách vở' },
  { name: 'Gamepad2', icon: Gamepad2, label: 'Giải trí' },
  { name: 'ShoppingBag', icon: ShoppingBag, label: 'Mua sắm' },
  { name: 'HeartPulse', icon: HeartPulse, label: 'Y tế' },
  { name: 'Briefcase', icon: Briefcase, label: 'Công việc' },
  { name: 'HandCoins', icon: HandCoins, label: 'Trợ cấp' },
  { name: 'Laptop', icon: Laptop, label: 'Freelance' },
  { name: 'Award', icon: Award, label: 'Học bổng' },
  { name: 'MoreHorizontal', icon: MoreHorizontal, label: 'Khác' }
];

export const CategoriesPage = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const [activeTab, setActiveTab] = useState('ALL'); // ALL, EXPENSE, INCOME
  const crudModal = useCrudModal({
    initialFormData: {
      name: '',
      type: 'EXPENSE',
      icon: 'Utensils',
      color: CATEGORY_COLOR_OPTIONS[0].value
    },
    mapRecordToForm: (category) => ({
      name: category.name,
      type: category.type,
      icon: category.icon,
      color: category.color
    })
  });

  const { data: res, isLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoryApi.list()
  });

  const categories = res?.data?.categories || [];

  const filteredCategories = categories.filter((c) => {
    if (activeTab === 'ALL') return true;
    return c.type === activeTab;
  });

  const saveMutation = useMutation({
    mutationFn: ({ data, record, mode }) => {
      if (mode === 'edit') {
        return categoryApi.update(record.id, data);
      }
      return categoryApi.create(data);
    },
    onSuccess: (_, variables) => {
      invalidateRelated(queryClient, 'categories');
      addToast({
        message: `${variables.mode === 'edit' ? 'Đã cập nhật' : 'Đã tạo'} danh mục.`,
        type: 'success'
      });
      crudModal.close();
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => categoryApi.delete(id),
    onSuccess: () => {
      invalidateRelated(queryClient, 'categories');
      addToast({ message: 'Đã xóa danh mục.', type: 'success' });
      crudModal.cancelDelete();
    },
    onError: (err) => {
      addToast({ message: err.message || 'Không thể xóa danh mục này', type: 'error' });
    }
  });

  const handleSave = async (event) => {
    event.preventDefault();
    try {
      await crudModal.submit((data, record, mode) =>
        saveMutation.mutateAsync({ data, record, mode })
      );
    } catch (error) {
      addToast({ message: error.message || 'Lỗi khi lưu danh mục', type: 'error' });
    }
  };

  const getIconComponent = (iconName) => {
    const item = ICON_OPTIONS.find((i) => i.name === iconName);
    return item ? item.icon : Tag;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Danh mục"
        description="Danh mục thu và chi của bạn."
        actions={
          <Button variant="primary" size="md" icon={Plus} onClick={() => crudModal.openCreate()}>
            Thêm danh mục
          </Button>
        }
      />

      <SegmentedControl
        variant="filter"
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'ALL', label: 'Tất cả' },
          { id: 'EXPENSE', label: 'Chi tiêu' },
          { id: 'INCOME', label: 'Thu nhập' }
        ]}
      />

      {/* 3. Category Grid */}
      {isLoading ? (
        <div className="divide-y divide-border border-y border-border">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : filteredCategories.length === 0 ? (
        <EmptyState title="Không có danh mục nào" className="py-16" />
      ) : (
        <div className="divide-y divide-border border-y border-border">
          {filteredCategories.map((cat) => {
            const IconComp = getIconComponent(cat.icon);
            const color = getCategoryColorInfo(cat);
            return (
              <div key={cat.id} className="group flex items-center justify-between gap-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <IconComp
                    className="h-4 w-4 shrink-0"
                    style={color.hasCustomColor ? { color: color.color } : undefined}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-primary">{cat.name}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <Badge variant={cat.type === 'INCOME' ? 'primary' : 'coral'}>
                        {cat.type === 'INCOME' ? 'Thu nhập' : 'Chi tiêu'}
                      </Badge>
                      {cat.isDefault && <span className="text-xs text-secondary">Mặc định</span>}
                    </div>
                  </div>
                </div>

                {!cat.isDefault && (
                  <div className="flex items-center gap-1">
                    <IconButton
                      variant="edit"
                      aria-label={`Sửa danh mục ${cat.name}`}
                      onClick={() => crudModal.openEdit(cat)}
                    />
                    <IconButton
                      variant="delete"
                      aria-label={`Xóa danh mục ${cat.name}`}
                      onClick={() => crudModal.requestDelete(cat.id)}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tạo / Sửa Danh mục */}
      <FormModal
        isOpen={crudModal.isOpen}
        onClose={crudModal.close}
        onSubmit={handleSave}
        title={crudModal.mode === 'edit' ? 'Chỉnh Sửa Danh Mục' : 'Tạo Danh Mục Mới'}
        maxWidth="max-w-md"
        isSubmitting={crudModal.isSubmitting}
        submitText={crudModal.mode === 'edit' ? 'Lưu thay đổi' : 'Tạo ngay'}
      >
          <Input
            label="Tên danh mục (*)"
            placeholder="VD: Cà phê sáng, Săn sale Shopee..."
            value={crudModal.formData.name}
            onChange={(e) => crudModal.setField('name', e.target.value)}
            required
          />

          <Select
            label="Loại danh mục (*)"
            value={crudModal.formData.type}
            onChange={(e) => crudModal.setField('type', e.target.value)}
          >
            <option value="EXPENSE">Chi tiêu (Expense)</option>
            <option value="INCOME">Thu nhập (Income)</option>
          </Select>

          {/* Chọn Icon */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-secondary">
              Biểu tượng đại diện (Icon)
            </label>
            <div className="grid grid-cols-7 gap-2 p-3 rounded-20 bg-sand/20 dark:bg-surface-dark border border-border max-h-36 overflow-y-auto">
              {ICON_OPTIONS.map((item) => {
                const Icon = item.icon;
                const isSelected = crudModal.formData.icon === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => crudModal.setField('icon', item.name)}
                    className={`rounded-control p-2.5 transition-colors duration-150 ${
                      isSelected
                        ? 'bg-primary text-white'
                        : 'text-secondary hover:bg-sand/30 hover:text-primary dark:hover:bg-white/5'
                    }`}
                    title={item.label}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chọn Mã màu Color Picker */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-secondary">
              Bảng màu thương hiệu Pocketly
            </label>
            <div className="flex flex-wrap gap-2.5 p-3 rounded-20 bg-sand/20 dark:bg-surface-dark border border-border">
              {CATEGORY_COLOR_OPTIONS.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  onClick={() => crudModal.setField('color', color.value)}
                  aria-label={`Chọn màu ${color.name || color.value}`}
                  className={`h-6 w-6 rounded-full border border-border transition-colors duration-150 ${
                    crudModal.formData.color === color.value ? 'ring-2 ring-primary ring-offset-2 ring-offset-surface' : ''
                  } ${color.className}`}
                />
              ))}
            </div>
          </div>

      </FormModal>

      {/* Confirm Xóa danh mục */}
      <ConfirmDialog
        isOpen={crudModal.isDeleteConfirmationOpen}
        onClose={crudModal.cancelDelete}
        onConfirm={() => deleteMutation.mutate(crudModal.deleteTarget)}
        title="Xóa danh mục"
        message="Hệ thống chỉ cho phép xóa nếu danh mục này chưa có giao dịch nào liên kết. Bạn có muốn tiếp tục không?"
        confirmText="Xóa danh mục"
        isDanger
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
