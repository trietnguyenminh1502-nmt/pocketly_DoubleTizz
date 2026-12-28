import { jest } from '@jest/globals';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import ExcelJS from 'exceljs';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/prisma.js';
import { generateAccessToken } from '../src/utils/token.js';
import { TransactionService } from '../src/services/transaction.service.js';
import { WalletService } from '../src/services/wallet.service.js';
import { SavingGoalService } from '../src/services/savingGoal.service.js';
import { BudgetService } from '../src/services/budget.service.js';
import { ReportService } from '../src/services/report.service.js';
import { MAX_VND_AMOUNT } from '../../shared/validationLimits.js';

const sendOtpEmail = jest.fn();
const sendPasswordResetEmail = jest.fn();
jest.unstable_mockModule('../src/utils/mailer.js', () => ({
  sendOtpEmail,
  sendPasswordResetEmail,
  verifyPasswordResetDelivery: jest.fn(),
  verifyPasswordResetDelivery: jest.fn(),
}));
const { default: app } = await import('../src/app.js');

beforeAll(() => {
  if (!process.env.DATABASE_URL?.includes('/pocketly_p0_qa?'))
    throw Error('Run P0 integration tests on the isolated pocketly_p0_qa database.');
});
let owner, other, wallets, categories, foreign, token, passwordHash;
const users = [];
const createOwner = async (role = 'USER') => {
  const user = await prisma.user.create({
    data: {
      email: randomUUID() + '@example.com',
      fullName: 'P0 QA Nguyễn An',
      passwordHash,
      emailVerified: true,
      role,
      wallets: {
        create: [
          { name: 'Tiền mặt', balance: 1000000 },
          { name: 'Ngân hàng', balance: 500000 },
        ],
      },
      categories: {
        create: [
          { name: 'Ăn uống', type: 'EXPENSE', icon: 'Tag', color: '#123456' },
          { name: 'Thu nhập', type: 'INCOME', icon: 'Tag', color: '#123456' },
        ],
      },
    },
    include: { wallets: true, categories: true },
  });
  users.push(user.id);
  return user;
};
beforeAll(async () => {
  passwordHash = await bcrypt.hash('QaPassword123', 4);
});
beforeEach(async () => {
  owner = await createOwner();
  other = await createOwner();
  wallets = owner.wallets;
  categories = owner.categories;
  foreign = other.categories.find((c) => c.type === 'EXPENSE');
  token = generateAccessToken({ userId: owner.id, role: 'USER' });
  sendOtpEmail.mockClear();
  sendPasswordResetEmail.mockClear();
});
afterEach(async () => {
  jest.restoreAllMocks();
  await prisma.user.deleteMany({ where: { id: { in: users.splice(0) } } });
});
afterAll(() => prisma.$disconnect());
const authRequest = (method, url, body, auth = token) => {
  const operation = request(app)
    [method]('/api/v1' + url)
    .set('Authorization', 'Bearer ' + auth);
  return body === undefined ? operation : operation.send(body);
};
const expenseCategory = () => categories.find((c) => c.type === 'EXPENSE');
const incomeCategory = () => categories.find((c) => c.type === 'INCOME');
const txData = (overrides = {}) => ({
  walletId: wallets[0].id,
  categoryId: expenseCategory().id,
  type: 'EXPENSE',
  amount: 100000,
  date: new Date().toISOString(),
  ...overrides,
});
const createTx = (overrides) => TransactionService.createTransaction(owner.id, txData(overrides));
const balance = async (id = wallets[0].id) =>
  Number((await prisma.wallet.findUnique({ where: { id } })).balance);
const goal = () =>
  SavingGoalService.createGoal(owner.id, { title: 'QA Laptop', targetAmount: 2000000 });
const expect4xx = (response) => expect(response.status).toBeGreaterThanOrEqual(400);

it('[TX-001 TX-002 DASH-001] records income/expense and reconciles F0', async () => {
  await authRequest(
    'post',
    '/transactions',
    txData({ type: 'INCOME', categoryId: incomeCategory().id, amount: 500000 })
  ).expect(201);
  await authRequest('post', '/transactions', txData()).expect(201);
  await authRequest(
    'post',
    '/transactions',
    txData({ walletId: wallets[1].id, amount: 200000 })
  ).expect(201);
  expect(await balance()).toBe(1400000);
  expect(await balance(wallets[1].id)).toBe(300000);
  const summary = await ReportService.getSummary(owner.id);
  expect(summary).toMatchObject({
    totalBalance: 1700000,
    currentMonth: { income: 500000, expense: 300000, netSavings: 200000 },
  });
});
it.each([0, -1, -122000, 0.001, 10000.75])('[TX-005 DEMO-M11] rejects invalid VND amount %s', async (amount) => {
  await authRequest('post', '/transactions', txData({ amount })).expect(400);
  expect(await balance()).toBe(1000000);
  expect(await prisma.transaction.count({ where: { userId: owner.id } })).toBe(0);
});
it.each(['walletId', 'categoryId', 'amount', 'type'])(
  '[TX-004] rejects missing %s',
  async (field) => {
    const data = txData();
    delete data[field];
    await authRequest('post', '/transactions', data).expect(400);
    expect(await prisma.transaction.count({ where: { userId: owner.id } })).toBe(0);
  }
);
it('[TX-007] accepts largest in-range amount and rejects overflow with controlled 4xx', async () => {
  await prisma.wallet.update({ where: { id: wallets[0].id }, data: { balance: 0 } });
  await authRequest('post', '/transactions', txData({
    type: 'INCOME', categoryId: incomeCategory().id, amount: MAX_VND_AMOUNT,
  })).expect(201);
  expect(await balance()).toBe(MAX_VND_AMOUNT);
  const overflow = await authRequest('post', '/transactions', txData({ amount: 10000000000000 }));
  expect(overflow.status).toBe(400);
});
it('[DEMO-M09 DEMO-M10] rejects an opening overdraft and concurrent expenses exceeding a shared balance', async () => {
  await authRequest('post', '/wallets', { name: 'Ví âm QA', balance: -1 }).expect(400);
  const attempts = await Promise.all([1, 2].map(() => authRequest('post', '/transactions', txData({ amount: 600000 }))));
  expect(attempts.map(res => res.status).sort()).toEqual([201, 400]);
  expect(await balance()).toBe(400000);
  expect(await prisma.transaction.count({ where: { userId: owner.id } })).toBe(1);
});
it('[TX-019] rejects 500 from a 400 cash balance, then accepts exactly 400', async () => {
  await prisma.wallet.update({ where: { id: wallets[0].id }, data: { balance: 400 } });
  await authRequest('post', '/transactions', txData({ amount: 500 })).expect(400);
  expect(await balance()).toBe(400);
  expect(await prisma.transaction.count({ where: { userId: owner.id } })).toBe(0);
  await authRequest('post', '/transactions', txData({ amount: 400 })).expect(201);
  expect(await balance()).toBe(0);
});
it('[SYS-014] an expired database write returns 503 and is not replayed', async () => {
  const write = jest.spyOn(prisma, '$transaction').mockRejectedValueOnce(Object.assign(
    new Error('Transaction already closed: expired transaction'), { code: 'P2028' },
  ));
  await authRequest('post', '/transactions', txData({ amount: 500 })).expect(503);
  expect(write).toHaveBeenCalledTimes(1);
  expect(await balance()).toBe(1000000);
  expect(await prisma.transaction.count({ where: { userId: owner.id } })).toBe(0);
});
it.each(['minAmount=-1', 'maxAmount=-1', 'minAmount=500&maxAmount=400', 'startDate=2026-10-31&endDate=2026-10-01'])(
  '[TX] rejects invalid bounds in both transaction list and exports: %s', async (query) => {
    for (const route of ['/transactions', '/transactions/export/csv', '/transactions/export/excel']) {
      await authRequest('get', route + '?' + query).expect(400);
    }
  }
);
it('[DEMO-M10] rejects edit, delete and bulk delete that would overdraw, and preserves valid edits', async () => {
  await createTx({ amount: 990000 });
  const income = await createTx({ type: 'INCOME', categoryId: incomeCategory().id, amount: 100000 });
  const expense = await createTx({ amount: 85000 });
  expect(await balance()).toBe(25000);
  await authRequest('patch', '/transactions/' + expense.id, { amount: 110001 }).expect(400);
  await authRequest('delete', '/transactions/' + income.id).expect(400);
  await authRequest('post', '/transactions/bulk-delete', { ids: [income.id] }).expect(400);
  await authRequest('patch', '/transactions/' + income.id, { note: 'Chỉ đổi ghi chú' }).expect(200);
  expect(await balance()).toBe(25000);
  expect(await prisma.transaction.count({ where: { userId: owner.id } })).toBe(3);
  await authRequest('post', '/transactions/bulk-delete', { ids: [income.id, expense.id] }).expect(200);
  expect(await balance()).toBe(10000);
});
it('[TX-008] rolls back a transaction whose resulting wallet balance overflows', async () => {
  await prisma.wallet.update({
    where: { id: wallets[0].id },
    data: { balance: '9999999999999.99' },
  });
  const response = await authRequest(
    'post',
    '/transactions',
    txData({ type: 'INCOME', categoryId: incomeCategory().id, amount: 1 })
  );
  expect(response.status).toBe(400);
  expect(await prisma.transaction.count({ where: { userId: owner.id } })).toBe(0);
  expect(String((await prisma.wallet.findUnique({ where: { id: wallets[0].id } })).balance)).toBe(
    '9999999999999.99'
  );
});
it('[TX-016] rejects a category whose type differs on create and edit', async () => {
  await authRequest('post', '/transactions', txData({ categoryId: incomeCategory().id })).expect(
    400
  );
  const original = await createTx();
  await authRequest('patch', '/transactions/' + original.id, { type: 'INCOME' }).expect(400);
  expect(await balance()).toBe(900000);
});
it('[TX-017] rejects foreign wallet/category at create', async () => {
  await authRequest('post', '/transactions', txData({ walletId: other.wallets[0].id })).expect(404);
  await authRequest('post', '/transactions', txData({ categoryId: foreign.id })).expect(404);
  expect(await balance(other.wallets[0].id)).toBe(1000000);
});
it('[TX-017 TX-024] rejects foreign category on edit and rolls back old balance', async () => {
  const original = await createTx();
  await authRequest('patch', '/transactions/' + original.id, {
    categoryId: foreign.id,
    amount: 200000,
  }).expect(404);
  expect(await balance()).toBe(900000);
  expect((await prisma.transaction.findUnique({ where: { id: original.id } })).categoryId).toBe(
    original.categoryId
  );
});
it('[TX-020 TX-021 TX-022 TX-023] restores old effect before applying amount, type, wallet and metadata edits', async () => {
  const original = await createTx();
  await authRequest('patch', '/transactions/' + original.id, { amount: 150000 }).expect(200);
  expect(await balance()).toBe(850000);
  await authRequest('patch', '/transactions/' + original.id, {
    type: 'INCOME',
    categoryId: incomeCategory().id,
  }).expect(200);
  expect(await balance()).toBe(1150000);
  await authRequest('patch', '/transactions/' + original.id, { walletId: wallets[1].id }).expect(
    200
  );
  expect(await balance()).toBe(1000000);
  expect(await balance(wallets[1].id)).toBe(650000);
  await authRequest('patch', '/transactions/' + original.id, {
    note: 'Quần áo',
    date: '2026-01-05',
  }).expect(200);
  expect(await balance(wallets[1].id)).toBe(650000);
});
it('[TX-024] rolls back edit with a nonexistent wallet', async () => {
  const original = await createTx();
  await authRequest('patch', '/transactions/' + original.id, { walletId: randomUUID() }).expect(
    404
  );
  expect(await balance()).toBe(900000);
});
it('[TX-025 WB-004] keeps detached history and never adjusts another wallet', async () => {
  const original = await createTx();
  await WalletService.deleteWallet(owner.id, wallets[0].id);
  await authRequest('patch', '/transactions/' + original.id, { note: 'Giữ lịch sử' }).expect(200);
  await authRequest('delete', '/transactions/' + original.id).expect(200);
  expect(await balance(wallets[1].id)).toBe(500000);
});
it('[TX-026] deleting expense/income reverses each balance exactly once', async () => {
  const expense = await createTx();
  const income = await createTx({
    type: 'INCOME',
    categoryId: incomeCategory().id,
    amount: 500000,
  });
  await authRequest('delete', '/transactions/' + expense.id).expect(200);
  expect(await balance()).toBe(1500000);
  await authRequest('delete', '/transactions/' + income.id).expect(200);
  expect(await balance()).toBe(1000000);
});
it('[TX-028 TX-029] bulk deletion ignores foreign/duplicate/missing IDs', async () => {
  const a = await createTx();
  const b = await createTx({ walletId: wallets[1].id, amount: 200000 });
  const foreignTx = await TransactionService.createTransaction(other.id, {
    ...txData(),
    walletId: other.wallets[0].id,
    categoryId: foreign.id,
  });
  const response = await authRequest('post', '/transactions/bulk-delete', {
    ids: [a.id, a.id, b.id, foreignTx.id, randomUUID()],
  }).expect(200);
  expect(response.body.data.deletedCount).toBe(2);
  expect(await balance()).toBe(1000000);
  expect(await balance(wallets[1].id)).toBe(500000);
  expect(await balance(other.wallets[0].id)).toBe(900000);
  await authRequest('post', '/transactions/bulk-delete', { ids: [] }).expect(400);
});
it('[TX-032] concurrent edits preserve balance against the final stored amount', async () => {
  const original = await createTx();
  await Promise.allSettled(
    [150000, 200000, 250000].map((amount) =>
      TransactionService.updateTransaction(owner.id, original.id, { amount })
    )
  );
  const saved = await prisma.transaction.findUnique({ where: { id: original.id } });
  expect(await balance()).toBe(1000000 - Number(saved.amount));
});
it('[TX-033] concurrent deletion restores money only once', async () => {
  const original = await createTx();
  await Promise.allSettled(
    [1, 2].map(() => TransactionService.deleteTransaction(owner.id, original.id))
  );
  expect(await balance()).toBe(1000000);
  expect(await prisma.transaction.findUnique({ where: { id: original.id } })).toBeNull();
});
it('[TX-028 TX-032] overlapping bulk deletes restore each record only once', async () => {
  const a = await createTx(),
    b = await createTx(),
    c = await createTx();
  await Promise.allSettled([
    TransactionService.bulkDeleteTransactions(owner.id, [a.id, b.id]),
    TransactionService.bulkDeleteTransactions(owner.id, [b.id, c.id]),
  ]);
  const remaining = await prisma.transaction.findMany({ where: { userId: owner.id } });
  expect(await balance()).toBe(1000000 - remaining.reduce((sum, t) => sum + Number(t.amount), 0));
});
it('[TX-036 TX-037 DASH-007] filters include local calendar end-of-day and isolate owners', async () => {
  await createTx({ date: '2026-12-01T00:00:00+07:00', note: 'Start' });
  await createTx({ date: '2026-12-31T23:59:59.999+07:00', note: 'End' });
  await createTx({ date: '2027-01-01T00:00:00+07:00', note: 'Outside' });
  const response = await authRequest(
    'get',
    '/transactions?startDate=2026-12-01&endDate=2026-12-31&walletId=' + wallets[0].id
  ).expect(200);
  expect(response.body.data.meta).toMatchObject({ total: 2, totalExpense: 200000 });
});
it('[TX-043] filtered CSV and Excel include all pages and empty export opens', async () => {
  for (let i = 0; i < 21; i++) await createTx({ amount: 100, note: 'Quần áo ' + i });
  const filters = { walletId: wallets[0].id, search: 'Quần áo', limit: 1, page: 2 };
  const csv = await TransactionService.exportToCSV(owner.id, filters);
  expect(csv.toString().trim().split('\n')).toHaveLength(22);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await TransactionService.exportToExcel(owner.id, filters));
  expect(workbook.worksheets[0].rowCount).toBe(22);
  expect(workbook.worksheets[0].getRow(2).getCell(7).value).toContain('Quần áo');
});
it('[TX-045 AUTH-023 ADM-008] isolates read/update/delete/export and administrator endpoints', async () => {
  const original = await createTx();
  const otherToken = generateAccessToken({ userId: other.id, role: 'USER' });
  for (const method of ['get', 'patch', 'delete']) {
    await authRequest(
      method,
      '/transactions/' + original.id,
      method === 'patch' ? { amount: 1 } : undefined,
      otherToken
    ).expect(404);
  }
  const exported = await authRequest(
    'get',
    '/transactions/export/csv?walletId=' + wallets[0].id,
    undefined,
    otherToken
  ).expect(200);
  expect(exported.text).not.toContain(original.id);
  for (const endpoint of [
    '/admin/dashboard',
    '/admin/users',
    '/support/admin',
    '/admin/chatbot/stats',
  ]) {
    await authRequest('get', endpoint).expect(403);
    await request(app)
      .get('/api/v1' + endpoint)
      .expect(401);
  }
  expect(await balance()).toBe(900000);
});

it('[TX-043] exports matching records beyond the first ten thousand without silent truncation', async () => {
  await prisma.transaction.createMany({
    data: Array.from({ length: 10001 }, (_, i) => ({
      userId: owner.id,
      ...txData({ amount: 1, note: 'Export ' + i }),
      date: new Date(),
    })),
  });
  const csv = await TransactionService.exportToCSV(owner.id, {});
  expect(csv.toString().trim().split('\n')).toHaveLength(10002);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await TransactionService.exportToExcel(owner.id, {}));
  expect(workbook.worksheets[0].rowCount).toBe(10002);
}, 30000);
it('[WB-001 WB-003] wallet opening balance is not income and renaming keeps balance', async () => {
  const wallet = await WalletService.createWallet(owner.id, { name: 'Ví mới', balance: 123456 });
  await WalletService.updateWallet(owner.id, wallet.id, { name: 'Ví đổi tên', icon: 'Banknote' });
  expect(await balance(wallet.id)).toBe(123456);
  expect((await ReportService.getSummary(owner.id)).currentMonth.income).toBe(0);
});
it('[WB-005] concurrent deletions preserve the last wallet', async () => {
  await Promise.allSettled(wallets.map((w) => WalletService.deleteWallet(owner.id, w.id)));
  expect(await prisma.wallet.count({ where: { userId: owner.id } })).toBe(1);
});
it('[WB-006] internal transfer preserves total wealth and report income/expense', async () => {
  await WalletService.transferMoney(owner.id, {
    fromWalletId: wallets[0].id,
    toWalletId: wallets[1].id,
    amount: 200000,
  });
  expect(await balance()).toBe(800000);
  expect(await balance(wallets[1].id)).toBe(700000);
  expect((await ReportService.getSummary(owner.id)).currentMonth).toMatchObject({
    income: 0,
    expense: 0,
  });
});
it('[WB-007 WB-009] rejects invalid transfer, insufficient funds and foreign target atomically', async () => {
  for (const data of [
    { toWalletId: wallets[0].id, amount: 1 },
    { toWalletId: wallets[1].id, amount: 1000001 },
    { toWalletId: other.wallets[0].id, amount: 1 },
  ]) {
    const result = await authRequest('post', '/wallets/transfer', {
      fromWalletId: wallets[0].id,
      ...data,
    });
    expect4xx(result);
    expect(result.status).toBeLessThan(500);
  }
  expect(await balance()).toBe(1000000);
});
it('[WB-008] competing transfers cannot overdraw their source', async () => {
  const outcomes = await Promise.allSettled(
    [1, 2].map(() =>
      WalletService.transferMoney(owner.id, {
        fromWalletId: wallets[0].id,
        toWalletId: wallets[1].id,
        amount: 700000,
      })
    )
  );
  expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
  expect(await balance()).toBe(300000);
  expect(await balance(wallets[1].id)).toBe(1200000);
});
it('[WB-011 WB-014] threshold and exceeded budgets reconcile with actual expenses', async () => {
  const now = new Date();
  await prisma.wallet.update({ where: { id: wallets[0].id }, data: { balance: 1000001 } });
  await BudgetService.createBudget(owner.id, {
    amount: 1000000,
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    alertThreshold: 80,
  });
  await createTx({ amount: 799999 });
  for (const [amount, expected] of [
    [1, 'WARNING'],
    [200000, 'WARNING'],
    [1, 'EXCEEDED'],
  ]) {
    await createTx({ amount });
    const { budgets } = await BudgetService.listBudgetsWithStatus(owner.id, {});
    expect(budgets[0].status).toBe(expected);
  }
});
it('[WB-016 WB-017 DASH-003] editing/deleting transactions and budgets recalculates spending', async () => {
  const now = new Date();
  const budget = await BudgetService.createBudget(owner.id, {
    amount: 500000,
    categoryId: expenseCategory().id,
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    alertThreshold: 80,
  });
  const original = await createTx();
  await TransactionService.updateTransaction(owner.id, original.id, { amount: 150000 });
  expect((await BudgetService.listBudgetsWithStatus(owner.id, {})).budgets[0].spent).toBe(150000);
  await TransactionService.deleteTransaction(owner.id, original.id);
  expect((await BudgetService.listBudgetsWithStatus(owner.id, {})).budgets[0].spent).toBe(0);
  await BudgetService.deleteBudget(owner.id, budget.id);
  expect(await balance()).toBe(1000000);
});
it('[WB] keeps extreme but valid goal amounts readable, without returning an error after saving', async () => {
  await authRequest('post', '/saving-goals', { title: 'Mục tiêu QA', targetAmount: MAX_VND_AMOUNT, currentAmount: 1 }).expect(201);
  const response = await authRequest('get', '/saving-goals').expect(200);
  expect(response.body.data.goals).toEqual([expect.objectContaining({
    targetAmount: MAX_VND_AMOUNT, currentAmount: 1, projectedCompletionDate: null,
  })]);
});
it('[WB-020] blocks altering default or deleting in-use categories', async () => {
  await createTx();
  await authRequest('delete', '/categories/' + expenseCategory().id).expect(400);
  const system = await prisma.category.findFirst({ where: { isDefault: true } });
  await authRequest('patch', '/categories/' + system.id, { name: 'Changed' }).expect(403);
});
it('[WB-022 WB-025] contributions and refunds preserve wealth without increasing expenses', async () => {
  const g = await goal();
  await SavingGoalService.addContribution(owner.id, g.id, {
    amount: 200000,
    walletId: wallets[0].id,
  });
  expect(await balance()).toBe(800000);
  expect((await ReportService.getSummary(owner.id)).currentMonth.expense).toBe(0);
  await SavingGoalService.deleteGoal(owner.id, g.id, wallets[0].id);
  expect(await balance()).toBe(1000000);
});
it('[WB-023 WB-025] invalid contribution/refund leaves wallet and goal intact', async () => {
  const g = await goal();
  await expect(
    SavingGoalService.addContribution(owner.id, g.id, { amount: 1000001, walletId: wallets[0].id })
  ).rejects.toMatchObject({ statusCode: 400 });
  await SavingGoalService.addContribution(owner.id, g.id, {
    amount: 200000,
    walletId: wallets[0].id,
  });
  await expect(
    SavingGoalService.deleteGoal(owner.id, g.id, other.wallets[0].id)
  ).rejects.toMatchObject({ statusCode: 404 });
  expect(await prisma.savingGoal.findUnique({ where: { id: g.id } })).not.toBeNull();
  expect(await balance()).toBe(800000);
});
it('[WB-026] competing contributions and transfers cannot spend money twice', async () => {
  const g = await goal();
  const outcomes = await Promise.allSettled([
    SavingGoalService.addContribution(owner.id, g.id, { amount: 700000, walletId: wallets[0].id }),
    WalletService.transferMoney(owner.id, {
      fromWalletId: wallets[0].id,
      toWalletId: wallets[1].id,
      amount: 700000,
    }),
  ]);
  expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
  const saved = await prisma.savingGoal.findUnique({ where: { id: g.id } });
  expect((await balance()) + (await balance(wallets[1].id)) + Number(saved.currentAmount)).toBe(
    1500000
  );
  expect(await balance()).toBeGreaterThanOrEqual(0);
});
it('[WB-025] concurrent goal deletion refunds only once', async () => {
  const g = await goal();
  await SavingGoalService.addContribution(owner.id, g.id, {
    amount: 200000,
    walletId: wallets[0].id,
  });
  await Promise.allSettled(
    [1, 2].map(() => SavingGoalService.deleteGoal(owner.id, g.id, wallets[0].id))
  );
  expect(await balance()).toBe(1000000);
});
it.each([7, 8, 50, 51])('[AUTH-004] validates password length %s', async (length) => {
  const response = await request(app)
    .post('/api/v1/auth/register')
    .send({
      email: randomUUID() + '@example.com',
      fullName: 'Nguyễn An',
      password: 'a'.repeat(length - 1) + '1',
    });
  expect(response.status).toBe(length >= 8 && length <= 50 ? 201 : 400);
  if (response.body.data?.user?.id) users.push(response.body.data.user.id);
});
it('[AUTH-007 AUTH-008] discards OTP after five failures and replaces it on resend', async () => {
  const { AuthService } = await import('../src/services/auth.service.js');
  const data = {
    email: randomUUID() + '@example.com',
    fullName: 'OTP QA',
    password: 'QaPassword123',
  };
  const registered = await AuthService.register(data);
  users.push(registered.id);
  const old = sendOtpEmail.mock.lastCall[0].otp;
  for (let i = 0; i < 5; i++)
    await expect(AuthService.verifyOtp({ email: data.email, otp: '000000' })).rejects.toMatchObject(
      { statusCode: 400 }
    );
  await expect(AuthService.verifyOtp({ email: data.email, otp: old })).rejects.toMatchObject({
    statusCode: 400,
  });
  await AuthService.resendOtp({ email: data.email });
  const replacement = sendOtpEmail.mock.lastCall[0].otp;
  await expect(
    AuthService.verifyOtp({ email: other.email, otp: replacement })
  ).rejects.toMatchObject({ statusCode: 400 });
  expect(
    (await AuthService.verifyOtp({ email: data.email, otp: replacement })).user.emailVerified
  ).toBe(true);
});
it('[AUTH-018] expired reset request is rejected and a fresh request changes the password once', async () => {
  const { AuthService } = await import('../src/services/auth.service.js');
  await AuthService.forgotPassword(owner.email);
  const expired = sendPasswordResetEmail.mock.lastCall[0].token;
  await prisma.passwordResetToken.updateMany({
    where: { userId: owner.id },
    data: { expiresAt: new Date(Date.now() - 1) },
  });
  await expect(
    AuthService.resetPassword({ token: expired, password: 'QaReset123' })
  ).rejects.toMatchObject({ statusCode: 400 });
  await AuthService.forgotPassword(owner.email);
  const token = sendPasswordResetEmail.mock.lastCall[0].token;
  await AuthService.resetPassword({ token, password: 'QaReset123' });
  await expect(AuthService.resetPassword({ token, password: 'QaOther123' })).rejects.toMatchObject({
    statusCode: 400,
  });
  expect((await AuthService.login({ email: owner.email, password: 'QaReset123' })).user.id).toBe(
    owner.id
  );
});
it('[AUTH-024 SYS-017] production cookies are HttpOnly/Secure and public user data omits secrets', async () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: owner.email, password: 'QaPassword123' })
      .expect(200);
    expect(res.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(res.headers['set-cookie'][0]).toContain('Secure');
    expect(res.body.data.user).not.toHaveProperty('passwordHash');
    expect(res.body.data).not.toHaveProperty('refreshToken');
    const profile = await authRequest('get', '/users/profile').expect(200);
    expect(JSON.stringify(profile.body)).not.toContain(passwordHash);
  } finally {
    process.env.NODE_ENV = previous;
  }
});
it('[SYS-018] rejects cross-origin writes before modifying a wallet', async () => {
  await request(app)
    .patch('/api/v1/wallets/' + wallets[0].id)
    .set('Origin', 'https://untrusted.example.invalid')
    .set('Authorization', 'Bearer ' + token)
    .send({ name: 'Cross origin' })
    .expect(403);
  expect((await prisma.wallet.findUnique({ where: { id: wallets[0].id } })).name).toBe(
    wallets[0].name
  );
});
it('[CHAT-005] rejects viewing, posting to and clearing another user chat session', async () => {
  const session = await prisma.chatSession.create({ data: { userId: other.id, title: 'Private' } });
  const base = '/chat/sessions/' + session.id + '/messages';
  await authRequest('get', base).expect(404);
  await authRequest('post', base, { content: 'Xem số dư' }).expect(404);
  await authRequest('delete', base).expect(404);
});
it('[WB-009 WB-023] rejects foreign source wallet and contribution target', async () => {
  await authRequest('post', '/wallets/transfer', {
    fromWalletId: other.wallets[0].id,
    toWalletId: wallets[0].id,
    amount: 1,
  }).expect(404);
  const g = await SavingGoalService.createGoal(other.id, {
    title: 'Private',
    targetAmount: 2000000,
  });
  await authRequest('post', '/saving-goals/' + g.id + '/contribute', {
    amount: 1,
    walletId: wallets[0].id,
  }).expect(404);
  const own = await goal();
  for (const amount of [0, -1, 1000001]) {
    await authRequest('post', '/saving-goals/' + own.id + '/contribute', {
      amount,
      walletId: wallets[0].id,
    }).expect(400);
  }
  expect(await balance()).toBe(1000000);
});
it('[ADM-002] changed database roles take effect on an existing access token', async () => {
  await authRequest('get', '/admin/dashboard').expect(403);
  await prisma.user.update({ where: { id: owner.id }, data: { role: 'ADMIN' } });
  await authRequest('get', '/admin/dashboard').expect(200);
  await prisma.user.update({ where: { id: owner.id }, data: { role: 'USER' } });
  await authRequest('get', '/admin/dashboard').expect(403);
});

it('[DASH-005 DASH-007 DASH-011] monthly reports use inclusive local month boundaries and the requested year', async () => {
  const december = { date: '2026-12-31T23:59:59.999+07:00' };
  await createTx({ ...december, amount: 200000 });
  await createTx({
    date: '2026-12-01T00:00:00+07:00',
    type: 'INCOME',
    categoryId: incomeCategory().id,
    amount: 500000,
  });
  await createTx({ date: '2027-01-01T00:00:00+07:00', amount: 100000 });
  const response = await authRequest(
    'get',
    '/reports/trends?year=2026&fromMonth=11&toMonth=12'
  ).expect(200);
  expect(response.body.data.trends).toMatchObject([
    { month: 11, year: 2026, income: 0, expense: 0 },
    { month: 12, year: 2026, income: 500000, expense: 200000, savings: 300000 },
  ]);
  const january = await ReportService.getMonthlyTrends(owner.id, {
    year: 2027,
    fromMonth: 1,
    toMonth: 1,
  });
  expect(january).toMatchObject([{ month: 1, expense: 100000 }]);
  await authRequest('get', '/reports/category-spending?year=2026&fromMonth=12&toMonth=12').expect(
    200
  );
  const exported = new ExcelJS.Workbook();
  await exported.xlsx.load(
    await ReportService.exportReportToExcel(owner.id, { year: 2026, fromMonth: 12, toMonth: 12 })
  );
  expect(exported.worksheets[0].getCell('B3').value).toBe(500000);
  expect(exported.worksheets[0].getCell('B4').value).toBe(200000);
});
it('[WB-011 WB-016 WB-017] category and overall budgets follow transaction category/month changes', async () => {
  const now = new Date(),
    month = now.getMonth() + 1,
    year = now.getFullYear();
  const period = { month, year, alertThreshold: 80 };
  const food = await BudgetService.createBudget(owner.id, {
    ...period,
    amount: 500000,
    categoryId: expenseCategory().id,
  });
  await BudgetService.createBudget(owner.id, { ...period, amount: 1000000 });
  const second = await prisma.category.create({
    data: { userId: owner.id, name: 'Học tập QA', type: 'EXPENSE', icon: 'Tag', color: '#123456' },
  });
  const original = await createTx();
  await TransactionService.updateTransaction(owner.id, original.id, { categoryId: second.id });
  let status = await BudgetService.listBudgetsWithStatus(owner.id, {});
  expect(status.budgets.find((b) => b.id === food.id).spent).toBe(0);
  expect(status.budgets.find((b) => !b.categoryId).spent).toBe(100000);
  const lastMonth = new Date(year, month - 2, 15);
  await TransactionService.updateTransaction(owner.id, original.id, {
    date: lastMonth.toISOString(),
  });
  status = await BudgetService.listBudgetsWithStatus(owner.id, {});
  expect(status.budgets.every((b) => b.spent === 0)).toBe(true);
  await BudgetService.updateBudget(owner.id, food.id, { amount: 700000, alertThreshold: 90 });
  expect(
    (await BudgetService.listBudgetsWithStatus(owner.id, {})).budgets.find((b) => b.id === food.id)
  ).toMatchObject({ limit: 700000, alertThreshold: 90 });
});
it('rejects invalid initial wallet balances and accepts zero or a positive whole VND amount', async () => {
  for (const balance of [-1, 0.5, MAX_VND_AMOUNT + 1]) {
    await authRequest('post', '/wallets', { name: 'Ví kiểm thử nhập liệu lỗi', balance }).expect(400);
  }
  expect(await prisma.wallet.count({ where: { userId: owner.id, name: 'Ví kiểm thử nhập liệu lỗi' } })).toBe(0);
  for (const balance of [0, 5000000]) {
    const res = await authRequest('post', '/wallets', { name: `Ví kiểm thử ${balance}`, balance }).expect(201);
    expect(Number(res.body.data.wallet.balance)).toBe(balance);
  }
});
it('[WB-007 WB-009] transfer accepts exact balance, rejects zero/negative amounts and foreign wallet mutations', async () => {
  for (const amount of [0, -1]) {
    await authRequest('post', '/wallets/transfer', {
      fromWalletId: wallets[0].id,
      toWalletId: wallets[1].id,
      amount,
    }).expect(400);
  }
  await authRequest('post', '/wallets/transfer', {
    fromWalletId: wallets[0].id,
    toWalletId: wallets[1].id,
    amount: 1000000,
  }).expect(200);
  expect(await balance()).toBe(0);
  for (const method of ['get', 'patch', 'delete']) {
    await authRequest(
      method,
      '/wallets/' + other.wallets[0].id,
      method === 'patch' ? { name: 'Changed' } : undefined
    ).expect(404);
  }
});
it('[WB-023] foreign wallet cannot fund an owned goal and foreign goal cannot be refunded', async () => {
  const own = await goal();
  await authRequest('post', '/saving-goals/' + own.id + '/contribute', {
    amount: 1000,
    walletId: other.wallets[0].id,
  }).expect(404);
  const theirs = await SavingGoalService.createGoal(other.id, {
    title: 'Foreign goal',
    targetAmount: 500000,
  });
  await authRequest('delete', '/saving-goals/' + theirs.id, {
    refundWalletId: wallets[0].id,
  }).expect(404);
  expect(await balance(other.wallets[0].id)).toBe(1000000);
});
it('[WB-011 AUTH-023] cannot create a budget referencing another users private category', async () => {
  const now = new Date();
  await authRequest('post', '/budgets', {
    categoryId: foreign.id,
    amount: 100000,
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  }).expect(404);
  expect(await prisma.budget.count({ where: { userId: owner.id } })).toBe(0);
});

it('[WB-011] rejects an income category when creating an expense budget', async () => {
  const now = new Date();
  await authRequest('post', '/budgets', {
    categoryId: incomeCategory().id,
    amount: 100000,
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  }).expect(400);
  expect(await prisma.budget.count({ where: { userId: owner.id } })).toBe(0);
});
it('[TX-004 TX-005] required fields and zero or negative amounts also reject edits without changing balances', async () => {
  const original = await createTx();
  for (const amount of [0, -1]) {
    await authRequest('patch', '/transactions/' + original.id, { amount }).expect(400);
    expect(await balance()).toBe(900000);
  }
  await authRequest('post', '/transactions', {
    ...txData(),
    walletId: '',
    categoryId: null,
  }).expect(400);
  expect(await prisma.transaction.count({ where: { userId: owner.id } })).toBe(1);
});
it('[WB-025] cancellation-free API deletion without refund reports its result explicitly', async () => {
  const g = await goal();
  await SavingGoalService.addContribution(owner.id, g.id, {
    amount: 100000,
    walletId: wallets[0].id,
  });
  const result = await SavingGoalService.deleteGoal(owner.id, g.id);
  expect(result).toEqual({ refundedAmount: 0, refundWalletId: null });
  expect(await balance()).toBe(900000);
});
it.each([599999, 600000, 600001])(
  '[AUTH-007] OTP validity at %s ms after issue',
  async (elapsed) => {
    const { AuthService } = await import('../src/services/auth.service.js');
    const clock = jest.spyOn(Date, 'now').mockReturnValue(1800000000000);
    const credentials = {
      email: randomUUID() + '@example.com',
      password: 'QaPassword123',
      fullName: 'OTP Boundary',
    };
    const registered = await AuthService.register(credentials);
    users.push(registered.id);
    const otp = sendOtpEmail.mock.lastCall[0].otp;
    clock.mockReturnValue(1800000000000 + elapsed);
    const operation = AuthService.verifyOtp({ email: credentials.email, otp });
    if (elapsed < 600000) expect((await operation).user.emailVerified).toBe(true);
    else await expect(operation).rejects.toMatchObject({ statusCode: 400 });
  }
);

it('[AUTH-010 AUTH-011] login works and locked users are blocked with existing sessions', async () => {
  await request(app)
    .post('/api/v1/auth/login')
    .send({ email: owner.email, password: 'QaPassword123' })
    .expect(200);
  await request(app)
    .post('/api/v1/auth/login')
    .send({ email: owner.email, password: 'wrong' })
    .expect(401);
  await prisma.user.update({ where: { id: owner.id }, data: { status: 'LOCKED' } });
  await authRequest('get', '/wallets').expect(403);
  await request(app)
    .post('/api/v1/auth/login')
    .send({ email: owner.email, password: 'QaPassword123' })
    .expect(403);
});
it('[AUTH-001 AUTH-006 AUTH-008] registration requires OTP and validates its shape and single use', async () => {
  const credentials = {
    email: randomUUID() + '@example.com',
    password: 'QaPassword123',
    fullName: 'Nguyễn An',
  };
  const registered = await request(app).post('/api/v1/auth/register').send(credentials).expect(201);
  users.push(registered.body.data.user.id);
  const { otp } = sendOtpEmail.mock.lastCall[0];
  for (const invalid of ['12345', '1234567', 'abcdef']) {
    await request(app)
      .post('/api/v1/auth/verify-otp')
      .send({ email: credentials.email, otp: invalid })
      .expect(400);
  }
  await request(app)
    .post('/api/v1/auth/verify-otp')
    .send({ email: credentials.email, otp })
    .expect(200);
  await request(app)
    .post('/api/v1/auth/verify-otp')
    .send({ email: credentials.email, otp })
    .expect(400);
});
it('[AUTH-007] OTP expires exactly at the ten-minute boundary', async () => {
  const credentials = {
    email: randomUUID() + '@example.com',
    password: 'QaPassword123',
    fullName: 'QA',
  };
  const registered = await request(app).post('/api/v1/auth/register').send(credentials).expect(201);
  users.push(registered.body.data.user.id);
  const { otp } = sendOtpEmail.mock.lastCall[0];
  const realNow = Date.now();
  jest.spyOn(Date, 'now').mockReturnValue(realNow + 600001);
  await request(app)
    .post('/api/v1/auth/verify-otp')
    .send({ email: credentials.email, otp })
    .expect(400);
});
it('[AUTH-022 ADM-002] profile cannot set another owner or elevate role', async () => {
  await authRequest('patch', '/users/profile', {
    userId: other.id,
    role: 'ADMIN',
    fullName: 'QA Đổi tên',
  }).expect(200);
  expect((await prisma.user.findUnique({ where: { id: owner.id } })).role).toBe('USER');
  expect((await prisma.user.findUnique({ where: { id: other.id } })).fullName).toBe(other.fullName);
});
it('[AUTH-019 AUTH-025] password change revokes refresh and deleting account invalidates access', async () => {
  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: owner.email, password: 'QaPassword123' })
    .expect(200);
  const cookie = login.headers['set-cookie'][0].split(';')[0];
  await authRequest('post', '/users/change-password', {
    currentPassword: 'wrong',
    newPassword: 'QaUpdated123',
  }).expect(400);
  await authRequest('post', '/users/change-password', {
    currentPassword: 'QaPassword123',
    newPassword: 'QaUpdated123',
  }).expect(200);
  await request(app).post('/api/v1/auth/refresh-token').set('Cookie', cookie).expect(401);
  await request(app)
    .post('/api/v1/auth/login')
    .send({ email: owner.email, password: 'QaUpdated123' })
    .expect(200);
  await authRequest('delete', '/users/account').expect(200);
  await authRequest('get', '/wallets').expect(401);
  expect(await prisma.user.findUnique({ where: { id: other.id } })).not.toBeNull();
});
