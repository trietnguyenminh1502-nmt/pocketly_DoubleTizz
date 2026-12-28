import { randomUUID } from 'node:crypto';
import request from 'supertest';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { lookupFinancialData } from '../src/services/chatData.service.js';
import { NotificationService } from '../src/services/notification.service.js';
import { weekRange } from '../src/services/weeklyRecap.service.js';
import { generateAccessToken } from '../src/utils/token.js';
import { dateBoundary } from '../src/utils/ledgerLink.js';
import { formatDateInput } from '../../shared/formatters.js';

const users = [];
const api = '/api/v1';

async function owner(balance = 1000000) {
  const row = await prisma.user.create({
    data: {
      fullName: 'Kiểm thử trợ lý', email: `${randomUUID()}@example.invalid`, passwordHash: 'disabled', emailVerified: true,
      wallets: { create: [{ name: 'Tiền mặt', balance }] },
      categories: { create: [
        { name: 'Ăn uống', type: 'EXPENSE', icon: 'Tag', color: '#123456' },
        { name: 'Thu nhập QA', type: 'INCOME', icon: 'Tag', color: '#123456' }
      ] }
    },
    include: { wallets: true, categories: true }
  });
  users.push(row.id);
  return {
    id: row.id, auth: `Bearer ${generateAccessToken({ userId: row.id })}`, walletId: row.wallets[0].id,
    expenseId: row.categories.find(category => category.type === 'EXPENSE').id,
    incomeId: row.categories.find(category => category.type === 'INCOME').id
  };
}

afterAll(async () => {
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});

it('creates a cash draft, rolls back declined confirmation, rejects another account and saves once', async () => {
  const user = await owner(40000);
  const stranger = await owner();
  const session = await prisma.chatSession.create({ data: { userId: user.id } });
  const url = `${api}/chat/sessions/${session.id}/messages`;
  const { body } = await request(app).post(url).set('Authorization', user.auth)
    .send({ content: 'Trưa nay ăn phở 55k, trả tiền mặt' }).expect(200);
  const message = body.data.assistantMessage;
  expect(message.transactionDraft).toMatchObject({
    type: 'EXPENSE', amount: 55000, walletId: user.walletId, categoryId: user.expenseId, note: 'Trưa nay ăn phở'
  });
  expect(await prisma.transaction.count({ where: { userId: user.id } })).toBe(0);
  const save = (account, data) => request(app).post(api + '/transactions').set('Authorization', account.auth)
    .send({ ...message.transactionDraft, chatDraftId: message.id, ...data });
  await save(stranger, { amount: 30000, walletId: stranger.walletId, categoryId: stranger.expenseId }).expect(409);
  const declined = await save(user).expect(400);
  expect(declined.body.message).toMatch(/số dư/i);
  expect((await prisma.chatMessage.findUnique({ where: { id: message.id } })).draftSavedAt).toBeNull();
  const results = await Promise.all([save(user, { amount: 30000 }), save(user, { amount: 30000 })]);
  expect(results.map(result => result.status).sort()).toEqual([201, 409]);
  const amounts = await prisma.transaction.findMany({ where: { userId: user.id }, select: { amount: true } });
  expect(amounts.map(item => Number(item.amount))).toEqual([30000]);
  expect(Number((await prisma.wallet.findUnique({ where: { id: user.walletId } })).balance)).toBe(10000);
  const history = await request(app).get(url).set('Authorization', user.auth).expect(200);
  expect(history.body.data.messages.at(-1).draftSavedAt).toBeTruthy();

  const invalid = await lookupFinancialData(user.id, 'Hôm qua ăn phở -55k, trả tiền mặt');
  expect(invalid.facts).toContain('Số tiền phải');
  expect(invalid.transactionDraft).toBeUndefined();
  const invalidDate = await lookupFinancialData(user.id, 'Thêm giao dịch chi 10k ngày 31/02/2026');
  expect(invalidDate.facts).toContain('ngày giao dịch hợp lệ');
  const natural = await lookupFinancialData(user.id, 'Mình mua cà phê 45k, trả tiền mặt hôm qua');
  expect(natural.transactionDraft).toMatchObject({ amount: 45000, walletId: user.walletId });
  const filterQuery = await lookupFinancialData(user.id, 'Hôm nay chi tiêu trên 20k');
  expect(filterQuery.transactionDraft).toBeUndefined();
});

it('routes the short Grab statement to an editable draft without guessing the wallet', async () => {
  const user = await owner();
  const transport = await prisma.category.create({ data: {
    userId: user.id, name: 'Di chuyển', type: 'EXPENSE', icon: 'Bus', color: '#123456'
  } });
  const session = await prisma.chatSession.create({ data: { userId: user.id } });
  const url = `${api}/chat/sessions/${session.id}/messages`;
  const { body } = await request(app).post(url).set('Authorization', user.auth)
    .send({ content: 'tôi vừa bắt grab lên cty hết 50k' }).expect(200);
  expect(body.data.assistantMessage.transactionDraft).toMatchObject({
    type: 'EXPENSE', amount: 50000, walletId: null, categoryId: transport.id
  });
  expect(body.data.assistantMessage.content).toContain('chọn ví');
  expect(await prisma.transaction.count({ where: { userId: user.id } })).toBe(0);
});

it('asks for confirmation before recording a transaction described by keywords', async () => {
  const user = await owner();
  const transport = await prisma.category.create({ data: {
    userId: user.id, name: 'Di chuyển', type: 'EXPENSE', icon: 'Bus', color: '#123456'
  } });
  const session = await prisma.chatSession.create({ data: { userId: user.id } });
  const url = `${api}/chat/sessions/${session.id}/messages`;
  const { body } = await request(app).post(url).set('Authorization', user.auth)
    .send({ content: '50k, tiền mặt, di chuyển' }).expect(200);
  const answer = body.data.assistantMessage;
  expect(answer.content).toContain('Có phải bạn muốn tạo');
  expect(answer.transactionDraft).toMatchObject({
    type: 'EXPENSE', amount: 50000, walletId: user.walletId, categoryId: transport.id,
    confirmationPrompt: expect.stringContaining('Di chuyển')
  });
  const savedMessage = await prisma.chatMessage.findUnique({ where: { id: answer.id } });
  expect(savedMessage.transactionDraft).toEqual(answer.transactionDraft);
  expect(await prisma.transaction.count({ where: { userId: user.id } })).toBe(0);
});

it('shows a budget warning at the configured threshold and links the matching expense ledger', async () => {
  const user = await owner();
  const today = new Date();
  await request(app).post(api + '/budgets').set('Authorization', user.auth).send({
    categoryId: user.expenseId, amount: 100000, alertThreshold: 50, month: today.getMonth() + 1, year: today.getFullYear()
  }).expect(201);
  const spend = amount => request(app).post(api + '/transactions').set('Authorization', user.auth).send({
    type: 'EXPENSE', amount, walletId: user.walletId, categoryId: user.expenseId, date: formatDateInput(today)
  }).expect(201);
  const alerts = () => prisma.notification.findMany({ where: { userId: user.id, type: 'BUDGET_ALERT' } });
  await spend(49000);
  expect(await alerts()).toHaveLength(0);
  await spend(1000);
  const [warning] = await alerts();
  expect(warning.message).toContain('ngưỡng nhắc 50%');
  expect(warning.message).toContain('Còn lại 50.000 ₫');
  const [action] = warning.transactionLinks;
  expect(action.filters).toMatchObject({ categoryId: user.expenseId, type: 'EXPENSE' });
  const { body } = await request(app).get(api + '/transactions?' + new URLSearchParams(action.filters))
    .set('Authorization', user.auth).expect(200);
  expect(body.data.meta).toMatchObject({ total: 2, totalExpense: 50000 });
  const recap = await lookupFinancialData(user.id, 'Cảnh báo ngân sách tháng này');
  expect(recap.facts).toContain('Còn lại 50.000 ₫');
  expect(recap.transactionLinks).toContainEqual(action);
  await spend(60000);
  await spend(1000);
  expect(await alerts()).toHaveLength(2);
});

it('projects several monthly contributions, preserves the saving goal and handles invalid amounts', async () => {
  const user = await owner();
  const goal = await prisma.savingGoal.create({
    data: { userId: user.id, title: 'Đổi Laptop mới phục vụ làm đồ án', currentAmount: 1000000, targetAmount: 4000000 }
  });
  const now = new Date(2026, 11, 31);
  const question = 'Nếu mỗi tháng mình dành thêm 500k hoặc 750k thì bao giờ đủ tiền mua laptop?';
  const summary = await lookupFinancialData(user.id, question, [], undefined, now);
  expect(summary.facts).toContain('**6 tháng**, dự kiến đủ vào 30/06/2027');
  expect(summary.facts).toContain('**4 tháng**, dự kiến đủ vào 30/04/2027');
  expect(summary.facts).toContain('không tính lãi hay phí');
  const followUp = await lookupFinancialData(user.id, 'Còn nếu mình góp 1 triệu/tháng thì sao?', [question], undefined, now);
  expect(followUp.facts).toContain('**3 tháng**');
  const negative = await lookupFinancialData(user.id, 'Nếu mỗi tháng góp -500k thì bao giờ đủ tiền mua laptop?', [], undefined, now);
  expect(negative.facts).toContain('VND nguyên dương');
  expect(Number((await prisma.savingGoal.findUnique({ where: { id: goal.id } })).currentAmount)).toBe(1000000);
});

it('delivers the completed weekly recap once after opt-in, with tenant-scoped navigation', async () => {
  const user = await owner();
  const stranger = await owner();
  const now = new Date();
  const previous = weekRange(now, -1);
  const seed = (account, type, amount, date) => ({
    userId: account.id, walletId: account.walletId, categoryId: type === 'INCOME' ? account.incomeId : account.expenseId,
    type, amount, date
  });
  await prisma.transaction.createMany({ data: [
    seed(user, 'INCOME', 120000, dateBoundary(previous.startDate)),
    seed(user, 'EXPENSE', 55000, dateBoundary(previous.endDate, true)),
    seed(user, 'EXPENSE', 900000, dateBoundary(weekRange(now).startDate)),
    seed(stranger, 'EXPENSE', 800000, dateBoundary(previous.endDate, true))
  ] });
  expect(await NotificationService.deliverWeeklyDigest(user.id, now)).toBe(false);
  await request(app).patch(api + '/notifications/weekly-digest').set('Authorization', user.auth).send({ enabled: 'true' }).expect(400);
  await request(app).patch(api + '/notifications/weekly-digest').set('Authorization', user.auth).send({ enabled: true }).expect(200);
  expect((await Promise.all([
    NotificationService.deliverWeeklyDigest(user.id, now), NotificationService.deliverWeeklyDigest(user.id, now)
  ])).sort()).toEqual([false, true]);
  const inbox = await request(app).get(api + '/notifications').set('Authorization', user.auth).expect(200);
  const [weekly] = inbox.body.data.notifications.filter(item => item.type === 'WEEKLY_DIGEST');
  expect(weekly.message).toContain('Thu 120.000 ₫ · Chi 55.000 ₫ · Chênh lệch 65.000 ₫');
  const [category] = weekly.transactionLinks.filter(link => link.filters.categoryId);
  expect(category.filters).toEqual({ ...previous, type: 'EXPENSE', categoryId: user.expenseId });
  const summary = await lookupFinancialData(user.id, 'Tổng kết thu chi tuần trước', [], undefined, now);
  expect(summary.facts).toContain('Chênh lệch 65.000 ₫');
  expect(summary.transactionLinks).toEqual(weekly.transactionLinks);
  const asLocal = date => date.split('-').reverse().join('/');
  const exact = await lookupFinancialData(user.id,
    `Tổng kết thu chi tuần từ ${asLocal(previous.startDate)} đến ${asLocal(previous.endDate)} giúp mình.`, [], undefined, dateBoundary(weekRange(now, 2).endDate));
  expect(exact.transactionLinks).toEqual(weekly.transactionLinks);
  await request(app).delete(`${api}/notifications/${weekly.id}`).set('Authorization', user.auth).expect(200);
  expect(await NotificationService.deliverWeeklyDigest(user.id, now)).toBe(false);
  expect(await NotificationService.deliverWeeklyDigest(stranger.id, now)).toBe(false);
});
