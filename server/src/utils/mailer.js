import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { passwordResetOrigin, passwordResetUrl } from './passwordResetUrl.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

// Tạo transporter dùng SMTP thật (Gmail) từ biến môi trường
const smtpTransporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,       // smtp.gmail.com
  port: Number(process.env.SMTP_PORT), // 587
  secure: process.env.SMTP_SECURE === 'true', // false cho port 587
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS      // app password
  },
  connectionTimeout: 8000,
  greetingTimeout: 8000,
  socketTimeout: 12000
});

const usesBrevo = () => process.env.MAIL_PROVIDER === 'brevo';
const senderEmail = () => process.env.MAIL_FROM?.trim() || process.env.SMTP_USER?.trim();

async function brevoRequest(route, options = {}) {
  const response = await fetch(`https://api.brevo.com/v3/${route}`, {
    ...options,
    headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw Object.assign(new Error('Dịch vụ email chưa sẵn sàng.'), { code: `MAIL_HTTP_${response.status}` });
  return response.json();
}

const transporter = {
  verify: () => usesBrevo() ? brevoRequest('account') : smtpTransporter.verify(),
  sendMail: async message => {
    if (!usesBrevo()) return smtpTransporter.sendMail(message);
    if (!process.env.BREVO_API_KEY?.trim() || !senderEmail()) throw unavailable();
    return brevoRequest('smtp/email', {
      method: 'POST',
      body: JSON.stringify({
        sender: { email: senderEmail(), name: 'Pocketly' },
        to: [{ email: message.to }],
        subject: message.subject,
        htmlContent: message.html
      })
    });
  }
};

const unavailable = () => Object.assign(new Error('Dịch vụ gửi email đặt lại mật khẩu đang gián đoạn. Vui lòng thử lại sau ít phút.'), { statusCode: 503 });
let readiness;
let pendingCheck;

export async function verifyPasswordResetDelivery() {
  try {
    passwordResetOrigin();
  } catch {
    console.warn('[Password reset] Invalid web origin configuration');
    throw unavailable();
  }
  const port = Number(process.env.SMTP_PORT);
  const mailConfigured = usesBrevo()
    ? process.env.BREVO_API_KEY?.trim() && senderEmail()
    : process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim() &&
      Number.isInteger(port) && port >= 1 && port <= 65535;
  if (!mailConfigured) throw unavailable();

  // Probe the transport independently of the address entered by the user.
  if (!readiness || readiness.expires <= Date.now()) {
    if (!pendingCheck) {
      pendingCheck = transporter.verify().then(() => {
        readiness = { available: true, expires: Date.now() + 30000 };
      }).catch(error => {
        console.warn('[Password reset] SMTP readiness failed', { code: error.code, responseCode: error.responseCode });
        readiness = { available: false, expires: Date.now() + 10000 };
      }).finally(() => { pendingCheck = undefined; });
    }
    await pendingCheck;
  }
  if (!readiness?.available) throw unavailable();
}

export const sendPasswordResetEmail = async ({ to, fullName, token }) => {
  const resetUrl = passwordResetUrl(token);
  const safeName = String(fullName || 'bạn').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  const info = await transporter.sendMail({
    from: `"Pocketly 🌿" <${process.env.SMTP_USER}>`,
    to,
    subject: 'Yêu cầu đặt lại mật khẩu Pocketly',
    html: `
        <div style="font-family: sans-serif; max-width: 540px; margin: 0 auto; padding: 24px; border: 1px solid #E8E2D6; border-radius: 16px; background-color: #F6F2EA;">
          <h2 style="color: #123D2F;">Yêu cầu đặt lại mật khẩu</h2>
          <p style="color: #16211C; font-size: 15px;">Xin chào <strong>${safeName}</strong>, chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản Pocketly của bạn.</p>
          <div style="text-align: center; margin: 28px 0;">
            <a href="${resetUrl}" style="background-color: #FF6A2B; color: #FFFFFF; padding: 12px 28px; text-decoration: none; border-radius: 9999px; font-weight: bold; display: inline-block;">
              Đặt lại mật khẩu
            </a>
          </div>
          <p style="color: #666; font-size: 13px;">Liên kết này có hiệu lực trong <strong>1 giờ</strong>.</p>
          <p style="color: #666; font-size: 13px;">Link: <a href="${resetUrl}" style="color: #FF6A2B;">${resetUrl}</a></p>
          <p style="color: #aaa; font-size: 12px; margin-top: 24px;">Nếu bạn không gửi yêu cầu này, vui lòng bỏ qua email và mật khẩu của bạn sẽ không thay đổi.</p>
        </div>
    `
  });
  return { messageId: info.messageId };
};

export const sendOtpEmail = async ({ to, fullName, otp }) => {
  try {
    const info = await transporter.sendMail({
      from: `"Pocketly 🌿" <${process.env.SMTP_USER}>`,
      to,
      subject: `[Pocketly] Mã xác thực tài khoản của bạn: ${otp}`,
      html: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px; border: 1px solid #E8E2D6; border-radius: 20px; background-color: #F6F2EA;">
          <div style="text-align: center; margin-bottom: 24px;">
            <span style="font-size: 28px; font-weight: 800; color: #123D2F; letter-spacing: -0.5px;">🌿 Pocketly</span>
          </div>
          <h2 style="color: #123D2F; font-size: 20px; margin-bottom: 12px;">Chào ${fullName || 'bạn'}!</h2>
          <p style="color: #16211C; font-size: 15px; line-height: 1.6;">
            Cảm ơn bạn đã đăng ký tài khoản tại <strong>Pocketly</strong>. Để hoàn tất đăng ký, vui lòng nhập mã xác thực 6 số bên dưới:
          </p>
          <div style="text-align: center; margin: 28px 0;">
            <span style="display: inline-block; font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #123D2F; background: #FFFFFF; padding: 14px 28px; border-radius: 14px; border: 2px dashed #D4F05A; font-family: monospace;">
              ${otp}
            </span>
          </div>
          <p style="color: #5C6B64; font-size: 13px; line-height: 1.5; margin-bottom: 8px;">
            ⏱ Mã xác thực này có hiệu lực trong vòng <strong>10 phút</strong>.
          </p>
          <p style="color: #888; font-size: 12px; margin-top: 24px; border-top: 1px solid #E0D9CC; padding-top: 16px;">
            Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email hoặc liên hệ với chúng tôi để được trợ giúp.
          </p>
        </div>
      `
    });

    console.info('Đã gửi email OTP.');
    return { messageId: info.messageId };
  } catch (error) {
    console.error('❌ Lỗi khi gửi email OTP:', error.message);
    throw error;
  }
};
