import { prisma } from '../config/prisma.js';
import { financialTransaction } from '../utils/financialTransaction.js';
import { weekRange, weeklyRecap } from './weeklyRecap.service.js';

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
  static async getWeeklyDigestPreference(userId) {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { weeklyDigestEnabled: true } });
    return { enabled: user.weeklyDigestEnabled };
  }

  static async setWeeklyDigestPreference(userId, enabled) {
    await prisma.user.update({ where: { id: userId }, data: { weeklyDigestEnabled: enabled } });
    return { enabled };
  }

  static async deliverWeeklyDigest(userId, now = new Date()) {
    const period = weekRange(now, -1);
    const pending = {
      id: userId, weeklyDigestEnabled: true,
      OR: [{ weeklyDigestThrough: null }, { weeklyDigestThrough: { lt: period.startDate } }]
    };
    const candidate = await prisma.user.findFirst({ where: pending, select: { id: true } });
    if (!candidate) return false;
    return financialTransaction(async tx => {
      const { count } = await tx.user.updateMany({ where: pending, data: { weeklyDigestThrough: period.startDate } });
      if (!count) return false;
      const recap = await weeklyRecap(userId, period, tx);
      const details = recap.highlights.length
        ? 'Chi nhiều nhất: ' + recap.highlights.map(group => `${group.name} ${group.amount}`).join(' · ')
        : (recap.count ? '' : 'Tuần này chưa có giao dịch ghi nhận.');
      await tx.notification.create({ data: {
        userId, title: recap.title, message: [recap.totalLine, details].filter(Boolean).join('\n'),
        type: 'WEEKLY_DIGEST', transactionLinks: recap.transactionLinks
      } });
      return true;
    });
  }

  static async refreshWeeklyDigest(userId) {
    try {
      await this.deliverWeeklyDigest(userId);
    } catch (error) {
      console.warn('Không thể tạo bản tổng kết tuần', error.code || error.name);
    }
  }

  static async listNotifications(userId, { page = 1, limit = 20 } = {}) {
    await this.refreshWeeklyDigest(userId);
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
    await this.refreshWeeklyDigest(userId);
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
    transactionLinks,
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
            transactionLinks,
          },
        });
        return true;
      }

      return false;
    });
  }
}
