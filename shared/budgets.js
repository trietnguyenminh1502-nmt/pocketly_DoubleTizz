export const summarizeBudgets = (budgets) => {
  const overall = budgets.find((budget) => !budget.categoryId);
  const selected = overall ? [overall] : budgets;
  const limit = selected.reduce((sum, budget) => sum + Number(budget.limit), 0);
  const spent = selected.reduce((sum, budget) => sum + Number(budget.spent), 0);
  return { limit, spent, remaining: Math.max(0, limit - spent) };
};
