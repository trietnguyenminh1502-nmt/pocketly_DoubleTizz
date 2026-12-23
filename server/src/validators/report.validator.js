import { z } from 'zod';

const integer = (min, max) => z.coerce.number().int().min(min).max(max).optional();
export const reportQuerySchema = z
  .object({
    month: integer(1, 12),
    year: integer(2020, 2100),
    fromMonth: integer(1, 12),
    toMonth: integer(1, 12),
    months: integer(1, 12),
    limit: integer(1, 100),
  })
  .superRefine((value, ctx) => {
    if (
      (value.fromMonth !== undefined) !== (value.toMonth !== undefined) ||
      (value.fromMonth !== undefined && value.fromMonth > value.toMonth)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['toMonth'],
        message: 'Khoảng tháng không hợp lệ',
      });
    }
  });
