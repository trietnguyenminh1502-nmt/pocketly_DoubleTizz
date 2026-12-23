import { prisma } from '../config/prisma.js';
import { TransactionService } from './transaction.service.js';
import { BudgetService } from './budget.service.js';
import { SavingGoalService } from './savingGoal.service.js';
import { replyGuidelines } from './chatReplyText.js';
import { normalizeText } from './chatContext.service.js';
import { resolveQuery, monthRange, periodLabel, isMonth } from './chatQuery.service.js';
import { formatDate, formatPercent, formatVND as money } from '../../../shared/formatters.js';
import { summarizeBudgets } from '../../../shared/budgets.js';

const DETAIL_LIMIT = 15;
const plain = text => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 100);
const markdown = text => plain(text).replace(/([\\*_[\]<>|`])/g, '\\$1');
const heading = parts => '**' + parts.filter(Boolean).map(markdown).join(' · ') + '**';

async function breakdown(userId, filters, plan, catalog) {
  const { english } = plan;
  const byWallet = plan.view === 'byWallet';
  const key = byWallet ? 'walletId' : 'categoryId';
  const labels = new Map((byWallet ? catalog.wallet : catalog.category).map(row => [row.id, row.name]));
  const rows = await prisma.transaction.groupBy({
    by: [key, 'type'],
    where: TransactionService.buildWhere(userId, filters),
    _sum: { amount: true }, _count: { _all: true },
    orderBy: { _sum: { amount: 'desc' } }
  });
  const lines = rows.slice(0, 8).map(row => {
    const label = labels.get(row[key]) || (byWallet ? (english ? 'Deleted wallet' : 'Ví đã xóa') : (english ? 'Other' : 'Khác'));
    const kind = row.type === 'INCOME' ? (english ? 'Income' : 'Thu') : (english ? 'Spending' : 'Chi');
    return `- ${markdown(label)} · ${kind} ${money(row._sum.amount)} (${row._count._all} ${english ? (row._count._all === 1 ? 'transaction' : 'transactions') : 'giao dịch'})`;
  });
  if (rows.length > lines.length) lines.push(english ? 'Showing the 8 highest groups by total.' : 'Chỉ hiển thị 8 nhóm có tổng tiền lớn nhất.');
  return lines;
}

async function transactions(userId, plan, period, catalog) {
  const { wallet, category, type, view, search, minAmount, maxAmount, english } = plan;
  const rank = view === 'largest' || view === 'smallest';
  const list = view === 'list';
  const filters = {
    ...period, walletId: wallet?.id, categoryId: category?.id, type,
    search, minAmount: minAmount ?? undefined, maxAmount: maxAmount ?? undefined,
    limit: list ? DETAIL_LIMIT : 1
  };
  const title = heading([
    periodLabel(period, english), wallet?.name || (english ? 'All wallets' : 'Tất cả ví'), category?.name,
    type === 'INCOME' ? (english ? 'Income' : 'Thu nhập') : type === 'EXPENSE' ? (english ? 'Spending' : 'Chi tiêu') : null,
    search && `${english ? 'Note' : 'Ghi chú'} “${search}”`,
    minAmount != null && `${english ? 'From' : 'Từ'} ${money(minAmount)}`, maxAmount != null && `${english ? 'Up to' : 'Đến'} ${money(maxAmount)}`
  ]);
  if (rank) return rankedTransactions(userId, plan, filters, title);

  const { transactions: rows, meta } = await TransactionService.listTransactions(userId, filters);
  const { total, totalIncome, totalExpense } = meta;
  if (!total) return { facts: title + '\n\n' + (english ? 'No transactions match these filters.' : 'Không có giao dịch khớp với bộ lọc này.'), empty: true };

  const lines = [title, '', english ? `I found **${total} matching ${total === 1 ? 'transaction' : 'transactions'}**.` : `Có **${total} giao dịch** khớp với bộ lọc.`];
  if (type !== 'EXPENSE') lines.push(`- ${english ? 'Total income' : 'Tổng thu'}: ${money(totalIncome)}`);
  if (type !== 'INCOME') lines.push(`- ${english ? 'Total spending' : 'Tổng chi'}: ${money(totalExpense)}`);
  if (!type) lines.push(`- ${english ? 'Net cash flow' : 'Chênh lệch thu chi'}: ${money(totalIncome - totalExpense)}`);

  let details;
  if (list) {
    const caption = english
      ? (rows.length < total ? `Showing the latest ${rows.length} of ${total}` : 'Transactions')
      : (rows.length < total ? `${rows.length} giao dịch mới nhất trong số ${total}` : 'Chi tiết');
    details = ['**' + caption + '**', ...rows.map(tx => {
      const sign = tx.type === 'INCOME' ? '+' : '-';
      return `- ${formatDate(tx.date)} · ${markdown(tx.note || tx.category.name)} · ${markdown(tx.wallet?.name || (english ? 'Deleted wallet' : 'Ví đã xóa'))} · ${sign}${money(tx.amount)}`;
    })].join('\n');
  }
  const groups = !category || view === 'byWallet'
    ? await breakdown(userId, filters, plan, catalog) : [];
  if (['byWallet', 'byCategory'].includes(view) && groups.length) {
    lines.push('', heading([view === 'byWallet' ? (english ? 'By wallet' : 'Theo ví') : (english ? 'By category' : 'Theo danh mục')]), ...groups);
  }
  return { facts: lines.join('\n'), details, groups, meta };
}

async function rankedTransactions(userId, plan, filters, scope) {
  const { english } = plan;
  const rows = await prisma.transaction.findMany({
    where: TransactionService.buildWhere(userId, filters),
    orderBy: [{ amount: plan.view === 'smallest' ? 'asc' : 'desc' }, { date: 'desc' }, { id: 'asc' }],
    take: plan.rankLimit,
    select: {
      amount: true, note: true, date: true, type: true,
      category: { select: { name: true } },
      wallet: { select: { name: true } }
    }
  });
  if (!rows.length) return { facts: scope + '\n\n' + (english ? 'No transactions match these filters.' : 'Không có giao dịch khớp với bộ lọc này.'), empty: true };

  const subject = english
    ? (plan.type === 'INCOME' ? 'income payment' : plan.type === 'EXPENSE' ? 'expense' : 'transaction')
    : (plan.type === 'INCOME' ? 'Khoản thu' : plan.type === 'EXPENSE' ? 'Khoản chi' : 'Giao dịch');
  const order = plan.view === 'smallest' ? (english ? 'smallest' : 'nhỏ nhất') : (english ? 'largest' : 'lớn nhất');
  const describe = tx => {
    const note = markdown(tx.note || tx.category.name);
    const kind = tx.type === 'INCOME' ? (english ? 'Income' : 'Khoản thu') : (english ? 'Expense' : 'Khoản chi');
    return [note, kind, formatDate(tx.date), markdown(tx.wallet?.name || (english ? 'Deleted wallet' : 'Ví đã xóa'))].join(' · ');
  };
  if (plan.rankLimit === 1) {
    const [tx] = rows;
    const answer = english
      ? `Your **${order} ${subject}** was **${money(tx.amount)}**.\n\n${describe(tx)}`
      : `**${subject} ${order}** là **${money(tx.amount)}**.\n\n${describe(tx)}`;
    const scoped = filters.startDate || filters.walletId || filters.categoryId || filters.search ||
      filters.minAmount != null || filters.maxAmount != null;
    return { facts: scoped ? answer + '\n\n' + scope : answer };
  }
  const title = heading([english
    ? `${rows.length} ${order} ${subject}${rows.length === 1 ? '' : 's'}`
    : `${rows.length} ${subject.toLowerCase()} ${order}`]);
  return { facts: [title, scope, ...rows.map(tx => '- **' + money(tx.amount) + '** · ' + describe(tx))].join('\n') };
}

function difference(first, second, type, periods, english) {
  if (!first.meta || !second.meta) return '';
  const lines = [heading([periodLabel(periods[0], english) + (english ? ' vs. ' : ' so với ') + periodLabel(periods[1], english).toLowerCase()])];
  for (const [key, label] of [['totalIncome', english ? 'Income' : 'Thu'], ['totalExpense', english ? 'Spending' : 'Chi']]) {
    if ((type === 'INCOME' && key === 'totalExpense') || (type === 'EXPENSE' && key === 'totalIncome')) continue;
    const delta = first.meta[key] - second.meta[key];
    const rate = second.meta[key] > 0 ? ` (${formatPercent(Math.abs(delta) * 100 / second.meta[key])})` : '';
    lines.push(!delta ? `- ${label} ${english ? 'was unchanged' : 'không đổi'}` : `- ${label} ${delta > 0 ? (english ? 'rose by' : 'tăng') : (english ? 'fell by' : 'giảm')} ${money(Math.abs(delta))}${rate}`);
  }
  return lines.join('\n');
}

async function budgets(userId, period, category, english) {
  const year = Number(period.startDate.slice(0, 4));
  const month = Number(period.startDate.slice(5, 7));
  const title = heading([english ? `Budget for ${periodLabel(period, true)}` : `Ngân sách tháng ${month}/${year}`, category?.name]);
  const result = await BudgetService.listBudgetsWithStatus(userId, { year, month });
  const selected = result.budgets.filter(b => !category || category.id === b.categoryId);
  if (!selected.length) return { facts: title + '\n\n' + (english ? 'You have no budget set for this period.' : 'Chưa đặt ngân sách cho phạm vi này.'), empty: true };
  const { limit, spent } = summarizeBudgets(selected);
  const lines = [title, `- ${english ? 'Budget limit' : 'Tổng hạn mức ngân sách'}: ${money(limit)}`, `- ${english ? 'Spent' : 'Đã chi'}: ${money(spent)}`,
    spent > limit ? `- ${english ? 'Over budget by' : 'Đã vượt'}: ${money(spent - limit)}` : `- ${english ? 'Remaining' : 'Còn lại'}: ${money(limit - spent)}`];
  for (const item of selected.sort((a, b) => b.percentage - a.percentage)) {
    const statusLabels = english
      ? { EXCEEDED: 'over budget', WARNING: 'near the limit', HEALTHY: 'within the limit' }
      : { EXCEEDED: 'vượt hạn mức', WARNING: 'sắp hết', HEALTHY: 'trong hạn mức' };
    const status = statusLabels[item.status];
    const label = item.category ? markdown(item.category.name) : (english ? 'Full month' : 'Toàn tháng');
    lines.push(`- ${label}: ${money(item.spent)} / ${money(item.limit)} (${formatPercent(item.percentage)}) · ${status}`);
  }
  return { facts: lines.join('\n') };
}

function balances(wallets, english) {
  if (!wallets.length) return { facts: english ? 'You haven’t added any wallets yet.' : 'Bạn chưa tạo ví nào.', empty: true };
  const sum = wallets.reduce((total, w) => total + Number(w.balance), 0);
  const lines = [heading([english ? 'Current balance in Pocketly' : 'Số dư hiện tại']), ...wallets.map(w => `- ${markdown(w.name)}: ${money(w.balance)}`)];
  if (wallets.length > 1) lines.push(`- ${english ? 'Total balance' : 'Tổng số dư'}: ${money(sum)}`);
  return { facts: lines.join('\n') };
}

function savings(goals, english) {
  if (!goals.length) return { facts: english ? 'You haven’t set a savings goal yet.' : 'Bạn chưa tạo mục tiêu tiết kiệm.', empty: true };
  const lines = goals.map(goal => {
    const deadline = goal.deadline ? `, ${english ? 'due' : 'hạn'} ${formatDate(goal.deadline)}` : '';
    return `- ${markdown(goal.title)}: ${money(goal.currentAmount)} / ${money(goal.targetAmount)} (${formatPercent(goal.progress)})${english ? ', ' + money(goal.remainingAmount) + ' left to save' : ', còn thiếu ' + money(goal.remainingAmount)}${deadline}`;
  });
  return { facts: [heading([english ? 'Current savings goals' : 'Mục tiêu tiết kiệm hiện tại']), ...lines].join('\n') };
}

async function execute(userId, plan, catalog, now) {
  const { english } = plan;
  const current = monthRange(now.getFullYear(), now.getMonth() + 1);
  const periods = plan.periods.length ? plan.periods : [plan.topic === 'transactions' ? null : current];
  const selectedWallets = plan.wallet ? [plan.wallet] : catalog.wallet;
  const selectedGoals = plan.goal ? [plan.goal] : catalog.goal;
  switch (plan.topic) {
    case 'balances':
      if (plan.periods.some(p => p.startDate !== current.startDate || p.endDate !== current.endDate)) {
        return [{ facts: english ? 'I can only see your current wallet balance in Pocketly. I can look up income and spending for that period.'
          : 'Mình chỉ xem được số dư hiện tại trên Pocketly. Mình có thể tra thu chi của kỳ đó cho bạn.', empty: true }];
      }
      return [balances(selectedWallets, english)];
    case 'goals':
      return [savings(selectedGoals, english)];
    case 'categories':
      return [{ facts: [heading([english ? 'Categories' : 'Danh mục']), ...catalog.category.map(c =>
        `- ${markdown(c.name)} · ${c.type === 'INCOME' ? (english ? 'Income' : 'Thu') : (english ? 'Spending' : 'Chi')}`)].join('\n') }];
    case 'budgets':
      if (plan.wallet || periods.some(p => !isMonth(p))) {
        return [{ facts: english ? 'Pocketly budgets cover all wallets for a month. Which month would you like to see?'
          : 'Ngân sách được đặt theo tháng cho tất cả ví. Bạn muốn xem tháng nào?', empty: true }];
      }
      return Promise.all(periods.map(period => budgets(userId, period, plan.category, english)));
    case 'overview':
    case 'transactions': {
      const results = await Promise.all(periods.map(p => transactions(userId, plan, p, catalog)));
      if (results.length === 2) {
        const delta = difference(results[0], results[1], plan.type, periods, english);
        if (delta) results.push({ facts: delta });
      }
      if (plan.topic === 'overview') {
        results.push(balances(selectedWallets, english));
        if (selectedGoals.length) results.push(savings(selectedGoals, english));
        if (!plan.wallet && isMonth(periods[0])) {
          results.push(await budgets(userId, periods[0], plan.category, english));
        }
      }
      return results;
    }
    default:
      throw new Error('Unsupported financial query');
  }
}

export async function lookupFinancialData(userId, content, history = [], predict, now = new Date()) {
  const [wallet, category, goals] = await Promise.all([
    prisma.wallet.findMany({ where: { userId }, select: { id: true, name: true, balance: true } }),
    prisma.category.findMany({ where: { OR: [{ userId }, { userId: null }] }, select: { id: true, name: true, type: true } }),
    SavingGoalService.listGoals(userId)
  ]);
  const catalog = { wallet, category, goal: goals.map(g => ({ ...g, name: g.title })) };
  const plan = await resolveQuery(content, history, catalog, now, predict);
  if (plan.facts) return plan;
  if (plan.topic === 'advice') return null;

  const sections = await execute(userId, plan, catalog, now);
  const facts = sections.map(s => s.facts).join('\n\n');
  const details = sections.flatMap(s => s.details ? [s.details] : []).join('\n\n');
  if (plan.view === 'largest' || plan.view === 'smallest' || sections.every(s => s.empty)) return { facts };

  // Only computed facts go to the model. The backend owns the figures and the list.
  const evidence = sections.map(({ facts, groups, details }) => ({ facts, groups, details }));
  const instruction = `${replyGuidelines}
Pocketly đã hiển thị số liệu và chi tiết. Chỉ thêm một hoặc hai câu nếu chúng trực tiếp giúp trả lời câu hỏi. Nếu số liệu đã đủ cho câu tra cứu, chỉ trả về NO_COMMENT. Không lặp số liệu, không viết chữ số và không tự tính. Không suy rộng từ danh sách mẫu hay gán nguyên nhân cho người dùng. Phân biệt thu chi trong kỳ, số dư, ngân sách và tiến độ mục tiêu.
Dữ liệu tra cứu của lượt này:
${JSON.stringify(evidence)}`;
  return { facts, details, instruction, hasTransactions: sections.some(s => s.meta?.total) };
}

export function renderFinancialReply(result, insight = '') {
  const denial = /(?:khong|chua|chang).{0,45}(?:giao dich|du lieu|khoan chi|khoan thu|phat sinh)|(?:giao dich|du lieu).{0,20}(?:trong rong|khong co|chua co)|\bno (?:matching )?(?:transactions|data)\b/;
  const invalid = /\d/.test(insight) || (result.hasTransactions && denial.test(normalizeText(insight)));
  const trimmed = insight.trim();
  const comment = !invalid && trimmed !== 'NO_COMMENT' && trimmed.length <= 650 ? trimmed : '';
  return {
    assistantReply: [result.facts, comment, result.details].filter(Boolean).join('\n\n'),
    usedInsight: Boolean(comment)
  };
}
