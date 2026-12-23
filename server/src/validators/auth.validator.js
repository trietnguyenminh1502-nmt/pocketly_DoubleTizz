import { z } from 'zod';
import { passwordError, PASSWORD_REQUIREMENTS } from '../../../shared/passwordPolicy.js';

const passwordSchema = z.string().refine((value) => !passwordError(value), PASSWORD_REQUIREMENTS);
const currencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .pipe(z.enum(['VND', 'USD']));

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Họ tên phải có ít nhất 2 ký tự')
    .max(100, 'Họ tên tối đa 100 ký tự'),
  email: z.string().email('Email không đúng định dạng').toLowerCase().trim(),
  password: passwordSchema,
  currency: currencySchema.default('VND').optional(),
});

export const loginSchema = z.object({
  email: z.string().email('Email không đúng định dạng').toLowerCase().trim(),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Email không đúng định dạng').toLowerCase().trim(),
});

export const resetPasswordSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/, 'Token đặt lại mật khẩu không hợp lệ'),
  password: passwordSchema,
});

export const verifyOtpSchema = forgotPasswordSchema.extend({
  otp: z.string().regex(/^\d{6}$/, 'Mã xác thực phải có 6 chữ số'),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Họ tên phải có ít nhất 2 ký tự').max(100).optional(),
  currency: currencySchema.optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại'),
  newPassword: passwordSchema,
});
