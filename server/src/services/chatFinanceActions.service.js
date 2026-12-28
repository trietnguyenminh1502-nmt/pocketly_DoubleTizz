import { normalizeText } from './chatContext.service.js';
import { readMoney } from './chatLocalFilters.js';
import { dateStringSchema } from '../validators/date.validator.js';
import { formatDate, formatDateInput, formatVND } from '../../../shared/formatters.js';
import { MAX_VND_AMOUNT, TRANSACTION_NOTE_LIMIT } from '../../../shared/validationLimits.js';

const moneyPattern = /(?<![\p{L}\p{N}/])(?:[-−]\s*|âm\s+)?\d+(?:[.,]\d+)*\s*(?:triệu|trieu|nghìn|ngàn|nghin|ngan|đồng|dong|vnd|tr|k|m|[₫đ])(?![\p{L}\p{N}])/giu;
const draftCommand = /^(?:hay |minh muon |toi muon )?(?:soan|them|tao|nhap|ghi) (?:giup (?:minh |toi )?|lai )?(?:giao dich|khoan chi|khoan thu)\b/;
const recurring = /(?:\b(moi thang|hang thang|mot thang)|\/\s*thang)\b/;
const timeToGoal = /\b(bao gio|khi nao|bao lau|may thang|bao nhieu thang|mo phong|du kien)\b/;
const explicitDay = /(?<!\d)(?:(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\/(\d{1,2})\/(\d{4}))(?![\d/])/g;
const recent = /\b(vua|moi|hom nay|hom qua|hom kia|sang nay|trua nay|chieu nay|toi nay|sang qua|trua qua|chieu qua|toi qua|luc nay|nay gio)\b/;
const activity = /\b(an|uong|mua|tra|thanh toan|do xang|nhan luong|nhan tien|duoc chuyen|chi|tieu|gui xe|dat mon|dat do an)\b/;
const draftRequest = /\b(?:ghi|them|soan) (?:giup (?:minh|toi)|lai cho (?:minh|toi)|vao so)\b/;
const ride = /\b(?:bat|goi|dat|di) (?:xe |chuyen )?(?:grab|gojek|taxi|xe be|be bike|be car)\b/;
const completed = /\b(het|ton|mat|bay|tra tien|da (?:tra|chi|mua|nhan|thanh toan)|thanh toan|(?:tra|bang) tien mat|nhan luong)\b/;
const lookupWords = /\b(lam the nao|the nao|lam sao|cach (?:them|ghi|tao|xem)|huong dan|bao nhieu|xem|tim|liet ke|so sanh|giao dich nao|vi sao|tai sao|neu|du doan|du dinh|dang dinh|se|sap|muon mua|chua (?:tra|mua|thanh toan|nhan)|khong (?:mat|het|tra))\b/;
const foreignCurrency = /\b(?:usd|eur|gbp|jpy|cny|baht|won|dollar)\b|[$€£¥]/i;
const invalidAmount = 'Số tiền phải là số nguyên từ 1 đến 9.999.999.999.999 ₫.';
const singleAmount = 'Bạn ghi một số tiền VND cho giao dịch nhé, ví dụ 55k hoặc 55.000 đ.';
const categoryHints = [
  {
    words: /\b(grab\s?food|shopee\s?food|be\s?food|dat mon|dat do an|an pho|an com|an sang|an trua|an toi|ca phe|tra sua|an uong|bun|banh mi|pho|com trua)\b/,
    names: /^(an uong|thuc pham|food)$/
  },
  {
    words: /\b(grab(?!\s*food)|gojek(?!\s*food)|xe be|be bike|be car|taxi|xe buyt|bus|dat xe|bat xe|goi xe|gui xe|do xang|tien xang)\b/,
    names: /^(di chuyen|di lai|giao thong|van tai|transport|transportation)$/
  },
  {
    words: /\b(quan ao|ao khoac|giay dep|my pham|shopee(?!\s*food)|lazada)\b/,
    names: /^(mua sam ca nhan|mua sam|shopping)$/
  },
  {
    words: /\b(giao trinh|in tai lieu|sach hoc|hoc phi)\b/,
    names: /^(hoc tap(?: giao trinh)?|giao duc|education)$/
  }
];

function amountsIn(text) {
  return Array.from(text.matchAll(moneyPattern), match => {
    const raw = normalizeText(match[0]);
    const negative = /^(?:[-−]|am\s)/.test(raw);
    const value = negative ? null : readMoney(raw.replace(/(\d)\s*[₫d]$/, '$1 dong'));
    return { index: match.index, end: match.index + match[0].length, value };
  });
}

function walletLabels(item) {
  return [item.name, normalizeText(item.name).replace(/^(vi dien tu|tai khoan|vi) /, '')];
}

function validDraftAmount(amount) {
  return Number.isSafeInteger(amount) && amount > 0 && amount <= MAX_VND_AMOUNT;
}

function namedItems(text, items, labels) {
  const whole = ' ' + text.replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
  const hits = items.flatMap(item => labels(item).map(label => normalizeText(label).replace(/[^\p{L}\p{N}]+/gu, ' ').trim())
    .filter(label => label && whole.includes(` ${label} `)).map(label => ({ item, label })));
  return [...new Map(hits.filter(({ label }) => !hits.some(other =>
    other.label !== label && (` ${other.label} `).includes(` ${label} `)
  )).map(({ item }) => [item.id, item])).values()];
}

function draftAmounts(original) {
  const amounts = amountsIn(original);
  if (amounts.length) return amounts;
  // A bare number is treated as VND only after an explicit cost or amount marker.
  const bare = /\b(?:số tiền|so tien|hết|het|tốn|ton|mất|mat|giá|gia|trả|tra)\s*[:=]?\s*((?:[-−]\s*|âm\s+)?\d+(?:[.,]\d+)*)(?![\p{L}\p{N}/]|[.,]\d)(?=\s*(?:$|[,;!?.]|(?:bằng|bang|qua|hôm|hom)\b))/giu;
  return Array.from(original.matchAll(bare), match => {
    const [token, raw] = match;
    const start = match.index + token.lastIndexOf(raw);
    const value = /^(?:[-−]|am\s)/.test(normalizeText(raw)) ? null : readMoney(raw);
    return { index: start, end: match.index + token.length, value };
  });
}

// Only a list of amounts and recognized fields qualifies. Any remaining
// wording belongs to the normal query flow, where it can be a filter or question.
export function suggestDraftFromKeywords(content, catalog, now) {
  const original = content.trim().normalize('NFC');
  if (foreignCurrency.test(original)) return null;
  const prices = amountsIn(original);
  if (!prices.length) {
    const numbers = /(?<![\p{L}\p{N}/])(?:[-−]\s*|âm\s+)?\d+(?:[.,]\d+)*(?![\p{L}\p{N}/]|[.,]\d)/giu;
    for (const match of original.matchAll(numbers)) {
      prices.push({
        index: match.index, end: match.index + match[0].length,
        value: /^(?:[-−]|am\s)/.test(normalizeText(match[0])) ? null : readMoney(match[0])
      });
    }
  }
  if (!prices.length) return null;
  const withoutPrices = prices.reduceRight((text, { index, end }) => text.slice(0, index) + ' ' + text.slice(end), original);
  const fields = normalizeText(withoutPrices).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const wallets = namedItems(fields, catalog.wallet, walletLabels);
  const categories = namedItems(fields, catalog.category, item => [item.name]);
  const income = /\b(khoan thu|thu nhap|thu)\b/.test(fields);
  const expense = /\b(khoan chi|chi tieu|chi)\b/.test(fields);
  const labels = [
    ...wallets.flatMap(walletLabels), ...categories.map(item => item.name),
    'ví', 'danh mục', 'số tiền', 'thanh toán bằng', 'bằng', 'vào', 'qua', 'khoản chi', 'chi tiêu', 'chi', 'khoản thu', 'thu nhập', 'thu', 'và'
  ].map(label => normalizeText(label).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()).filter(Boolean);
  const residue = [...new Set(labels)].sort((a, b) => b.length - a.length)
    .reduce((text, label) => text.replace(new RegExp(`(?<!\\S)${label}(?!\\S)`, 'g'), ' '), fields).trim();
  if (residue || (fields && !wallets.length && !categories.length && !income && !expense)) return null;
  if (prices.length !== 1) return { facts: singleAmount };
  const [{ value: amount }] = prices;
  if (!validDraftAmount(amount)) return { facts: invalidAmount };
  if (!fields) {
    return { facts: `Với ${formatVND(amount)}, bạn muốn ghi khoản chi, ghi khoản thu hay tìm giao dịch theo số tiền?` };
  }
  if (income && expense) return { facts: 'Bạn muốn ghi khoản thu hay khoản chi?' };
  const type = income ? 'INCOME' : expense ? 'EXPENSE' : categories[0]?.type;
  const matchingCategories = categories.filter(category => category.type === type);
  const compatible = matchingCategories.length === categories.length;
  const preferred = matchingCategories.filter(category => category.userId);
  const sameName = new Set(matchingCategories.map(category => normalizeText(category.name))).size === 1;
  const category = matchingCategories.length === 1 ? matchingCategories[0] : sameName && preferred.length === 1 ? preferred[0] : null;
  if (!compatible) return { facts: 'Bạn xác nhận giúp mình loại giao dịch và danh mục cùng loại nhé.' };
  if (wallets.length > 1) return { facts: 'Bạn muốn dùng ví nào cho giao dịch này?' };
  if (matchingCategories.length && !category) return { facts: 'Bạn muốn dùng một danh mục nào cho giao dịch này?' };
  const [wallet] = wallets;
  if (!wallet || !category) {
    const missing = [!wallet && 'tên ví', !category && 'danh mục'].filter(Boolean).join(' và ');
    return { facts: `Mình nhận ra số tiền ${formatVND(amount)}. Nếu muốn tạo giao dịch, bạn cho mình thêm ${missing} nhé.` };
  }

  const date = formatDateInput(now);
  const kind = type === 'INCOME' ? 'thu nhập' : 'chi tiêu';
  const payment = type === 'INCOME' ? `vào ví ${wallet.name}` : `thanh toán bằng ví ${wallet.name}`;
  const description = `giao dịch ${kind} ${formatVND(amount)}, ${payment}, danh mục ${category.name}`;
  const prompt = `Thêm giao dịch ${kind} ${amount} VND ${payment}, danh mục ${category.name}, ngày ${formatDate(date + 'T00:00:00')}.`;
  return {
    facts: `Có phải bạn muốn tạo ${description} không?\n\nMình sẽ điền ngày hôm nay. Bạn có thể đổi ngày và các thông tin khác trong bản nháp.`,
    transactionDraft: { type, amount, date, note: '', walletId: wallet.id, categoryId: category.id, confirmationPrompt: prompt }
  };
}

export function transactionDraft(content, catalog, now) {
  const original = content.trim().normalize('NFC').replace(/\s+/g, ' ');
  const text = normalizeText(original);
  const command = text.match(draftCommand);
  const requested = Boolean(command) || draftRequest.test(text);
  const hints = categoryHints.filter(hint => hint.words.test(text));
  const dateMatches = [...text.matchAll(explicitDay)];
  const isActivity = activity.test(text) || hints.length > 0;
  const terse = hints.length === 1 && /^(?:tien )?(grab\s?food|shopee\s?food|grab|gojek|taxi|tien xang|ca phe|tra sua|com trua|pho|banh mi)\s*[:–-]?\s*\d/.test(text);
  const pastOrPaid = recent.test(text) || completed.test(text) || dateMatches.length > 0 || ride.test(text);
  const filter = /\b(tong (?:chi|thu)|thu chi|toi da|it nhat|theo danh muc|tong cong)\b|\b(tren|duoi|tu|hon)\s+\d/.test(text);
  const unrelated = /\b(chuyen tien|chuyen khoan sang|xoa|chinh sua|cap nhat|tu dong|tien te|co phieu|bao gia)\b/;
  const asksAboutPrice = /\bgia\s+(?:xe|grab|taxi)\b|\bco\s+(?:dat|re|on)\s+khong\b/.test(text);
  if (unrelated.test(text) || lookupWords.test(text) ||
      (!requested && (filter || text.includes('?') || asksAboutPrice || !isActivity || (!pastOrPaid && !terse)))) return null;

  if (foreignCurrency.test(original)) {
    return { facts: 'Bạn ghi lại số tiền bằng VND để mình soạn bản nháp nhé.' };
  }
  const matches = draftAmounts(original);
  if (matches.length !== 1) {
    if (!requested && !completed.test(text) && !matches.length) return null;
    return { facts: singleAmount };
  }
  const [{ index, end, value: amount }] = matches;
  if (!validDraftAmount(amount)) return { facts: invalidAmount };
  const dateTime = new Date(now);
  if (/\b(hom|sang|trua|chieu|toi) qua\b/.test(text)) dateTime.setDate(dateTime.getDate() - 1);
  if (/\bhom kia\b/.test(text)) dateTime.setDate(dateTime.getDate() - 2);
  let date = formatDateInput(dateTime);
  if (dateMatches.length === 1) {
    const [, year, month, day, vnDay, vnMonth, vnYear] = dateMatches[0];
    date = year ? `${year}-${month}-${day}` : `${vnYear}-${vnMonth.padStart(2, '0')}-${vnDay.padStart(2, '0')}`;
  }
  const unclearDay = /\b(?:ngay \d|tuan truoc|thang truoc|may hom truoc|cuoi tuan truoc|ngay mai|tuan sau)\b/.test(text);
  if (dateMatches.length > 1 || (unclearDay && !dateMatches.length) || !dateStringSchema.safeParse(date).success) {
    return { facts: 'Bạn nhập một ngày giao dịch hợp lệ theo dạng ngày/tháng/năm nhé.' };
  }

  const type = /\b(khoan thu|giao dich thu|thu nhap|nhan luong|nhan tien|duoc chuyen|tien luong)\b/.test(text) ? 'INCOME' : 'EXPENSE';
  const wallets = namedItems(text, catalog.wallet, walletLabels);
  const options = catalog.category.filter(item => item.type === type);
  const categories = namedItems(text, options, item => [item.name]);
  const inferredCategory = type === 'EXPENSE' && !/\bdanh muc\b/.test(text) && hints.length === 1
    ? options.filter(item => hints[0].names.test(normalizeText(item.name).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()))
    : [];
  const choices = categories.length ? categories : inferredCategory;
  const ownChoices = choices.filter(item => item.userId);
  const wallet = wallets.length === 1 ? wallets[0] : null;
  const category = choices.length === 1 ? choices[0] : ownChoices.length === 1 ? ownChoices[0] : null;
  const note = original.slice(command?.[0].length ?? 0, index).replace(/^[\s:,.–-]+/, '').trim()
    .replace(/\s+(?:hết|het|tốn|ton|mất|mat|giá|gia|số tiền|so tien)$/iu, '').trim() ||
    original.slice(end).replace(/^[\s:,.–-]+/, '').split(/\s*[,;]|\s+(?:trả tiền|bằng ví|qua ví)\b/iu)[0].trim() ||
    (type === 'INCOME' ? 'Thu nhập' : 'Chi tiêu');
  const fields = [type === 'INCOME' ? 'Thu nhập' : 'Chi tiêu', formatVND(amount), formatDate(date + 'T00:00:00'), wallet?.name, category?.name];
  const missing = [!wallet && 'ví', !category && 'danh mục'].filter(Boolean);
  return {
    facts: `Mình đã soạn bản nháp.\n\n${fields.filter(Boolean).join(' · ')}\n\n${missing.length
      ? `Bạn mở form để chọn ${missing.join(' và ')} rồi xác nhận lưu.`
      : 'Bạn mở form để kiểm tra và xác nhận lưu.'}`,
    transactionDraft: { type, amount, date, note: note.slice(0, TRANSACTION_NOTE_LIMIT), walletId: wallet?.id ?? null, categoryId: category?.id ?? null }
  };
}

function isSimulation(text) {
  return recurring.test(text) && timeToGoal.test(text) &&
    /\b(de danh|danh them|danh|gop|tich luy|tiet kiem|du tien|muc tieu|bao gio du|mo phong)\b/.test(text);
}

function simulationGoals(text, goals) {
  const exact = namedItems(text, goals, goal => [goal.title]);
  if (exact.length) return exact;
  const subject = text.match(/\b(?:muc tieu|du tien mua|mua|cho) (.+?)(?=\s+(?:neu|thi|moi thang|hang thang|bao gio|bao lau|khi nao)\b|[?.!,]|$)/)?.[1];
  if (!subject) return goals.length === 1 ? goals : [];
  const words = subject.split(' ').filter(word => word.length >= 2 && !['mua', 'cho', 'moi', 'cua', 'minh'].includes(word));
  return words.length ? goals.filter(goal => {
    const title = ' ' + normalizeText(goal.title).replace(/[^\p{L}\p{N} ]+/gu, ' ') + ' ';
    return words.every(word => title.includes(` ${word} `));
  }) : [];
}

export function savingSimulation(content, history, goals, now) {
  const text = normalizeText(content);
  const previous = history.slice().reverse().map(normalizeText).find(isSimulation);
  const revised = previous && recurring.test(text) && /^(?:(?:con|neu|vay|minh|toi) )*gop\b/.test(text) && /\bthi sao\b/.test(text);
  if (!isSimulation(text) && !revised) return null;
  if (!goals.length) return { facts: 'Bạn chưa có mục tiêu tiết kiệm. Hãy tạo một mục tiêu để mình tính thử thời gian hoàn thành.' };
  const rates = [...new Set(amountsIn(content).map(({ value }) => value))];
  if (!rates.length || rates.length > 5 || rates.some(rate => !Number.isSafeInteger(rate) || rate <= 0 || rate > MAX_VND_AMOUNT)) {
    return { facts: 'Bạn nhập từ một đến năm mức góp VND nguyên dương mỗi tháng nhé, ví dụ 500k hoặc 750k.' };
  }
  const matches = simulationGoals(revised ? previous : text, goals);
  if (matches.length !== 1) return { facts: 'Bạn muốn mô phỏng mục tiêu tiết kiệm nào? Hãy nhập tên mục tiêu trong Pocketly.' };
  const [goal] = matches;
  if (!goal.remainingAmount) return { facts: `Mục tiêu “${goal.title}” đã đủ ${formatVND(goal.targetAmount)} theo số tiền tích lũy hiện tại.` };
  const projections = rates.map(rate => {
    const months = Math.ceil(goal.remainingAmount / rate);
    const result = new Date(now.getFullYear(), now.getMonth() + months, 1);
    if (Number.isNaN(result.getTime()) || result.getFullYear() > 9999) {
      return `- ${formatVND(rate)}/tháng · cần **${months.toLocaleString('vi-VN')} tháng**.`;
    }
    const monthEnd = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
    result.setDate(Math.min(now.getDate(), monthEnd));
    return `- ${formatVND(rate)}/tháng · cần **${months} tháng**, dự kiến đủ vào ${formatDate(result)}.`;
  });
  return {
    facts: [
      `Mục tiêu “${goal.title}” còn thiếu **${formatVND(goal.remainingAmount)}**.`,
      projections.join('\n'),
      'Mỗi mức được tính riêng, với khoản góp đầu tiên sau một tháng. Kết quả giả định góp đều, không tính lãi hay phí.'
    ].join('\n\n')
  };
}
