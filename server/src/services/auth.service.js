import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  hashToken,
  generateRandomToken
} from '../utils/token.js';
import { sendPasswordResetEmail, sendOtpEmail, verifyPasswordResetDelivery } from '../utils/mailer.js';

const emailOtpStore = new Map();
const publicUser = {
  id: true,
  fullName: true,
  email: true,
  avatarUrl: true,
  role: true,
  status: true,
  currency: true,
  emailVerified: true,
  createdAt: true
};

const authError = (statusCode, message, code) =>
  Object.assign(new Error(message), { statusCode, errors: code ? { code } : null });

const ensureActive = (user) => {
  if (user.status === 'LOCKED') {
    throw authError(403, 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.');
  }
};

const sendOtp = async (user) => {
  const otp = randomInt(100000, 1000000).toString();
  const record = {
    userId: user.id,
    otpHash: hashToken(otp),
    expiresAt: Date.now() + 10 * 60 * 1000,
    attempts: 0
  };
  emailOtpStore.set(user.email, record);
  try {
    await sendOtpEmail({ to: user.email, fullName: user.fullName, otp });
  } catch {
    if (emailOtpStore.get(user.email) === record) emailOtpStore.delete(user.email);
    throw authError(503, 'Chưa gửi được mã xác thực. Bạn có thể gửi lại mã để tiếp tục.', 'OTP_DELIVERY_FAILED');
  }
};

const issueTokens = async (database, user) => {
  const payload = { userId: user.id, role: user.role };
  const accessToken = generateAccessToken(payload);
  const refreshToken = generateRefreshToken(payload);
  await database.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(verifyRefreshToken(refreshToken).exp * 1000)
    }
  });
  return { accessToken, refreshToken };
};

export class AuthService {
  static async register({ fullName, email, password, currency = 'VND' }) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw authError(409, 'Email này đã được đăng ký. Hãy đăng nhập để tiếp tục.');
    }
    const user = await prisma.user.create({
      data: {
        fullName: fullName.trim(),
        email,
        passwordHash: await bcrypt.hash(password, 10),
        currency,
        wallets: { create: { name: 'Tiền mặt', balance: 0, icon: 'Wallet' } }
      },
      select: publicUser
    });
    await sendOtp(user);
    return user;
  }

  static async login({ email, password }) {
    const account = await prisma.user.findUnique({
      where: { email },
      select: { ...publicUser, passwordHash: true }
    });
    if (!account || !(await bcrypt.compare(password, account.passwordHash))) {
      throw authError(401, 'Email hoặc mật khẩu không chính xác');
    }
    ensureActive(account);
    if (!account.emailVerified) {
      await sendOtp(account);
      throw authError(403, 'Vui lòng xác thực email trước khi đăng nhập.', 'EMAIL_NOT_VERIFIED');
    }
    const { passwordHash: _, ...user } = account;
    return { user, ...await issueTokens(prisma, user) };
  }

  static async refreshToken(oldRefreshToken) {
    const invalid = () => authError(401, 'Refresh token không hợp lệ hoặc đã hết hạn');
    let payload;
    try {
      payload = verifyRefreshToken(oldRefreshToken);
    } catch {
      throw invalid();
    }
    return prisma.$transaction(async (tx) => {
      const claimed = await tx.refreshToken.updateMany({
        where: {
          tokenHash: hashToken(oldRefreshToken),
          userId: payload.userId,
          revoked: false,
          expiresAt: { gt: new Date() }
        },
        data: { revoked: true }
      });
      if (!claimed.count) throw invalid();

      const user = await tx.user.findUnique({ where: { id: payload.userId }, select: publicUser });
      if (!user || !user.emailVerified) throw invalid();
      ensureActive(user);
      return issueTokens(tx, user);
    });
  }

  static async logout(refreshToken) {
    if (refreshToken) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: hashToken(refreshToken) },
        data: { revoked: true }
      });
    }
    return true;
  }

  static async forgotPassword(email) {
    await verifyPasswordResetDelivery();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || user.status === 'LOCKED') return true;

    const resetToken = generateRandomToken();
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(resetToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000)
      }
    });
    // Individual delivery outcomes stay private to avoid revealing account existence.
    void Promise.resolve(sendPasswordResetEmail({ to: user.email, fullName: user.fullName, token: resetToken }))
      .catch(error => console.warn('[Password reset] Email delivery failed', { code: error.code, responseCode: error.responseCode }));
    return true;
  }

  static async resetPassword({ token, password }) {
    const tokenHash = hashToken(token);
    const invalid = () => authError(400, 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn');
    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!record || record.used || record.expiresAt <= new Date()) throw invalid();

    const passwordHash = await bcrypt.hash(password, 10);
    const userId = record.userId;
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({
        where: { tokenHash, used: false, expiresAt: { gt: new Date() } },
        data: { used: true }
      });
      if (!claimed.count) throw invalid();
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await tx.passwordResetToken.updateMany({ where: { userId, used: false }, data: { used: true } });
      await tx.refreshToken.updateMany({ where: { userId }, data: { revoked: true } });
    });
    return true;
  }

  static async verifyOtp({ email, otp }) {
    const record = emailOtpStore.get(email);
    if (!record || Date.now() >= record.expiresAt) {
      emailOtpStore.delete(email);
      throw authError(400, 'Mã xác nhận không tồn tại hoặc đã hết hạn. Vui lòng yêu cầu gửi lại mã.');
    }
    if (record.otpHash !== hashToken(otp)) {
      record.attempts += 1;
      if (record.attempts >= 5) {
        emailOtpStore.delete(email);
        throw authError(400, 'Bạn đã nhập sai 5 lần. Vui lòng yêu cầu gửi lại mã mới.');
      }
      throw authError(400, 'Mã xác nhận không chính xác. Vui lòng kiểm tra lại email.');
    }

    emailOtpStore.delete(email);
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: record.userId, email, emailVerified: false, status: 'ACTIVE' },
        data: { emailVerified: true },
        select: publicUser
      });
      return { user, ...await issueTokens(tx, user) };
    });
  }

  static async resendOtp({ email }) {
    const user = await prisma.user.findUnique({ where: { email }, select: publicUser });
    if (!user || user.emailVerified || user.status !== 'ACTIVE') {
      throw authError(400, 'Tài khoản không cần xác thực hoặc không khả dụng.');
    }
    await sendOtp(user);
    return { message: 'Đã gửi lại mã xác thực thành công' };
  }
}
