import { ZodError } from 'zod';
import { errorResponse } from '../utils/response.js';

export const errorHandler = (err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return errorResponse(res, { status: 400, message: 'Dữ liệu JSON không hợp lệ', errors: null });
  }
  if (['P1000', 'P1001', 'P1002', 'P1008', 'P1017'].includes(err.code)) {
    return errorResponse(res, { status: 503, message: 'Dịch vụ dữ liệu tạm thời gián đoạn. Vui lòng thử lại.', errors: null });
  }
  if (err.name === 'MulterError') {
    return errorResponse(res, {
      status: err.code === 'LIMIT_FILE_SIZE' ? 413 : 400,
      message: err.code === 'LIMIT_FILE_SIZE' ? 'Ảnh đại diện tối đa 3 MiB' : 'Dữ liệu tải ảnh không hợp lệ',
      errors: null
    });
  }
  // Handle Zod Validation Errors
  if (err instanceof ZodError) {
    const formattedErrors = err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message
    }));

    return errorResponse(res, {
      status: 400,
      message: 'Dữ liệu không hợp lệ',
      errors: formattedErrors
    });
  }

  console.error(`[Error] ${req.method} ${req.originalUrl}:`, err);

  // Handle Custom API Errors with status code
  if (err.statusCode || err.status) {
    return errorResponse(res, {
      status: err.statusCode || err.status,
      message: err.message || 'Yêu cầu không thể thực hiện',
      errors: err.errors || null
    });
  }

  // Handle Prisma Known Request Errors
  if (err.code && typeof err.code === 'string' && err.code.startsWith('P')) {
    if (err.code === 'P2020' || err.code === 'P2000' ||
        (err.code === 'P2010' && err.meta?.code === '22003')) {
      return errorResponse(res, {
        status: 400,
        message: 'Giá trị vượt giới hạn lưu trữ cho phép',
        errors: null
      });
    }
    if (err.code === 'P2002') {
      return errorResponse(res, {
        status: 409,
        message: 'Dữ liệu đã tồn tại trong hệ thống (Duplicate Key)',
        errors: err.meta || null
      });
    }
    if (err.code === 'P2025') {
      return errorResponse(res, {
        status: 404,
        message: 'Bản ghi không tồn tại hoặc đã bị xóa',
        errors: null
      });
    }
  }

  // Default Internal Server Error
  return errorResponse(res, {
    status: 500,
    message: process.env.NODE_ENV === 'production' ? 'Đã xảy ra lỗi hệ thống' : err.message,
    errors: process.env.NODE_ENV === 'production' ? null : err.stack
  });
};
