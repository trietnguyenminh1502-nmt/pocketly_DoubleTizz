import { z } from 'zod';

// Reject calendar rollover (for example February 29 in a non-leap year).
export const dateStringSchema = z.string().refine((value) => {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !z.string().datetime({ offset: true }).safeParse(value).success
  )
    return false;
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  const days = [
    31,
    year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  return month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1];
}, 'Ngày không hợp lệ');
