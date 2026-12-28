import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { TransactionService } from './transaction.service.js';
import { BudgetService } from './budget.service.js';
import { SavingGoalService } from './savingGoal.service.js';
import { replyGuidelines } from './chatReplyText.js';
import { normalizeText } from './chatContext.service.js';
import { resolveQuery, monthRange, periodLabel, isMonth } from './chatQuery.service.js';
import { formatDate, formatPercent, formatVND as money } from '../../../shared/formatters.js';
import { summarizeBudgets } from '../../../shared/budgets.js';
import { ledgerLink } from '../utils/ledgerLink.js';
import { savingSimulation, suggestDraftFromKeywords, transactionDraft } from './chatFinanceActions.service.js';
import { explicitWeek, weekRange, weeklyRecap } from './weeklyRecap.service.js';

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

function transactionFilters(plan, period) {
  return {
    ...period, walletId: plan.wallet?.id, categoryId: plan.category?.id,
    type: plan.type ?? (plan.percentage ? plan.category?.type ?? 'EXPENSE' : undefined),
    search: plan.search, minAmount: plan.minAmount ?? undefined, maxAmount: plan.maxAmount ?? undefined,
    excludeCategoryIds: plan.excludedCategories?.map(c => c.id),
    walletIds: plan.wallets?.map(w => w.id),
    minExclusive: plan.minExclusive, maxExclusive: plan.maxExclusive
  };
}

async function transactions(userId, plan, period, catalog) {
  const { wallet, category, view, search, minAmount, maxAmount, english } = plan;
  const rank = view === 'largest' || view === 'smallest';
  const list = view === 'list';
  const filters = transactionFilters(plan, period);
  const { type } = filters;
  const transactionLink = ledgerLink(periodLabel(period, english), {
    ...filters, ...(rank && { sortBy: 'amount', order: view === 'smallest' ? 'asc' : 'desc' })
  });
  const title = heading([
    periodLabel(period, english), plan.wallets?.map(w => w.name).join(', ') || wallet?.name || (english ? 'All wallets' : 'Tất cả ví'), category?.name,
    type === 'INCOME' ? (english ? 'Income' : 'Thu nhập') : type === 'EXPENSE' ? (english ? 'Spending' : 'Chi tiêu') : null,
    search && `${english ? 'Note' : 'Ghi chú'} “${search}”`,
    plan.excludedCategories?.length && `${english ? 'Excluding' : 'Không tính'} ${plan.excludedCategories.map(c => c.name).join(', ')}`,
    minAmount != null && `${plan.minExclusive ? (english ? 'Above' : 'Trên') : (english ? 'From' : 'Từ')} ${money(minAmount)}`,
    maxAmount != null && `${plan.maxExclusive ? (english ? 'Below' : 'Dưới') : (english ? 'Up to' : 'Đến')} ${money(maxAmount)}`
  ]);
  if (plan.percentage) {
    if (!category) return { facts: english ? 'Which category should I calculate the percentage for?' : 'Bạn muốn tính tỷ trọng cho danh mục nào?', empty: true };
    // Calculate both sides from one grouped query over the same filtered ledger.
    const groups = await prisma.transaction.groupBy({
      by: ['categoryId'],
      where: TransactionService.buildWhere(userId, { ...filters, categoryId: undefined }),
      _sum: { amount: true }
    });
    const sum = groups.reduce((total, row) => total + Number(row._sum.amount || 0), 0);
    const subtotal = Number(groups.find(row => row.categoryId === category.id)?._sum.amount || 0);
    const scope = type === 'INCOME' ? (english ? 'total income' : 'tổng thu nhập') : (english ? 'total spending' : 'tổng chi tiêu');
    if (!sum) return { facts: title + '\n\n' + (english ? `No ${scope} in this period to calculate a percentage.` : `Không có ${scope} trong phạm vi này để tính tỷ trọng.`), empty: true, transactionLink };
    return { facts: title + '\n\n' + `${markdown(category.name)}: **${formatPercent(subtotal * 100 / sum)}** (${money(subtotal)} / ${money(sum)} ${scope}).`, empty: true, transactionLink };
  }
  if (rank) return { ...await rankedTransactions(userId, plan, filters, title), transactionLink };

  const { transactions: rows, meta } = await TransactionService.listTransactions(userId, { ...filters, limit: list ? DETAIL_LIMIT : 1 });
  const { total, totalIncome, totalExpense } = meta;
  const summary = { resultCount: total, total: type === 'INCOME' ? totalIncome : type === 'EXPENSE' ? totalExpense : undefined,
    totalIncome, totalExpense };
  if (plan.averageDaily) {
    if (!period) return { facts: english ? 'Which date range should I average over?' : 'Bạn muốn tính trung bình mỗi ngày trong khoảng thời gian nào?', empty: true };
    let days = Math.round((Date.parse(period.endDate + 'T00:00:00Z') - Date.parse(period.startDate + 'T00:00:00Z')) / 86400000) + 1;
    if (plan.activeDaysOnly) {
      const dates = await prisma.transaction.findMany({ where: TransactionService.buildWhere(userId, filters), select: { date: true } });
      days = new Set(dates.map(({ date }) => [date.getFullYear(), date.getMonth(), date.getDate()].join('-'))).size;
    }
    if (!days) return { facts: title + '\n\n' + (english ? 'No spending days to average.' : 'Không có ngày phát sinh chi tiêu để tính trung bình.'), empty: true, summary, transactionLink };
    return { facts: title + '\n\n' + (english
      ? `Average daily spending: **${money(Math.round(totalExpense / days))}/day**, over ${days} ${plan.activeDaysOnly ? 'days with spending' : 'calendar days (including days with no spending)'}.`
      : `Trung bình chi **${money(Math.round(totalExpense / days))}/ngày**, ${plan.activeDaysOnly ? `tính trên ${days} ngày có chi tiêu` : `tính trên toàn bộ ${days} ngày lịch, bao gồm ngày không phát sinh chi tiêu`}.`), empty: true, summary, transactionLink };
  }
  if (!total) return { facts: title + '\n\n' + (english ? 'No transactions match these filters.' : 'Không có giao dịch khớp với bộ lọc này.'), empty: true, summary, transactionLink };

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
  return { facts: lines.join('\n'), details, groups, meta, summary, transactionLink };
}

async function rankedTransactions(userId, plan, filters, scope) {
  const { english } = plan;
  const rows = await prisma.transaction.findMany({
    where: TransactionService.buildWhere(userId, filters),
    orderBy: [{ amount: plan.view === 'smallest' ? 'asc' : 'desc' }, { date: 'desc' }, { id: 'asc' }],
    take: plan.rankLimit,
    skip: plan.rankOffset || 0,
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
  const order = (plan.view === 'smallest' ? (english ? 'smallest' : 'nhỏ nhất') : (english ? 'largest' : 'lớn nhất')) +
    (plan.rankOffset ? (english ? ` at position ${plan.rankOffset + 1}` : ` ở vị trí thứ ${plan.rankOffset + 1}`) : '');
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

async function explainSpendingIncrease(userId, plan, catalog) {
  const { english, periods } = plan;
  const labels = periods.map(period => periodLabel(period, english));
  const filters = periods.map(period => transactionFilters(plan, period));
  // Both periods use one database snapshot, even if a transaction is edited during the comparison.
  const rowsByPeriod = await prisma.$transaction(filters.map(filter => prisma.transaction.groupBy({
    by: ['categoryId'],
    where: TransactionService.buildWhere(userId, filter),
    _sum: { amount: true },
    _count: { _all: true }
  })), { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });

  const zero = new Prisma.Decimal(0);
  const format = value => money(BigInt(value.toFixed(0)));
  const totals = rowsByPeriod.map(rows => rows.reduce((sum, row) => sum.plus(row._sum.amount ?? zero), zero));
  const [targetTotal, baselineTotal] = totals;
  const net = targetTotal.minus(baselineTotal);
  const [targetMap, baselineMap] = rowsByPeriod.map(rows => new Map(rows.map(row => [row.categoryId, row._sum.amount])));
  const names = new Map(catalog.category.map(category => [category.id, category.name]));
  const categories = Array.from(new Set([...targetMap.keys(), ...baselineMap.keys()]), id => {
    const target = targetMap.get(id) ?? zero;
    const baseline = baselineMap.get(id) ?? zero;
    return { id, name: names.get(id) ?? (english ? 'Other' : 'Khác'), target, baseline, increase: target.minus(baseline) };
  });
  const increases = categories.filter(category => category.increase.gt(0))
    .sort((a, b) => b.increase.comparedTo(a.increase) || a.name.localeCompare(b.name, 'vi') || a.id.localeCompare(b.id));
  const reduction = categories.reduce((sum, { increase }) => increase.lt(0) ? sum.minus(increase) : sum, zero);

  const scope = plan.wallets?.map(wallet => wallet.name).join(', ') || plan.wallet?.name || (english ? 'All wallets' : 'Tất cả ví');
  const comparison = net.gt(0)
    ? (english ? `Total spending rose by **${format(net)}**.` : `Tổng chi tăng **${format(net)}**.`)
    : net.lt(0)
      ? (english ? `Total spending fell by **${format(net.abs())}**.` : `Tổng chi giảm **${format(net.abs())}**.`)
      : (english ? 'Total spending was unchanged.' : 'Tổng chi không đổi.');
  const lines = [
    heading([labels[0] + (english ? ' vs. ' : ' so với ') + labels[1], scope]),
    `${comparison} ${english ? 'Current period' : 'Kỳ đang xem'} **${format(targetTotal)}**, ${english ? 'baseline' : 'kỳ đối chiếu'} **${format(baselineTotal)}**.`
  ];
  if (!categories.length) {
    lines.push(english ? 'There are no matching recorded expenses in either period.' : 'Cả hai kỳ đều chưa có giao dịch chi khớp với bộ lọc.');
  } else if (!increases.length) {
    lines.push(english ? 'No category recorded higher spending.' : 'Không có danh mục nào tăng chi.');
  } else {
    if (!baselineMap.size) lines.push(english ? 'The baseline has no matching recorded expenses.' : 'Kỳ đối chiếu chưa có giao dịch chi khớp với bộ lọc.');
    const largest = increases[0].increase;
    const leaders = increases.filter(category => category.increase.eq(largest)).map(category => markdown(category.name));
    lines.push(
      english ? `Largest increase: **${leaders.join(', ')}** (+${format(largest)}).`
        : `Tăng nhiều nhất: **${leaders.join(', ')}** (+${format(largest)}).`,
      [
        english ? '**Categories with higher spending**' : '**Danh mục tăng chi**',
        ...increases.map(({ name, target, baseline, increase }) =>
          `- **${markdown(name)}** · +${format(increase)} (${format(baseline)} → ${format(target)})`)
      ].join('\n')
    );
    if (reduction.gt(0)) lines.push(english
      ? `Other categories spent **${format(reduction)}** less in total.`
      : `Các danh mục giảm chi đã bù lại **${format(reduction)}**.`);
  }

  return {
    facts: lines.join('\n\n'),
    transactionLinks: [
      ...filters.map((filter, index) => ledgerLink(labels[index], filter)),
      ...increases.map(({ id, name }) => ledgerLink(name, { ...filters[0], categoryId: id }))
    ],
    summaries: rowsByPeriod.map((rows, index) => ({
      resultCount: rows.reduce((count, row) => count + row._count._all, 0),
      total: totals[index].toNumber(),
      totalIncome: 0,
      totalExpense: totals[index].toNumber()
    }))
  };
}

async function budgets(userId, period, category, english, dailyNow) {
  const year = Number(period.startDate.slice(0, 4));
  const month = Number(period.startDate.slice(5, 7));
  const title = heading([english ? `Budget for ${periodLabel(period, true)}` : `Ngân sách tháng ${month}/${year}`, category?.name]);
  const result = await BudgetService.listBudgetsWithStatus(userId, { year, month });
  const selected = result.budgets.filter(b => !category || category.id === b.categoryId);
  if (!selected.length) return { facts: title + '\n\n' + (english ? 'You have no budget set for this period.' : 'Chưa đặt ngân sách cho phạm vi này.'), empty: true };
  const { limit, spent } = summarizeBudgets(selected);
  if (dailyNow) {
    const today = [dailyNow.getFullYear(), String(dailyNow.getMonth() + 1).padStart(2, '0'), String(dailyNow.getDate()).padStart(2, '0')].join('-');
    if (today < period.startDate || today > period.endDate) return { facts: title + '\n\n' + (english ? 'Choose the current month for a remaining daily allowance.' : 'Bạn chọn tháng hiện tại để tính mức chi mỗi ngày còn lại nhé.'), empty: true };
    const days = Math.round((Date.parse(period.endDate) - Date.parse(today)) / 86400000) + 1;
    return { facts: title + '\n\n' + (english
      ? `Remaining: ${money(Math.max(0, limit - spent))}. Up to ${money(Math.floor(Math.max(0, limit - spent) / days))}/day for ${days} days, including today.`
      : `Còn lại ${money(Math.max(0, limit - spent))}. Mỗi ngày nên chi tối đa **${money(Math.floor(Math.max(0, limit - spent) / days))}/ngày**, chia đều cho ${days} ngày còn lại, tính cả hôm nay. Chưa tính khoản chi chưa được ghi nhận.`), empty: true };
  }
  const lines = [title, `- ${english ? 'Budget limit' : 'Tổng hạn mức ngân sách'}: ${money(limit)}`, `- ${english ? 'Spent' : 'Đã chi'}: ${money(spent)}`,
    spent > limit ? `- ${english ? 'Over budget by' : 'Đã vượt'}: ${money(spent - limit)}` : `- ${english ? 'Remaining' : 'Còn lại'}: ${money(limit - spent)}`];
  const transactionLinks = [];
  for (const item of selected.sort((a, b) => b.percentage - a.percentage)) {
    const statusLabels = english
      ? { EXCEEDED: 'over budget', WARNING: 'near the limit', HEALTHY: 'within the limit' }
      : { EXCEEDED: 'vượt hạn mức', WARNING: 'sắp hết', HEALTHY: 'trong hạn mức' };
    const status = statusLabels[item.status];
    const label = item.category ? markdown(item.category.name) : (english ? 'Full month' : 'Toàn tháng');
    const atRisk = item.status !== 'HEALTHY';
    const remaining = atRisk ? ` · ${english ? 'Remaining' : 'Còn lại'} ${money(item.remaining)}` : '';
    lines.push(`- ${label}: ${money(item.spent)} / ${money(item.limit)} (${formatPercent(item.percentage)}) · ${status}${remaining}`);
    if (atRisk) transactionLinks.push(ledgerLink(item.category?.name ?? (english ? 'Full month' : 'Toàn tháng'),
      { ...period, type: 'EXPENSE', categoryId: item.categoryId }));
  }
  return { facts: lines.join('\n'), transactionLinks };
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
  const selectedWallets = plan.wallets || (plan.wallet ? [plan.wallet] : catalog.wallet);
  const selectedGoals = plan.goal ? [plan.goal] : catalog.goal;
  switch (plan.topic) {
    case 'affordability': {
      const balance = selectedWallets.reduce((sum, wallet) => sum + Number(wallet.balance), 0);
      const reserve = plan.reserve || 0;
      const enough = balance - reserve >= plan.price;
      return [{ facts: english
        ? `Your current recorded balance is ${money(balance)}.${reserve ? ` Setting aside ${money(reserve)} leaves ${money(balance - reserve)} available.` : ''} ${enough ? 'The available balance covers' : 'The available balance does not cover'} a purchase of ${money(plan.price)}. This comparison excludes future bills and any other money you need to set aside.`
        : `Số dư hiện tại trên Pocketly là ${money(balance)}.${reserve ? ` Giữ lại ${money(reserve)}, còn dùng được ${money(balance - reserve)}.` : ''} ${enough ? 'Bạn đủ tiền theo số dư ghi nhận' : 'Bạn không đủ tiền theo số dư ghi nhận'} để mua món giá ${money(plan.price)}. Phép so sánh này chưa tính các hóa đơn sắp tới hoặc tiền cần dành cho nhu cầu khác.`, empty: true }];
    }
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
      if (plan.wallet || plan.wallets || periods.some(p => !isMonth(p))) {
        return [{ facts: english ? 'Pocketly budgets cover all wallets for a month. Which month would you like to see?'
          : 'Ngân sách được đặt theo tháng cho tất cả ví. Bạn muốn xem tháng nào?', empty: true }];
      }
      return Promise.all(periods.map(period => budgets(userId, period, plan.category, english, plan.budgetDaily ? now : undefined)));
    case 'overview':
    case 'transactions': {
      if (plan.explainSpendingChange) return [await explainSpendingIncrease(userId, plan, catalog)];
      const results = await Promise.all(periods.map(p => transactions(userId, plan, p, catalog)));
      if (plan.combinePeriods && periods.every(Boolean)) {
        const scopes = periods.map(period => TransactionService.buildWhere(userId, { ...period, type: plan.type,
          walletId: plan.wallet?.id, walletIds: plan.wallets?.map(w => w.id), categoryId: plan.category?.id,
          excludeCategoryIds: plan.excludedCategories?.map(c => c.id), search: plan.search,
          minAmount: plan.minAmount, maxAmount: plan.maxAmount, minExclusive: plan.minExclusive, maxExclusive: plan.maxExclusive }));
        const sums = await prisma.transaction.groupBy({ by: ['type'], where: { userId, OR: scopes }, _sum: { amount: true } });
        results.unshift({ facts: (english ? '**Combined totals (overlapping dates counted once)**' : '**Tổng cộng các kỳ (không đếm trùng ngày giao nhau)**') + '\n' + sums.map(row =>
          `- ${row.type === 'INCOME' ? (english ? 'Income' : 'Tổng thu') : (english ? 'Spending' : 'Tổng chi')}: ${money(row._sum.amount)}`).join('\n') });
      } else if (results.length === 2) {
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
    prisma.category.findMany({ where: { OR: [{ userId }, { userId: null }] }, select: { id: true, name: true, type: true, userId: true } }),
    SavingGoalService.listGoals(userId)
  ]);
  const catalog = { wallet, category, goal: goals.map(g => ({ ...g, name: g.title })) };
  const draft = transactionDraft(content, catalog, now) ?? suggestDraftFromKeywords(content, catalog, now);
  if (draft) return draft;
  const simulation = savingSimulation(content, history, catalog.goal, now);
  if (simulation) return { ...simulation, suggestionContext: { topic: 'goals', view: 'simulation' } };
  const request = normalizeText(content);
  if (/\b(tong ket|tom tat|ban tin|bao cao thu chi)\b.*\btuan\b/.test(request) &&
      !/\b(so voi|so sanh|theo vi|vi |tuan \d|tuan sau)\b/.test(request)) {
    const specified = explicitWeek(request);
    if (specified === null) return { facts: 'Bạn nhập ngày bắt đầu và kết thúc của một tuần 7 ngày nhé.' };
    const period = specified ?? weekRange(now, /\btuan truoc\b/.test(request) ? -1 : 0);
    const recap = await weeklyRecap(userId, period);
    const details = recap.highlights.map(({ name, amount }) => `- ${markdown(name)} · ${amount}`);
    return {
      facts: [heading([recap.title]), recap.totalLine, recap.count ? details.join('\n') : 'Kỳ này chưa có giao dịch ghi nhận.'].filter(Boolean).join('\n\n'),
      transactionLinks: recap.transactionLinks,
      suggestionContext: { topic: 'transactions', view: 'weekly', timeRange: [period], resultCount: recap.count }
    };
  }
  const plan = await resolveQuery(content, history, catalog, now, predict);
  if (plan.facts) return plan;
  if (plan.topic === 'advice') return null;

  const sections = await execute(userId, plan, catalog, now);
  const facts = sections.map(s => s.facts).join('\n\n');
  const details = sections.flatMap(s => s.details ? [s.details] : []).join('\n\n');
  const transactionLinks = sections.flatMap(section => section.transactionLinks ?? (section.transactionLink ? [section.transactionLink] : []));
  const summaries = sections.flatMap(section => section.summaries ?? (section.summary ? [section.summary] : []));
  const { topic, view, type, minAmount, maxAmount } = plan;
  const suggestionContext = {
    topic, view, type, search: plan.search && plain(plan.search), minAmount, maxAmount,
    timeRange: plan.periods.slice(0, 3),
    wallet: (plan.wallets ?? (plan.wallet ? [plan.wallet] : [])).slice(0, 3).map(w => plain(w.name)),
    category: plan.category && plain(plan.category.name),
    excludedCategories: plan.excludedCategories?.slice(0, 3).map(c => plain(c.name)),
    ...(summaries.length === 1 ? summaries[0] : { summaries: summaries.slice(0, 3) })
  };
  if (plan.explainSpendingChange || plan.view === 'largest' || plan.view === 'smallest' || sections.every(s => s.empty)) {
    return { facts, suggestionContext, transactionLinks };
  }

  // Only computed facts go to the model. The backend owns the figures and the list.
  const evidence = sections.map(({ facts, groups, details }) => ({ facts, groups, details }));
  const instruction = `${replyGuidelines}
Pocketly đã hiển thị số liệu và chi tiết. Chỉ thêm một hoặc hai câu nếu chúng trực tiếp giúp trả lời câu hỏi. Nếu số liệu đã đủ cho câu tra cứu, chỉ trả về NO_COMMENT. Không lặp số liệu, không viết chữ số và không tự tính. Không suy rộng từ danh sách mẫu hay gán nguyên nhân cho người dùng. Phân biệt thu chi trong kỳ, số dư, ngân sách và tiến độ mục tiêu.
Dữ liệu tra cứu của lượt này:
${JSON.stringify(evidence)}`;
  return { facts, details, instruction, suggestionContext, transactionLinks, hasTransactions: sections.some(s => s.meta?.total) };
}

export function renderFinancialReply(result, insight = '') {
  const denial = /(?:khong|chua|chang).{0,45}(?:giao dich|du lieu|khoan chi|khoan thu|phat sinh)|(?:giao dich|du lieu).{0,20}(?:trong rong|khong co|chua co)|\bno (?:matching )?(?:transactions|data)\b/;
  const invalid = /\d/.test(insight) || (result.hasTransactions && denial.test(normalizeText(insight)));
  const trimmed = insight.trim();
  // Free-form prose cannot be verified by checking for digits. Only allow
  // neutral, conditional navigation tips; computed statements stay in facts.
  const safeTips = new Set([
    'Bạn có thể xem lại từng giao dịch trong trang Giao dịch nếu cần.',
    'You can review individual entries on the Transactions page if needed.'
  ]);
  const comment = !invalid && safeTips.has(trimmed) ? trimmed : '';
  return {
    assistantReply: [result.facts, comment, result.details].filter(Boolean).join('\n\n'),
    usedInsight: Boolean(comment)
  };
}
