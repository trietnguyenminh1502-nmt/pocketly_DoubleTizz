import request from 'supertest';
import { randomUUID } from 'node:crypto';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { generateAccessToken } from '../src/utils/token.js';

describe('Transaction API Routes (/api/v1/transactions)', () => {
  let authToken;
  let testWalletId;
  let testCategoryId;
  let testUserId;

  beforeAll(async () => {
    // Give each run its own balance. Raw deletion of a transaction does not credit an existing wallet.
    const user = await prisma.user.create({
      data: {
        fullName: 'Kiểm thử Giao dịch',
        email: `${randomUUID()}@example.invalid`,
        passwordHash: 'disabled',
        emailVerified: true,
        wallets: { create: { name: 'Ví kiểm thử', balance: 100000 } },
        categories: { create: { name: 'Ăn uống kiểm thử', type: 'EXPENSE', icon: 'Tag', color: '#123456' } }
      },
      include: { wallets: true, categories: true }
    });
    testUserId = user.id;
    authToken = generateAccessToken({ userId: user.id });
    testWalletId = user.wallets[0].id;
    testCategoryId = user.categories[0].id;
  });

  afterAll(async () => {
    if (testUserId) await prisma.user.delete({ where: { id: testUserId } });
    await prisma.$disconnect();
  });

  describe('GET /api/v1/transactions', () => {
    it('should return 401 if unauthenticated', async () => {
      const res = await request(app).get('/api/v1/transactions');
      expect(res.status).toBe(401);
    });

    it('should list transactions for the authenticated user', async () => {
      const res = await request(app)
        .get('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('transactions');
      expect(Array.isArray(res.body.data.transactions)).toBe(true);
      expect(res.body.data).toHaveProperty('meta');
    });

    it('should filter transactions by type', async () => {
      const res = await request(app)
        .get('/api/v1/transactions?type=EXPENSE')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      res.body.data.transactions.forEach((tx) => {
        expect(tx.type).toBe('EXPENSE');
      });
    });
  });

  describe('POST /api/v1/transactions', () => {
    it('should create an expense transaction and update wallet balance', async () => {
      const payload = {
        walletId: testWalletId,
        categoryId: testCategoryId,
        amount: 35000,
        type: 'EXPENSE',
        note: 'Bữa trưa cơm tấm kiểm thử Jest',
        date: new Date().toISOString()
      };

      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('transaction');
      expect(res.body.data.transaction.note).toBe('Bữa trưa cơm tấm kiểm thử Jest');
      expect(Number(res.body.data.transaction.amount)).toBe(35000);

      const wallet = await prisma.wallet.findUniqueOrThrow({ where: { id: testWalletId } });
      expect(Number(wallet.balance)).toBe(65000);
    });

    it('should reject invalid transaction amount', async () => {
      const payload = {
        walletId: testWalletId,
        categoryId: testCategoryId,
        amount: -5000,
        type: 'EXPENSE'
      };

      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/transactions/export/csv', () => {
    it('should export transactions to CSV', async () => {
      const res = await request(app)
        .get('/api/v1/transactions/export/csv')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
    });
  });
});
