import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

if (process.env.NODE_ENV !== 'test' || !process.env.DATABASE_URL?.includes('/pocketly_p0_qa?')) {
  throw new Error('Isolated Pocketly QA database required');
}

const require = createRequire(new URL('../../../server/package.json', import.meta.url));
const request = require('supertest');
const { default: app } = await import('../../../server/src/app.js');
const { prisma } = await import('../../../server/src/config/prisma.js');
const { generateAccessToken } = await import('../../../server/src/utils/token.js');
const { lookupFinancialData, renderFinancialReply } =
  await import('../../../server/src/services/chatData.service.js');
const checks = [];
const now = new Date(2026, 11, 26, 12);
const check = (id, scenario, status, actual) => checks.push({ id, scenario, status, actual });
let user;

try {
  user = await prisma.user.create({
    data: {
      email: `qa-demo-${randomUUID()}@example.invalid`,
      fullName: 'QA Demo',
      passwordHash: 'disabled',
      emailVerified: true,
      wallets: {
        create: [
          { name: 'Tiền mặt', balance: 10000 },
          { name: 'Ví MoMo', balance: 500000 },
        ],
      },
      categories: {
        create: [{ name: 'Bữa ăn QA', type: 'EXPENSE', color: '#00745b', icon: 'Tag' }],
      },
    },
    include: { wallets: true, categories: true },
  });
  const cash = user.wallets.find((w) => w.name === 'Tiền mặt');
  const momo = user.wallets.find((w) => w.name === 'Ví MoMo');
  const category = user.categories[0];
  const jwt = generateAccessToken({ userId: user.id, role: 'USER' });
  const post = (route, body) =>
    request(app)
      .post('/api/v1' + route)
      .set('Authorization', `Bearer ${jwt}`)
      .send(body);
  const expense = {
    type: 'EXPENSE',
    walletId: cash.id,
    categoryId: category.id,
    date: '2026-10-15',
  };
  const budget = { month: 10, year: 2026, categoryId: category.id };
  const goal = { title: 'Mục tiêu QA' };

  for (const [id, route, payload] of [
    ['DEMO-M01', '/transactions', { ...expense, amount: -1000 }],
    ['DEMO-M02', '/transactions', { ...expense, amount: 0 }],
    [
      'DEMO-M03',
      '/wallets/transfer',
      { fromWalletId: cash.id, toWalletId: momo.id, amount: -1000 },
    ],
    ['DEMO-M04', '/budgets', { ...budget, amount: -1000 }],
    ['DEMO-M05', '/saving-goals', { ...goal, targetAmount: -1000 }],
    ['DEMO-M06', '/saving-goals', { ...goal, targetAmount: 10000, currentAmount: -1000 }],
    [
      'DEMO-M07',
      '/wallets/transfer',
      { fromWalletId: cash.id, toWalletId: momo.id, amount: 10001 },
    ],
  ]) {
    const result = await post(route, payload);
    check(
      id,
      `${route} rejects ${JSON.stringify(payload.amount ?? payload.currentAmount ?? payload.targetAmount)}`,
      result.status === 400 ? 'PASS' : 'FAIL',
      { http: result.status }
    );
  }

  const goalCreated = await post('/saving-goals', { ...goal, targetAmount: 10000 });
  const goalId = goalCreated.body.data?.goal?.id ?? goalCreated.body.data?.id;
  if (!goalId) throw new Error('QA goal setup failed');
  const contribution = await post(`/saving-goals/${goalId}/contribute`, {
    amount: -1000,
    walletId: cash.id,
  });
  check('DEMO-M08', 'Reject negative contribution', contribution.status === 400 ? 'PASS' : 'FAIL', {
    http: contribution.status,
  });

  const opening = await post('/wallets', { name: 'Ví âm QA', balance: -10000 });
  check(
    'DEMO-M09',
    'Start wallet with negative balance',
    opening.status === 400 ? 'PASS' : 'FAIL',
    { http: opening.status, input: -10000 }
  );
  const over = await post('/transactions', { ...expense, amount: 11000 });
  const afterOver = await prisma.wallet.findUnique({ where: { id: cash.id } });
  check(
    'DEMO-M10',
    'Record expense exceeding available balance',
    over.status === 400 && Number(afterOver.balance) === 10000 ? 'PASS' : 'FAIL',
    { http: over.status, balance: Number(afterOver.balance) }
  );

  const tiny = await post('/transactions', {
    ...expense,
    walletId: momo.id,
    amount: 0.001,
    note: 'QA precision',
  });
  const tinySaved = await prisma.transaction.findFirst({
    where: { userId: user.id, note: 'QA precision' },
  });
  check(
    'DEMO-M11',
    'Positive amount below database precision',
    tiny.status === 400 && !tinySaved ? 'PASS' : 'FAIL',
    { input: 0.001, http: tiny.status, stored: tinySaved ? Number(tinySaved.amount) : null }
  );
  const cents = await post('/transactions', {
    ...expense,
    walletId: momo.id,
    amount: 10000.75,
    note: 'QA fractional VND',
  });
  const centsSaved = await prisma.transaction.findFirst({
    where: { userId: user.id, note: 'QA fractional VND' },
  });
  check('DEMO-M12', 'Reject fractional VND', cents.status === 400 && !centsSaved ? 'PASS' : 'FAIL', {
    http: cents.status,
    stored: centsSaved ? Number(centsSaved.amount) : null,
  });
  for (const [id, route, payload] of [
    ['DEMO-M13', '/budgets', { ...budget, amount: 10000000000000 }],
    ['DEMO-M14', '/saving-goals', { ...goal, targetAmount: 10000000000000 }],
  ]) {
    const result = await post(route, payload);
    check(id, 'Amount above Decimal(15,2) range', result.status === 400 ? 'PASS' : 'FAIL', {
      route,
      http: result.status,
      message: result.body.message,
    });
  }

  const inPeriod = await post('/transactions', {
    ...expense,
    walletId: momo.id,
    amount: 25500,
    note: 'QA inside October',
  });
  const saved = await prisma.transaction.findFirst({ where: { userId: user.id, note: 'QA inside October' } });
  check('DEMO-M15', 'Store a valid integer amount unchanged', inPeriod.status === 201 && Number(saved?.amount) === 25500 ? 'PASS' : 'FAIL', {
    http: inPeriod.status,
    stored: saved ? Number(saved.amount) : null,
  });

  const outOfPeriod = await post('/transactions', {
    ...expense,
    walletId: momo.id,
    date: '2026-11-15',
    amount: 50000,
    note: 'QA outside October',
  });
  if (outOfPeriod.status !== 201) throw new Error('QA date range setup failed');

  for (const [id, text, expected] of [
    ['DEMO-C01', 'Tổng chi giao dịch từ 01/10 đến 31/10', /Tháng 10\/2026[\s\S]*Tổng chi: 25\.500 ₫/],
    [
      'DEMO-C02',
      'Tổng chi tháng 10/2026 chỉ tính ví MoMo và ví Vietcombank',
      /chưa xác định được ví.*vietcombank/i,
    ],
    ['DEMO-C03', 'Làm thế nào để thêm ví mới?', /Tạo ví ngay/],
    ['DEMO-C04', 'Chi từ 100 nghìn đến 1 triệu tháng 10/2026', /Từ 100\.000.*Đến 1\.000\.000/],
    ['DEMO-C05', 'Tổng chi tháng 13/2026', /tháng hợp lệ/],
  ]) {
    const lookup = await lookupFinancialData(user.id, text, [], undefined, now);
    const answer = lookup ? renderFinancialReply(lookup).assistantReply : '[Needs AI]';
    check(id, text, expected.test(answer) ? 'PASS' : 'FAIL', { answer });
  }
} finally {
  if (user) await prisma.user.delete({ where: { id: user.id } });
  await prisma.$disconnect();
  const path = fileURLToPath(new URL('../artifacts/Demo-Fixes-Regression.json', import.meta.url));
  await fs.writeFile(
    path,
    JSON.stringify({ mode: 'Isolated QA with provider-free chatbot lookup', checks }, null, 2) +
      '\n'
  );
  console.info(JSON.stringify(checks));
}

if (checks.some(result => result.status !== 'PASS')) process.exitCode = 1;
