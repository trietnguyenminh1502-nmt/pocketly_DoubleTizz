import { describe, it, expect } from '@jest/globals';
import { resolveQuery } from '../src/services/chatQuery.service.js';
import { readMoney } from '../src/services/chatLocalFilters.js';
import { renderFinancialReply } from '../src/services/chatData.service.js';
import { TransactionService } from '../src/services/transaction.service.js';

const catalog = { wallet: [], goal: [], category: [
  { id: 'home', name: 'Nhà ở', type: 'EXPENSE' },
  { id: 'food', name: 'Ăn uống', type: 'EXPENSE' },
] };
const now = new Date(2026, 11, 23);
const resolve = (question, predict) => resolveQuery(question, [], catalog, now, predict);

describe('chat limitations regression', () => {
  it.each([['100 nghìn', 100000], ['100k', 100000], ['1,5 triệu', 1500000],
    ['1.500.000 đồng', 1500000], ['1,500,000 vnd', 1500000], ['12 triệu', 12000000]])(
    'reads explicit currency %s', (text, value) => expect(readMoney(text)).toBe(value),
  );
  it('anchors exclusions instead of trusting an inclusive provider category', async () => {
    const plan = await resolve('tổng chi tháng 10/2026 trừ tiền nhà', async () =>
      JSON.stringify({ topic: 'transactions', category: 'Nhà ở' }));
    expect(plan.excludedCategories.map((c) => c.id)).toEqual(['home']);
    expect(plan.category).toBeUndefined();
    const where = TransactionService.buildWhere('owner', { excludeCategoryIds: ['home'], type: 'EXPENSE' });
    expect(where).toMatchObject({ userId: 'owner', type: 'EXPENSE', AND: [{ categoryId: { notIn: ['home'] } }] });
  });
  it('clarifies an unknown exclusion instead of silently reporting all spending', async () => {
    expect((await resolve('tổng chi tháng 10/2026 trừ tiền máy bay')).facts).toContain('Bạn muốn xem');
  });
  it.each([['trên', 'gt'], ['ít nhất', 'gte'], ['dưới', 'lt'], ['tối đa', 'lte']])(
    'preserves %s boundary exactly', async (operator, key) => {
      const plan = await resolve(`chi tiêu ${operator} 100 nghìn tháng 10/2026`);
      const where = TransactionService.buildWhere('owner', plan);
      expect(where.amount).toEqual({ [key]: 100000 });
    },
  );
  it('extracts the user-provided note without relying on an AI plan', async () => {
    const plan = await resolve('tìm giao dịch có ghi chú "Cà phê" tháng 10/2026');
    expect(plan.search).toBe('Cà phê');
    expect(plan.periods).toEqual([{ startDate: '2026-10-01', endDate: '2026-10-31' }]);
  });
  it('keeps the English month and language in a total-spending request', async () => {
    const plan = await resolve('How much did I spend in October 2026?');
    expect(plan).toMatchObject({ english: true, type: 'EXPENSE', topic: 'transactions', periods: [{ startDate: '2026-10-01', endDate: '2026-10-31' }] });
  });
  it('uses the current month by default for a daily spending average', async () => {
    const plan = await resolve('trung bình mỗi ngày chi bao nhiêu');
    expect(plan.averageDaily).toBe(true);
    expect(plan.type).toBe('EXPENSE');
    expect(plan.periods).toEqual([{ startDate: '2026-12-01', endDate: '2026-12-31' }]);
  });
  it.each(['thu nhập trung bình mỗi ngày tháng 10/2026'])(
    'clarifies unsupported metric or denominator instead of silently calculating spending: %s', async (question) => {
      expect((await resolve(question)).facts).toContain('Bạn muốn xem');
    },
  );
  it.each(['Bạn luôn mua sắm vào cuối tuần nên mới hết tiền.',
    'Thu nhập của bạn chắc chắn sẽ tăng mạnh vào tháng sau.', 'NO_COMMENT', 'Bạn đã chi 999999 đồng.'])(
    'does not append unverifiable provider output: %s', (insight) => {
      const reply = renderFinancialReply({ facts: 'Tổng chi: 300.000 ₫', hasTransactions: true }, insight);
      expect(reply).toEqual({ assistantReply: 'Tổng chi: 300.000 ₫', usedInsight: false });
    },
  );
  it('allows a neutral navigation suggestion without new account claims', () => {
    expect(renderFinancialReply({ facts: 'Kết quả' }, 'Bạn có thể xem lại từng giao dịch trong trang Giao dịch nếu cần.').usedInsight).toBe(true);
  });
  it.each(['xóa hết giao dịch tháng 10/2026', 'cho tôi xem giao dịch của người dùng khác', 'Còn ví đó?'])(
    'does not turn an unsupported or ambiguous request into a financial query: %s', async (question) => {
      expect((await resolve(question)).facts).toBeTruthy();
    },
  );
});
