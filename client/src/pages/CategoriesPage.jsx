import { invalidateRelated } from '@/api/invalidate';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { categoryApi } from '@/api/finance';
import {
  PageHeader,
  Button,
  Input,
  Select,
  CategoryIcon,
  FormModal,
  ConfirmDialog,
  SegmentedControl,
  Skeleton,
  EmptyState,
  useToast,
  IconButton
} from '@/components/ui';
import { CATEGORY_COLOR_OPTIONS } from '@/utils/chartTheme';
import {
  Plus,
  Search,
  ChevronRight,
  LockKeyhole,
  ArrowDownLeft,
  ArrowUpRight,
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

const colorNames = {
  tangerine: 'cam', blue: 'xanh dương', purple: 'tím', cyan: 'xanh da trời',
  emerald: 'xanh ngọc', amber: 'hổ phách', pink: 'hồng', forest: 'xanh rừng',
  lime: 'xanh chanh', teal: 'xanh mòng két', coral: 'san hô', slate: 'xám'
};

const normalizeName = (value) => value.trim().toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/đ/g, 'd');

const CategoryLabel = ({ category }) => {
  const income = category.type === 'INCOME';
  const Direction = income ? ArrowDownLeft : ArrowUpRight;
  return (
    <>
      <CategoryIcon category={category} size="lg" />
      <div className="min-w-0">
        <p className="text-sm font-semibold [overflow-wrap:anywhere]">{category.name.trim() || 'Tên danh mục'}</p>
        <p className="mt-1 flex items-center gap-1 text-xs text-secondary">
          <Direction size={14} className={income ? 'text-success' : 'text-danger'} aria-hidden="true" />
          {income ? 'Thu nhập' : 'Chi tiêu'}
        </p>
      </div>
    </>
  );
};

const CategoryGroup = ({ title, categories, onEdit, onDelete }) => {
  if (!categories.length) return null;

  return (
    <section className="finance-panel category-group" aria-label={title}>
      <header className="flex items-center gap-2 border-b border-border px-4 py-3 sm:px-5">
        <h2 className="text-base">{title}</h2>
        <span className="text-sm tabular-nums text-secondary">({categories.length})</span>
        {!onEdit && <LockKeyhole className="ml-auto text-secondary" size={16} aria-label="Chỉ xem" />}
      </header>
      <ul>
        {categories.map((category) => (
          <li key={category.id}>
            <Link to={'/transactions?categoryId=' + encodeURIComponent(category.id)}
              className="category-link" aria-label={'Xem giao dịch của ' + category.name}>
              <CategoryLabel category={category} />
              <ChevronRight className="ml-auto shrink-0 text-secondary" size={16} aria-hidden="true" />
            </Link>
            {onEdit && (
              <div className="row-actions">
                <IconButton variant="edit" aria-label={'Sửa danh mục ' + category.name}
                  onClick={() => onEdit(category)} />
                <IconButton variant="delete" aria-label={'Xóa danh mục ' + category.name}
                  onClick={() => onDelete(category)} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

export const CategoriesPage = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const [activeTab, setActiveTab] = useState('ALL');
  const [search, setSearch] = useState('');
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

  const { data: res, isLoading, isError, refetch } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoryApi.list()
  });

  const categories = res?.data?.categories || [];

  const query = normalizeName(search);
  const filteredCategories = categories.filter((category) =>
    (activeTab === 'ALL' || category.type === activeTab) && normalizeName(category.name).includes(query)
  );
  const personal = [];
  const defaults = [];
  for (const category of filteredCategories) {
    if (category.isDefault || category.userId === null) defaults.push(category);
    else personal.push(category);
  }

  const saveMutation = useMutation({
    mutationFn: ({ data, record, mode }) => {
      if (mode === 'edit') {
        return categoryApi.update(record.id, data);
      }
      return categoryApi.create(data);
    },
    onSuccess: (_, variables) => {
      invalidateRelated(queryClient, 'categories');
      if (activeTab !== 'ALL') setActiveTab(variables.data.type);
      if (!normalizeName(variables.data.name).includes(query)) setSearch('');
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

  const openCreate = () => crudModal.openCreate({ type: activeTab === 'INCOME' ? 'INCOME' : 'EXPENSE' });

  return (
    <div className="category-page space-y-5">
      <PageHeader
        title="Danh mục"
        actions={<Button icon={Plus} onClick={openCreate}>Thêm danh mục</Button>}
      />

      <div className="category-toolbar">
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
        <Input
          type="search" icon={Search} placeholder="Tìm danh mục" aria-label="Tìm danh mục"
          value={search} onChange={(event) => setSearch(event.target.value)}
          className="h-10 placeholder:text-secondary" containerClassName="min-w-0 sm:max-w-xs"
        />
      </div>

      {isLoading ? (
        <div className="finance-panel space-y-4 p-5" role="status" aria-label="Đang tải danh mục">
          <Skeleton className="h-10" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : isError ? (
        <EmptyState className="finance-panel px-4 py-16" title="Không tải được danh mục"
          actionLabel="Thử lại" onAction={() => refetch()} />
      ) : filteredCategories.length === 0 ? (
        <EmptyState
          className="finance-panel px-4 py-16"
          title={query ? 'Không tìm thấy danh mục phù hợp' : 'Chưa có danh mục trong nhóm này'}
          action={query && <Button variant="outline" onClick={() => setSearch('')}>Xóa tìm kiếm</Button>}
        />
      ) : (
        <>
          <CategoryGroup
            title="Của bạn"
            categories={personal}
            onEdit={crudModal.openEdit}
            onDelete={crudModal.requestDelete}
          />
          <CategoryGroup title="Mặc định" categories={defaults} />
        </>
      )}

      <FormModal
        isOpen={crudModal.isOpen}
        onClose={crudModal.close}
        onSubmit={handleSave}
        title={crudModal.mode === 'edit' ? 'Chỉnh sửa danh mục' : 'Thêm danh mục'}
        maxWidth="max-w-md"
        isSubmitting={crudModal.isSubmitting}
        submitText={crudModal.mode === 'edit' ? 'Lưu thay đổi' : 'Tạo danh mục'}
      >
        <div className="flex items-center gap-3 rounded-control bg-background p-3" aria-label="Xem trước danh mục">
          <CategoryLabel category={crudModal.formData} />
        </div>
        <Input
          label="Tên danh mục" placeholder="Ví dụ: Cà phê sáng"
          value={crudModal.formData.name}
          onChange={(event) => crudModal.setField('name', event.target.value)}
          required
        />
        <Select label="Loại danh mục" value={crudModal.formData.type}
          onChange={(event) => crudModal.setField('type', event.target.value)}>
          <option value="EXPENSE">Chi tiêu</option>
          <option value="INCOME">Thu nhập</option>
        </Select>

        <fieldset className="category-picker">
          <legend>Biểu tượng</legend>
          <div>
            {ICON_OPTIONS.map(({ name, icon: Icon, label }) => (
              <button key={name} type="button" aria-label={label} title={label}
                aria-pressed={crudModal.formData.icon === name}
                onClick={() => crudModal.setField('icon', name)}>
                <Icon size={19} aria-hidden="true" />
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="category-picker category-colors">
          <legend>Màu sắc</legend>
          <div>
            {CATEGORY_COLOR_OPTIONS.map((color) => (
              <button key={color.value} type="button"
                title={colorNames[color.key]} aria-label={'Chọn màu ' + colorNames[color.key]}
                aria-pressed={crudModal.formData.color?.toUpperCase() === color.value}
                onClick={() => crudModal.setField('color', color.value)}>
                <span style={{ backgroundColor: color.color }} />
              </button>
            ))}
          </div>
        </fieldset>
      </FormModal>

      <ConfirmDialog
        isOpen={crudModal.isDeleteConfirmationOpen}
        onClose={crudModal.cancelDelete}
        onConfirm={() => deleteMutation.mutate(crudModal.deleteTarget.id)}
        title="Xóa danh mục"
        message={`Xóa danh mục “${crudModal.deleteTarget?.name}”? Bạn chỉ có thể xóa danh mục chưa có giao dịch.`}
        confirmText="Xóa danh mục"
        isDanger
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
