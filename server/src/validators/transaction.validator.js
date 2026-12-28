import { z } from 'zod';
import { dateStringSchema } from './date.validator.js';
import { vndAmount } from './money.validator.js';
import { TRANSACTION_NOTE_LIMIT } from '../../../shared/validationLimits.js';

export const createTransactionSchema = z.object({
  walletId: z.string().uuid('Mã ví không hợp lệ'),
  categoryId: z.string().uuid('Mã danh mục không hợp lệ'),
  type: z.enum(['INCOME', 'EXPENSE'], {
    errorMap: () => ({ message: 'Loại giao dịch phải là INCOME hoặc EXPENSE' })
  }),
  amount: vndAmount.positive('Số tiền giao dịch phải lớn hơn 0'),
  note: z.string().max(TRANSACTION_NOTE_LIMIT).optional().nullable(),
  date: dateStringSchema.optional(),
  chatDraftId: z.string().uuid().optional()
});

export const updateTransactionSchema = createTransactionSchema.omit({ chatDraftId: true }).partial();

export const bulkDeleteTransactionSchema = z.object({
  ids: z.array(z.string().uuid()).min(1, 'Danh sách mã giao dịch không được để trống')
});

const emptyToUndefined = (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val);
const uuidListFilter = z.preprocess(value => {
  const input = emptyToUndefined(value);
  return typeof input === 'string' ? input.split(',') : input;
}, z.array(z.string().uuid()).min(1).optional());
const booleanFilter = z.preprocess(emptyToUndefined, z.enum(['true', 'false']).transform(value => value === 'true').optional());

export const transactionFilterSchema = z.object({
  startDate: z.preprocess(emptyToUndefined, dateStringSchema.optional()),
  endDate: z.preprocess(emptyToUndefined, dateStringSchema.optional()),
  categoryId: z.preprocess(emptyToUndefined, z.string().uuid().optional()),
  type: z.preprocess(emptyToUndefined, z.enum(['INCOME', 'EXPENSE']).optional()),
  walletId: z.preprocess(emptyToUndefined, z.string().uuid().optional()),
  walletIds: uuidListFilter,
  excludeCategoryIds: uuidListFilter,
  minAmount: z.preprocess(emptyToUndefined, z.coerce.number().finite().nonnegative().optional()),
  maxAmount: z.preprocess(emptyToUndefined, z.coerce.number().finite().nonnegative().optional()),
  minExclusive: booleanFilter,
  maxExclusive: booleanFilter,
  search: z.preprocess(emptyToUndefined, z.string().optional()),
  sortBy: z.preprocess(emptyToUndefined, z.enum(['date', 'amount', 'createdAt']).default('date').optional()),
  order: z.preprocess(emptyToUndefined, z.enum(['asc', 'desc']).default('desc').optional()),
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().default(1).optional()),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().max(100).default(20).optional())
}).superRefine((value, context) => {
  if (value.walletId && value.walletIds) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['walletIds'], message: 'Chỉ dùng một bộ lọc ví' });
  }
  if (value.minExclusive && value.minAmount === undefined) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['minAmount'], message: 'Cần nhập số tiền tối thiểu' });
  }
  if (value.maxExclusive && value.maxAmount === undefined) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['maxAmount'], message: 'Cần nhập số tiền tối đa' });
  }
  if (value.minAmount !== undefined && value.maxAmount !== undefined && value.minAmount > value.maxAmount) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['maxAmount'], message: 'Số tiền tối đa phải lớn hơn hoặc bằng tối thiểu' });
  }
  if (value.startDate && value.endDate && new Date(value.startDate) > new Date(value.endDate)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['endDate'], message: 'Ngày kết thúc phải từ ngày bắt đầu trở đi' });
  }
});
