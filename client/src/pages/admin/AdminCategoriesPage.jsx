import { invalidateRelated } from '@/api/invalidate';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/api/admin';
import {
  PageHeader,
  Button,
  Input,
  Select,
  Badge,
  Modal,
  ConfirmDialog,
  Skeleton,
  EmptyState,
  useToast,
  SegmentedControl,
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

const ICON_MAP = {
  Utensils,
  Coffee,
  Bus,
  Home,
  GraduationCap,
  BookOpen,
  Gamepad2,
  ShoppingBag,
  HeartPulse,
  Briefcase,
  HandCoins,
  Laptop,
  Award,
  MoreHorizontal
};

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

export const AdminCategoriesPage = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const [activeTab, setActiveTab] = useState('ALL'); // ALL, EXPENSE, INCOME
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    type: 'EXPENSE',
    icon: 'Utensils',
    color: CATEGORY_COLOR_OPTIONS[0].value
  });

  // 1. Fetch danh mục hệ thống
  const { data: categoriesRes, isLoading } = useQuery({
    queryKey: ['adminDefaultCategories'],
    queryFn: () => adminApi.listDefaultCategories()
  });

  const categories = categoriesRes?.data?.categories || [];

  // Lọc theo loại
  const filteredCategories = categories.filter((cat) => {
    if (activeTab === 'ALL') return true;
    return cat.type === activeTab;
  });

  // 2. Mutations
  const createMutation = useMutation({
    mutationFn: (data) => adminApi.createDefaultCategory(data),
    onSuccess: () => {
      invalidateRelated(queryClient, 'adminCategories');
      addToast({ message: 'Đã tạo danh mục hệ thống.', type: 'success' });
      setIsModalOpen(false);
      resetForm();
    },
    onError: (err) => {
      addToast({
        message: err.response?.data?.message || 'Không thể tạo danh mục hệ thống',
        type: 'error'
      });
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => adminApi.updateDefaultCategory(id, data),
    onSuccess: () => {
      invalidateRelated(queryClient, 'adminCategories');
      addToast({ message: 'Đã cập nhật danh mục hệ thống.', type: 'success' });
      setIsModalOpen(false);
      resetForm();
    },
    onError: (err) => {
      addToast({
        message: err.response?.data?.message || 'Không thể cập nhật danh mục hệ thống',
        type: 'error'
      });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => adminApi.deleteDefaultCategory(id),
    onSuccess: () => {
      invalidateRelated(queryClient, 'adminCategories');
      addToast({ message: 'Đã xóa danh mục hệ thống.', type: 'success' });
      setIsDeleteDialogOpen(false);
      setDeletingId(null);
    },
    onError: (err) => {
      addToast({
        message: err.response?.data?.message || 'Không thể xóa danh mục này',
        type: 'error'
      });
    }
  });

  const resetForm = () => {
    setFormData({
      name: '',
      type: 'EXPENSE',
      icon: 'Utensils',
      color: CATEGORY_COLOR_OPTIONS[0].value
    });
    setEditingCategory(null);
  };

  const handleOpenCreate = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleOpenEdit = (category) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      type: category.type,
      icon: category.icon,
      color: category.color
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      addToast({ message: 'Vui lòng nhập tên danh mục', type: 'warning' });
      return;
    }

    if (editingCategory) {
      updateMutation.mutate({ id: editingCategory.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleDeletePrompt = (id) => {
    setDeletingId(id);
    setIsDeleteDialogOpen(true);
  };

  const renderIcon = (iconName, color, className = 'w-5 h-5') => {
    const IconComponent = ICON_MAP[iconName] || Tag;
    const colorInfo = getCategoryColorInfo({ color });
    return (
      <IconComponent
        className={`${className} ${colorInfo.textClassName}`}
        style={colorInfo.hasCustomColor ? { color: colorInfo.color } : undefined}
      />
    );
  };
  const formColor = getCategoryColorInfo({ color: formData.color });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Danh mục hệ thống"
        description="Danh mục mặc định dùng chung cho tài khoản mới."
        actions={
          <Button onClick={handleOpenCreate} variant="primary" size="md" icon={Plus}>
            Thêm danh mục
          </Button>
        }
      />

      <SegmentedControl
        variant="filter"
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'ALL', label: `Tất cả (${categories.length})` },
          { id: 'EXPENSE', label: `Chi tiêu (${categories.filter((c) => c.type === 'EXPENSE').length})` },
          { id: 'INCOME', label: `Thu nhập (${categories.filter((c) => c.type === 'INCOME').length})` }
        ]}
      />

      {/* Content Grid */}
      {isLoading ? (
        <div className="divide-y divide-border border-y border-border">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <Skeleton key={n} className="h-14" />)}
        </div>
      ) : filteredCategories.length === 0 ? (
        <EmptyState
          icon={Tag}
          title="Chưa có danh mục hệ thống nào"
          description="Tạo danh mục mặc định để người dùng mới có thể chọn."
          action={
            <Button onClick={handleOpenCreate} variant="primary" size="md" icon={Plus} className="font-semibold text-sm">
              Tạo danh mục
            </Button>
          }
        />
      ) : (
        <div className="divide-y divide-border border-y border-border">
          {filteredCategories.map((cat) => {
            return (
              <article key={cat.id} className="group flex items-center justify-between gap-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  {renderIcon(cat.icon, cat.color, 'h-4 w-4 shrink-0')}
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-medium text-primary">{cat.name}</h3>
                    <div className="mt-1 flex items-center gap-2">
                      <Badge variant="neutral">
                        {cat.type === 'EXPENSE' ? 'Chi tiêu' : 'Thu nhập'}
                      </Badge>
                      <span className="text-xs text-secondary">Mặc định</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <IconButton
                    variant="edit"
                    aria-label={`Sửa danh mục ${cat.name}`}
                    onClick={() => handleOpenEdit(cat)}
                  />
                  <IconButton
                    variant="delete"
                    aria-label={`Xóa danh mục ${cat.name}`}
                    onClick={() => handleDeletePrompt(cat.id)}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Thêm / Chỉnh sửa Danh mục Hệ thống */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingCategory ? 'Chỉnh sửa Danh mục Hệ thống' : 'Thêm Danh mục Mặc định Mới'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Tên danh mục"
            placeholder="Ví dụ: Tiền ăn hàng tháng, Học phí..."
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />

          <Select
            label="Loại danh mục"
            value={formData.type}
            onChange={(e) => setFormData({ ...formData, type: e.target.value })}
            options={[
              { label: 'Khoản chi tiêu (EXPENSE)', value: 'EXPENSE' },
              { label: 'Khoản thu nhập (INCOME)', value: 'INCOME' }
            ]}
          />

          {/* Chọn Icon */}
          <div>
            <label className="block text-xs font-bold text-secondary mb-2">
              Biểu tượng đại diện ({formData.icon})
            </label>
            <div className="grid grid-cols-7 gap-2 max-h-36 overflow-y-auto border-y border-border py-2">
              {ICON_OPTIONS.map((item) => {
                const isSelected = formData.icon === item.name;
                const IconCmp = item.icon;
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => setFormData({ ...formData, icon: item.name })}
                    title={item.label}
                    className={`h-10 rounded-control flex items-center justify-center transition-colors duration-150 ${
                      isSelected
                        ? 'bg-primary text-white'
                        : 'text-secondary hover:bg-sand/30 hover:text-primary dark:hover:bg-white/5'
                    }`}
                  >
                    <IconCmp className="w-5 h-5" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chọn Màu Sắc */}
          <div>
            <label className="block text-xs font-bold text-secondary mb-2">
              Mã màu hiển thị
            </label>
            <div className="flex flex-wrap gap-2.5 items-center">
              {CATEGORY_COLOR_OPTIONS.map((color) => {
                const isSelected = formData.color.toLowerCase() === color.value.toLowerCase();
                return (
                  <button
                    key={color.value}
                    type="button"
                    onClick={() => setFormData({ ...formData, color: color.value })}
                    aria-label={`Chọn màu ${color.name || color.value}`}
                    className={`h-6 w-6 rounded-full border border-border transition-colors duration-150 ${
                      isSelected ? 'ring-2 ring-primary ring-offset-2 ring-offset-surface' : ''
                    } ${color.className}`}
                  />
                );
              })}
            </div>
          </div>

          {/* Xem trước */}
          <div className="flex items-center gap-3 border-y border-border py-3">
            <div
              className={`w-10 h-10 rounded-16 flex items-center justify-center shrink-0 ${formColor.softClassName}`}
              style={formColor.hasCustomColor ? { backgroundColor: `${formColor.color}20` } : undefined}
            >
              {renderIcon(formData.icon, formData.color, 'w-5 h-5')}
            </div>
            <div>
              <p className="text-xs text-secondary font-bold">Xem trước hiển thị:</p>
              <p className="text-sm font-heading font-extrabold text-primary">
                {formData.name || 'Tên danh mục mẫu'}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>
              Hủy bỏ
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={createMutation.isPending || updateMutation.isPending}
            >
              {editingCategory ? 'Lưu thay đổi' : 'Tạo danh mục'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Dialog Xóa */}
      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={() => deleteMutation.mutate(deletingId)}
        title="Xóa danh mục hệ thống?"
        message="Hành động này sẽ xóa danh mục mặc định này khỏi hệ thống. Các giao dịch hiện có đã liên kết với danh mục này có thể bị ảnh hưởng. Bạn có chắc chắn muốn xóa?"
        confirmText="Xác nhận xóa"
        isDanger={true}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
