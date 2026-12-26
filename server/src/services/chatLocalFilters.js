import { normalizeText } from './chatContext.service.js';

export function localQueryText(content) {
  // Preserve the written distinction before removing Vietnamese accents.
  let text = normalizeText(content.replace(/tháng\s+sáu/gi, 'tháng 6'));
  const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  text = text.replace(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{4})\b/g,
    (_, month, year) => `thang ${months.indexOf(month) + 1}/${year}`);
  return text.replace(/how much did i spend(?: in)?/g, 'tong chi')
    .replace(/how much did i earn(?: in)?/g, 'tong thu')
    .replace(/which transaction was the largest/g, 'giao dich lon nhat');
}

export function readMoney(value) {
  const found = normalizeText(value).match(/^(\d+(?:[.,]\d+)*)\s*(trieu|million|tr|nghin|ngan|thousand|k|m|dong|vnd)?\b/);
  if (!found) return null;
  const [, raw, unit] = found;
  const scale = /^(trieu|million|tr|m)$/.test(unit) ? 1e6 : /^(nghin|ngan|thousand|k)$/.test(unit) ? 1e3 : 1;
  const decimal = scale > 1 ? raw.replace(',', '.') : raw.replace(/[.,](?=\d{3}(?:[.,]|$))/g, '').replace(',', '.');
  const amount = Number(decimal) * scale;
  return Number.isFinite(amount) && amount >= 0 && amount < 1e13 ? Math.round(amount * 100) / 100 : null;
}

const negativeSign = String.raw`(?:[-−]\s*|am\s+)`;
const moneyToken = String.raw`${negativeSign}?\d+(?:[.,]\d+)*(?:\s*(?:trieu|million|tr|nghin|ngan|thousand|k|m|dong|vnd|₫))?(?![\p{L}\p{N}/-]|[.,]\d)`;
const moneyWithUnit = new RegExp(String.raw`(?<![\p{L}\p{N}])${negativeSign}?\d+(?:[.,]\d+)*\s*(?:(?:trieu|million|tr|nghin|ngan|thousand|k|m|dong|vnd)\b|₫)`, 'gu');
const amountLimits = new RegExp(String.raw`\b(tren|hon|duoi|it nhat|toi da)\s+(${moneyToken})`, 'gu');
const amountRange = new RegExp(String.raw`\btu\s+(${moneyToken})\s+(?:den|toi)\s+(${moneyToken})`, 'gu');
const negativeQuantity = new RegExp(String.raw`\b(?:chi(?: tieu)?|tong thu|tiet kiem|so tien)\s+${negativeSign}\d`);

export function readPurchaseAmounts(text) {
  const amounts = [...text.matchAll(moneyWithUnit)];
  const reservePhrase = /\b(?:de danh|giu lai|de lai|set aside|reserve|keep)\s*(?:(?:khoan|so tien)\s+)?$/;
  const reserved = amounts.filter(({ index }) => reservePhrase.test(text.slice(0, index)));
  const prices = amounts.filter(amount => !reserved.includes(amount));
  if (prices.length !== 1 || reserved.length > 1) return null;
  const price = readMoney(prices[0][0]);
  const reserve = reserved.length ? readMoney(reserved[0][0]) : 0;
  return price && reserve !== null ? { price, reserve } : null;
}

export function extraFilters(text, catalog) {
  const extras = {};
  const exclusion = text.match(/\b(?:tru|khong tinh|ngoai tru|bo qua)\s+(.+?)(?=\s+(?:thang|tu ngay|tu \d|quy)|[?.!]|$)/);
  if (exclusion) {
    const target = exclusion[1].trim();
    const tokens = target.split(/\s+(?:va|hoac)\s+|,/).map((s) => s.trim()).filter(Boolean);
    const categories = tokens.map((token) => catalog.category.filter((c) => {
      const name = normalizeText(c.name);
      return token === name || (name === 'nha o' && /^(tien nha|tien thue nha)$/.test(token));
    }));
    if (categories.some((matches) => matches.length !== 1)) return { clarify: true };
    extras.excludedCategories = categories.map(([c]) => c);
  }
  if (negativeQuantity.test(text)) return { amountError: true };
  const limits = [...text.matchAll(amountLimits)];
  // A monetary range sets inclusive endpoints. Do not consume date fragments
  // such as 01/10/2026 or 10/2026 as money.
  const ranges = text.matchAll(amountRange);
  for (const [, lower, upper] of ranges) {
    limits.push([null, 'it nhat', lower], [null, 'toi da', upper]);
  }
  if (limits.length > 1 && /\bhoac\b/.test(text)) return { clarify: true };
  for (const limit of limits) {
    const amount = readMoney(limit[2]);
    if (amount === null) return { amountError: true };
    if (limit[1] === 'duoi' || limit[1] === 'toi da') {
      if (extras.maxAmount == null || amount < extras.maxAmount) {
        extras.maxAmount = amount; extras.maxExclusive = limit[1] === 'duoi';
      } else if (amount === extras.maxAmount) extras.maxExclusive ||= limit[1] === 'duoi';
    } else if (extras.minAmount == null || amount > extras.minAmount) {
      extras.minAmount = amount; extras.minExclusive = /^(tren|hon)$/.test(limit[1]);
    } else if (amount === extras.minAmount) extras.minExclusive ||= /^(tren|hon)$/.test(limit[1]);
  }
  if (extras.minAmount != null && extras.maxAmount != null &&
      (extras.minAmount > extras.maxAmount || (extras.minAmount === extras.maxAmount && (extras.minExclusive || extras.maxExclusive)))) return { amountError: true };
  if (/\b(cong lai|cong ca|tong cong .*thang)\b/.test(text)) extras.combinePeriods = true;
  if (/\b(phan tram|ty trong|chiem bao nhieu)\b/.test(text)) extras.percentage = true;
  const ordinal = text.match(/\b(lon|nho)(?: nhat)? thu (hai|ba|tu|nam|\d+)\b/);
  if (ordinal) {
    const position = { hai: 2, ba: 3, tu: 4, nam: 5 }[ordinal[2]] || Number(ordinal[2]);
    if (position < 1 || position > 100) return { clarify: true };
    extras.rankOffset = position - 1;
    extras.view = ordinal[1] === 'nho' ? 'smallest' : 'largest';
  }
  if (/\btrung binh\b/.test(text)) {
    if (!/\b(moi ngay|hang ngay|ngay)\b/.test(text)) return { clarify: true };
    // This calculation is spending over calendar days. Ask before silently
    // switching the metric or denominator requested by the user.
    if (/\b(thu nhap|tong thu|thu va chi)\b/.test(text)) return { clarify: true };
    extras.activeDaysOnly = /\b(ngay co|ngay phat sinh)\b/.test(text);
    extras.averageDaily = true;
  }
  return extras;
}
