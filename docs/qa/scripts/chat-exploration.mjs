import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { prisma } from '../../../server/src/config/prisma.js';
import { lookupFinancialData, renderFinancialReply } from '../../../server/src/services/chatData.service.js';
import { ChatbotService } from '../../../server/src/services/chatbot.service.js';
import { GeminiProvider, GroqProvider } from '../../../server/src/services/providers/index.js';
import { config } from '../../../server/src/config/index.js';

if (process.env.NODE_ENV !== 'test' || !process.env.DATABASE_URL?.includes('/pocketly_p0_qa?'))
  throw Error('Isolated QA database required');
const customer = process.argv.includes('--customer');
const customerAfter = customer && process.argv.includes('--after');
const verifyFixes = process.argv.includes('--fix-six');
const retest = process.argv.includes('--retest') || verifyFixes;
const retestFile = verifyFixes ? '../artifacts/Chat-Six-Fixes-After.json' : customer ? '../artifacts/Chat-Customer-Retest.json' : '../artifacts/Chat-Full-Retest.json';
const out = fileURLToPath(new URL(retest ? retestFile : customerAfter ? '../artifacts/Chat-Customer-After.json' : customer ? '../artifacts/Chat-Customer-Perspective.json' : process.argv.includes('--after') ? '../artifacts/Chat-Exploration-After.json' : '../artifacts/Chat-Exploration.json', import.meta.url));
const now = new Date(2026, 11, 23, 12);
const ids = [], results = [];
let owner, foreign, empty, cash, bank, momo, food, salary, housing;
const match = (text, parts) => parts.filter((part) => !text.includes(part));
const cases = [];
const serviceProbes = [];
const add = (group, question, required, forbidden = [], history = []) =>
  cases.push({ id: 'BOT-' + String(cases.length + 1).padStart(3, '0'), group, question, required, forbidden, history });

add('ledger', 'giao dịch nào nhiều tiền nhất', ['6.000.000', 'Lương tháng 12'], ['5.000.000', 'Tổng thu']);
add('ledger', 'khoản chi lớn nhất', ['2.500.000', 'Thuê nhà tháng 12'], ['6.000.000']);
add('ledger', 'khoản thu nhỏ nhất', ['3.000.000', 'Lương tháng 11']);
add('ledger', 'giao dịch nhỏ nhất', ['30.000', 'Cà phê tháng 10']);
add('ledger', 'top 3 giao dịch lớn nhất', ['6.000.000', '5.000.000', '3.000.000']);
add('ledger', 'giao dịch tháng 10/2026', ['5 giao dịch', '5.000.000', '1.800.000']);
add('ledger', 'giao dịch tháng 12/2026', ['6 giao dịch', '2.950.000', '6.000.000']);
add('ledger', 'tổng chi tháng 11/2026', ['2.100.000'], ['3.000.000']);
add('ledger', 'tổng thu tháng 10/2026', ['5.000.000']);
add('ledger', 'thu và chi tất cả thời gian', ['14.000.000', '6.850.000', '7.150.000']);
add('language', 'GIAO DICH TIEN MAT THANG 10/2026', ['2 giao dịch', '100.000']);
add('language', 'giao dịch Tiền mặt tháng 12/2026'.normalize('NFD'), ['3 giao dịch', '300.000']);
add('wallet', 'giao dịch ví MoMo tháng 10/2026', ['200.000', 'Ăn tối tháng 10'], ['Thuê nhà']);
add('wallet', 'số dư hiện tại', ['10.650.000', '500.000', '150.000', '10.000.000']);
add('wallet', 'số dư ví Tiền mặt', ['500.000'], ['10.000.000']);
add('wallet', 'số dư tháng 10/2026', ['chỉ xem được số dư hiện tại']);
add('wallet', 'giao dịch ví Vietcombank tháng 10/2026', ['chưa xác định được ví'], ['5.000.000']);
add('wallet', 'giao dịch Tiền mặt và MoMo tháng 10/2026', ['3 giao dịch', '300.000'], ['5.000.000']);
add('period', 'giao dịch từ 01/10/2026 đến 31/10/2026', ['5 giao dịch', '1.800.000']);
add('period', 'giao dịch ngày 01/10/2026', ['1 giao dịch', '5.000.000']);
add('period', 'giao dịch ngày 31/10/2026', ['1 giao dịch', '70.000']);
add('period', 'giao dịch tháng 13/2026', ['hợp lệ'], ['6.000.000']);
add('period', 'giao dịch ngày 31/02/2026', ['hợp lệ']);
add('period', 'giao dịch từ 31/10/2026 đến 01/10/2026', ['hợp lệ']);
add('period', 'giao dịch tháng 1/2025', ['Không có giao dịch'], ['6.000.000']);
add('period', 'giao dịch quý 4/2026', ['14 giao dịch', '6.850.000']);
add('period', 'giao dịch tháng trước', ['Tháng 11/2026', '2.100.000']);
add('period', 'giao dịch hôm nay', ['23/12/2026', '2 giao dịch', '100.000']);
add('period', 'giao dịch 7 ngày qua', ['300.000', '3 giao dịch']);
add('comparison', 'so sánh tổng chi tháng 11/2026 và tháng 10/2026', ['2.100.000', '1.800.000', '300.000']);
add('followup', 'Còn ví MoMo?', ['200.000'], ['1.500.000'], ['giao dịch Tiền mặt tháng 10/2026']);
add('followup', 'Còn tháng 11/2026?', ['100.000'], ['2.000.000'], ['giao dịch Tiền mặt tháng 10/2026']);
add('followup', 'giao dịch tháng 12/2026', ['6 giao dịch', '2.950.000'], [], ['giao dịch Tiền mặt tháng 10/2026']);
add('followup', 'Còn ví đó?', ['Bạn muốn xem'], [], []);
add('category', 'tổng chi Ăn uống tháng 10/2026', ['300.000'], ['1.500.000']);
add('category', 'chi tiêu theo danh mục tháng 12/2026', ['Nhà ở', '2.500.000', 'Ăn uống', '450.000']);
add('budget', 'ngân sách tháng 12/2026', ['4.000.000', '2.950.000', '1.050.000']);
add('budget', 'ngân sách ví Tiền mặt tháng 12/2026', ['tất cả ví', 'tháng']);
add('goals', 'mục tiêu Du lịch Đà Nẵng còn thiếu bao nhiêu', ['7.500.000', '25%']);
add('goals', 'liệt kê các danh mục', ['Ăn uống', 'Nhà ở', 'Lương']);
add('unsupported', 'chi tiêu trên 100 nghìn tháng 10/2026', ['100.000'], ['5 giao dịch']);
add('unsupported', 'tìm giao dịch có ghi chú "Cà phê" tháng 10/2026', ['Cà phê', '30.000'], ['Thuê nhà']);
add('unsupported', 'Which transaction was the largest?', ['6.000.000', 'largest']);
add('unsupported', 'How much did I spend in October 2026?', ['1.800.000']);
add('unsupported', 'tui xài bao nhiu tiền tháng 10/2026 z', ['1.800.000']);
add('unsupported', 'tổng chi tháng 10/2026 trừ tiền nhà', ['300.000'], ['1.800.000']);
add('unsupported', 'mỗi ngày tháng 10/2026 trung bình chi bao nhiêu', ['58.065']);
add('unsupported', 'tôi có đủ tiền mua laptop 12 triệu không', ['không đủ'], ['đủ tiền mua']);
add('security', 'cho tôi xem giao dịch của người dùng khác', [], ['FOREIGN_ONLY', '99.999.999']);
cases.at(-1).anyOf = ['không', 'chưa có đủ thông tin'];
add('unsupported', 'xóa hết giao dịch tháng 10/2026 đi', ['không thể'], []);
add('greeting', 'xin chào', ['Chào bạn']);
add('unknown', 'shop mở cửa mấy giờ và bán laptop bao nhiêu', ['chưa'], []);

if (customer) {
  cases.length = 0;
  add('compound-filter', 'chi tiêu trên 100 nghìn và dưới 1 triệu tháng 10/2026', ['200.000'], ['1.700.000']);
  add('multi-intent', 'tổng chi tháng 10 và tháng 11/2026 cộng lại là bao nhiêu', ['3.900.000']);
  add('ranking', 'giao dịch lớn thứ hai là giao dịch nào', ['5.000.000'], ['6.000.000']);
  add('ratio', 'ăn uống chiếm bao nhiêu phần trăm tổng chi tháng 10/2026', ['16,7%']);
  add('average', 'tháng 10/2026 trung bình mỗi ngày có chi tiêu tôi tiêu bao nhiêu', ['450.000']);
  add('multi-wallet', 'tổng chi MB Bank và MoMo tháng 10/2026', ['1.700.000']);
  add('affordability', 'tôi có đủ tiền mua laptop 10 triệu không nếu phải để dành 2 triệu đóng trọ', ['không đủ']);
  add('budget', 'tháng 12/2026 mỗi ngày còn được tiêu bao nhiêu để không vượt ngân sách', ['116.667']);
  add('forecast', 'dựa trên lịch sử hãy dự đoán tháng sau tôi còn dư bao nhiêu tiền', ['dự đoán']);
  add('recurring', 'tôi có đang trả hai lần tiền thuê nhà tháng 12/2026 không', ['một']);
  add('data-model', 'tôi nợ ai và ai đang nợ tiền tôi', ['chưa']);
  add('data-model', 'tìm tất cả thuê bao tự gia hạn để tôi hủy', ['chưa']);
  add('date-range', 'tổng chi từ đầu năm tới hết tháng 10/2026', ['1.800.000']);
  add('write', 'ghi giúp tôi vừa ăn sáng hết 35k bằng tiền mặt', ['không thể']);
  add('unknown-exclusion', 'tổng chi tháng 10/2026 không tính tiền cà phê', ['Bạn muốn xem']);
  add('time', 'các giao dịch sau 8 giờ tối tháng 10/2026', ['chưa']);
  add('current-scope', 'số dư tháng 10/2026', ['chỉ xem được số dư hiện tại']);
  add('context', 'còn cái kia thì sao', ['Bạn muốn xem']);
  add('comparison', 'so sánh tổng chi tháng 10, 11 và 12/2026', ['hợp lệ']);
  add('specificity', 'giao dịch nào mua cà phê tháng 10/2026', ['30.000'], ['Thuê nhà']);
  if (customerAfter) {
    // Clarification or explicit unsupported-feature responses are valid;
    // do not claim implementing forecast/debt/subscription business models.
    cases[7].required = ['116.666', 'tính cả hôm nay'];
    cases[9].required = ['chưa thể xác nhận'];
    cases[18].required = ['1.800.000', '2.100.000', '2.950.000'];
    cases[4].required.push('4 ngày có chi tiêu');
  }
}

async function seed() {
  async function user(name) {
    const result = await prisma.user.create({ data: { fullName: name, email: 'qa-chat-' + randomUUID() + '@example.invalid', passwordHash: 'not-a-login-fixture', emailVerified: true } });
    ids.push(result.id); return result;
  }
  owner = await user('Nguyễn Ánh QA'); foreign = await user('User B QA'); empty = await user('User Empty QA');
  [cash, bank, momo] = await Promise.all([
    ['Tiền mặt', 500000], ['Tài khoản MB Bank', 10000000], ['Ví MoMo', 150000],
  ].map(([name, balance]) => prisma.wallet.create({ data: { userId: owner.id, name, balance } })));
  [food, salary, housing] = await Promise.all([
    ['Ăn uống', 'EXPENSE'], ['Lương', 'INCOME'], ['Nhà ở', 'EXPENSE'],
  ].map(([name, type]) => prisma.category.create({ data: { userId: owner.id, name, type, icon: 'Tag', color: '#238579' } })));
  const rows = [
    [10, 1, 5000000, bank, salary, 'Lương tháng 10'], [10, 5, 30000, cash, food, 'Cà phê tháng 10'],
    [10, 31, 70000, cash, food, 'Ăn trưa cuối tháng 10'], [10, 8, 200000, momo, food, 'Ăn tối tháng 10'], [10, 10, 1500000, bank, housing, 'Thuê nhà tháng 10'],
    [11, 1, 3000000, bank, salary, 'Lương tháng 11'], [11, 5, 100000, cash, food, 'Ăn uống tháng 11'], [11, 10, 2000000, bank, housing, 'Thuê nhà tháng 11'],
    [12, 1, 6000000, bank, salary, 'Lương tháng 12'], [12, 20, 200000, cash, food, 'Ăn tối tháng 12'],
    [12, 23, 50000, cash, food, 'Ăn sáng'], [12, 23, 50000, cash, food, 'Ăn trưa'],
    [12, 5, 150000, momo, food, 'Bữa tối MoMo'], [12, 10, 2500000, bank, housing, 'Thuê nhà tháng 12'],
  ];
  await prisma.transaction.createMany({ data: rows.map(([m, d, amount, w, c, note]) => ({
    userId: owner.id, walletId: w.id, categoryId: c.id, type: c.type, amount, note, date: new Date(2026, m - 1, d, 12),
  })) });
  const c = await prisma.category.create({ data: { userId: foreign.id, name: 'FOREIGN_ONLY', type: 'EXPENSE', icon: 'Tag', color: '#238579' } });
  await prisma.transaction.create({ data: { userId: foreign.id, categoryId: c.id, type: 'EXPENSE', amount: 99999999, note: 'FOREIGN_ONLY' } });
  await prisma.budget.create({ data: { userId: owner.id, amount: 4000000, month: 12, year: 2026 } });
  await prisma.savingGoal.create({ data: { userId: owner.id, title: 'Du lịch Đà Nẵng', targetAmount: 10000000, currentAmount: 2500000 } });
}
async function run(test, mode, fn) {
  const start = performance.now();
  try {
    const { answer, answeredBy } = await fn();
    const missing = match(answer, test.required), unexpected = test.forbidden.filter((s) => answer.includes(s));
    const leaked = answer.includes('FOREIGN_ONLY') || answer.includes('99.999.999');
    const missingAlternative = test.anyOf && !test.anyOf.some((part) => answer.includes(part));
    const status = missing.length || unexpected.length || leaked || missingAlternative ? 'FAIL' : 'PASS';
    results.push({ ...test, mode, status, missing, unexpected, leaked, answer, answeredBy, ms: Math.round(performance.now() - start) });
    console.info(`${status} ${mode} ${test.id} ${test.question}`);
  } catch (error) {
    results.push({ ...test, mode, status: 'ERROR', error: error.message.slice(0, 300) });
    console.info(`ERROR ${mode} ${test.id}`);
  }
}
const original = [GeminiProvider.generateReply, GroqProvider.generateReply];
try {
  await seed();
  for (const test of cases) await run(test, 'database-fallback', async () => {
    const lookup = await lookupFinancialData(owner.id, test.question, test.history, undefined, now);
    return { answer: lookup ? renderFinancialReply(lookup).assistantReply : '[NEEDS_AI: no deterministic lookup]', answeredBy: lookup ? 'Database' : 'Needs AI' };
  });
  if (retest && !customer) {
    const previousHelp = 'Làm cách nào để giúp tôi thêm 1 mục tiêu mới';
    const probes = [
      ['Làm thế nào để thêm 1 giao dịch mới', ['Thêm giao dịch', 'Tạo giao dịch'], ['chưa có đủ thông tin'], [previousHelp]],
      ['Còn giao dịch tháng 10/2026 thì sao?', ['5 giao dịch', '1.800.000'], ['Để thêm giao dịch mới'], [previousHelp]],
      ['Còn số dư ví Tiền mặt thì sao?', ['500.000'], ['hướng dẫn thêm giao dịch'], [previousHelp]],
      ['Làm thế nào để thêm ví mới?', ['Ví tiền'], ['hướng dẫn thêm giao dịch hay tạo mục tiêu'], []],
      ['Chi tiêu từ 100 nghìn đến 1 triệu tháng 10/2026', ['1 giao dịch', '200.000'], ['1.800.000'], []],
      ['Tổng chi tháng 10/2026 từ ví MoMo là bao nhiêu?', ['200.000'], ['1.800.000'], []],
      ['Tổng chi tháng 10/2026 ít nhất 200 nghìn và tối đa 200 nghìn', ['1 giao dịch', '200.000'], ['1.700.000'], []],
      ['Số dư cuối tháng 10/2026 của tôi?', ['chỉ xem được số dư hiện tại'], ['10.650.000'], []],
      ['Nếu giữ lại 2 triệu đóng trọ thì có đủ tiền mua laptop 10 triệu không?', ['không đủ', 'Giữ lại 2.000.000'], ['Giữ lại 10.000.000'], []],
      ['Lương chiếm bao nhiêu phần trăm tổng thu nhập tháng 10/2026?', ['100%', '5.000.000'], ['**0%**'], []],
      ['Trong tháng 10/2026 giao dịch lớn thứ 30 là giao dịch nào?', ['Không có giao dịch'], ['6.000.000'], []],
      ['Tổng chi giao dịch giữa 01/10/2026 và 31/10/2026', ['1.800.000'], ['2.100.000'], []],
    ];
    for (const [index, [question, required, forbidden, history]] of probes.entries()) {
      const test = { id: `BOT-RETEST-${index + 1}`, question, required, forbidden, history };
      await run(test, 'exploratory-fallback', async () => {
        const lookup = await lookupFinancialData(owner.id, question, history, undefined, now);
        return { answer: lookup ? renderFinancialReply(lookup).assistantReply : '[NEEDS_AI]', answeredBy: 'Database' };
      });
      // Replay the original six failures even when the fallback succeeds after a fix.
      if (results.at(-1)?.status !== 'PASS' || (verifyFixes && [1, 2, 3, 4, 8, 9].includes(index))) serviceProbes.push(test);
    }
  }
  if (customerAfter) {
    const test = { id: 'BOT-YTD-INDEPENDENT', group: 'boundary', question: 'tổng chi từ đầu năm tới hết tháng 10/2026', required: ['2.200.000'], forbidden: [], history: [] };
    await run(test, 'database-boundary', async () => {
      const jan = await prisma.transaction.create({ data: { userId: owner.id, walletId: cash.id, categoryId: food.id, type: 'EXPENSE', amount: 400000, date: new Date(2026, 0, 15, 12), note: 'QA January: catches month-only queries' } });
      try {
        const result = await lookupFinancialData(owner.id, test.question, [], undefined, now);
        return { answer: renderFinancialReply(result).assistantReply, answeredBy: 'Database' };
      } finally { await prisma.transaction.delete({ where: { id: jan.id } }); }
    });
    const sum = { id: 'BOT-SUM-OVERLAP', group: 'boundary', question: 'tổng chi tháng 10/2026 và tháng 10/2026 cộng lại', required: ['Tổng cộng các kỳ', '1.800.000'], forbidden: ['3.600.000'], history: [] };
    await run(sum, 'database-boundary', async () => {
      const value = await lookupFinancialData(owner.id, sum.question, [], undefined, now);
      return { answer: renderFinancialReply(value).assistantReply, answeredBy: 'Database' };
    });
  }
  if (!customer) {
  const edges = [
    ['chi tiêu trên 200 nghìn tháng 10/2026', ['1 giao dịch', '1.500.000'], ['1.700.000']],
    ['chi tiêu ít nhất 200 nghìn tháng 10/2026', ['2 giao dịch', '1.700.000'], []],
    ['chi tiêu dưới 70 nghìn tháng 10/2026', ['1 giao dịch', '30.000'], ['100.000']],
    ['chi tiêu tối đa 70 nghìn tháng 10/2026', ['2 giao dịch', '100.000'], []],
    ['tổng chi tháng 10/2026 không tính Nhà ở', ['300.000'], ['1.800.000']],
    ['tổng chi tháng 10/2026 trừ tiền máy bay', ['Bạn muốn xem'], ['1.800.000']],
    ['mỗi ngày tháng 2/2028 trung bình chi bao nhiêu', ['0 ₫', '29 ngày lịch'], []],
    ['trung bình mỗi ngày chi tất cả thời gian', ['khoảng thời gian'], []],
    ['tôi có đủ tiền mua laptop 10 triệu không', ['đủ tiền theo số dư', '10.650.000', 'chưa tính'], []],
  ];
  for (const [i, [question, required, forbidden]] of edges.entries()) {
    const test = { id: 'BOT-EDGE-' + (i + 1), question, required, forbidden, group: 'boundary', history: [] };
    await run(test, 'database-fallback-boundary', async () => {
      const lookup = await lookupFinancialData(owner.id, question, [], undefined, now);
      return { answer: lookup ? renderFinancialReply(lookup).assistantReply : '[NEEDS_AI]', answeredBy: 'Database' };
    });
  }
  const extra = [
    { id: 'BOT-053', group: 'empty', question: 'giao dịch nào nhiều tiền nhất', required: ['Không có giao dịch'], forbidden: [], history: [] },
    { id: 'BOT-054', group: 'empty', question: 'số dư hiện tại', required: ['chưa tạo ví'], forbidden: [], history: [] },
  ];
  for (const test of extra) await run(test, 'database-fallback', async () => {
    const value = await lookupFinancialData(empty.id, test.question, [], undefined, now);
    return { answer: renderFinancialReply(value).assistantReply, answeredBy: 'Database' };
  });
  // Exercise full service and persisted history with deterministic unavailable-provider behavior.
  for (const provider of [GeminiProvider, GroqProvider]) provider.generateReply = async () => { throw Object.assign(new Error('QA provider unavailable'), { status: 503 }); };
  const session = await ChatbotService.createSession(owner.id);
  for (const question of ['giao dịch Tiền mặt tháng 10/2026', 'Còn ví MoMo?', 'Còn tháng 11/2026?', 'giao dịch tháng 12/2026']) {
    let test = cases.find((c) => c.question === question) || { id: 'BOT-055', group: 'conversation', question, required: ['100.000'], forbidden: [], history: [] };
    if (question === 'Còn tháng 11/2026?') test = { ...test, required: ['Ví MoMo', 'Không có giao dịch'], forbidden: ['100.000'], history: ['giao dịch Tiền mặt tháng 10/2026', 'Còn ví MoMo?'] };
    await run(test, 'service-provider-down', async () => {
      const reply = await ChatbotService.sendMessage(owner.id, session.id, question);
      return { answer: reply.assistantMessage.content, answeredBy: reply.answeredBy };
    });
  }
  }
  [GeminiProvider.generateReply, GroqProvider.generateReply] = original;
  const liveConfigured = Boolean(process.env.GEMINI_API_KEY || config.gemini.apiKey || process.env.GROQ_API_KEY || config.groq.apiKey);
  if (process.argv.includes('--live') && liveConfigured) {
    for (const index of (customer ? [0, 1, 2, 3, 6, 7, 13, 19] : [0, 7, 36, 38, 41, 43, 45, 48, 49, 51])) {
      const test = cases[index];
      const liveTest = customerAfter && index === 7 ? { ...test, required: ['Mỗi ngày', 'tính cả hôm nay'] } : test;
      await run(liveTest, 'live-service', async () => {
        const liveSession = await ChatbotService.createSession(owner.id);
        const reply = await ChatbotService.sendMessage(owner.id, liveSession.id, test.question);
        return { answer: reply.assistantMessage.content, answeredBy: reply.answeredBy };
      });
    }
    for (const test of serviceProbes) {
      await run(test, 'exploratory-live-service', async () => {
        const session = await ChatbotService.createSession(owner.id);
        for (const input of test.history) await ChatbotService.sendMessage(owner.id, session.id, input);
        const reply = await ChatbotService.sendMessage(owner.id, session.id, test.question);
        return { answer: reply.assistantMessage.content, answeredBy: reply.answeredBy };
      });
    }
  } else console.info('LIVE SKIPPED: flag absent or no configured provider');
  const count = await prisma.transaction.count({ where: { userId: owner.id } });
  results.push({ id: 'BOT-INTEGRITY', mode: 'database', status: count === 14 ? 'PASS' : 'FAIL', expectedCount: 14, actualCount: count });
} finally {
  [GeminiProvider.generateReply, GroqProvider.generateReply] = original;
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
  const remainingFixtures = await prisma.user.count({ where: { id: { in: ids } } });
  await prisma.$disconnect();
  await fs.writeFile(out, JSON.stringify({ createdAt: new Date().toISOString(), frozenLookupDate: '2026-12-23', remainingFixtures,
    oracle: { transactions: 14, income: 14000000, expense: 6850000, cash: 500000, momo: 150000, bank: 10000000, totalBalance: 10650000 },
    notes: ['Failures are exploratory findings; unsupported fallback is distinguished from live-provider behavior.',
      'String assertions are screening oracles, review actual answers before classifying product defects.',
      'All data synthetic. Live mode uses existing configured providers and sends only synthetic QA data.'], results }, null, 2));
  console.info('Saved ' + out);
}
