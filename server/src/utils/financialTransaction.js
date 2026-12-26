import { prisma } from '../config/prisma.js';

// Re-run the entire operation after a serialization conflict so every balance
// check uses the latest committed state, including across multiple API workers.
export const financialTransaction = async (operation) => {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: 'Serializable',
        timeout: 15000
      });
    } catch (error) {
      if (
        error.name === 'PrismaClientUnknownRequestError' &&
        error.message.includes('numeric field overflow')
      ) {
        throw Object.assign(new Error('Số dư hoặc số tiền vượt giới hạn lưu trữ cho phép'), {
          statusCode: 400,
        });
      }
      if (error.code === 'P2028' && /expired transaction|unable to start a transaction/i.test(error.meta?.error ?? error.message)) {
        throw Object.assign(new Error('Máy chủ đang bận. Hãy kiểm tra giao dịch trước khi thử lại.', { cause: error }), {
          statusCode: 503
        });
      }
      if (error.code !== 'P2034') throw error;
      if (attempt === 3) {
        throw Object.assign(
          new Error('Dữ liệu vừa thay đổi. Vui lòng tải lại và thử lại thao tác.'),
          {
            statusCode: 409,
          }
        );
      }
    }
  }
};
