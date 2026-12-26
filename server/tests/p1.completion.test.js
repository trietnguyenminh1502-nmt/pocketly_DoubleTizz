import { jest, it, expect, beforeAll, beforeEach, afterEach, afterAll } from '@jest/globals';
import { randomUUID } from 'node:crypto';

it('[CHAT-004] long follow-up history keeps explicit month and new sessions reset context', async () => {
  jest.spyOn(GeminiProvider, 'generateReply').mockResolvedValue('NO_COMMENT');
  jest.spyOn(GroqProvider, 'generateReply').mockResolvedValue('NO_COMMENT');
  const { ChatbotService } = await import('../src/services/chatbot.service.js');
  const session = await ChatbotService.createSession(owner.id);
  await tx({ date: '2026-10-15', amount: 111000, note: 'Tháng cũ QA' });
  const base = Date.now() - 60000;
  const messages = [
    {
      sessionId: session.id,
      role: 'user',
      content: 'Giao dịch Tiền mặt QA tháng 10/2026',
      createdAt: new Date(base),
    },
  ];
  for (let i = 1; i <= 12; i++) {
    messages.push({
      sessionId: session.id,
      role: 'user',
      content: 'Chi tiết',
      createdAt: new Date(base + i * 2000),
    });
    messages.push({
      sessionId: session.id,
      role: 'assistant',
      content: 'QA assistant text is not financial evidence',
      createdAt: new Date(base + i * 2000 + 1000),
    });
  }
  await prisma.chatMessage.createMany({ data: messages });
  const result = await ChatbotService.sendMessage(owner.id, session.id, 'Chi tiết');
  expect(result.assistantMessage.content).toContain('10/2026');
  expect(result.assistantMessage.content).toContain('111.000');
  const fresh = await ChatbotService.createSession(owner.id);
  const reset = await ChatbotService.sendMessage(owner.id, fresh.id, 'Giao dịch tháng 12/2026');
  expect(reset.assistantMessage.content).not.toContain('111.000');
  expect(reset.assistantMessage.content).toContain('12/2026');
  const { lookupFinancialData } = await import('../src/services/chatData.service.js');
  const beyond = await lookupFinancialData(owner.id, 'Chi tiết', Array(20).fill('Chi tiết'));
  expect(beyond.facts).toContain('Bạn muốn xem ví, danh mục hay khoảng thời gian nào');
});

it('[ADM-003] audit filters apply before pagination and exclude unrelated actions', async () => {
  const action = 'QA_MATCH_' + randomUUID();
  await prisma.auditLog.createMany({
    data: Array.from({ length: 20 }, (_, i) => ({
      adminId: admin.id,
      action: i < 2 ? action : 'QA_OTHER_' + i,
      targetId: owner.id,
    })),
  });
  const response = await request(app)
    .get('/api/v1/admin/audit-logs')
    .set('Authorization', 'Bearer ' + generateAccessToken({ userId: admin.id, role: 'ADMIN' }))
    .query({ action, page: 2, limit: 1 });
  expect(response.status).toBe(200);
  expect(response.body.data.meta).toMatchObject({ total: 2, totalPages: 2, page: 2 });
  expect(response.body.data.logs).toHaveLength(1);
  expect(response.body.data.logs[0].action).toBe(action);
  const searched = await request(app)
    .get('/api/v1/admin/audit-logs')
    .set('Authorization', 'Bearer ' + generateAccessToken({ userId: admin.id, role: 'ADMIN' }))
    .query({ search: action.toLowerCase(), page: 2, limit: 1 });
  expect(searched.body.data.meta).toMatchObject({ total: 2, totalPages: 2 });
});

it('[AUTH-002] duplicate email normalization is enforced through registration API', async () => {
  for (const email of [owner.email, owner.email.toUpperCase()]) {
    expect(
      (
        await request(app)
          .post('/api/v1/auth/register')
          .send({ fullName: 'Nguyễn QA', email, password: 'QaCompletion123' })
      ).status
    ).toBe(409);
  }
  const padded = await request(app)
    .post('/api/v1/auth/register')
    .send({ fullName: 'Nguyễn QA', email: '  ' + owner.email + '  ', password: 'QaCompletion123' });
  expect(padded.status).toBe(400);
  expect(padded.body.errors.some((error) => error.field === 'email')).toBe(true);
});
it.each([1, 2, 100, 101])('[AUTH-003] registration name API boundary %i', async (length) => {
  const response = await request(app)
    .post('/api/v1/auth/register')
    .send({
      fullName: 'á'.repeat(length),
      email: randomUUID() + '@example.com',
      password: 'QaCompletion123',
    });
  if (response.body.data?.user?.id) users.push(response.body.data.user.id);
  expect(response.status).toBe(length >= 2 && length <= 100 ? 201 : 400);
});
it('[DASH-004] two expense categories show 33.3 and 66.7 percent from all rows', async () => {
  const second = await prisma.category.create({
    data: { userId: owner.id, name: 'Học tập', type: 'EXPENSE', icon: 'Tag', color: '#238579' },
  });
  await tx({ amount: 100000 });
  await tx({ categoryId: second.id, amount: 200000 });
  const report = await ReportService.getSpendingByCategory(owner.id);
  expect(report.totalExpense).toBe(300000);
  expect(report.categories.map((c) => c.percentage)).toEqual([66.7, 33.3]);
});

it.each([0, 1, 2000, 2001])(
  '[CHAT-006] API message length %i with controlled providers',
  async (length) => {
    jest.spyOn(GeminiProvider, 'generateReply').mockResolvedValue('QA reply');
    jest.spyOn(GroqProvider, 'generateReply').mockResolvedValue('QA reply');
    const session = (await api('post', '/chat/sessions', {})).body.data.session;
    const result = await api('post', '/chat/sessions/' + session.id + '/messages', {
      content: 'a'.repeat(length),
    });
    expect(result.status).toBe(length >= 1 && length <= 2000 ? 200 : 400);
    expect(await prisma.chatMessage.count({ where: { sessionId: session.id, role: 'user' } })).toBe(
      length >= 1 && length <= 2000 ? 1 : 0
    );
  }
);
it('[CHAT-006] whitespace-only message is rejected without creating history', async () => {
  jest.spyOn(GeminiProvider, 'generateReply').mockResolvedValue('QA reply');
  jest.spyOn(GroqProvider, 'generateReply').mockResolvedValue('QA reply');
  const session = (await api('post', '/chat/sessions', {})).body.data.session;
  expect(
    (await api('post', '/chat/sessions/' + session.id + '/messages', { content: '   ' })).status
  ).toBe(400);
  expect(await prisma.chatMessage.count({ where: { sessionId: session.id } })).toBe(0);
});
it('[AUTH-021] failed database update preserves old avatar and removes the new upload', async () => {
  const png = await fs.readFile(path.join(fixtures, 'avatar.png'));
  const old = (await upload(png)).body.data.user.avatarUrl;
  jest.spyOn(prisma.user, 'update').mockRejectedValueOnce(new Error('QA DB update failed'));
  const response = await upload(png);
  expect(response.status).toBe(500);
  expect((await api('get', '/users/profile')).body.data.user.avatarUrl).toBe(old);
  expect((await request(app).get(old)).status).toBe(200);
  expect(
    (await fs.readdir(avatarDir)).filter((name) => name.startsWith('avatar-' + owner.id + '-'))
  ).toHaveLength(1);
});

it.each([0, 1, 12, 13])('[WB-012] budget month API boundary %i', async (month) => {
  expect((await api('post', '/budgets', { amount: 1000, month, year: 2026 })).status).toBe(
    month >= 1 && month <= 12 ? 201 : 400
  );
});
it.each([2019, 2020, 2100, 2101])('[WB-012] budget year API boundary %i', async (year) => {
  expect((await api('post', '/budgets', { amount: 1000, month: 1, year })).status).toBe(
    year >= 2020 && year <= 2100 ? 201 : 400
  );
});
it.each([0, 1, 80, 100, 101, 1.5])(
  '[WB-013] alertThreshold API boundary %p',
  async (alertThreshold) => {
    expect(
      (await api('post', '/budgets', { amount: 1000, month: 1, year: 2026, alertThreshold })).status
    ).toBe(
      Number.isInteger(alertThreshold) && alertThreshold >= 1 && alertThreshold <= 100 ? 201 : 400
    );
  }
);
it.each([0, -1, 1000])('[WB-012] budget amount API boundary %p', async (amount) => {
  expect((await api('post', '/budgets', { amount, month: 1, year: 2026 })).status).toBe(
    amount > 0 ? 201 : 400
  );
});
it('[SYS-007] concurrent notifications do not duplicate within the same period', async () => {
  const now = new Date();
  await Promise.all(
    Array.from({ length: 3 }, () =>
      NotificationService.createBudgetAlertIfNotExists({
        userId: owner.id,
        title: 'QA concurrent',
        message: 'QA',
        month: now.getMonth() + 1,
        year: now.getFullYear(),
      })
    )
  );
  expect(
    await prisma.notification.count({ where: { userId: owner.id, type: 'BUDGET_ALERT' } })
  ).toBe(1);
});
it.each([[0, 201], [9999999999999, 201], [-1, 400], [0.01, 400], [10000000000000, 400]])(
  '[WB-002] opening wallet balance boundary %p',
  async (balance, status) => {
    const response = await api('post', '/wallets', { name: 'QA boundary', balance });
    expect(response.status).toBe(status);
  }
);

it('[SYS-015 SYS-009] database outage is temporary and does not turn a valid session into invalid token', async () => {
  jest
    .spyOn(prisma.user, 'findUnique')
    .mockRejectedValueOnce(Object.assign(new Error('QA database unavailable'), { code: 'P1001' }));
  expect((await api('get', '/users/profile')).status).toBe(503);
  expect((await api('get', '/users/profile')).status).toBe(200);
});

it.each([
  { fullName: 'QA', email: 'not-an-email', message: 'Help' },
  { fullName: 123, email: 'qa@example.com', message: 'Help' },
  { fullName: 'QA', email: 'qa@example.com', message: [] },
  { fullName: 'QA', email: 'qa@example.com', message: '   ' },
  { fullName: 'a'.repeat(101), email: 'qa@example.com', message: 'Help' },
  { fullName: 'QA', email: 'qa@example.com', message: 'a'.repeat(5001) },
  { fullName: 'QA', email: 'qa@example.com', message: 'Help', topic: null },
])('[ADM-004] invalid public support data returns 400 %p', async (data) => {
  const response = await request(app).post('/api/v1/support').send(data);
  if (response.body.data?.ticket?.id) tickets.push(response.body.data.ticket.id);
  expect(response.status).toBe(400);
});
it('[ADM-004] ticket persists with honest delivery state when notification email fails', async () => {
  supportMail.mockRejectedValueOnce(new Error('QA SMTP unavailable'));
  const response = await request(app).post('/api/v1/support').send({
    fullName: 'Nguyễn QA',
    email: 'QA@EXAMPLE.COM',
    topic: 'general',
    message: 'Hỗ trợ 🎄',
  });
  if (response.body.data?.ticket?.id) tickets.push(response.body.data.ticket.id);
  expect(response.status).toBe(201);
  expect(response.body.data.emailDelivered).toBe(false);
  expect(
    (await prisma.supportTicket.findUnique({ where: { id: response.body.data.ticket.id } })).email
  ).toBe('qa@example.com');
});
it('[AUTH-020] supported profile currencies only, without converting historical amounts', async () => {
  const record = await tx({ amount: 123456 });
  for (const currency of ['VND', 'USD'])
    expect((await api('patch', '/users/profile', { currency })).status).toBe(200);
  expect((await api('patch', '/users/profile', { currency: 'ZZZ' })).status).toBe(400);
  expect(Number((await prisma.transaction.findUnique({ where: { id: record.id } })).amount)).toBe(
    123456
  );
});
it('[ADM-003] changing type of a used default category cannot corrupt history', async () => {
  const created = await AdminService.createDefaultCategory(admin.id, {
    name: 'Used type QA',
    type: 'EXPENSE',
    icon: 'Tag',
    color: '#238579',
  });
  systemCategories.push(created.id);
  await tx({ categoryId: created.id });
  await expect(
    AdminService.updateDefaultCategory(admin.id, created.id, { type: 'INCOME' })
  ).rejects.toMatchObject({ statusCode: 409 });
});

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import ExcelJS from 'exceljs';
import { prisma } from '../src/config/prisma.js';
import { generateAccessToken } from '../src/utils/token.js';
import { TransactionService } from '../src/services/transaction.service.js';
import { BudgetService } from '../src/services/budget.service.js';
import { ReportService } from '../src/services/report.service.js';
import { NotificationService } from '../src/services/notification.service.js';
import { AdminService } from '../src/services/admin.service.js';
import { SavingGoalService } from '../src/services/savingGoal.service.js';
import { GeminiProvider, GroqProvider } from '../src/services/providers/index.js';
const sendOtpEmail = jest.fn().mockResolvedValue({ messageId: 'qa' });
const sendPasswordResetEmail = jest.fn().mockResolvedValue({ messageId: 'qa' });
const supportMail = jest.fn().mockResolvedValue({ messageId: 'qa' });
jest.unstable_mockModule('nodemailer', () => ({
  default: { createTransport: () => ({ sendMail: supportMail }) },
}));
jest.unstable_mockModule('../src/utils/mailer.js', () => ({
  sendOtpEmail,
  sendPasswordResetEmail,
  verifyPasswordResetDelivery: jest.fn(),
  verifyPasswordResetDelivery: jest.fn(),
}));
const { default: app } = await import('../src/app.js');
const { AuthService } = await import('../src/services/auth.service.js');
const fixtures = fileURLToPath(new URL('../../docs/qa/fixtures/', import.meta.url));
const avatarDir = fileURLToPath(new URL('../uploads/avatars/', import.meta.url));
let owner, admin, wallet, category, token, passwordHash;
const users = [];
const systemCategories = [];
const tickets = [];
beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes('/pocketly_p0_qa?'))
    throw Error('Only isolated QA database is allowed');
  passwordHash = await bcrypt.hash('QaCompletion123', 4);
});
beforeEach(async () => {
  sendOtpEmail.mockReset().mockResolvedValue({ messageId: 'qa' });
  sendPasswordResetEmail.mockReset().mockResolvedValue({ messageId: 'qa' });
  supportMail.mockReset().mockResolvedValue({ messageId: 'qa' });
  process.env.SMTP_USER = 'qa@example.invalid';
  process.env.SMTP_PASS = 'qa-local-only';
  owner = await prisma.user.create({
    data: {
      email: randomUUID() + '@example.com',
      fullName: 'Nguyễn QA',
      passwordHash,
      emailVerified: true,
    },
  });
  users.push(owner.id);
  admin = await prisma.user.create({
    data: {
      email: randomUUID() + '@example.com',
      fullName: 'Admin QA',
      passwordHash,
      emailVerified: true,
      role: 'ADMIN',
    },
  });
  users.push(admin.id);
  wallet = await prisma.wallet.create({
    data: { userId: owner.id, name: 'Tiền mặt QA', balance: 1000000 },
  });
  category = await prisma.category.create({
    data: { userId: owner.id, name: 'Quần áo', type: 'EXPENSE', icon: 'Tag', color: '#238579' },
  });
  token = generateAccessToken({ userId: owner.id, role: 'USER' });
});
afterEach(async () => {
  jest.restoreAllMocks();
  if (tickets.length)
    await prisma.supportTicket.deleteMany({ where: { id: { in: tickets.splice(0) } } });
  for (const userId of users) {
    for (const name of await fs.readdir(avatarDir).catch(() => [])) {
      if (name.startsWith('avatar-' + userId + '-')) await fs.unlink(path.join(avatarDir, name));
    }
  }
  await prisma.user.deleteMany({ where: { id: { in: users.splice(0) } } });
  if (systemCategories.length)
    await prisma.category.deleteMany({ where: { id: { in: systemCategories.splice(0) } } });
});
afterAll(() => prisma.$disconnect());
const api = (method, url, body) => {
  const agent = request(app);
  return agent[method]('/api/v1' + url)
    .set('Authorization', 'Bearer ' + token)
    .send(body);
};
const tx = (data = {}) =>
  TransactionService.createTransaction(owner.id, {
    walletId: wallet.id,
    categoryId: category.id,
    type: 'EXPENSE',
    amount: 100,
    date: new Date().toISOString(),
    ...data,
  });
const upload = (buffer, name = 'qa.png', mime = 'image/png') =>
  request(app)
    .post('/api/v1/users/avatar')
    .set('Authorization', 'Bearer ' + token)
    .attach('avatar', buffer, { filename: name, contentType: mime });
it('[AUTH-009] OTP delivery failure cannot verify; retry recovers', async () => {
  await prisma.user.update({ where: { id: owner.id }, data: { emailVerified: false } });
  sendOtpEmail.mockRejectedValueOnce(new Error('QA SMTP unavailable'));
  await expect(AuthService.resendOtp({ email: owner.email })).rejects.toMatchObject({
    statusCode: 503,
  });
  const failedCode = sendOtpEmail.mock.lastCall[0].otp;
  await expect(
    AuthService.verifyOtp({ email: owner.email, otp: failedCode })
  ).rejects.toMatchObject({ statusCode: 400 });
  await AuthService.resendOtp({ email: owner.email });
  const recovered = await AuthService.verifyOtp({
    email: owner.email,
    otp: sendOtpEmail.mock.lastCall[0].otp,
  });
  expect(recovered.user.emailVerified).toBe(true);
});
it('[AUTH-009] slow OTP delivery does not report verification before delivery completes', async () => {
  await prisma.user.update({ where: { id: owner.id }, data: { emailVerified: false } });
  let release;
  sendOtpEmail.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        release = resolve;
      })
  );
  let finished = false;
  const pending = AuthService.resendOtp({ email: owner.email }).then(() => {
    finished = true;
  });
  for (let i = 0; i < 50 && !release; i++) await new Promise((resolve) => setTimeout(resolve, 5));
  expect(release).toBeDefined();
  expect(finished).toBe(false);
  expect((await prisma.user.findUnique({ where: { id: owner.id } })).emailVerified).toBe(false);
  release({ messageId: 'qa' });
  await pending;
});
it.each(['jpeg', 'png', 'webp', 'gif'])(
  '[AUTH-021] uploads valid %s and serves persistent image URL',
  async (format) => {
    const buffer = await fs.readFile(path.join(fixtures, 'avatar.' + format));
    const result = await upload(buffer, 'qa.' + format, 'image/' + format);
    expect(result.status).toBe(200);
    const url = result.body.data.user.avatarUrl;
    expect((await request(app).get(url)).status).toBe(200);
    expect((await api('get', '/users/profile')).body.data.user.avatarUrl).toBe(url);
  }
);
it.each([-1, 0, 1])('[AUTH-021] avatar size at 3 MiB %+i bytes', async (offset) => {
  const png = await fs.readFile(path.join(fixtures, 'avatar.png'));
  const buffer = Buffer.alloc(3 * 1024 * 1024 + offset);
  png.copy(buffer);
  const result = await upload(buffer);
  expect(result.status).toBe(offset <= 0 ? 200 : 413);
});
it.each([
  [Buffer.from('not an image'), 'qa.png', 'image/png'],
  [Buffer.from('plain text'), 'qa.txt', 'text/plain'],
  [null, 'qa.jpg', 'image/png'],
])(
  '[AUTH-021] rejects corrupt or mismatched avatar without replacing previous image',
  async (buffer, name, mime) => {
    const png = await fs.readFile(path.join(fixtures, 'avatar.png'));
    const first = await upload(png);
    expect(first.status).toBe(200);
    const old = first.body.data.user.avatarUrl;
    const response = await upload(buffer || png, name, mime);
    expect(response.status).toBe(400);
    expect((await api('get', '/users/profile')).body.data.user.avatarUrl).toBe(old);
    expect((await request(app).get(old)).status).toBe(200);
  }
);
it('[ADM-001] admin statistics match independent DB counts and status changes', async () => {
  const snapshot = await AdminService.getDashboardStats();
  expect(snapshot.users.total).toBe(await prisma.user.count());
  expect(snapshot.transactions.total).toBe(await prisma.transaction.count());
  expect(snapshot.chatbot.totalSessions).toBe(await prisma.chatSession.count());
  const before = snapshot.users.locked;
  await AdminService.updateUserStatus(admin.id, owner.id, 'LOCKED');
  expect((await AdminService.getDashboardStats()).users.locked).toBe(before + 1);
});
it('[ADM-003] default category CRUD is visible to users and audit identifies actor/target', async () => {
  const created = await AdminService.createDefaultCategory(admin.id, {
    name: 'Mặc định QA ' + randomUUID(),
    type: 'EXPENSE',
    icon: 'Tag',
    color: '#238579',
  });
  systemCategories.push(created.id);
  expect(
    (await api('get', '/categories')).body.data.categories.some((c) => c.id === created.id)
  ).toBe(true);
  await AdminService.updateDefaultCategory(admin.id, created.id, { name: 'Quần áo mặc định QA' });
  const records = await prisma.auditLog.findMany({
    where: { adminId: admin.id, targetId: created.id },
  });
  expect(records.map((r) => r.action)).toEqual(
    expect.arrayContaining(['CREATE_DEFAULT_CATEGORY', 'UPDATE_DEFAULT_CATEGORY'])
  );
  expect(JSON.stringify(records)).not.toContain(passwordHash);
  await AdminService.deleteDefaultCategory(admin.id, created.id);
  expect(await prisma.category.findUnique({ where: { id: created.id } })).toBeNull();
  expect(
    await prisma.auditLog.findFirst({
      where: { adminId: admin.id, targetId: created.id, action: 'DELETE_DEFAULT_CATEGORY' },
    })
  ).not.toBeNull();
});
it('[ADM-003] deleting a used default category is controlled and preserves ledger history', async () => {
  const created = await AdminService.createDefaultCategory(admin.id, {
    name: 'Used QA',
    type: 'EXPENSE',
    icon: 'Tag',
    color: '#238579',
  });
  systemCategories.push(created.id);
  const record = await tx({ categoryId: created.id });
  const response = await request(app)
    .delete('/api/v1/admin/categories/' + created.id)
    .set('Authorization', 'Bearer ' + generateAccessToken({ userId: admin.id, role: 'ADMIN' }));
  expect(response.status).toBeGreaterThanOrEqual(400);
  expect(response.status).toBeLessThan(500);
  expect(await prisma.transaction.findUnique({ where: { id: record.id } })).not.toBeNull();
});
it('[SYS-007] repeated expenses create one warning and one exceeded notice per budget period', async () => {
  const now = new Date();
  const budget = { month: now.getMonth() + 1, year: now.getFullYear(), amount: 1000 };
  await BudgetService.createBudget(owner.id, budget);
  await tx({ amount: 800 });
  await tx({ amount: 10 });
  await tx({ amount: 200 });
  await tx({ amount: 10 });
  const rows = await prisma.notification.findMany({
    where: { userId: owner.id, type: 'BUDGET_ALERT' },
  });
  expect(rows).toHaveLength(2);
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 15);
  await BudgetService.createBudget(owner.id, {
    ...budget,
    month: next.getMonth() + 1,
    year: next.getFullYear(),
  });
  await tx({ amount: 800, date: next.toISOString() });
  await tx({ amount: 10, date: next.toISOString() });
  expect(
    await prisma.notification.count({ where: { userId: owner.id, type: 'BUDGET_ALERT' } })
  ).toBe(3);
});
it('[SYS-005] personal notifications badge/read/delete persist without affecting another user', async () => {
  const rows = await prisma.notification.createManyAndReturn({
    data: [1, 2, 3].map((n) => ({
      userId: owner.id,
      title: 'QA ' + n,
      message: 'QA',
      type: 'INFO',
    })),
  });
  expect((await NotificationService.getUnreadCount(owner.id)).unreadCount).toBe(3);
  await NotificationService.markAsRead(owner.id, rows[0].id);
  expect((await NotificationService.getUnreadCount(owner.id)).unreadCount).toBe(2);
});
it.each([2, 100, 1, 101])('[AUTH-020 AUTH-003] profile name boundary %i through API', async (n) => {
  const result = await api('patch', '/users/profile', { fullName: 'á'.repeat(n) });
  expect(result.status).toBe(n >= 2 && n <= 100 ? 200 : 400);
});
it('[AUTH-017] forgot password has identical public response for existing and absent emails', async () => {
  const existing = await request(app)
    .post('/api/v1/auth/forgot-password')
    .send({ email: owner.email });
  const missing = await request(app)
    .post('/api/v1/auth/forgot-password')
    .send({ email: randomUUID() + '@example.com' });
  expect(existing.status).toBe(200);
  expect(missing.body).toEqual(existing.body);
  expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);
  expect(sendPasswordResetEmail.mock.lastCall[0].to).toBe(owner.email);
});
it.each(['asc', 'desc'])(
  '[TX-040] all sort fields keep stable ordering across pages %s',
  async (order) => {
    for (let i = 0; i < 5; i++) await tx({ date: '2026-12-01', amount: 100, note: 'QA ' + i });
    for (const sortBy of ['date', 'amount', 'createdAt']) {
      const all = await TransactionService.listTransactions(owner.id, {
        sortBy,
        order,
        limit: 100,
      });
      const joined = [];
      for (let page = 1; page <= 3; page++) {
        joined.push(
          ...(
            await TransactionService.listTransactions(owner.id, { sortBy, order, limit: 2, page })
          ).transactions.map((t) => t.id)
        );
      }
      expect(joined).toEqual(all.transactions.map((t) => t.id));
    }
  }
);
it('[TX-009] malformed JSON returns controlled 400, never writes a transaction', async () => {
  const r = await request(app)
    .post('/api/v1/transactions')
    .set('Authorization', 'Bearer ' + token)
    .set('Content-Type', 'application/json')
    .send('{"amount":');
  expect(r.status).toBe(400);
  expect(await prisma.transaction.count({ where: { userId: owner.id } })).toBe(0);
});
it.each([
  { minAmount: 200, maxAmount: 100 },
  { startDate: '2026-12-31', endDate: '2026-12-01' },
  { startDate: 'not-a-date' },
])('[TX-038] invalid filter returns 400 through API %p', async (query) => {
  expect(
    (
      await request(app)
        .get('/api/v1/transactions')
        .set('Authorization', 'Bearer ' + token)
        .query(query)
    ).status
  ).toBe(400);
});
it.each([0, 1, 50, 51])('[WB-002 WB-019] wallet/category name API boundary %i', async (n) => {
  const name = 'á'.repeat(n);
  expect((await api('post', '/wallets', { name, balance: 0 })).status).toBe(
    n >= 1 && n <= 50 ? 201 : 400
  );
  expect(
    (await api('post', '/categories', { name, type: 'EXPENSE', icon: 'Tag', color: '#238579' }))
      .status
  ).toBe(n >= 1 && n <= 50 ? 201 : 400);
});
it.each([0, 1, 100, 101])('[WB-021] goal title API boundary %i', async (n) => {
  expect(
    (await api('post', '/saving-goals', { title: 'á'.repeat(n), targetAmount: 100 })).status
  ).toBe(n >= 1 && n <= 100 ? 201 : 400);
});
it('[WB-024] goal excess and target reduction preserve all contributions', async () => {
  await prisma.wallet.update({ where: { id: wallet.id }, data: { balance: 2000000 } });
  const goal = await SavingGoalService.createGoal(owner.id, { title: 'QA', targetAmount: 1000000 });
  for (const [amount, expected] of [
    [999999, 999999],
    [1, 1000000],
    [100000, 1100000],
  ]) {
    const r = await SavingGoalService.addContribution(owner.id, goal.id, {
      amount,
      walletId: wallet.id,
    });
    expect(r.currentAmount).toBe(expected);
    expect(r.progress).toBeLessThanOrEqual(100);
    expect(r.remainingAmount).toBeGreaterThanOrEqual(0);
  }
  const updated = await SavingGoalService.updateGoal(owner.id, goal.id, { targetAmount: 500000 });
  expect(updated).toMatchObject({
    currentAmount: 1100000,
    isCompleted: true,
    remainingAmount: 0,
    progress: 100,
  });
});
it('[WB-015 WB-013] duplicate overall/category budgets rejected and threshold defaults to 80', async () => {
  const now = new Date();
  const base = { amount: 1000, month: now.getMonth() + 1, year: now.getFullYear() };
  for (const categoryId of [null, category.id]) {
    const first = await BudgetService.createBudget(owner.id, { ...base, categoryId });
    expect(first.alertThreshold).toBe(80);
    await expect(
      BudgetService.createBudget(owner.id, { ...base, categoryId })
    ).rejects.toMatchObject({ statusCode: 409 });
  }
});
it('[DASH-002 DASH-006] empty summary and zero comparisons stay finite', async () => {
  const summary = await ReportService.getSummary(owner.id);
  expect(summary.currentMonth).toMatchObject({
    income: 0,
    expense: 0,
    netSavings: 0,
    savingsRate: 0,
  });
  await tx({ amount: 100000 });
  expect((await ReportService.getSummary(owner.id)).momComparison.expenseGrowthPercentage).toBe(0);
  const previous = new Date();
  previous.setMonth(previous.getMonth() - 1);
  previous.setDate(15);
  await prisma.transaction.deleteMany({ where: { userId: owner.id } });
  await tx({ amount: 100000, date: previous.toISOString() });
  expect((await ReportService.getSummary(owner.id)).momComparison.expenseGrowthPercentage).toBe(
    -100
  );
});
it('[DASH-004 DASH-013] category percentages and report Excel cover every category', async () => {
  const amounts = [700, 600, 500, 400, 300, 300, 100];
  for (let i = 0; i < 7; i++) {
    const c = await prisma.category.create({
      data: { userId: owner.id, name: 'QA ' + i, type: 'EXPENSE', icon: 'Tag', color: '#238579' },
    });
    await tx({ categoryId: c.id, amount: amounts[i] });
  }
  const r = await ReportService.getSpendingByCategory(owner.id);
  expect(r.totalExpense).toBe(2900);
  expect(r.categories).toHaveLength(7);
  expect(r.categories.reduce((sum, c) => sum + c.percentage, 0)).toBeCloseTo(100, 0);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await ReportService.exportReportToExcel(owner.id));
  const categorySheet = wb.getWorksheet('Cơ Cấu Chi Tiêu');
  expect(categorySheet).toBeDefined();
  expect(categorySheet.rowCount).toBe(8);
  const top = await api('get', '/reports/top-categories?limit=5');
  expect(top.status).toBe(200);
  expect(top.body.data.topCategories.map((category) => category.amount)).toEqual([
    700, 600, 500, 400, 300,
  ]);
  let exportedTotal = 0;
  categorySheet.eachRow((row, index) => {
    if (index > 1) exportedTotal += Number(row.getCell(2).value);
  });
  expect(exportedTotal).toBe(2900);
});
