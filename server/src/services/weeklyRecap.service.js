import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { dateBoundary, ledgerLink } from '../utils/ledgerLink.js';
import { formatDate, formatDateInput, formatVND } from '../../../shared/formatters.js';
import { dateStringSchema } from '../validators/date.validator.js';

export function weekRange(now, offset = 0) {
  const weekday = (now.getDay() + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - weekday + offset * 7);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  return { startDate: formatDateInput(monday), endDate: formatDateInput(sunday) };
}

export function explicitWeek(text) {
  const dates = [...text.matchAll(/\b(\d{2})\/(\d{2})\/(\d{4})\b/g)]
    .map(([, day, month, year]) => `${year}-${month}-${day}`);
  if (!dates.length) return undefined;
  if (dates.length !== 2 || !dates.every(date => dateStringSchema.safeParse(date).success) ||
      Date.parse(dates[1]) - Date.parse(dates[0]) !== 6 * 86400000) return null;
  return { startDate: dates[0], endDate: dates[1] };
}

export async function weeklyRecap(userId, period, db = prisma) {
  const rows = await db.transaction.groupBy({
    by: ['type', 'categoryId'],
    where: { userId, date: { gte: dateBoundary(period.startDate), lte: dateBoundary(period.endDate, true) } },
    _sum: { amount: true },
    _count: { _all: true }
  });
  const zero = new Prisma.Decimal(0);
  const totals = { INCOME: zero, EXPENSE: zero };
  let count = 0;
  for (const row of rows) {
    totals[row.type] = totals[row.type].plus(row._sum.amount ?? zero);
    count += row._count._all;
  }
  const top = rows.filter(row => row.type === 'EXPENSE' && row._sum.amount?.gt(0))
    .sort((a, b) => b._sum.amount.comparedTo(a._sum.amount) || a.categoryId.localeCompare(b.categoryId))
    .slice(0, 3);
  const categories = top.length ? await db.category.findMany({
    where: { id: { in: top.map(row => row.categoryId) }, OR: [{ userId }, { userId: null }] },
    select: { id: true, name: true }
  }) : [];
  const names = new Map(categories.map(category => [category.id, category.name]));
  const money = amount => formatVND(BigInt(amount.toFixed(0)));
  const totalLine = `Thu ${money(totals.INCOME)} · Chi ${money(totals.EXPENSE)} · Chênh lệch ${money(totals.INCOME.minus(totals.EXPENSE))}`;
  const highlights = top.map(row => ({ ...row, name: names.get(row.categoryId) || 'Khác', amount: money(row._sum.amount) }));
  const title = `Tổng kết thu chi · ${formatDate(dateBoundary(period.startDate))} – ${formatDate(dateBoundary(period.endDate))}`;
  return {
    title, totalLine, count, highlights,
    transactionLinks: [
      ledgerLink('Khoản thu', { ...period, type: 'INCOME' }),
      ledgerLink('Khoản chi', { ...period, type: 'EXPENSE' }),
      ...highlights.map(row => ledgerLink(row.name, { ...period, type: 'EXPENSE', categoryId: row.categoryId }))
    ]
  };
}
