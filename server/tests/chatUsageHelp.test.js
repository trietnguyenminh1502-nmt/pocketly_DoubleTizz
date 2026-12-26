import { it, expect, jest } from '@jest/globals';
import { resolveQuery } from '../src/services/chatQuery.service.js';
import { prisma } from '../src/config/prisma.js';
import { ChatbotService } from '../src/services/chatbot.service.js';
import { GeminiProvider, GroqProvider } from '../src/services/providers/index.js';
import { randomUUID } from 'node:crypto';
const catalog = { wallet: [], category: [], goal: [] };
const now = new Date(2026, 11, 25);
const previous = 'Làm cách nào để giúp tôi thêm 1 mục tiêu mới';

it.each(['Làm thế nào để thêm 1 giao dịch mới', 'Làm cách nào để thêm giao dịch?',
  'Hướng dẫn tôi thêm một giao dịch', 'cach de them giao dich', 'Làm sao tạo mới giao dịch?'])(
  'returns product-grounded transaction help without asking the AI: %s', async (question) => {
    const predict = jest.fn().mockResolvedValue(JSON.stringify({ topic: 'other' }));
    const result = await resolveQuery(question, [previous], catalog, now, predict);
    expect(result.facts).toContain('**Giao dịch**');
    for (const label of ['Thêm giao dịch', 'Chi tiêu', 'Thu nhập', 'Danh mục', 'Ví thanh toán', 'Ngày giao dịch', 'Ghi chú chi tiết', 'Tạo giao dịch']) expect(result.facts).toContain(label);
    expect(result.facts).not.toContain('chưa có đủ thông tin');
    expect(predict).not.toHaveBeenCalled();
  },
);
it('corrects goal instructions to match the real savings page and optional fields', async () => {
  const result = await resolveQuery(previous, [], catalog, now);
  expect(result.facts).toContain('**Tiết kiệm**');
  expect(result.facts).toContain('**Tạo mục tiêu**');
  expect(result.facts).toContain('Số tiền đã có sẵn');
  expect(result.facts).toContain('nếu muốn');
});
it('answers a follow-up about transactions after goal how-to help', async () => {
  expect((await resolveQuery('Còn giao dịch thì sao?', [previous], catalog, now)).facts).toContain('Thêm giao dịch');
});
it.each(['How do I add a transaction?', 'How can I create a savings goal?'])(
  'supports English instructional requests: %s', async (question) => {
    const result = await resolveQuery(question, [], catalog, now);
    expect(result.facts).toMatch(/^To add/);
  },
);
it.each(['ghi giúp tôi vừa ăn sáng hết 35k bằng tiền mặt', 'tạo mới giao dịch chi 35000', 'tạo mới mục tiêu du lịch 10 triệu'])(
  'keeps actual write requests read-only: %s', async (question) => {
    const result = await resolveQuery(question, [], catalog, now);
    expect(result.facts).toContain('không thể');
    expect(result.facts).not.toContain('đã tạo');
  },
);
it.each([
  ['Còn giao dịch tháng 10/2026 thì sao?', 'transactions'],
  ['Còn số dư ví Tiền mặt thì sao?', 'balances'],
])('honors a financial follow-up after help: %s', async (question, topic) => {
  const cash = { id: 'cash', name: 'Tiền mặt' };
  const result = await resolveQuery(question, [previous], { ...catalog, wallet: [cash] }, now);
  expect(result.facts).toBeUndefined();
  expect(result.topic).toBe(topic);
  if (topic === 'balances') expect(result.wallet).toEqual(cash);
  else expect(result.periods).toEqual([{ startDate: '2026-10-01', endDate: '2026-10-31' }]);
});
it.each(['Làm thế nào để thêm ví mới?', 'Còn ví thì sao?', 'How do I create a wallet?'])(
  'uses actual wallet navigation and form labels for %s', async (question) => {
    const result = await resolveQuery(question, [previous], catalog, now);
    expect(result.facts).toContain('**Ví tiền**');
    expect(result.facts).toContain('**Thêm ví**');
    expect(result.facts).toContain('**Tạo ví ngay**');
  },
);
it('persists both answers from the reported conversation without AI calls or financial writes', async () => {
  if (!process.env.DATABASE_URL?.includes('/pocketly_p0_qa?')) throw Error('Isolated QA database required');
  const user = await prisma.user.create({ data: { fullName: 'QA Usage Help', email: randomUUID() + '@example.invalid', passwordHash: 'disabled' } });
  const gemini = jest.spyOn(GeminiProvider, 'generateReply').mockRejectedValue(new Error('QA offline'));
  const groq = jest.spyOn(GroqProvider, 'generateReply').mockRejectedValue(new Error('QA offline'));
  try {
    const session = await ChatbotService.createSession(user.id);
    const first = await ChatbotService.sendMessage(user.id, session.id, previous);
    const second = await ChatbotService.sendMessage(user.id, session.id, 'Làm thế nào để thêm 1 giao dịch mới');
    expect(first.assistantMessage.content).toContain('Tiết kiệm');
    expect(second.assistantMessage.content).toContain('Thêm giao dịch');
    expect(second.answeredBy).toBe('Database');
    expect((await ChatbotService.getSessionMessages(user.id, session.id)).messages).toHaveLength(4);
    expect(await prisma.transaction.count({ where: { userId: user.id } })).toBe(0);
    expect(await prisma.savingGoal.count({ where: { userId: user.id } })).toBe(0);
    expect(gemini).not.toHaveBeenCalled();
    expect(groq).not.toHaveBeenCalled();
  } finally {
    gemini.mockRestore(); groq.mockRestore();
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
}, 15000);
