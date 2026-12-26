import { jest, it, expect, beforeEach, afterEach, afterAll } from '@jest/globals';
import { randomUUID } from 'node:crypto';

it.each(['get', 'patch', 'delete'])(
  '[TX-018] invalid transaction ID via %s is controlled',
  async (method) => {
    const response = await api(
      method,
      '/transactions/not-a-uuid',
      method === 'patch' ? { note: 'QA' } : undefined
    );
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).toBeLessThan(500);
  }
);

import request from 'supertest';
import ExcelJS from 'exceljs';
import { prisma } from '../src/config/prisma.js';
import { generateAccessToken } from '../src/utils/token.js';
import { TransactionService } from '../src/services/transaction.service.js';
import { WalletService } from '../src/services/wallet.service.js';
const mail = jest.fn().mockResolvedValue();
jest.unstable_mockModule('../src/utils/mailer.js', () => ({
  sendOtpEmail: mail,
  sendPasswordResetEmail: mail,
  verifyPasswordResetDelivery: jest.fn(),
  verifyPasswordResetDelivery: jest.fn(),
}));
const { default: app } = await import('../src/app.js');
let owner, wallet, category, token;
beforeEach(async () => {
  if (!process.env.DATABASE_URL?.includes('/pocketly_p0_qa?'))
    throw Error('Isolated QA database required');
  owner = await prisma.user.create({
    data: {
      email: randomUUID() + '@example.com',
      fullName: 'P1 Nguyễn An',
      passwordHash: 'qa-placeholder',
      emailVerified: true,
    },
  });
  wallet = await prisma.wallet.create({
    data: { userId: owner.id, name: 'P1 Tiền mặt', balance: 1000000 },
  });
  category = await prisma.category.create({
    data: { userId: owner.id, name: 'Quần áo', type: 'EXPENSE', icon: 'Tag', color: '#123456' },
  });
  token = generateAccessToken({ userId: owner.id, role: 'USER' });
});
afterEach(async () => {
  await prisma.user.delete({ where: { id: owner.id } });
});
afterAll(() => prisma.$disconnect());
const api = (method, path, body) =>
  request(app)[method]('/api/v1' + path)
    .set('Authorization', 'Bearer ' + token)
    .send(body);
const data = (extra = {}) => ({
  walletId: wallet.id,
  categoryId: category.id,
  type: 'EXPENSE',
  amount: 100,
  date: '2026-12-01',
  ...extra,
});
const create = (extra) => TransactionService.createTransaction(owner.id, data(extra));
it('[TX-035] case-insensitive search trims whitespace and preserves Unicode', async () => {
  await create({ note: 'Quần áo mới' });
  const result = await api('get', '/transactions?search=' + encodeURIComponent('  QUẦN ÁO  '));
  expect(result.status).toBe(200);
  expect(result.body.data.meta.total).toBe(1);
});
it('[TX-039] inclusive amount filters and summary cover the full result', async () => {
  for (const amount of [99999, 100000, 200000, 200001]) await create({ amount });
  const result = await api('get', '/transactions?minAmount=100000&maxAmount=200000&limit=1');
  expect(result.status).toBe(200);
  expect(result.body.data.meta).toMatchObject({ total: 2, totalExpense: 300000 });
  expect(result.body.data.transactions).toHaveLength(1);
});
it.each([0, 1, 20, 21])('[TX-041] list pagination at %i rows', async (n) => {
  if (n)
    await prisma.transaction.createMany({
      data: Array.from({ length: n }, () => ({ ...data(), userId: owner.id, date: new Date() })),
    });
  const result = await api('get', '/transactions?limit=20');
  expect(result.status).toBe(200);
  expect(result.body.data.meta.totalPages).toBe(Math.ceil(n / 20));
  expect(result.body.data.transactions).toHaveLength(Math.min(20, n));
});
it.each(['date', 'amount', 'createdAt'])(
  '[TX-040] stable %s pagination has no duplicate or missing IDs',
  async (sortBy) => {
    for (let i = 0; i < 5; i++) await create({ note: 'Quần áo ' + i });
    const all = await TransactionService.listTransactions(owner.id, {
      sortBy,
      order: 'asc',
      limit: 100,
    });
    const ids = [];
    for (let page = 1; page <= 3; page++) {
      const r = await TransactionService.listTransactions(owner.id, {
        sortBy,
        order: 'asc',
        limit: 2,
        page,
      });
      ids.push(...r.transactions.map((t) => t.id));
    }
    expect(ids).toEqual(all.transactions.map((t) => t.id));
    expect(new Set(ids).size).toBe(5);
  }
);
it.each(['2027-02-29', '2026-04-31', '2026-12-01oops'])(
  '[TX-014] invalid date %s is rejected before writing',
  async (date) => {
    expect((await api('post', '/transactions', data({ date }))).status).toBe(400);
    expect(await prisma.transaction.count({ where: { userId: owner.id } })).toBe(0);
    expect(Number((await prisma.wallet.findUnique({ where: { id: wallet.id } })).balance)).toBe(
      1000000
    );
  }
);
it.each([
  '/reports/category-spending?month=13',
  '/reports/trends?fromMonth=12&toMonth=1',
  '/reports/top-categories?limit=0',
  '/reports/export/excel?year=2101',
])('[DASH-012] API rejects %s', async (endpoint) =>
  expect((await api('get', endpoint)).status).toBe(400)
);
it('[WB-003] wallet rename and icon update retain balance and history reference', async () => {
  const tx = await create();
  await WalletService.updateWallet(owner.id, wallet.id, { name: 'Ví Nguyễn', icon: 'Banknote' });
  const saved = await TransactionService.getTransactionById(owner.id, tx.id);
  expect(saved.wallet.name).toBe('Ví Nguyễn');
  expect(Number((await prisma.wallet.findUnique({ where: { id: wallet.id } })).balance)).toBe(
    999900
  );
});
it('[TX-044 TX-012] CSV escaping and Excel text preserve real Unicode financial records', async () => {
  await prisma.category.update({ where: { id: category.id }, data: { name: 'Quần áo, "mới"' } });
  await prisma.wallet.update({ where: { id: wallet.id }, data: { name: '=1+1' } });
  await create({ note: '@SUM(1,2)\nĂn uống 🎄' });
  const csv = (await TransactionService.exportToCSV(owner.id, {})).toString();
  expect(csv.startsWith('\uFEFF')).toBe(true);
  expect(csv).toContain('"Quần áo, ""mới"""');
  expect(csv).toContain('"\'=1+1"');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await TransactionService.exportToExcel(owner.id, {}));
  expect(workbook.worksheets[0].getRow(2).getCell(7).value).toBe('@SUM(1,2)\nĂn uống 🎄');
  expect(workbook.worksheets[0].getRow(2).getCell(5).type).toBe(ExcelJS.ValueType.String);
});
it.each([499, 500, 501])('[TX-011] API note length %i without silent truncation', async (n) => {
  const response = await api('post', '/transactions', data({ note: 'á'.repeat(n) }));
  expect(response.status).toBe(n <= 500 ? 201 : 400);
  if (n <= 500) expect(response.body.data.transaction.note).toHaveLength(n);
});
