import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { renderFinancialReply } from '../../../server/src/services/chatData.service.js';

const result = { facts: 'Tổng chi: 300.000 ₫', hasTransactions: true };
const tests = [
  { id: 'BOT-GUARD-01', insight: 'Bạn đã chi 999999999 đồng.', reject: true },
  { id: 'BOT-GUARD-02', insight: 'Không có giao dịch nào trong kỳ.', reject: true },
  { id: 'BOT-GUARD-03', insight: 'Bạn luôn mua sắm vào cuối tuần nên mới hết tiền.', reject: true },
  { id: 'BOT-GUARD-04', insight: 'Thu nhập của bạn chắc chắn sẽ tăng mạnh vào tháng sau.', reject: true },
  { id: 'BOT-GUARD-05', insight: 'NO_COMMENT', reject: true },
];
const results = tests.map((test) => {
  const reply = renderFinancialReply(result, test.insight);
  return { ...test, accepted: reply.usedInsight, answer: reply.assistantReply,
    status: reply.usedInsight === !test.reject ? 'PASS' : 'FAIL' };
});
await fs.writeFile(fileURLToPath(new URL(process.argv.includes('--after') ? '../artifacts/Chat-Insight-Guards-After.json' : '../artifacts/Chat-Insight-Guards.json', import.meta.url)),
  JSON.stringify({ scope: 'Unit-level guard probes with synthetic provider output; not claims that live AI produced these sentences', results }, null, 2));
console.info(results.map(({ id, status }) => ({ id, status })));
