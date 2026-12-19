const spendingQueries = ['transactions', 'budgets', 'budget-month-expenses', 'categorySpending', 'topCategories'];

const relatedQueries = {
  transactions: [...spendingQueries, 'reportSummary', 'wallets', 'trends', 'notifications', 'notificationsUnreadCount', 'adminDashboardStats'],
  categories: [...spendingQueries, 'categories'],
  wallets: ['wallets', 'reportSummary', 'transactions', 'budget-month-expenses'],
  adminCategories: [...spendingQueries, 'categories', 'adminDefaultCategories', 'adminAuditLogs'],
  adminUsers: ['adminUsers', 'adminUserDetail', 'adminDashboardStats', 'adminAuditLogs'],
  adminChat: ['adminChatbotSessions', 'adminDashboardStats', 'chatSessions', 'chatMessages'],
  broadcast: ['notifications', 'notificationsUnreadCount', 'adminAuditLogs']
};

export const invalidateRelated = (queryClient, resource) =>
  Promise.all(relatedQueries[resource].map((key) =>
    queryClient.invalidateQueries({ queryKey: [key] })
  ));
