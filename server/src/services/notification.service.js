import { prisma } from '../config/prisma.js';
import { financialTransaction } from '../utils/financialTransaction.js';

const visibleTo = (userId) => ({
  OR: [{ userId }, { userId: null, receipts: { none: { userId, deleted: true } } }],
});

const unreadBy = (userId) => ({
  OR: [
    { userId, isRead: false },
    { userId: null, receipts: { none: { userId } } },
  ],
});

const findVisible = async (userId, id) => {
  const notification = await prisma.notification.findFirst({
    where: { id, ...visibleTo(userId) },
  });
  if (!notification) {
    const err = new Error('Thông báo không tồn tại');
    err.statusCode = 404;
    throw err;
  }
  return notification;
};

const saveReceipt = (userId, notificationId, deleted = false) =>
  prisma.broadcastReceipt.upsert({
    where: { userId_notificationId: { userId, notificationId } },
    create: { userId, notificationId, deleted },
    update: deleted ? { deleted: true } : {},
  });

export class NotificationService {
  static async listNotifications(userId, { page = 1, limit = 20 } = {}) {
    const where = visibleTo(userId);
    const [total, rows, unreadCount] = await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { receipts: { where: { userId }, select: { userId: true } } },
      }),
      prisma.notification.count({ where: unreadBy(userId) }),
    ]);

    return {
      notifications: rows.map(({ receipts, ...notification }) => ({
        ...notification,
        isRead: notification.userId === null ? receipts.length > 0 : notification.isRead,
      })),
      meta: { total, unreadCount, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  static async getUnreadCount(userId) {
    const unreadCount = await prisma.notification.count({ where: unreadBy(userId) });
    return { unreadCount };
  }

  static async markAsRead(userId, notificationId) {
    const notification = await findVisible(userId, notificationId);
    if (notification.userId === null) {
      await saveReceipt(userId, notificationId);
      return { ...notification, isRead: true };
    }
    return prisma.notification.update({
      where: { id: notificationId, userId },
      data: { isRead: true },
    });
  }

  static async markAllAsRead(userId) {
    return prisma.$transaction(async (tx) => {
      const personal = await tx.notification.updateMany({
        where: { userId, isRead: false },
        data: { isRead: true },
      });
      const broadcasts = await tx.notification.findMany({
        where: { userId: null, receipts: { none: { userId } } },
        select: { id: true },
      });
      if (!broadcasts.length) return { updatedCount: personal.count };

      const receipts = await tx.broadcastReceipt.createMany({
        data: broadcasts.map(({ id }) => ({ userId, notificationId: id })),
        skipDuplicates: true,
      });
      return { updatedCount: personal.count + receipts.count };
    });
  }

  static async deleteNotification(userId, notificationId) {
    const notification = await findVisible(userId, notificationId);
    if (notification.userId === null) {
      await saveReceipt(userId, notificationId, true);
    } else {
      await prisma.notification.delete({ where: { id: notificationId, userId } });
    }
    return true;
  }

  static async createBudgetAlertIfNotExists({
    userId,
    title,
    message,
    type = 'BUDGET_ALERT',
    month,
    year,
  }) {
    // Kiểm tra xem trong tháng này đã gửi thông báo tương tự chưa để tránh spam
    const startOfMonth = new Date(year, month - 1, 1);
    const endOfMonth = new Date(year, month, 0, 23, 59, 59);

    const periodTitle = `${title} · ${month}/${year}`;
    return financialTransaction(async (tx) => {
      const existing = await tx.notification.findFirst({
        where: {
          userId,
          type,
          OR: [
            { title: periodTitle },
            { title, createdAt: { gte: startOfMonth, lte: endOfMonth } },
          ],
        },
      });

      if (!existing) {
        await tx.notification.create({
          data: {
            userId,
            title: periodTitle,
            message,
            type,
            isRead: false,
          },
        });
        return true;
      }

      return false;
    });
  }
}
