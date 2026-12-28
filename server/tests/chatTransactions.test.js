import { randomUUID } from 'node:crypto';
import { jest } from '@jest/globals';
import request from 'supertest';
import app from '../src/app.js';
import { config } from '../src/config/index.js';
import { prisma } from '../src/config/prisma.js';
import { ChatbotService } from '../src/services/chatbot.service.js';
import { lookupFinancialData } from '../src/services/chatData.service.js';
import { TransactionService } from '../src/services/transaction.service.js';
import { GeminiProvider, GroqProvider } from '../src/services/providers/index.js';
import { formatVND } from '../../shared/formatters.js';
import { generateAccessToken } from '../src/utils/token.js';

const owners = [];
const question = 'giao dịch bằng tiền mặt tháng 10/2026';
const insight = 'Chi tiêu tiền mặt tập trung vào việc ăn uống.';
let userId, cashId, session;
let gemini, groq;

async function createOwner() {
  const user = await prisma.user.create({
    data: {
      email: randomUUID() + '@example.com', fullName: 'Test', passwordHash: 'disabled', emailVerified: true,
      wallets: { create: [{ name: 'Tiền mặt' }, { name: 'Ví điện tử MoMo' }] },
      categories: { create: { name: 'Bữa trưa thử nghiệm', type: 'EXPENSE', icon: 'Tag', color: '#abcdef' } }
    },
    include: { wallets: true, categories: true }
  });
  owners.push(user.id);
  return {
    userId: user.id, categoryId: user.categories[0].id,
    walletId: user.wallets.find(w => w.name === 'Tiền mặt').id,
    momoId: user.wallets.find(w => w.name !== 'Tiền mặt').id
  };
}

beforeAll(async () => {
  const { momoId, ...owner } = await createOwner();
  const other = await createOwner();
  userId = owner.userId;
  cashId = owner.walletId;
  const expense = { ...owner, amount: 20000, type: 'EXPENSE' };
  await prisma.transaction.createMany({ data: [
    { ...expense, date: new Date(2026, 9, 1, 0, 0), note: 'Đầu tháng' },
    { ...expense, date: new Date(2026, 9, 31, 23, 59, 59, 999), note: 'Cuối tháng' },
    { ...expense, date: new Date(2026, 8, 30, 23, 59, 59, 999), note: 'Ngoài kỳ' },
    { ...expense, walletId: momoId, date: new Date(2026, 9, 10), note: 'Ví khác' },
    { ...expense, userId: other.userId, categoryId: other.categoryId, walletId: other.walletId, date: new Date(2026, 9, 4), note: 'Người khác' },
    ...Array.from({ length: 18 }, (_, i) => ({
      ...expense, date: new Date(2026, 10, i + 1), note: 'Mới hơn'
    }))
  ] });
  await prisma.budget.create({
    data: { userId, month: 10, year: 2026, amount: 70000, categoryId: owner.categoryId }
  });
  await prisma.savingGoal.create({
    data: { userId, title: 'Đi Đà Lạt', targetAmount: 1500000, currentAmount: 700000 }
  });
});

beforeEach(async () => {
  session = await ChatbotService.createSession(userId);
  gemini = jest.spyOn(GeminiProvider, 'generateReply').mockResolvedValue(insight);
  groq = jest.spyOn(GroqProvider, 'generateReply').mockResolvedValue(insight);
});

afterEach(() => jest.restoreAllMocks());
afterAll(async () => {
  await prisma.user.deleteMany({ where: { id: { in: owners } } });
  await prisma.$disconnect();
});

it('reads the same wallet and inclusive dates as the ledger before calling AI, then saves the grounded reply', async () => {
  const page = await TransactionService.listTransactions(userId, {
    walletId: cashId, startDate: '2026-10-01', endDate: '2026-10-31'
  });
  expect(page.meta).toMatchObject({ total: 2, totalExpense: 40000 });
  await prisma.chatMessage.create({
    data: { sessionId: session.id, role: 'assistant', content: 'Không có giao dịch nào.' }
  });
  const { assistantMessage } = await ChatbotService.sendMessage(userId, session.id, question);
  const calls = [...gemini.mock.calls, ...groq.mock.calls];
  expect(calls).toHaveLength(1);
  const [messages, prompt] = calls[0];
  expect(messages).toEqual([{ role: 'user', content: question }]);
  expect(prompt).toContain('Tháng 10/2026');
  expect(prompt).toContain(formatVND(page.meta.totalExpense));
  expect(prompt).not.toMatch(/Ví khác|Người khác|Ngoài kỳ|Mới hơn/);
  for (const { note } of page.transactions) {
    expect(prompt).toContain(note);
    expect(assistantMessage.content).toContain(note);
  }
  expect(assistantMessage.content).toContain('2 giao dịch');
  expect(assistantMessage.content).not.toContain(insight);
  const history = await ChatbotService.getSessionMessages(userId, session.id);
  expect(history.messages.at(-1).id).toBe(assistantMessage.id);
});

const auth = owner => `Bearer ${generateAccessToken({ userId: owner })}`;

it('persists the exact cash, date and expense filters and opens the same ledger rows', async () => {
  const old = await prisma.chatMessage.create({
    data: { sessionId: session.id, role: 'assistant', content: 'Lịch sử trước khi có liên kết' }
  });
  const messagesUrl = `/api/v1/chat/sessions/${session.id}/messages`;
  const response = await request(app).post(messagesUrl).set('Authorization', auth(userId))
    .send({ content: 'Tổng chi bằng tiền mặt tháng 10/2026?' }).expect(200);
  const assistant = response.body.data.assistantMessage;
  expect(assistant.transactionLinks).toEqual([{
    label: 'Tháng 10/2026',
    filters: { walletId: cashId, startDate: '2026-10-01', endDate: '2026-10-31', type: 'EXPENSE' }
  }]);

  const history = await request(app).get(messagesUrl).set('Authorization', auth(userId)).expect(200);
  expect(history.body.data.messages.find(message => message.id === assistant.id).transactionLinks).toEqual(assistant.transactionLinks);
  expect(history.body.data.messages.find(message => message.id === old.id).transactionLinks).toBeNull();
  await request(app).get(messagesUrl).set('Authorization', auth(owners[1])).expect(404);

  const url = '/api/v1/transactions?' + new URLSearchParams(assistant.transactionLinks[0].filters);
  const ledger = await request(app).get(url).set('Authorization', auth(userId)).expect(200);
  expect(ledger.body.data.meta).toMatchObject({ total: 2, totalExpense: 40000, totalIncome: 0, page: 1 });
  expect(ledger.body.data.transactions.map(tx => tx.note)).toEqual(['Cuối tháng', 'Đầu tháng']);
  const other = await request(app).get(url).set('Authorization', auth(owners[1])).expect(200);
  expect(other.body.data.transactions).toEqual([]);
});

it('replays multiple wallets and a strict amount boundary without widening an empty result', async () => {
  const query = 'Tổng chi ví Tiền mặt và MoMo tháng 10/2026 trên 20 nghìn?';
  const { assistantMessage } = await ChatbotService.sendMessage(userId, session.id, query);
  const [link] = assistantMessage.transactionLinks;
  expect(link.filters.walletIds).toHaveLength(2);
  expect(link.filters.walletIds).toContain(cashId);
  expect(link.filters).toMatchObject({ minAmount: 20000, minExclusive: true, type: 'EXPENSE' });
  const params = new URLSearchParams(link.filters);
  const url = '/api/v1/transactions?' + params;
  const empty = await request(app).get(url).set('Authorization', auth(userId)).expect(200);
  expect(empty.body.data.meta.total).toBe(0);

  params.set('minAmount', '19000');
  const ledger = await request(app).get('/api/v1/transactions?' + params).set('Authorization', auth(userId)).expect(200);
  expect(ledger.body.data.transactions.map(tx => tx.note)).toEqual(['Cuối tháng', 'Ví khác', 'Đầu tháng']);
});

it('makes one exact ledger link per comparison period and omits links for usage help', async () => {
  const comparison = await ChatbotService.sendMessage(userId, session.id, 'So sánh chi tiêu tiền mặt tháng 10/2026 với tháng 9/2026');
  expect(comparison.assistantMessage.transactionLinks.map(({ filters }) => filters)).toEqual([
    { startDate: '2026-10-01', endDate: '2026-10-31', walletId: cashId, type: 'EXPENSE' },
    { startDate: '2026-09-01', endDate: '2026-09-30', walletId: cashId, type: 'EXPENSE' }
  ]);
  const help = await ChatbotService.sendMessage(userId, session.id, 'Làm thế nào để thêm một giao dịch mới?');
  expect(help.assistantMessage.transactionLinks).toBeNull();
});

it('explains the net increase by category and opens each contributing category in the requested wallet and period', async () => {
  const { userId: owner, walletId, momoId, categoryId: food } = await createOwner();
  const [travel, housing, income] = await Promise.all([
    prisma.category.create({ data: { userId: owner, name: 'Đi lại QA', type: 'EXPENSE', icon: 'Tag', color: '#123456' } }),
    prisma.category.create({ data: { userId: owner, name: 'Nhà ở QA', type: 'EXPENSE', icon: 'Tag', color: '#123456' } }),
    prisma.category.create({ data: { userId: owner, name: 'Lương QA', type: 'INCOME', icon: 'Tag', color: '#123456' } })
  ]);
  const expense = (categoryId, month, amount, note, wallet = walletId) => ({
    userId: owner, walletId: wallet, categoryId, amount, note, type: 'EXPENSE', date: new Date(2026, month - 1, 10)
  });
  await prisma.transaction.createMany({ data: [
    expense(food, 9, 100000, 'Ăn kỳ trước'),
    expense(food, 10, 250000, 'Ăn kỳ này'),
    expense(travel.id, 10, 100000, 'Chuyến đi mới'),
    expense(housing.id, 9, 500000, 'Nhà kỳ trước'),
    expense(housing.id, 10, 420000, 'Nhà kỳ này'),
    expense(travel.id, 10, 999999, 'Ví khác', momoId),
    expense(travel.id, 11, 999999, 'Ngoài kỳ'),
    { ...expense(income.id, 10, 999999, 'Khoản thu'), type: 'INCOME' }
  ] });
  const chat = await ChatbotService.createSession(owner);
  const url = `/api/v1/chat/sessions/${chat.id}/messages`;
  const question = 'Vì sao chi tiêu ví Tiền mặt tháng 10/2026 tăng so với tháng 9/2026?';
  const { body } = await request(app).post(url).set('Authorization', auth(owner)).send({ content: question }).expect(200);
  const { assistantMessage, answeredBy } = body.data;
  expect(answeredBy).toBe('Database');
  expect(gemini).not.toHaveBeenCalled();
  expect(groq).not.toHaveBeenCalled();
  expect(assistantMessage.content).toContain('Tổng chi tăng **170.000 ₫**');
  expect(assistantMessage.content).toContain('Tăng nhiều nhất: **Bữa trưa thử nghiệm** (+150.000 ₫)');
  expect(assistantMessage.content).toContain('**Đi lại QA** · +100.000 ₫ (0 ₫ → 100.000 ₫)');
  expect(assistantMessage.content).toContain('đã bù lại **80.000 ₫**');
  expect(assistantMessage.content).not.toMatch(/999.999|Nhà ở QA.*\+/);

  const categoryLinks = assistantMessage.transactionLinks.filter(link => link.filters.categoryId);
  expect(categoryLinks.map(link => link.label)).toEqual(['Bữa trưa thử nghiệm', 'Đi lại QA']);
  expect(assistantMessage.transactionLinks.slice(0, 2).map(link => link.filters.startDate)).toEqual(['2026-10-01', '2026-09-01']);
  for (const [index, link] of categoryLinks.entries()) {
    expect(link.filters).toEqual({
      categoryId: [food, travel.id][index], walletId, type: 'EXPENSE', startDate: '2026-10-01', endDate: '2026-10-31'
    });
    const { body: ledger } = await request(app).get('/api/v1/transactions?' + new URLSearchParams(link.filters))
      .set('Authorization', auth(owner)).expect(200);
    expect(ledger.data.transactions.map(tx => tx.note)).toEqual([['Ăn kỳ này', 'Chuyến đi mới'][index]]);
  }
  const history = await request(app).get(url).set('Authorization', auth(owner)).expect(200);
  expect(history.body.data.messages.at(-1).transactionLinks).toEqual(assistantMessage.transactionLinks);

  const followUp = await lookupFinancialData(owner, 'Danh mục nào tăng nhiều nhất?', [question], undefined, new Date(2026, 11, 28));
  expect(followUp.transactionLinks).toEqual(assistantMessage.transactionLinks);

  const scopedFollowUp = await lookupFinancialData(owner, 'Danh mục nào làm mình chi nhiều hơn?',
    ['So sánh chi tiêu tiền mặt tháng 10/2026 với tháng 9/2026 trên 150 nghìn'], undefined, new Date(2026, 11, 28));
  expect(scopedFollowUp.transactionLinks.filter(link => link.filters.categoryId)).toEqual([{
    label: 'Bữa trưa thử nghiệm',
    filters: { categoryId: food, walletId, type: 'EXPENSE', minAmount: 150000, minExclusive: true, startDate: '2026-10-01', endDate: '2026-10-31' }
  }]);
});

it('handles falling or empty spending periods and uses the previous month when the question gives none', async () => {
  const now = new Date(2026, 9, 23);
  const lower = await lookupFinancialData(userId, 'Sao tháng này chi tiêu tiền mặt nhiều hơn tháng trước?', [], undefined, new Date(2026, 8, 23));
  expect(lower.facts).toContain('Tổng chi tăng **20.000 ₫**');
  expect(lower.facts).toContain('Kỳ đối chiếu chưa có giao dịch chi');
  const down = await lookupFinancialData(userId, 'Tại sao chi tiêu tiền mặt tháng 9/2026 tăng so với tháng 10/2026?', [], undefined, now);
  expect(down.facts).toContain('Tổng chi giảm **20.000 ₫**');
  expect(down.facts).toContain('Không có danh mục nào tăng chi.');
  expect(down.transactionLinks).toHaveLength(2);
  const implicit = await lookupFinancialData(userId, 'Chi tiêu tăng vì sao?', [], undefined, now);
  expect(implicit.transactionLinks.slice(0, 2).map(link => link.filters.startDate)).toEqual(['2026-10-01', '2026-09-01']);
  const empty = await lookupFinancialData(userId, 'Vì sao tháng 10/2025 chi tiêu tăng?', [], undefined, now);
  expect(empty.facts).toContain('Cả hai kỳ đều chưa có giao dịch chi khớp');
  expect(empty.transactionLinks).toHaveLength(2);
});

const suggestionEndpoint = '/api/v1/chat/suggest';
const suggest = (assistantMessageId, owner = userId) => request(app).post(suggestionEndpoint)
  .set('Authorization', `Bearer ${generateAccessToken({ userId: owner })}`)
  .send({ sessionId: session.id, assistantMessageId });

it('suggests from the executed filters, caches unchanged data and refreshes after a financial edit', async () => {
  jest.replaceProperty(config, 'aiProvider', 'groq');
  jest.replaceProperty(config.groq, 'apiKey', 'mock-key');
  const query = 'Tổng chi tháng 10/2026 của mình?';
  const { assistantMessage } = await ChatbotService.sendMessage(userId, session.id, query);
  expect(assistantMessage.content).toContain('60.000');
  expect([...gemini.mock.calls, ...groq.mock.calls].every(([, , options]) => options.maxTokens !== 40)).toBe(true);
  const suggestion = 'So sánh chi tiêu tháng 10 và tháng 9 của mình?';
  groq.mockClear().mockResolvedValue(JSON.stringify({ suggestion }));
  const first = await suggest(assistantMessage.id);
  expect(first.status).toBe(200);
  expect(first.body.data).toEqual({ suggestion });
  const [[messages, prompt, options]] = groq.mock.calls;
  expect(options).toMatchObject({ temperature: 0.2, maxTokens: 40, jsonMode: true });
  expect(options.maxWaitMs).toBeGreaterThan(0);
  expect(options.maxWaitMs).toBeLessThanOrEqual(2000);
  expect(prompt).toContain('dưới 12 từ');
  expect(JSON.parse(messages[0].content)).toMatchObject({
    messages: [{ role: 'user', content: query }, { role: 'assistant' }],
    filters: {
      type: 'EXPENSE', resultCount: 3, total: 60000,
      timeRange: [{ startDate: '2026-10-01', endDate: '2026-10-31' }]
    },
    snapshot: { hasSavingsGoals: true, hasMonthlyBudget: expect.any(Boolean) },
    capabilities: { transactions: expect.any(String), goals: expect.any(String) }
  });
  expect(messages[0].content).not.toMatch(/Đầu tháng|Cuối tháng|Ngoài kỳ|Ví khác/);
  expect((await suggest(assistantMessage.id)).body.data).toEqual({ suggestion });
  expect(groq).toHaveBeenCalledTimes(1);
  await prisma.wallet.update({ where: { id: cashId }, data: { updatedAt: new Date(Date.now() + 1000) } });
  expect((await suggest(assistantMessage.id)).body.data).toEqual({ suggestion });
  expect(groq).toHaveBeenCalledTimes(2);
});

it('checks authentication, UUIDs, session ownership and the latest turn before generating', async () => {
  jest.replaceProperty(config, 'aiProvider', 'groq');
  jest.replaceProperty(config.groq, 'apiKey', 'mock-key');
  const current = await ChatbotService.sendMessage(userId, session.id, question);
  const previous = current.assistantMessage.id;
  const { assistantMessage } = await ChatbotService.sendMessage(userId, session.id, 'Mình còn bao nhiêu tiền?');
  groq.mockClear();
  expect((await request(app).post(suggestionEndpoint).send({})).status).toBe(401);
  expect((await suggest('invalid')).status).toBe(400);
  expect((await suggest(assistantMessage.id, owners[1])).status).toBe(404);
  expect((await suggest(previous)).body.data).toEqual({ suggestion: null });
  expect(groq).not.toHaveBeenCalled();
});

it.each(['not JSON', '{"suggestion":"Mình dự báo chi tiêu tháng sau thế nào?"}', '{"suggestion":"Mình đã chi bao nhiêu tháng 9/2026?"}'])(
  'falls back to a supported detail question for a single transaction when given %s', async raw => {
    jest.replaceProperty(config, 'aiProvider', 'groq');
    jest.replaceProperty(config.groq, 'apiKey', 'mock-key');
    const query = 'Tổng chi tháng 9/2026 của mình?';
    const { assistantMessage } = await ChatbotService.sendMessage(userId, session.id, query);
    groq.mockResolvedValue(raw);
    const response = await suggest(assistantMessage.id);
    expect(response.body.data).toEqual({ suggestion: 'Chi tiết khoản đó của mình?' });
    const lookup = await lookupFinancialData(userId, response.body.data.suggestion, [query]);
    expect(lookup.details).toContain('Ngoài kỳ');
    expect(lookup.details).not.toContain('Mới hơn');
  }
);

it('uses the rule-based suggestion when the provider never resolves', async () => {
  jest.replaceProperty(config, 'aiProvider', 'groq');
  jest.replaceProperty(config.groq, 'apiKey', 'mock-key');
  const { assistantMessage } = await ChatbotService.sendMessage(userId, session.id, 'Tổng chi tháng 9/2026?');
  groq.mockImplementation(() => new Promise(() => {}));
  const response = await suggest(assistantMessage.id);
  expect(response.status).toBe(200);
  expect(response.body.data).toEqual({ suggestion: 'Chi tiết khoản đó của mình?' });
}, 5000);

it('supports unaccented queries, omitted years, relative months and follow-up wallets', async () => {
  const now = new Date(2026, 11, 10);
  const oct = await lookupFinancialData(userId, 'GIAO DICH bang tien mat thang 10', [], undefined, now);
  expect(oct.facts).toContain('Tháng 10/2026');
  expect(oct.facts).toContain('2 giao dịch');
  expect((await lookupFinancialData(userId, 'Còn ví MoMo?', [question])).details).toContain('Ví khác');
  expect((await lookupFinancialData(userId, 'Còn tháng trước?', [question], undefined, now)).facts).toContain('18 giao dịch');
  expect((await lookupFinancialData(userId, 'giao dịch tháng trước', [], undefined, new Date(2027, 0, 4))).facts).toContain('Tháng 12/2026');
  const day = await lookupFinancialData(userId, 'Giao dịch từ 31/10/2026 đến 31/10/2026');
  expect(day.facts).toContain('1 giao dịch');
  expect(day.details).toContain('Cuối tháng');
  expect((await lookupFinancialData(userId, 'Số dư của mình?')).facts).toContain('Số dư hiện tại');
});

it('does not turn unknown wallets, invalid dates or a real empty period into an all-wallet result', async () => {
  for (const [content, expected] of [
    ['giao dịch ví ABC tháng 10/2026', 'tên ví'],
    ['giao dịch tiền mặt tháng 13', 'tháng hợp lệ'],
    ['giao dịch tiền mặt tháng 10/2025', 'Không có giao dịch khớp']
  ]) {
    const { assistantMessage } = await ChatbotService.sendMessage(userId, session.id, content);
    expect(assistantMessage.content).toContain(expected);
  }
  expect(gemini).not.toHaveBeenCalled();
  expect(groq).not.toHaveBeenCalled();
});

it('keeps totals and rows when the model contradicts the database', async () => {
  const wrong = 'Không có giao dịch tiền mặt nào được ghi nhận.';
  gemini.mockResolvedValue(wrong);
  groq.mockResolvedValue(wrong);
  const { assistantMessage } = await ChatbotService.sendMessage(userId, session.id, question);
  expect(assistantMessage.content).not.toContain(wrong);
  expect(assistantMessage.content).toContain(formatVND(40000));
  expect(assistantMessage.content).toContain('Đầu tháng');
});

it('uses all filtered totals and a bounded list even with both providers offline', async () => {
  gemini.mockRejectedValue(new Error('offline'));
  groq.mockRejectedValue(new Error('offline'));
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const { assistantMessage } = await ChatbotService.sendMessage(userId, session.id, 'Giao dịch tiền mặt tháng 11 năm 2026');
  expect(assistantMessage.content).toContain('18 giao dịch');
  expect(assistantMessage.content).toContain(formatVND(360000));
  expect(assistantMessage.content.match(/Mới hơn/g)).toHaveLength(15);
  expect(gemini).toHaveBeenCalledTimes(1);
  expect(groq).toHaveBeenCalledTimes(1);
});

it('calculates period differences and ranks categories using every row, not the displayed page', async () => {
  const result = await lookupFinancialData(userId, 'So sánh chi tiêu tiền mặt tháng 11/2026 và tháng 10/2026');
  expect(result.facts).toContain('Chi tăng ' + formatVND(320000));
  expect(result.facts).toContain('800%');
  const breakdown = await lookupFinancialData(userId, 'Tháng 11/2026 chi nhiều nhất vào đâu?');
  expect(breakdown.facts).toContain('Bữa trưa thử nghiệm');
  expect(breakdown.facts).toContain(formatVND(360000) + ' (18 giao dịch)');
  const byWallet = await lookupFinancialData(userId, 'Chi tiêu theo ví quý 4 năm 2026');
  expect(byWallet.facts).toContain('Tiền mặt · Chi ' + formatVND(400000));
  expect(byWallet.facts).toContain('Ví điện tử MoMo · Chi ' + formatVND(20000));
});

it('loads exact budget usage, goal progress and current balances from their respective services', async () => {
  const budget = await lookupFinancialData(userId, 'Ngân sách tháng 10/2026 còn bao nhiêu?');
  expect(budget.facts).toContain('Còn lại: ' + formatVND(10000));
  expect(budget.facts).toContain('sắp hết');
  const savings = await lookupFinancialData(userId, 'Mục tiêu Đi Đà Lạt còn thiếu bao nhiêu?');
  expect(savings.facts).toContain(formatVND(800000));
  const cash = await lookupFinancialData(userId, 'Số dư ví tiền mặt');
  expect(cash.facts).toContain('Tiền mặt');
  expect(cash.facts).not.toContain('MoMo');
});

it('uses the model to interpret a free-form ranking, then answers with the matching transaction', async () => {
  const interpret = async (messages, prompt) => {
    expect(prompt).toContain('Chỉ trả một JSON');
    expect(prompt).not.toContain(cashId);
    return JSON.stringify({
      topic: 'transactions', view: 'largest', type: 'EXPENSE', wallet: 'Tiền mặt',
      periods: [{ startDate: '2026-10-01', endDate: '2026-10-31' }]
    });
  };
  gemini.mockImplementation(interpret);
  groq.mockImplementation(interpret);
  const { assistantMessage } = await ChatbotService.sendMessage(userId, session.id, 'Hồi tháng mười năm 2026 mình vung tiền mặt mạnh nhất vào đâu?');
  expect([...gemini.mock.calls, ...groq.mock.calls]).toHaveLength(1);
  expect(assistantMessage.content).toContain('Khoản chi lớn nhất');
  expect(assistantMessage.content).toContain('Cuối tháng');
  expect(assistantMessage.content).not.toContain('Đầu tháng');
  expect(assistantMessage.content).not.toContain('Người khác');
});

it('answers which transaction had the most money with one ranked result across income and expenses', async () => {
  const owner = await createOwner();
  const { userId: rankedUser, walletId, categoryId } = owner;
  const income = await prisma.category.create({
    data: { userId: rankedUser, name: 'Tiền lương', type: 'INCOME', icon: 'Tag', color: '#123456' }
  });
  await prisma.transaction.createMany({ data: [
    { userId: rankedUser, walletId, categoryId: income.id, type: 'INCOME', date: new Date(2026, 7, 5), amount: 4300000, note: 'Giao dịch đứng đầu' },
    { userId: rankedUser, walletId, categoryId, type: 'EXPENSE', date: new Date(2026, 7, 8), amount: 120000, note: 'Giao dịch đứng sau' }
  ] });
  const rankedSession = await ChatbotService.createSession(rankedUser);
  const { assistantMessage, answeredBy } = await ChatbotService.sendMessage(rankedUser, rankedSession.id, 'giao dịch nào nhiều tiền nhất');
  expect(answeredBy).toBe('Database');
  expect(assistantMessage.content).toBe('**Giao dịch lớn nhất** là **4.300.000 ₫**.\n\nGiao dịch đứng đầu · Khoản thu · 05/08/2026 · Tiền mặt');
  expect(gemini).not.toHaveBeenCalled();
  expect(groq).not.toHaveBeenCalled();

  const expense = await lookupFinancialData(rankedUser, 'Khoản chi lớn nhất?');
  expect(expense.facts).toContain('**Khoản chi lớn nhất** là **120.000 ₫**');
  const smallest = await lookupFinancialData(rankedUser, 'Giao dịch nào ít tiền nhất?');
  expect(smallest.facts).toContain('**Giao dịch nhỏ nhất** là **120.000 ₫**');
  const english = await ChatbotService.sendMessage(rankedUser, rankedSession.id, 'What is my largest transaction?');
  expect(english.assistantMessage.content).toBe('Your **largest transaction** was **4.300.000 ₫**.\n\nGiao dịch đứng đầu · Income · 05/08/2026 · Tiền mặt');
  expect(gemini).not.toHaveBeenCalled();
  expect(groq).not.toHaveBeenCalled();
  const top = await lookupFinancialData(rankedUser, 'Top 2 giao dịch nhiều tiền nhất tháng 8/2026');
  expect(top.facts).toContain('**2 giao dịch lớn nhất**');
  expect(top.facts.indexOf('Giao dịch đứng đầu')).toBeLessThan(top.facts.indexOf('Giao dịch đứng sau'));

  for (const [questionType, type] of [['thu', 'INCOME'], ['chi', 'EXPENSE']]) {
    const result = await ChatbotService.sendMessage(rankedUser, rankedSession.id,
      `Tổng ${questionType} bằng tiền mặt tháng 8/2026?`);
    const [link] = result.assistantMessage.transactionLinks;
    expect(link.filters).toMatchObject({ type, walletId, startDate: '2026-08-01', endDate: '2026-08-31' });
    const ledger = await request(app).get('/api/v1/transactions?' + new URLSearchParams(link.filters))
      .set('Authorization', auth(rankedUser)).expect(200);
    expect(ledger.body.data.transactions.map(tx => tx.type)).toEqual([type]);
  }
});

it('answers in the question language and acknowledges unavailable information without guessing', async () => {
  gemini.mockResolvedValue(JSON.stringify({ topic: 'other', language: 'en' }));
  groq.mockResolvedValue(JSON.stringify({ topic: 'other', language: 'en' }));
  const result = await ChatbotService.sendMessage(userId, session.id, "What are the shop's opening hours?");
  expect(result.assistantMessage.content).toBe("I don't have enough information to answer that.");
  expect([...gemini.mock.calls, ...groq.mock.calls]).toHaveLength(0);
  const greeting = await ChatbotService.sendMessage(userId, session.id, 'Xin chào');
  expect(greeting.assistantMessage.content).toBe('Chào bạn! Mình có thể giúp gì cho bạn trên Pocketly?');
  expect([...gemini.mock.calls, ...groq.mock.calls]).toHaveLength(0);
});

it('omits commentary when the lookup already answers the question', async () => {
  gemini.mockResolvedValue('NO_COMMENT');
  groq.mockResolvedValue('NO_COMMENT');
  const { assistantMessage } = await ChatbotService.sendMessage(userId, session.id, question);
  expect(assistantMessage.content).toContain('2 giao dịch');
  expect(assistantMessage.content).not.toContain('NO_COMMENT');
});

it('rejects an unsafe plan and does not widen an unknown wallet to all wallets', async () => {
  const invalid = async () => JSON.stringify({topic:'transactions', userId:'other', where:{}, wallet:'Ví khác'});
  const result = await lookupFinancialData(userId, 'Chi tiêu tháng 10/2026', [], invalid);
  expect(result.facts).toContain(formatVND(60000));
  const missing = await lookupFinancialData(userId, 'Tổng chi tháng 10/2026', [],
    async () => JSON.stringify({ topic: 'transactions', wallet: 'Unknown' }));
  expect(missing.instruction).toBeUndefined();
  expect(missing.facts).not.toContain(formatVND(60000));
});

it('answers the three chat suggestions and drops unrelated wallet filters on a new question', async () => {
  const now = new Date(2026, 9, 31);
  const predict = async input => {
    expect(JSON.parse(input).previous).toEqual([]);
    return JSON.stringify({ topic: 'balances' });
  };
  const remaining = await lookupFinancialData(userId, 'Tháng này mình còn bao nhiêu tiền?', [question], predict, now);
  expect(remaining.facts).toContain('Số dư hiện tại');
  expect(remaining.facts).toContain('Tổng chi: ' + formatVND(60000));
  expect(remaining.facts).toContain('Còn lại: ' + formatVND(10000));
  const top = await lookupFinancialData(userId, 'Mình chi nhiều nhất cho khoản nào?', [question], undefined, now);
  expect(top.facts).toContain('Bữa trưa thử nghiệm · Chi ' + formatVND(60000));
  const limits = await lookupFinancialData(userId, 'Ngân sách nào sắp hết?', [question], undefined, now);
  expect(limits.facts).toContain('sắp hết');
  const fresh = await lookupFinancialData(userId, 'Tháng 10/2026 chi tiêu bao nhiêu?', [question], undefined, now);
  expect(fresh.facts).toContain('Tất cả ví');
  expect(fresh.facts).toContain('3 giao dịch');
});

it('resolves a relative comparison using the month and wallet of the previous question', async () => {
  const now = new Date(2026, 11, 10);
  const result = await lookupFinancialData(userId, 'So với tháng trước thì sao?', [question], undefined, now);
  expect(result.facts).toContain('Tháng 10/2026 so với tháng 9/2026');
  expect(result.facts).toContain('Chi tăng ' + formatVND(20000));
  expect(result.facts).not.toContain('Tất cả ví');
  const weeks = await lookupFinancialData(userId, 'Chi tiêu tuần này so với tuần trước?', [], undefined, new Date(2026, 10, 12));
  expect(weeks.facts).toContain('09/11/2026 – 15/11/2026');
  expect(weeks.facts).toContain('02/11/2026 – 08/11/2026');
  expect(weeks.facts).toContain('Chi không đổi');
});

it('keeps both income and expenses when only the period changes across several turns', async () => {
  const wrong = jest.fn().mockResolvedValue(JSON.stringify({ topic: 'transactions', type: 'EXPENSE' }));
  const followUp = 'Còn tháng 11/2026?';
  const month = await lookupFinancialData(userId, followUp, [question], wrong);
  expect(month.facts).toContain('Tổng thu:');
  expect(month.facts).toContain('Tổng chi:');
  const compare = await lookupFinancialData(userId, 'So với tháng trước thì sao?', ['Ngân sách nào sắp hết?', question, followUp], wrong);
  expect(compare.facts).toContain('Tháng 11/2026 so với tháng 10/2026');
  expect(compare.facts).toContain('Thu không đổi');
  expect(compare.facts).toContain('Chi tăng ' + formatVND(320000));
  expect(wrong).not.toHaveBeenCalled();
});

it('uses note and amount filters for free-form transaction searches', async () => {
  const prompt = 'Giao dịch ghi chú Cuối tháng từ 15k tới 25k tháng 10/2026';
  const result = await lookupFinancialData(userId, prompt, [], async () => JSON.stringify({
    topic: 'transactions', view: 'list', search: 'Cuối tháng', minAmount: 25000, maxAmount: 35000
  }));
  expect(result.facts).toContain('1 giao dịch');
  expect(result.details).toContain('Cuối tháng');
  expect(result.details).not.toContain('Đầu tháng');
});

it('calculates income share from income only and retains the chosen time and wallet', async () => {
  const { userId: owner, walletId, momoId, categoryId } = await createOwner();
  const [salary, bonus] = await Promise.all(['Lương', 'Thưởng'].map(name => prisma.category.create({
    data: { userId: owner, name, type: 'INCOME', icon: 'Tag', color: '#abcdef' }
  })));
  const date = new Date(2026, 9, 10, 12);
  await prisma.transaction.createMany({ data: [
    { userId: owner, walletId, date, type: 'INCOME', categoryId: salary.id, amount: 300000 },
    { userId: owner, walletId, date, type: 'INCOME', categoryId: bonus.id, amount: 100000 },
    { userId: owner, walletId: momoId, date, type: 'INCOME', categoryId: bonus.id, amount: 500000 },
    { userId: owner, walletId, date, type: 'EXPENSE', categoryId, amount: 800000 },
    { userId: owner, walletId, date: new Date(2026, 10, 10, 12), type: 'INCOME', categoryId: bonus.id, amount: 600000 },
  ] });
  const share = await lookupFinancialData(owner, 'Lương chiếm bao nhiêu phần trăm tổng thu nhập ví Tiền mặt tháng 10/2026?');
  expect(share.facts).toContain('**75%**');
  expect(share.facts).toContain('300.000 ₫ / 400.000 ₫ tổng thu nhập');
  const empty = await lookupFinancialData(owner, 'Lương chiếm bao nhiêu phần trăm tổng thu nhập ví Tiền mặt tháng 9/2026?');
  expect(empty.facts).toContain('Không có tổng thu nhập');
  expect(empty.facts).not.toMatch(/NaN|Infinity/);
});
