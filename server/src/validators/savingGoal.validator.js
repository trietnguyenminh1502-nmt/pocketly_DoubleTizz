import { z } from 'zod';
import { dateStringSchema } from './date.validator.js';
import { vndAmount } from './money.validator.js';

const targetAmount = vndAmount.positive('Mục tiêu số tiền phải lớn hơn 0');

export const createSavingGoalSchema = z.object({
  title: z.string().trim().min(1, 'Tiêu đề mục tiêu là bắt buộc').max(100),
  targetAmount,
  currentAmount: vndAmount.nonnegative('Số tiền đã có không được âm').default(0).optional(),
  deadline: dateStringSchema.nullable().optional()
});

export const updateSavingGoalSchema = z.object({
  title: z.string().trim().min(1).max(100).optional(),
  targetAmount: targetAmount.optional(),
  deadline: dateStringSchema.nullable().optional()
});

export const contributeGoalSchema = z.object({
  amount: vndAmount.positive('Số tiền tích lũy thêm phải lớn hơn 0'),
  walletId: z.string().uuid().optional() // Nếu truyền walletId thì trừ tiền từ ví tương ứng
});
