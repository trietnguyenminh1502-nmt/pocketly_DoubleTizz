export const normalizeFollowUp = (text) => text.toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '')
  .replace(/đ/g, 'd')
  .replace(/[^\p{L}\p{N}/]+/gu, ' ')
  .trim();

function financialTopic(text) {
  if (/\b(ngan sach|han muc)\b/.test(text)) return 'budget';
  if (/\b(muc tieu|tich luy|heo dat)\b/.test(text)) return 'goal';
  if (/\b(giao dich|chi tieu|thu chi|tong chi|tong thu|thu nhap|khoan chi|khoan thu)\b/.test(text)) return 'transactions';
  if (/\b(so du|tien mat|con bao nhieu tien|vi tien|cac vi)\b/.test(text)) return 'wallet';
}

export function getFollowUpSuggestion(messages, context, snapshot) {
  const latest = messages.at(-1);
  if (latest?.role !== 'assistant') return null;

  const questions = messages.slice(-16, -1).filter(({ role }) => role === 'user')
    .map(({ content }) => normalizeFollowUp(content)).reverse();
  const [question] = questions;
  if (!question) return null;

  const heading = normalizeFollowUp(latest.content.split('\n', 1)[0]);
  const topic = { budgets: 'budget', goals: 'goal', balances: 'wallet', transactions: 'transactions' }[context?.topic]
    || financialTopic(question) || financialTopic(heading) || questions.map(financialTopic).find(Boolean);
  const month = question.match(/\bthang (nay|truoc|(?:1[0-2]|0?[1-9])\/\d{4})\b/)?.[1];
  const period = month === 'truoc' ? 'tháng trước' : month && month !== 'nay' ? `tháng ${month}` : 'tháng này';
  const compare = 'So sánh tổng chi tháng này với tháng trước.';
  const byCategory = `Tổng chi theo danh mục ${period} là bao nhiêu?`;
  const suggestions = {
    budget: [
      ...(snapshot?.hasMonthlyBudget === false ? [] : ['Mỗi ngày mình chi bao nhiêu để không vượt ngân sách?']),
      'Ngân sách tháng trước của mình thế nào?'
    ],
    goal: [
      ...(snapshot?.hasSavingsGoals === false ? [] : ['Mục tiêu tiết kiệm của mình còn thiếu bao nhiêu?']),
      'Mình làm sao để tạo mục tiêu tiết kiệm?'
    ],
    transactions: [
      ...(context?.view === 'total' && context.resultCount === 1 && !context.search &&
        context.minAmount == null && context.maxAmount == null && !context.excludedCategories?.length
        ? ['Chi tiết khoản đó của mình?'] : []),
      ...(month === 'nay' && !/\b(so sanh|so voi|thang truoc)\b/.test(question) ? [compare] : []),
      ...(!/\b(theo danh muc|nhom chi)\b/.test(question) ? [byCategory] : []),
      ...(!/\b(lon nhat|cao nhat|nhieu tien nhat)\b/.test(question) ? [`Khoản chi lớn nhất ${period} là khoản nào?`] : []),
      compare
    ],
    wallet: [
      'Chi tiêu theo ví tháng này là bao nhiêu?',
      'Làm thế nào để thêm ví mới?'
    ]
  };

  const candidates = [...(suggestions[topic] ?? []), 'Tổng chi tháng này là bao nhiêu?', 'Mình còn bao nhiêu tiền trong các ví?'];
  return candidates.find(candidate => !questions.includes(normalizeFollowUp(candidate)))
    ?? candidates.find(candidate => normalizeFollowUp(candidate) !== question);
}
