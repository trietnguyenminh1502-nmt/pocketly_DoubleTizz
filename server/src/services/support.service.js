import { prisma } from '../config/prisma.js';
import { z } from 'zod';

const ticketSchema = z.object({
  fullName: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254).toLowerCase(),
  topic: z.string().trim().min(1).max(50).default('general'),
  message: z.string().trim().min(1).max(5000)
});

export class SupportService {
  static async createTicket({ fullName, email, topic = 'general', message }) {
    const validated = ticketSchema.parse({ fullName, email, topic, message });

    return prisma.supportTicket.create({
      data: {
        ...validated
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
