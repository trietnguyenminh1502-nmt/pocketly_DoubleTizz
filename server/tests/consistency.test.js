import { randomUUID } from 'node:crypto';
import { prisma } from '../src/config/prisma.js';
import { WalletService } from '../src/services/wallet.service.js';
import { TransactionService } from '../src/services/transaction.service.js';
import { ChatbotService } from '../src/services/chatbot.service.js';
import { ChatContextBuilder } from '../src/services/chatContext.service.js';
import { NotificationService } from '../src/services/notification.service.js';
import { SupportService } from '../src/services/support.service.js';
import { formatVND } from '../../shared/formatters.js';

const users = [];
const broadcasts = [];
const tickets = [];

const createUser = async () => {
  const user = await prisma.user.create({
    data: {
      fullName: 'Test User', email: `${randomUUID()}@example.com`, passwordHash: 'disabled',
      emailVerified: true, wallets: { create: { name: 'Cash', balance: 500 } }
    },
    include: { wallets: true }
  });
  users.push(user.id);
  return user;
};

afterEach(async () => {
  await prisma.notification.deleteMany({ where: { id: { in: broadcasts.splice(0) } } });
  await prisma.supportTicket.deleteMany({ where: { id: { in: tickets.splice(0) } } });
  await prisma.user.deleteMany({ where: { id: { in: users.splice(0) } } });
});

afterAll(() => prisma.$disconnect());

it('keeps detached transactions and never adjusts another wallet implicitly', async () => {
  const { id, wallets } = await createUser();
  const wallet = await WalletService.createWallet(id, { name: 'Old', balance: 100 });
  const category = await prisma.category.create({
    data: { userId: id, name: 'Food', type: 'EXPENSE', icon: 'Tag', color: '#112233' }
  });
  const create = () => TransactionService.createTransaction(id, {
    amount: 20, walletId: wallet.id, categoryId: category.id, type: 'EXPENSE'
  });
  const first = await create();
  const second = await create();
  const third = await create();
  await WalletService.deleteWallet(id, wallet.id);
  expect(await TransactionService.getTransactionById(id, first.id)).toMatchObject({ walletId: null });
  await TransactionService.updateTransaction(id, first.id, { note: 'kept' });
  await TransactionService.deleteTransaction(id, first.id);
  await TransactionService.updateTransaction(id, second.id, { walletId: wallets[0].id });
  expect(Number((await WalletService.getWalletById(id, wallets[0].id)).balance)).toBe(480);
  await TransactionService.bulkDeleteTransactions(id, [second.id, third.id]);
  expect(Number((await WalletService.getWalletById(id, wallets[0].id)).balance)).toBe(500);
  await expect(WalletService.deleteWallet(id, wallets[0].id)).rejects.toMatchObject({ statusCode: 400 });
});

it('isolates read, mark-all and delete on broadcasts for each recipient', async () => {
  const first = await createUser();
  const second = await createUser();
  const { unreadCount } = await NotificationService.getUnreadCount(second.id);
  const broadcast = await prisma.notification.create({ data: { title: 'Broadcast', message: 'Test' } });
  broadcasts.push(broadcast.id);
  await NotificationService.markAsRead(first.id, broadcast.id);
  const firstList = await NotificationService.listNotifications(first.id);
  expect(firstList.notifications.find((item) => item.id === broadcast.id).isRead).toBe(true);
  await NotificationService.deleteNotification(first.id, broadcast.id);
  const afterDelete = await NotificationService.listNotifications(first.id);
  expect(afterDelete.notifications.some((item) => item.id === broadcast.id)).toBe(false);
  expect(await NotificationService.getUnreadCount(second.id)).toEqual({ unreadCount: unreadCount + 1 });
  await NotificationService.markAllAsRead(second.id);
  expect(await NotificationService.getUnreadCount(second.id)).toEqual({ unreadCount: 0 });
  const secondList = await NotificationService.listNotifications(second.id);
  expect(secondList.notifications.find((item) => item.id === broadcast.id).isRead).toBe(true);
});

it('deletes only the owned chat session and its messages', async () => {
  const owner = await createUser();
  const other = await createUser();
  const session = await ChatbotService.createSession(owner.id);
  const message = await prisma.chatMessage.create({
    data: { sessionId: session.id, role: 'user', content: 'Hello' }
  });
  await expect(ChatbotService.deleteSession(other.id, session.id)).rejects.toMatchObject({ statusCode: 404 });
  await ChatbotService.deleteSession(owner.id, session.id);
  expect(await prisma.chatSession.findUnique({ where: { id: session.id } })).toBeNull();
  expect(await prisma.chatMessage.findUnique({ where: { id: message.id } })).toBeNull();
});

it('uses the overall monthly budget for the assistant even with category limits', async () => {
  const { id } = await createUser();
  const category = await prisma.category.create({
    data: { userId: id, name: 'Food', type: 'EXPENSE', icon: 'Tag', color: '#112233' }
  });
  const now = new Date();
  const period = { userId: id, month: now.getMonth() + 1, year: now.getFullYear() };
  await prisma.budget.createMany({
    data: [{ ...period, amount: 500000 }, { ...period, categoryId: category.id, amount: 100000 }]
  });
  const context = await ChatContextBuilder.buildFinancialContext(id);
  expect(context).toContain(`Tổng hạn mức ngân sách: ${formatVND(500000)}`);
});

it('supports ticket creation, filtering, updates and removal without runtime DDL', async () => {
  const email = `${randomUUID()}@example.com`;
  const ticket = await SupportService.createTicket({ fullName: 'Test', email, message: 'Help' });
  tickets.push(ticket.id);
  await SupportService.updateTicket(ticket.id, { status: 'RESOLVED', notes: 'Done' });
  const result = await SupportService.listTickets({ search: email, status: 'RESOLVED' });
  expect(result.tickets).toMatchObject([{ id: ticket.id, notes: 'Done' }]);
  expect(result.stats.resolved).toBeGreaterThanOrEqual(1);
  await SupportService.deleteTicket(ticket.id);
  expect((await SupportService.listTickets({ search: email })).tickets).toEqual([]);
});
