import React from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Bus,
  Coffee,
  Gamepad2,
  HandCoins,
  HeartPulse,
  Home,
  Laptop,
  MoreHorizontal,
  ShoppingBag,
  Tag,
  Utensils,
  GraduationCap
} from 'lucide-react';
import { getCategoryColorInfo } from '@/utils/chartTheme';
import { cn } from '@/utils/cn';

const categoryIcons = {
  Award,
  BookOpen,
  Briefcase,
  Bus,
  Coffee,
  Gamepad2,
  HandCoins,
  HeartPulse,
  Home,
  Laptop,
  MoreHorizontal,
  ShoppingBag,
  Utensils,
  GraduationCap
};

const sizes = {
  sm: 'h-7 w-7',
  md: 'h-9 w-9',
  lg: 'h-10 w-10'
};

export const CategoryIcon = ({ category, size = 'md', className = '' }) => {
  const colorInfo = getCategoryColorInfo(category);
  const Icon = categoryIcons[category?.icon] || Tag;

  return (
    <span
      className={cn(
        'category-icon inline-flex shrink-0 items-center justify-center rounded-lg',
        colorInfo.softClassName,
        sizes[size] || sizes.md,
        className
      )}
      style={{ '--category-color': colorInfo.color }}
      aria-hidden="true"
    >
      <Icon className={cn('h-4 w-4', colorInfo.textClassName)} />
    </span>
  );
};
