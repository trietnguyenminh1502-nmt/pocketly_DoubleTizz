import bcrypt from 'bcryptjs';
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { prisma } from '../config/prisma.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class UserService {
  /**
   * Lấy thông tin chi tiết user
   */
  static async getProfile(userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        avatarUrl: true,
        role: true,
        status: true,
        currency: true,
        emailVerified: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      const err = new Error('Không tìm thấy người dùng');
      err.statusCode = 404;
      throw err;
    }

    return user;
  }

  /**
   * Cập nhật thông tin profile (họ tên, tiền tệ)
   */
  static async updateProfile(userId, { fullName, currency }) {
    const updateData = {};
    if (fullName) updateData.fullName = fullName.trim();
    if (currency) updateData.currency = currency.toUpperCase().trim();

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        fullName: true,
        email: true,
        avatarUrl: true,
        role: true,
        status: true,
        currency: true,
        emailVerified: true,
        updatedAt: true,
      },
    });

    return updatedUser;
  }

  /**
   * Cập nhật ảnh đại diện
   */
  static async updateAvatar(userId, file) {
    if (!file) {
      const err = new Error('Vui lòng chọn file ảnh để tải lên');
      err.statusCode = 400;
      throw err;
    }

    try {
      const image = sharp(await fs.promises.readFile(file.path), {
        failOn: 'error',
        limitInputPixels: 25000000,
        animated: true,
      });
      const metadata = await image.metadata();
      const formats = {
        jpeg: { mime: 'image/jpeg', extensions: ['.jpg', '.jpeg'] },
        png: { mime: 'image/png', extensions: ['.png'] },
        webp: { mime: 'image/webp', extensions: ['.webp'] },
        gif: { mime: 'image/gif', extensions: ['.gif'] },
      };
      const expected = formats[metadata.format];
      if (
        !expected ||
        expected.mime !== file.mimetype ||
        !expected.extensions.includes(path.extname(file.originalname).toLowerCase()) ||
        file.size > 3 * 1024 * 1024
      ) {
        throw new Error('Invalid avatar format');
      }
      // Decode pixels too: a plausible image header alone is not sufficient.
      await image.raw().toBuffer();
    } catch {
      await fs.promises.unlink(file.path).catch(() => {});
      throw Object.assign(
        new Error('Ảnh không hợp lệ, bị hỏng hoặc không khớp định dạng JPEG/PNG/WebP/GIF'),
        { statusCode: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { avatarUrl: true },
    });
    const avatarUrl = `/uploads/avatars/${file.filename}`;
    let updated;
    try {
      updated = await prisma.user.update({
        where: { id: userId },
        data: { avatarUrl },
        select: { id: true, fullName: true, avatarUrl: true },
      });
    } catch (error) {
      await fs.promises.unlink(file.path).catch(() => {});
      throw error;
    }
    // The previous image remains available until its replacement is committed.
    if (user?.avatarUrl?.startsWith('/uploads/avatars/')) {
      const oldPath = path.resolve(
        __dirname,
        '../../uploads/avatars',
        path.basename(user.avatarUrl)
      );
      await fs.promises.unlink(oldPath).catch(() => {});
    }
    return updated;
  }

  /**
   * Đổi mật khẩu
   */
  static async changePassword(userId, { currentPassword, newPassword }) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      const err = new Error('Người dùng không tồn tại');
      err.statusCode = 404;
      throw err;
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      const err = new Error('Mật khẩu hiện tại không chính xác');
      err.statusCode = 400;
      throw err;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    // Thu hồi toàn bộ refresh token cũ để bảo vệ tài khoản
    await prisma.refreshToken.updateMany({
      where: { userId },
      data: { revoked: true },
    });

    return true;
  }

  /**
   * Xóa tài khoản người dùng (Cascade sẽ tự động dọn dẹp các bảng phụ thuộc)
   */
  static async deleteAccount(userId) {
    await prisma.user.delete({
      where: { id: userId },
    });
    return true;
  }
}
