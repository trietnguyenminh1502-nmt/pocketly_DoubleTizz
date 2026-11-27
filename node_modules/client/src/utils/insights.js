export const calculateBudgetUsage = (spent, limit) => {
  const numericSpent = Number(spent);
  const numericLimit = Number(limit);

  if (!Number.isFinite(numericSpent) || !Number.isFinite(numericLimit) || numericLimit <= 0) {
    return 0;
  }

  return (numericSpent / numericLimit) * 100;
};

export const getDaysRemainingInMonth = (date = new Date()) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return 0;

  const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return Math.max(daysInMonth - date.getDate(), 0);
};

export const forecastMonthEndSpend = (spent, date = new Date()) => {
  const numericSpent = Number(spent);
  if (!Number.isFinite(numericSpent) || !(date instanceof Date) || Number.isNaN(date.getTime())) {
    return 0;
  }

  const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return (numericSpent / date.getDate()) * daysInMonth;
};

export const buildWeeklySpending = (transactions = [], month, year, currentDate = new Date()) => {
  const numericMonth = Number(month);
  const numericYear = Number(year);
  if (
    !Number.isInteger(numericMonth) ||
    numericMonth < 1 ||
    numericMonth > 12 ||
    !Number.isInteger(numericYear) ||
    !(currentDate instanceof Date) ||
    Number.isNaN(currentDate.getTime())
  ) {
    return [];
  }

  const daysInMonth = new Date(numericYear, numericMonth, 0).getDate();
  const firstDayOffset = (new Date(numericYear, numericMonth - 1, 1).getDay() + 6) % 7;
  const weekCount = Math.ceil((daysInMonth + firstDayOffset) / 7);
  const weeks = Array.from({ length: weekCount }, (_, index) => ({
    week: index + 1,
    label: `Tuần ${index + 1}`,
    spent: 0,
    isCurrentWeek: false
  }));
  const isCurrentMonth =
    currentDate.getFullYear() === numericYear &&
    currentDate.getMonth() + 1 === numericMonth;

  if (isCurrentMonth) {
    const currentWeekIndex = Math.floor(
      (currentDate.getDate() - 1 + firstDayOffset) / 7
    );
    if (weeks[currentWeekIndex]) weeks[currentWeekIndex].isCurrentWeek = true;
  }

  transactions.forEach((transaction) => {
    if (String(transaction.type).toUpperCase() !== 'EXPENSE') return;

    const date = new Date(transaction.date);
    const amount = Number(transaction.amount);
    if (
      Number.isNaN(date.getTime()) ||
      date.getFullYear() !== numericYear ||
      date.getMonth() + 1 !== numericMonth ||
      !Number.isFinite(amount)
    ) {
      return;
    }

    const weekIndex = Math.floor((date.getDate() - 1 + firstDayOffset) / 7);
    if (weeks[weekIndex]) weeks[weekIndex].spent += Math.abs(amount);
  });

  return weeks;
};

export const getTopSpendingCategory = (transactions = []) => {
  const totalsByCategory = new Map();

  transactions.forEach((transaction) => {
    if (String(transaction.type).toUpperCase() !== 'EXPENSE') return;

    const category = transaction.category;
    if (!category?.name) return;

    const amount = Number(transaction.amount);
    if (!Number.isFinite(amount)) return;

    const key = String(category.id || category.name);
    const current = totalsByCategory.get(key);
    totalsByCategory.set(key, {
      category,
      amount: (current?.amount || 0) + Math.abs(amount)
    });
  });

  let topCategory = null;
  totalsByCategory.forEach((item) => {
    if (!topCategory || item.amount > topCategory.amount) topCategory = item;
  });

  return topCategory;
};
