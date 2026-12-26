import { it, expect } from '@jest/globals';
import { resolveQuery } from '../src/services/chatQuery.service.js';
import { extraFilters } from '../src/services/chatLocalFilters.js';
import { TransactionService } from '../src/services/transaction.service.js';
const catalog = { wallet: [{ id: 'bank', name: 'Tài khoản MB Bank' }, { id: 'momo', name: 'Ví MoMo' }],
  category: [{ id: 'food', name: 'Ăn uống' }], goal: [] };
const now = new Date(2026, 11, 23);
const resolve = (text, predict) => resolveQuery(text, [], catalog, now, predict);

it.each([
  ['chi trên 100 nghìn và dưới 1 triệu', { gt: 100000, lt: 1000000 }],
  ['chi ít nhất 100k và tối đa 1 triệu', { gte: 100000, lte: 1000000 }],
  ['chi dưới 1 triệu và trên 100k', { gt: 100000, lt: 1000000 }],
  ['chi trên 100k và trên 200k', { gt: 200000 }],
  ['chi tối đa 100k và dưới 100k', { lt: 100000 }],
  ['chi từ 100 nghìn đến 1 triệu', { gte: 100000, lte: 1000000 }],
  ['chi từ 100.000₫ tới 1.000.000₫ và dưới 500k', { gte: 100000, lt: 500000 }],
])('preserves every conjunctive constraint: %s', async (text, expected) => {
  const plan = await resolve(text + ' tháng 10/2026', async () => JSON.stringify({ topic: 'transactions', maxAmount: 999999999 }));
  expect(TransactionService.buildWhere('owner', plan).amount).toEqual(expected);
});
it.each(['chi trên 1 triệu và dưới 100k', 'chi trên 100k và tối đa 100k', 'chi trên 100k hoặc dưới 1 triệu', 'chi từ 1 triệu đến 100 nghìn'])(
  'clarifies contradictory or disjunctive bounds: %s', async (text) => expect((await resolve(text)).facts).toBeTruthy(),
);
it.each([
  ['giao dịch tháng sau', '2027-01-01', '2027-01-31'],
  ['giao dịch tháng tới', '2027-01-01', '2027-01-31'],
  ['giao dịch tháng sáu', '2026-06-01', '2026-06-30'],
  ['giao dịch từ đầu năm tới hết tháng 10/2026', '2026-01-01', '2026-10-31'],
  ['tổng chi giao dịch từ 01/10 đến 31/10', '2026-10-01', '2026-10-31'],
  ['tổng chi từ ngày 01/10 đến ngày 31/10/2025', '2025-10-01', '2025-10-31'],
])('keeps requested temporal scope: %s', async (text, startDate, endDate) => {
  expect((await resolve(text)).periods).toEqual([{ startDate, endDate }]);
});
it('preserves three explicitly listed months', async () => {
  expect((await resolve('so sánh tổng chi tháng 10, 11 và 12/2026')).periods).toEqual([
    { startDate: '2026-10-01', endDate: '2026-10-31' },
    { startDate: '2026-11-01', endDate: '2026-11-30' },
    { startDate: '2026-12-01', endDate: '2026-12-31' },
  ]);
});
it('keeps a date range separate from a monetary range', async () => {
  const plan = await resolve('tổng chi từ 01/10/2026 đến 31/10/2026');
  expect(plan.periods).toEqual([{ startDate: '2026-10-01', endDate: '2026-10-31' }]);
  expect(TransactionService.buildWhere('owner', plan).amount).toBeUndefined();
});
it.each([
  'Tổng chi từ -500 đến 1000 tháng 10/2026',
  'Tổng chi từ 500 đến âm 1000 tháng 10/2026',
  'Chi trên −500 tháng này',
  'Tổng chi từ 500 đến 400 tháng này',
])('stops before guessing an invalid monetary scope: %s', async (text) => {
  const plan = await resolve(text, async () => JSON.stringify({ topic: 'transactions', periods: [] }));
  expect(plan.facts).toContain('mức tối thiểu');
  expect(plan.topic).toBeUndefined();
});
it('keeps zero as a valid lower bound for a transaction filter', async () => {
  expect(await resolve('Chi từ 0 đến 500 tháng này')).toMatchObject({ minAmount: 0, maxAmount: 500 });
});
it('does not turn a negative price into a positive purchase', async () => {
  expect(await resolve('Tôi có đủ tiền mua laptop -10 triệu không?')).toMatchObject({
    facts: expect.stringContaining('giá món muốn mua'),
  });
});
it('treats a signed amount inside a quoted note as search text', async () => {
  expect(await resolve('Giao dịch ghi chú “chi -500” tháng này')).toMatchObject({ search: 'chi -500' });
});
it('asks for valid dates instead of widening a short range with invalid bounds', async () => {
  expect((await resolve('tổng chi giao dịch từ 31/09 đến 15/10')).facts).toContain('hợp lệ');
});
it('computes second rank independently of the provider', async () => {
  expect(await resolve('giao dịch lớn thứ hai là giao dịch nào')).toMatchObject({ rankOffset: 1, view: 'largest', rankLimit: 1 });
});
it('chooses only the two named wallets', async () => {
  const plan = await resolve('tổng chi MB Bank và MoMo tháng 10/2026');
  expect(plan.wallets.map(w => w.id)).toEqual(['bank', 'momo']);
  expect(TransactionService.buildWhere('owner', { walletIds: plan.wallets.map(w => w.id) })).toMatchObject({ userId: 'owner', walletId: { in: ['bank', 'momo'] } });
});
it('does not reject multiple wallet names just because the question contains ví', async () => {
  const plan = await resolve('giao dịch ví MB Bank và MoMo tháng 10/2026');
  expect(plan.facts).toBeUndefined();
  expect(plan.wallets.map(w => w.id)).toEqual(['bank', 'momo']);
});
it.each([
  'Tổng chi tháng 10/2026 chỉ tính ví MoMo và ví Vietcombank',
  'Tổng chi theo ví Vietcombank và MoMo tháng 10/2026',
])('asks about the missing wallet before using a partial wallet filter: %s', async (question) => {
  const plan = await resolve(question, async () => JSON.stringify({ topic: 'transactions', wallet: 'Ví MoMo' }));
  expect(plan.facts).toContain('vietcombank');
  expect(plan.topic).toBeUndefined();
});
it.each([['số dư ví MB Bank và MoMo', 'balances'], ['ngân sách ví MB Bank và MoMo tháng 12/2026', 'budgets']])(
  'does not change the requested financial topic when several wallets are named: %s', async (text, topic) => {
    expect((await resolve(text)).topic).toBe(topic);
  },
);
it.each(['tôi có đủ tiền mua laptop 10 triệu không nếu phải để dành 2 triệu đóng trọ',
  'Nếu giữ lại 2 triệu đóng trọ thì có đủ tiền mua laptop 10 triệu không?',
  'Can I afford a laptop for 10 million VND if I set aside 2 million VND?'])(
  'separates purchase price from a stated reserve: %s', async (question) => {
    expect(await resolve(question)).toMatchObject({ price: 10000000, reserve: 2000000 });
  },
);
it('asks for the purchase price when only the reserve was given', async () => {
  const answer = await resolve('Nếu giữ lại 2 triệu thì có đủ tiền mua laptop không?');
  expect(answer.facts).toContain('giá món muốn mua');
});
it('detects a request to combine periods instead of calculating a difference', () => {
  expect(extraFilters('tong chi thang 10 va thang 11/2026 cong lai', catalog).combinePeriods).toBe(true);
});
it.each(['ghi giúp tôi vừa ăn sáng hết 35k bằng tiền mặt', 'các giao dịch sau 8 giờ tối tháng 10/2026',
  'dự đoán tháng sau dư bao nhiêu', 'tôi nợ ai', 'tìm thuê bao tự gia hạn', 'còn cái kia thì sao'])(
  'returns a bounded clarification or capability response: %s', async (text) => expect((await resolve(text)).facts).toBeTruthy(),
);
