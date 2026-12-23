import { jest, it, expect } from '@jest/globals';

import express from 'express';
import request from 'supertest';
import { ReportController } from '../src/controllers/report.controller.js';
it.each(['getSpendingByCategory', 'getTrends', 'getTopCategories', 'exportExcel'])(
  '[DASH-012] %s rejects malformed query before service use',
  async (method) => {
    const next = jest.fn();
    await ReportController[method]({ query: { month: '13' }, user: { id: 'qa' } }, {}, next);
    expect(next.mock.lastCall[0].name).toBe('ZodError');
  }
);
it('[AUTH-012] blocks request 31 at the shared auth limiter', async () => {
  const { default: authRoutes } = await import('../src/routes/auth.routes.js');
  const app = express();
  app.use(express.json());
  app.use('/auth', authRoutes);
  app.use((err, req, res, _next) =>
    res.status(err.name === 'ZodError' ? 400 : 500).json({ message: 'invalid' })
  );
  for (let i = 0; i < 30; i++)
    expect((await request(app).post('/auth/login').send({})).status).toBe(400);
  const blocked = await request(app).post('/auth/login').send({});
  expect(blocked.status).toBe(429);
  expect(blocked.body.success).toBe(false);
  const clock = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 15 * 60 * 1000 + 1);
  try {
    expect((await request(app).post('/auth/login').send({})).status).toBe(400);
  } finally {
    clock.mockRestore();
  }
});

import { reportQuerySchema } from '../src/validators/report.validator.js';
it.each([
  { month: 0 },
  { month: 13 },
  { year: 2019 },
  { year: 2101 },
  { fromMonth: 12, toMonth: 1 },
  { fromMonth: 1 },
  { months: 13 },
  { limit: 0 },
  { month: '1oops' },
])('[DASH-012] invalid report query %p', (query) =>
  expect(reportQuerySchema.safeParse(query).success).toBe(false)
);
it.each([{ month: 1, year: 2020 }, { month: 12, year: 2100 }, { fromMonth: 1, toMonth: 12 }, {}])(
  '[DASH-012] valid report query %p',
  (query) => expect(reportQuerySchema.safeParse(query).success).toBe(true)
);
it.each(['=1+1', '+1', '-1', '@SUM(1,2)', '  =1+1'])(
  '[TX-044] neutralizes CSV formula prefix %s',
  async (note) => {
    query.mockResolvedValue([
      { id: randomUUID(), date: new Date(), type: 'EXPENSE', amount: 100, note },
    ]);
    expect((await TransactionService.exportToCSV('qa', {})).toString()).toContain(
      '"\'' + note + '"'
    );
  }
);
it('[AUTH-002] normalizes uppercase email', () =>
  expect(
    registerSchema.parse({
      fullName: 'Nguyễn An',
      email: 'QA@EXAMPLE.COM',
      password: 'QaPassword123',
    }).email
  ).toBe('qa@example.com'));

import { randomUUID } from 'node:crypto';
import { registerSchema, updateProfileSchema } from '../src/validators/auth.validator.js';
import { createWalletSchema } from '../src/validators/wallet.validator.js';
import { createCategorySchema } from '../src/validators/category.validator.js';
import { createSavingGoalSchema } from '../src/validators/savingGoal.validator.js';
import { createBudgetSchema } from '../src/validators/budget.validator.js';
import {
  createTransactionSchema,
  transactionFilterSchema,
} from '../src/validators/transaction.validator.js';
const transaction = {
  walletId: randomUUID(),
  categoryId: randomUUID(),
  type: 'EXPENSE',
  amount: 100,
};
it.each([1, 2, 100, 101])('[AUTH-003] name length %i', (n) => {
  expect(
    registerSchema.safeParse({
      fullName: 'a'.repeat(n),
      email: 'qa@example.com',
      password: 'QaPassword123',
    }).success
  ).toBe(n >= 2 && n <= 100);
});
it.each([
  [
    'AUTH-003',
    () => registerSchema,
    { fullName: '   ', email: 'qa@example.com', password: 'QaPassword123' },
  ],
  ['AUTH-020', () => updateProfileSchema, { fullName: '   ' }],
  ['WB-002', () => createWalletSchema, { name: '   ' }],
  [
    'WB-019',
    () => createCategorySchema,
    { name: '   ', type: 'EXPENSE', color: '#123456', icon: 'Tag' },
  ],
  ['WB-021', () => createSavingGoalSchema, { title: '   ', targetAmount: 100 }],
])('[%s] rejects whitespace-only names', (_id, schema, data) =>
  expect(schema().safeParse(data).success).toBe(false)
);
it.each(['abc', null, true, '100'])('[TX-009] rejects wrong amount type %p', (amount) =>
  expect(createTransactionSchema.safeParse({ ...transaction, amount }).success).toBe(false)
);
it.each([
  ['2028-02-29', true],
  ['2027-02-29', false],
  ['2026-04-31', false],
  ['2026-12-01oops', false],
  ['not-a-date', false],
])('[TX-014] calendar date %s', (date, valid) =>
  expect(createTransactionSchema.safeParse({ ...transaction, date }).success).toBe(valid)
);
it.each([499, 500, 501])('[TX-011] API note length %i', (n) =>
  expect(createTransactionSchema.safeParse({ ...transaction, note: 'á'.repeat(n) }).success).toBe(
    n <= 500
  )
);
it.each([0, 1, -1, 1.5])('[TX-042] page %p', (page) =>
  expect(transactionFilterSchema.safeParse({ page }).success).toBe(
    Number.isInteger(page) && page > 0
  )
);
it.each([0, 1, 100, 101])('[TX-042] limit %p', (limit) =>
  expect(transactionFilterSchema.safeParse({ limit }).success).toBe(limit >= 1 && limit <= 100)
);
it.each([
  { startDate: 'bad' },
  { startDate: '2027-02-29' },
  { startDate: '2026-12-31', endDate: '2026-12-01' },
  { minAmount: 200, maxAmount: 100 },
  { minAmount: -1 },
])('[TX-038] rejects invalid range %p', (data) =>
  expect(transactionFilterSchema.safeParse(data).success).toBe(false)
);
it.each([0, 1, 12, 13])('[WB-012] budget month %i', (month) =>
  expect(createBudgetSchema.safeParse({ month, year: 2026, amount: 100 }).success).toBe(
    month >= 1 && month <= 12
  )
);
it.each([2019, 2020, 2100, 2101])('[WB-012] budget year %i', (year) =>
  expect(createBudgetSchema.safeParse({ month: 1, year, amount: 100 }).success).toBe(
    year >= 2020 && year <= 2100
  )
);
it.each([0, 1, 80, 100, 101, 1.5])('[WB-013] threshold %p', (alertThreshold) =>
  expect(
    createBudgetSchema.safeParse({ month: 1, year: 2026, amount: 100, alertThreshold }).success
  ).toBe(Number.isInteger(alertThreshold) && alertThreshold >= 1 && alertThreshold <= 100)
);
const query = jest.fn();
jest.unstable_mockModule('../src/config/prisma.js', () => ({
  prisma: {
    transaction: {
      count: jest.fn().mockResolvedValue(1),
      findMany: query,
      groupBy: jest.fn().mockResolvedValue([]),
    },
  },
}));
const { TransactionService } = await import('../src/services/transaction.service.js');
it('[TX-040] ties use stable secondary ordering', async () => {
  query.mockResolvedValue([]);
  await TransactionService.listTransactions('qa', { sortBy: 'amount', order: 'asc' });
  expect(query.mock.lastCall[0].orderBy).toEqual([{ amount: 'asc' }, { id: 'asc' }]);
});
it('[TX-044] CSV escapes every text cell and neutralizes spreadsheet formulas', async () => {
  query.mockResolvedValue([
    {
      id: randomUUID(),
      date: new Date(),
      type: 'EXPENSE',
      amount: 100,
      category: { name: 'Quần áo, "mới"' },
      wallet: { name: '=1+1' },
      note: '@SUM(1,2)\nNguyễn',
    },
  ]);
  const csv = (await TransactionService.exportToCSV('qa', {})).toString();
  expect(csv).toContain('"Quần áo, ""mới"""');
  expect(csv).toContain('"\'=1+1"');
  expect(csv).toContain('"\'@SUM(1,2)\nNguyễn"');
});
