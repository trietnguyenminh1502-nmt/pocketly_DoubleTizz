import { normalizeText } from './chatContext.service.js';
import { readMoney } from './chatLocalFilters.js';
import { dateStringSchema } from '../validators/date.validator.js';
import { formatDate, formatDateInput, formatVND } from '../../../shared/formatters.js';
import { MAX_VND_AMOUNT, TRANSACTION_NOTE_LIMIT } from '../../../shared/validationLimits.js';

const moneyPattern = /(?<![\p{L}\p{N}/])(?:[-−]\s*|âm\s+)?\d+(?:[.,]\d+)*\s*(?:triệu|trieu|nghìn|ngàn|nghin|ngan|đồng|dong|vnd|tr|k|m|[₫đ])(?![\p{L}\p{N}])/giu;
const draftCommand = /^(?:hay |minh muon |toi muon )?(?:soan|them|tao|nhap|ghi) (?:giup (?:minh |toi )?|lai )?(?:giao dich|khoan chi|khoan thu)\b/;
const recurring = /(?:\b(moi thang|hang thang|mot thang)|\/\s*thang)\b/;
const timeToGoal = /\b(bao gio|khi nao|bao lau|may thang|bao nhieu thang|mo phong|du kien)\b/;
const food = /\b(an pho|an com|an sang|an trua|an toi|ca phe|tra sua|an uong|bun|banh mi|pho|com trua)\b/;
const draftDay = /\b(?:hom nay|hom qua|sang nay|trua nay|chieu nay|toi nay|sang qua|trua qua|chieu qua|toi qua)\b/;
const draftActivity = /\b(an|uong|mua|tra|thanh toan|do xang|nhan luong|nhan tien|duoc chuyen|chi|tieu)\b/;
const lookupWords = /\b(lam the nao|the nao|lam sao|cach |huong dan|bao nhieu|xem|tim|so sanh|giao dich nao|vi sao|tai sao|neu|du doan|du dinh|dang dinh|se mua|muon mua)\b/;

function amountsIn(text) {
  return Array.from(text.matchAll(moneyPattern), match => {
    const raw = normalizeText(match[0]);
    const negative = /^(?:[-−]|am\s)/.test(raw);
    const value = negative ? null : readMoney(raw.replace(/(\d)\s*[₫d]$/, '$1 dong'));
    return { index: match.index, value };
  });
}

function namedItems(text, items, labels) {
  const whole = ' ' + text.replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
  const hits = items.flatMap(item => labels(item).map(label => normalizeText(label).replace(/[^\p{L}\p{N}]+/gu, ' ').trim())
    .filter(label => label && whole.includes(` ${label} `)).map(label => ({ item, label })));
  return [...new Map(hits.filter(({ label }) => !hits.some(other =>
    other.label !== label && (` ${other.label} `).includes(` ${label} `)
  )).map(({ item }) => [item.id, item])).values()];
}

export function transactionDraft(content, catalog, now) {
  const original = content.trim().normalize('NFC').replace(/\s+/g, ' ');
  const text = normalizeText(original);
  const command = text.match(draftCommand);
  const paid = /\b(tra tien|da (?:tra|chi|mua)|thanh toan|(?:tra|bang) tien mat|nhan luong)\b/.test(text);
  const filter = /\b(tong (?:chi|thu)|thu chi|toi da|it nhat|theo danh muc)\b|\b(tren|duoi|tu|hon)\s+\d/.test(text);
  if (/\b(chuyen tien|chuyen khoan sang|xoa|chinh sua|cap nhat|tu dong|tien te)\b/.test(text) ||
      lookupWords.test(text) || (!command && (filter || text.includes('?') || !(draftDay.test(text) || paid) || !draftActivity.test(text)))) return null;

  const matches = amountsIn(original);
  if (matches.length !== 1) {
    if (!command && !matches.length) return null;
    return { facts: 'Bạn ghi một số tiền VND cho giao dịch nhé, ví dụ 55k hoặc 55.000 đ.' };
  }
  const [{ index, value: amount }] = matches;
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_VND_AMOUNT) {
    return { facts: 'Số tiền phải là số nguyên từ 1 đến 9.999.999.999.999 ₫.' };
  }
  const dateMatches = [...text.matchAll(/(?<!\d)(?:(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\/(\d{1,2})\/(\d{4}))(?![\d/])/g)];
  const dateTime = new Date(now);
  if (/\b(hom|sang|trua|chieu|toi) qua\b/.test(text)) dateTime.setDate(dateTime.getDate() - 1);
  let date = formatDateInput(dateTime);
  if (dateMatches.length === 1) {
    const [, year, month, day, vnDay, vnMonth, vnYear] = dateMatches[0];
    date = year ? `${year}-${month}-${day}` : `${vnYear}-${vnMonth.padStart(2, '0')}-${vnDay.padStart(2, '0')}`;
  }
  if (dateMatches.length > 1 || (/\bngay \d/.test(text) && !dateMatches.length) || !dateStringSchema.safeParse(date).success) {
    return { facts: 'Bạn nhập một ngày giao dịch hợp lệ theo dạng ngày/tháng/năm nhé.' };
  }

  const type = /\b(khoan thu|giao dich thu|thu nhap|nhan luong|nhan tien|duoc chuyen|tien luong)\b/.test(text) ? 'INCOME' : 'EXPENSE';
  const wallets = namedItems(text, catalog.wallet, item => [item.name, normalizeText(item.name).replace(/^(vi dien tu|tai khoan|vi) /, '')]);
  const options = catalog.category.filter(item => item.type === type);
  const categories = namedItems(text, options, item => [item.name]);
  const inferredCategory = type === 'EXPENSE' && !/\bdanh muc\b/.test(text) && food.test(text)
    ? options.filter(item => /^(an uong|thuc pham|food)$/.test(normalizeText(item.name))) : [];
  const choices = categories.length ? categories : inferredCategory;
  const ownChoices = choices.filter(item => item.userId);
  const wallet = wallets.length === 1 ? wallets[0] : null;
  const category = choices.length === 1 ? choices[0] : ownChoices.length === 1 ? ownChoices[0] : null;
  const note = original.slice(command?.[0].length ?? 0, index).replace(/^[\s:,.–-]+/, '').trim() ||
    (type === 'INCOME' ? 'Thu nhập' : 'Chi tiêu');
  const fields = [type === 'INCOME' ? 'Thu nhập' : 'Chi tiêu', formatVND(amount), formatDate(date + 'T00:00:00'), wallet?.name, category?.name];
  return {
    facts: `Mình đã soạn bản nháp.\n\n${fields.filter(Boolean).join(' · ')}\n\nBạn mở form để kiểm tra, bổ sung thông tin còn thiếu và xác nhận lưu.`,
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
