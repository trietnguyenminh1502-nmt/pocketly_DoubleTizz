import ExcelJS from 'exceljs';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { BudgetService } from './budget.service.js';
import { formatDate } from '../../../shared/formatters.js';
import { financialTransaction } from '../utils/financialTransaction.js';
import { dateBoundary } from '../utils/ledgerLink.js';

function walletDelta(type, amount) {
  const value = new Prisma.Decimal(amount);
  return type === 'INCOME' ? value : value.negated();
}

async function adjustWalletBalance(tx, walletId, delta) {
  if (!walletId || delta.isZero()) return;
  const { count } = await tx.wallet.updateMany({
    where: { id: walletId, ...(delta.isNegative() && { balance: { gte: delta.abs() } }) },
    data: { balance: { increment: delta } }
  });
  if (!count) {
    throw Object.assign(new Error('Số dư ví không đủ để thực hiện thao tác này'), { statusCode: 400 });
  }
}

export class TransactionService {
  /**
   * Tạo giao dịch mới & cập nhật số dư ví tự động
   */
  static async createTransaction(userId, data) {
    const transaction = await financialTransaction(async (tx) => {
      if (data.chatDraftId) {
        const { count } = await tx.chatMessage.updateMany({
          where: {
            id: data.chatDraftId, role: 'assistant', transactionDraft: { not: Prisma.DbNull },
            draftSavedAt: null, session: { userId }
          },
          data: { draftSavedAt: new Date() }
        });
        if (!count) throw Object.assign(new Error('Bản nháp đã được lưu hoặc không còn khả dụng'), { statusCode: 409 });
      }
      // 1. Kiểm tra ví thuộc về user
      const wallet = await tx.wallet.findFirst({
        where: { id: data.walletId, userId }
      });
      if (!wallet) {
        const err = new Error('Ví không tồn tại');
        err.statusCode = 404;
        throw err;
      }

      // 2. Kiểm tra danh mục
      const category = await tx.category.findFirst({
        where: {
          id: data.categoryId,
          OR: [{ userId: null }, { isDefault: true }, { userId }]
        }
      });
      if (!category) {
        const err = new Error('Danh mục không tồn tại');
        err.statusCode = 404;
        throw err;
      }

      if (category.type !== data.type) {
        throw Object.assign(new Error('Danh mục không phù hợp với loại giao dịch'), { statusCode: 400 });
      }

      await adjustWalletBalance(tx, wallet.id, walletDelta(data.type, data.amount));

      // 3. Tạo bản ghi giao dịch
      const newTx = await tx.transaction.create({
        data: {
          userId,
          walletId: data.walletId,
          categoryId: data.categoryId,
          type: data.type,
          amount: data.amount,
          note: data.note ? data.note.trim() : null,
          date: data.date ? new Date(data.date) : new Date()
        },
        include: {
          category: {
            select: { id: true, name: true, icon: true, color: true, type: true }
          },
          wallet: {
            select: { id: true, name: true, icon: true }
          }
        }
      });

      return newTx;
    });

    await this.checkAlerts(userId, transaction);
    return transaction;
  }

  static async checkAlerts(userId, transaction) {
    try {
      await BudgetService.checkBudgetAlerts(userId, transaction);
    } catch (err) {
      console.error('Lỗi khi kiểm tra ngân sách tự động:', err);
    }
  }

  static buildWhere(userId, filters) {
    const {
      startDate,
      endDate,
      categoryId,
      type,
      walletId,
      minAmount,
      maxAmount,
      search
    } = filters;

    const where = { userId };

    // Lọc theo ngày
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = dateBoundary(startDate);
      if (endDate) where.date.lte = dateBoundary(endDate, true);
    }

    // Lọc theo danh mục, loại, ví
    if (categoryId) where.categoryId = categoryId;
    if (type) where.type = type;
    if (walletId) where.walletId = walletId;

    // Lọc theo khoảng tiền
    if (minAmount !== undefined || maxAmount !== undefined) {
      where.amount = {};
      if (minAmount !== undefined) where.amount.gte = minAmount;
      if (maxAmount !== undefined) where.amount.lte = maxAmount;
    }

    // Bộ lọc danh sách ví, danh mục loại trừ và giới hạn số tiền.
    if (filters.walletIds?.length) where.walletId = { in: filters.walletIds };
    if (filters.excludeCategoryIds?.length) {
      where.AND = [{ categoryId: { notIn: filters.excludeCategoryIds } }];
    }
    if (minAmount !== undefined && filters.minExclusive) { where.amount.gt = minAmount; delete where.amount.gte; }
    if (maxAmount !== undefined && filters.maxExclusive) { where.amount.lt = maxAmount; delete where.amount.lte; }
    if (search && search.trim() !== '') {
      where.note = {
        contains: search.trim(),
        mode: 'insensitive'
      };
    }

    return where;
  }

  static findTransactionRows(where, { sortBy = 'date', order = 'desc' }, pagination = {}) {
    return prisma.transaction.findMany({
      where,
      ...pagination,
      orderBy: [{ [sortBy]: order }, { id: order }],
      include: {
        category: {
          select: { id: true, name: true, icon: true, color: true, type: true }
        },
        wallet: {
          select: { id: true, name: true, icon: true }
        }
      }
    });
  }

  static async listTransactions(userId, filters, { paginate = true } = {}) {
    const { page = 1, limit = 20 } = filters;
    const where = this.buildWhere(userId, filters);
    const pagination = paginate ? { skip: (page - 1) * limit, take: limit } : undefined;

    const [total, transactions, summary] = await Promise.all([
      prisma.transaction.count({ where }),
      this.findTransactionRows(where, filters, pagination),
      // Thống kê tổng thu nhập và tổng chi tiêu theo bộ lọc
      prisma.transaction.groupBy({
        by: ['type'],
        where,
        _sum: { amount: true }
      })
    ]);

    let totalIncome = 0;
    let totalExpense = 0;

    summary.forEach((item) => {
      if (item.type === 'INCOME') totalIncome = Number(item._sum.amount || 0);
      if (item.type === 'EXPENSE') totalExpense = Number(item._sum.amount || 0);
    });

    return {
      transactions,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        totalIncome,
        totalExpense
      }
    };
  }

  /**
   * Lấy chi tiết 1 giao dịch
   */
  static async getTransactionById(userId, transactionId) {
    const transaction = await prisma.transaction.findFirst({
      where: { id: transactionId, userId },
      include: {
        category: true,
        wallet: true
      }
    });

    if (!transaction) {
      const err = new Error('Giao dịch không tồn tại');
      err.statusCode = 404;
      throw err;
    }

    return transaction;
  }

  /**
   * Cập nhật giao dịch & điều chỉnh lại số dư ví tự động
   */
  static async updateTransaction(userId, transactionId, data) {
    const transaction = await financialTransaction(async (tx) => {
      // 1. Kiểm tra giao dịch cũ
      const oldTx = await tx.transaction.findFirst({
        where: { id: transactionId, userId }
      });

      if (!oldTx) {
        const err = new Error('Giao dịch không tồn tại');
        err.statusCode = 404;
        throw err;
      }

      const category = await tx.category.findFirst({
        where: {
          id: data.categoryId || oldTx.categoryId,
          OR: [{ userId: null }, { isDefault: true }, { userId }]
        }
      });
      if (!category) {
        throw Object.assign(new Error('Danh mục không tồn tại'), { statusCode: 404 });
      }
      if (category.type !== (data.type || oldTx.type)) {
        throw Object.assign(new Error('Danh mục không phù hợp với loại giao dịch'), { statusCode: 400 });
      }

      const targetWalletId = data.walletId || oldTx.walletId;
      const targetType = data.type || oldTx.type;
      const targetAmount = data.amount ?? oldTx.amount;

      // Kiểm tra ví mới nếu có thay đổi
      if (data.walletId && data.walletId !== oldTx.walletId) {
        const validWallet = await tx.wallet.findFirst({
          where: { id: data.walletId, userId }
        });
        if (!validWallet) {
          const err = new Error('Ví chỉ định không tồn tại');
          err.statusCode = 404;
          throw err;
        }
      }

      const oldDelta = walletDelta(oldTx.type, oldTx.amount);
      const newDelta = walletDelta(targetType, targetAmount);
      // For edits within one wallet, validate the final balance in one write.
      if (oldTx.walletId === targetWalletId) {
        await adjustWalletBalance(tx, targetWalletId, newDelta.minus(oldDelta));
      } else {
        await adjustWalletBalance(tx, oldTx.walletId, oldDelta.negated());
        await adjustWalletBalance(tx, targetWalletId, newDelta);
      }

      // 5. Cập nhật bản ghi giao dịch
      const updated = await tx.transaction.update({
        where: { id: transactionId },
        data: {
          ...(data.walletId && { walletId: data.walletId }),
          ...(data.categoryId && { categoryId: data.categoryId }),
          ...(data.type && { type: data.type }),
          ...(data.amount !== undefined && { amount: data.amount }),
          ...(data.note !== undefined && { note: data.note ? data.note.trim() : null }),
          ...(data.date && { date: new Date(data.date) })
        },
        include: {
          category: {
            select: { id: true, name: true, icon: true, color: true, type: true }
          },
          wallet: {
            select: { id: true, name: true, icon: true }
          }
        }
      });

      return updated;
    });
    await this.checkAlerts(userId, transaction);
    return transaction;
  }

  /**
   * Xóa 1 giao dịch & hoàn lại số dư ví tự động
   */
  static async deleteTransaction(userId, transactionId) {
    return await financialTransaction(async (tx) => {
      const transaction = await tx.transaction.findFirst({
        where: { id: transactionId, userId }
      });

      if (!transaction) {
        const err = new Error('Giao dịch không tồn tại');
        err.statusCode = 404;
        throw err;
      }

      await adjustWalletBalance(tx, transaction.walletId, walletDelta(transaction.type, transaction.amount).negated());

      await tx.transaction.delete({
        where: { id: transactionId }
      });

      return true;
    });
  }

  /**
   * Xóa hàng loạt giao dịch (Bulk Delete) & hoàn trả số dư chính xác
   */
  static async bulkDeleteTransactions(userId, ids) {
    return await financialTransaction(async (tx) => {
      const transactions = await tx.transaction.findMany({
        where: {
          id: { in: ids },
          userId
        }
      });

      if (transactions.length === 0) {
        return { deletedCount: 0 };
      }

      // Nhóm hoàn trả số dư theo từng ví
      const walletAdjustments = new Map();
      for (const transaction of transactions) {
        if (!transaction.walletId) continue;
        const delta = walletDelta(transaction.type, transaction.amount).negated();
        walletAdjustments.set(transaction.walletId, delta.plus(walletAdjustments.get(transaction.walletId) ?? 0));
      }

      for (const walletId of [...walletAdjustments.keys()].sort()) {
        await adjustWalletBalance(tx, walletId, walletAdjustments.get(walletId));
      }

      // Xóa tất cả các giao dịch đã chọn
      const result = await tx.transaction.deleteMany({
        where: {
          id: { in: transactions.map((t) => t.id) },
          userId
        }
      });

      return { deletedCount: result.count };
    });
  }

  /**
   * Xuất danh sách giao dịch ra Excel (ExcelJS)
   */
  static async exportToExcel(userId, filters) {
    // Lấy toàn bộ giao dịch thỏa mãn điều kiện lọc
    const transactions = await this.findTransactionRows(this.buildWhere(userId, filters), filters);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Pocketly 🌿';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet('Giao Dịch Pocketly');

    // Thiết lập cột
    worksheet.columns = [
      { header: 'Mã GD', key: 'id', width: 36 },
      { header: 'Ngày', key: 'date', width: 14 },
      { header: 'Loại', key: 'type', width: 12 },
      { header: 'Danh Mục', key: 'category', width: 22 },
      { header: 'Ví', key: 'wallet', width: 18 },
      { header: 'Số Tiền (VND)', key: 'amount', width: 18 },
      { header: 'Ghi Chú', key: 'note', width: 32 }
    ];

    // Style Header
    worksheet.getRow(1).eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF123D2F' } // Primary Forest Green
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    transactions.forEach((tx) => {
      const row = worksheet.addRow({
        id: tx.id,
        date: formatDate(tx.date),
        type: tx.type === 'INCOME' ? 'Thu nhập' : 'Chi tiêu',
        category: tx.category?.name || 'Chưa phân loại',
        wallet: tx.wallet?.name || 'Ví đã xóa',
        amount: Number(tx.amount),
        note: tx.note || ''
      });

      // Format số tiền
      const amountCell = row.getCell('amount');
      amountCell.numFmt = '#,##0 "₫"';
      amountCell.font = {
        color: { argb: tx.type === 'INCOME' ? 'FF123D2F' : 'FFFF6A2B' },
        bold: true
      };
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return buffer;
  }

  /**
   * Xuất danh sách giao dịch ra CSV
   */
  static async exportToCSV(userId, filters) {
    const transactions = await this.findTransactionRows(this.buildWhere(userId, filters), filters);

    const headers = ['Mã GD', 'Ngày', 'Loại', 'Danh Mục', 'Ví', 'Số Tiền', 'Ghi Chú'];
    const textCell = (value) => {
      const text = String(value ?? '');
      const leading = [...text].find((char) => char.charCodeAt(0) > 32 && !/\s/.test(char));
      const safe = leading && '=+-@'.includes(leading) ? "'" + text : text;
      return '"' + safe.replace(/"/g, '""') + '"';
    };
    const rows = transactions.map((tx) => [
      textCell(tx.id),
      textCell(formatDate(tx.date)),
      textCell(tx.type === 'INCOME' ? 'Thu nhập' : 'Chi tiêu'),
      textCell(tx.category?.name || ''),
      textCell(tx.wallet?.name || 'Ví đã xóa'),
      tx.amount,
      textCell(tx.note)
    ]);

    // BOM (\uFEFF) giúp Excel mở file CSV tiếng Việt không bị lỗi font
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    return Buffer.from(csvContent, 'utf-8');
  }
}
