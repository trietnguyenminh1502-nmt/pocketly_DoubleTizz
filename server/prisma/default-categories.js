import { TransactionType } from '@prisma/client';

export const DEFAULT_CATEGORIES = [
  // Expense categories: Bảng màu đa dạng, tương phản cao, dễ phân biệt
  { name: 'Ăn uống', icon: 'Utensils', color: '#FF6A2B', type: TransactionType.EXPENSE, isDefault: true },             // Cam tươi
  { name: 'Tiền thuê trọ', icon: 'Home', color: '#3B82F6', type: TransactionType.EXPENSE, isDefault: true },          // Xanh dương
  { name: 'Mua sắm cá nhân', icon: 'ShoppingBag', color: '#8B5CF6', type: TransactionType.EXPENSE, isDefault: true }, // Tím
  { name: 'Di chuyển', icon: 'Bus', color: '#06B6D4', type: TransactionType.EXPENSE, isDefault: true },               // Xanh lơ (Cyan)
  { name: 'Học tập & Giáo trình', icon: 'GraduationCap', color: '#10B981', type: TransactionType.EXPENSE, isDefault: true }, // Xanh ngọc lục bảo
  { name: 'Giải trí & Phim ảnh', icon: 'Gamepad2', color: '#F59E0B', type: TransactionType.EXPENSE, isDefault: true }, // Vàng nghệ (Amber)
  { name: 'Sức khỏe & Y tế', icon: 'HeartPulse', color: '#EC4899', type: TransactionType.EXPENSE, isDefault: true },   // Hồng cánh sen

  // Income categories (green / mint / lime tones)
  { name: 'Lương đi làm', icon: 'Briefcase', color: '#123D2F', type: TransactionType.INCOME, isDefault: true },
  { name: 'Trợ cấp gia đình', icon: 'HandCoins', color: '#2D6A4F', type: TransactionType.INCOME, isDefault: true },
  { name: 'Việc làm thêm / Freelance', icon: 'Laptop', color: '#40916C', type: TransactionType.INCOME, isDefault: true },
  { name: 'Học bổng & Thưởng', icon: 'Award', color: '#52B788', type: TransactionType.INCOME, isDefault: true }
];
