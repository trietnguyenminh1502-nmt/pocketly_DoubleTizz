import { z } from 'zod';
import { MAX_VND_AMOUNT } from '../../../shared/validationLimits.js';

export const vndAmount = z.number().finite()
  .int('Số tiền VND phải là số nguyên')
  .max(MAX_VND_AMOUNT, 'Số tiền vượt giới hạn 9.999.999.999.999 ₫');
