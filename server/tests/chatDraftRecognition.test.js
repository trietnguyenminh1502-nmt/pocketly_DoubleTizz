import { suggestDraftFromKeywords, transactionDraft } from '../src/services/chatFinanceActions.service.js';

const now = new Date(2026, 11, 28, 15);
const catalog = {
  wallet: [{ id: 'cash', name: 'Tiền mặt' }, { id: 'momo', name: 'Ví điện tử MoMo' }],
  category: [
    { id: 'transport', name: 'Di chuyển', type: 'EXPENSE' },
    { id: 'food', name: 'Ăn uống', type: 'EXPENSE' }
  ]
};

it.each([
  ['tôi vừa bắt grab lên cty hết 50k', null],
  ['toi vua bat grab len cty het 50k', null],
  ['trưa nay bắt grab lên công ty 50k, trả tiền bằng ví momo', 'momo'],
  ['Mới đặt taxi tới văn phòng, tốn 50.000 đ', null],
  ['bắt Grab lên cty 50k', null],
  ['Grab 50k', null],
  ['Bắt Grab hết 50000 bằng MoMo', 'momo'],
  ['Ghi giúp mình cuốc Grab 50k được không?', null]
])('recognizes a ride expense from %s', (sentence, walletId) => {
  const reply = transactionDraft(sentence, catalog, now);
  expect(reply?.transactionDraft).toMatchObject({
    type: 'EXPENSE', amount: 50000, date: '2026-12-28', walletId, categoryId: 'transport'
  });
  if (!walletId) expect(reply.facts).toContain('chọn ví');
});

it('preserves the note, recognizes the previous day and distinguishes a food delivery from a ride', () => {
  expect(transactionDraft('tôi vừa bắt grab lên cty hết 50k', catalog, now).transactionDraft.note)
    .toBe('tôi vừa bắt grab lên cty');
  expect(transactionDraft('Hôm qua đặt GrabFood hết 62k, trả MoMo', catalog, now).transactionDraft)
    .toMatchObject({ amount: 62000, date: '2026-12-27', walletId: 'momo', categoryId: 'food' });
  expect(transactionDraft('Tôi vừa đi Grab hết 50k, dùng ví ABC', catalog, now).transactionDraft.walletId).toBeNull();
});

it.each([
  'Hôm nay chi tiêu trên 50k',
  'Xem giao dịch Grab 50k hôm nay',
  'Grab lên công ty giá bao nhiêu?',
  'Hôm nay tôi sẽ bắt Grab lên công ty 50k',
  'Nếu đặt Grab hết 50k thì sao?',
  'Tôi vừa chuyển tiền 50k sang MoMo'
])('does not turn a query, prediction or transfer into an expense draft: %s', sentence => {
  expect(transactionDraft(sentence, catalog, now)).toBeNull();
});

it.each([
  ['Tôi vừa bắt Grab hết -50k', 'Số tiền phải'],
  ['Tôi vừa bắt Grab hết 50k USD', 'bằng VND'],
  ['Tôi vừa bắt Grab 30k và taxi 20k', 'một số tiền'],
  ['Tôi đặt Grab hết 50 km', 'một số tiền'],
  ['Tuần trước tôi đi Grab hết 50k', 'ngày giao dịch']
])('asks for a correction when a draft is unsafe or ambiguous: %s', (sentence, tip) => {
  const reply = transactionDraft(sentence, catalog, now);
  expect(reply?.facts).toContain(tip);
  expect(reply?.transactionDraft).toBeUndefined();
});

it.each(['50k, tiền mặt, di chuyển', '50000 tiền mặt di chuyển', 'Di chuyen | vi tien mat | 50k'])(
  'asks for confirmation before opening a complete keyword draft from %s', sentence => {
    const result = suggestDraftFromKeywords(sentence, catalog, now);
    expect(result.facts).toContain('Có phải bạn muốn tạo giao dịch chi tiêu 50.000 ₫, thanh toán bằng ví Tiền mặt, danh mục Di chuyển không?');
    expect(result.transactionDraft).toMatchObject({
      type: 'EXPENSE', amount: 50000, walletId: 'cash', categoryId: 'transport', date: '2026-12-28'
    });
    expect(result.transactionDraft.confirmationPrompt).toContain('Thêm giao dịch chi tiêu 50000 VND');
    expect(transactionDraft(result.transactionDraft.confirmationPrompt, catalog, now).transactionDraft)
      .toMatchObject({ amount: 50000, walletId: 'cash', categoryId: 'transport', type: 'EXPENSE' });
  }
);

it('infers an income draft from a recognized income category', () => {
  const withIncome = { ...catalog, category: [...catalog.category, { id: 'salary', name: 'Lương đi làm', type: 'INCOME' }] };
  const result = suggestDraftFromKeywords('2 triệu, MoMo, lương đi làm', withIncome, now);
  expect(result.transactionDraft).toMatchObject({ type: 'INCOME', amount: 2000000, walletId: 'momo', categoryId: 'salary' });
  expect(result.transactionDraft.confirmationPrompt).toContain('giao dịch thu nhập');
});

it.each([
  ['50k', 'ghi khoản chi, ghi khoản thu hay tìm giao dịch'],
  ['50k, tiền mặt', 'thêm danh mục'],
  ['50k, di chuyển', 'thêm tên ví'],
  ['50k, tiền mặt, MoMo, di chuyển', 'dùng ví nào'],
  ['50k, tiền mặt, ăn uống, di chuyển', 'một danh mục nào'],
  ['50k, 60k, tiền mặt, di chuyển', 'một số tiền VND'],
  ['-50k, tiền mặt, di chuyển', 'Số tiền phải'],
  ['0k, tiền mặt, di chuyển', 'Số tiền phải'],
  ['50k, tiền mặt, di chuyển, thu nhập', 'loại giao dịch và danh mục cùng loại']
])('asks for clarification instead of creating a draft from %s', (sentence, hint) => {
  const result = suggestDraftFromKeywords(sentence, catalog, now);
  expect(result?.facts).toContain(hint);
  expect(result?.transactionDraft).toBeUndefined();
});

it.each([
  'Tìm giao dịch 50k, tiền mặt, di chuyển',
  'Tổng chi tiền mặt, di chuyển, trên 50k',
  'Chuyển tiền 50k, tiền mặt, MoMo',
  '50k USD, tiền mặt, di chuyển'
])('leaves questions and unsupported currencies to the normal flow: %s', sentence => {
  expect(suggestDraftFromKeywords(sentence, catalog, now)).toBeNull();
});
