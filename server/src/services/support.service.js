import { prisma } from '../config/prisma.js';

export class SupportService {
  static async createTicket({ fullName, email, topic = 'general', message }) {
    if (!fullName?.trim() || !email?.trim() || !message?.trim()) {
      const err = new Error('Họ tên, email và nội dung không được để trống');
      err.statusCode = 400;
      throw err;
    }

    return prisma.supportTicket.create({
      data: {
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        topic: topic.trim(),
        message: message.trim()
      }
    });
  }

  static async listTickets({ status, topic, search, page = 1, limit = 10 }) {
    const currentPage = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const where = {};
    if (status && status !== 'ALL') where.status = status;
    if (topic && topic !== 'ALL') where.topic = topic;
    if (search?.trim()) {
      const filter = { contains: search.trim(), mode: 'insensitive' };
      where.OR = [{ fullName: filter }, { email: filter }, { message: filter }];
    }

    const [tickets, total, groups] = await Promise.all([
      prisma.supportTicket.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (currentPage - 1) * pageSize,
        take: pageSize
      }),
      prisma.supportTicket.count({ where }),
      prisma.supportTicket.groupBy({ by: ['status'], _count: true })
    ]);
    const counts = Object.fromEntries(groups.map(({ status, _count }) => [status, _count]));

    return {
      tickets,
      pagination: {
        page: currentPage,
        limit: pageSize,
        total,
        totalPages: Math.ceil(total / pageSize) || 1
      },
      stats: {
        total: groups.reduce((sum, group) => sum + group._count, 0),
        pending: counts.PENDING || 0,
        in_progress: counts.IN_PROGRESS || 0,
        resolved: counts.RESOLVED || 0
      }
    };
  }

  static async updateTicket(id, { status, notes }) {
    return prisma.supportTicket.update({ where: { id }, data: { status, notes } });
  }

  static async deleteTicket(id) {
    await prisma.supportTicket.delete({ where: { id } });
    return true;
  }
}
