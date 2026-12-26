import { jest } from '@jest/globals';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { prisma } from '../src/config/prisma.js';

const sendOtpEmail = jest.fn();
const sendPasswordResetEmail = jest.fn();
const verifyPasswordResetDelivery = jest.fn();
jest.unstable_mockModule('../src/utils/mailer.js', () => ({ sendOtpEmail, sendPasswordResetEmail, verifyPasswordResetDelivery }));
const { default: app } = await import('../src/app.js');

const register = async () => {
  const credentials = { email: `${randomUUID()}@example.com`, password: 'TestPassword123' };
  const result = await request(app).post('/api/v1/auth/register')
    .send({ ...credentials, fullName: 'Session Test' }).expect(201);
  registered.push(result.body.data.user.id);
  return credentials;
};

const registered = [];
afterAll(async () => {
  await prisma.user.deleteMany({ where: { id: { in: registered } } });
  await prisma.$disconnect();
});

it('requires OTP before login and rotates only HttpOnly cookies', async () => {
  const credentials = await register();
  const denied = await request(app).post('/api/v1/auth/login').send(credentials).expect(403);
  expect(denied.body.errors.code).toBe('EMAIL_NOT_VERIFIED');
  expect(denied.headers['set-cookie']).toBeUndefined();

  const { otp } = sendOtpEmail.mock.lastCall[0];
  const verified = await request(app).post('/api/v1/auth/verify-otp')
    .send({ email: credentials.email, otp }).expect(200);
  expect(verified.body.data.user.emailVerified).toBe(true);
  expect(verified.body.data).not.toHaveProperty('refreshToken');
  expect(verified.headers['set-cookie'][0]).toContain('HttpOnly');
  await request(app).post('/api/v1/auth/resend-otp').send({ email: credentials.email }).expect(400);

  const login = await request(app).post('/api/v1/auth/login').send(credentials).expect(200);
  expect(login.body.data).not.toHaveProperty('refreshToken');
  expect(login.headers['set-cookie'][0]).toContain('HttpOnly');
  const cookie = login.headers['set-cookie'][0].split(';')[0];
  const refresh = () => request(app).post('/api/v1/auth/refresh-token');
  await refresh().send({ refreshToken: cookie.split('=')[1] }).expect(401);
  const renewed = await refresh().set('Cookie', cookie).expect(200);
  expect(renewed.body.data).toHaveProperty('accessToken');
  expect(renewed.body.data).not.toHaveProperty('refreshToken');
  await refresh().set('Cookie', cookie).expect(401);
  const rotated = renewed.headers['set-cookie'][0].split(';')[0];
  await request(app).post('/api/v1/auth/logout').set('Cookie', rotated).expect(200);
  await refresh().set('Cookie', rotated).expect(401);
});

it('delivers reset tokens only by email, allows one use, and revokes existing sessions', async () => {
  const { email } = await register();
  const { otp } = sendOtpEmail.mock.lastCall[0];
  const session = await request(app).post('/api/v1/auth/verify-otp').send({ email, otp }).expect(200);
  const forgot = await request(app).post('/api/v1/auth/forgot-password').send({ email }).expect(200);
  const { token } = sendPasswordResetEmail.mock.lastCall[0];
  expect(JSON.stringify(forgot.body)).not.toContain(token);
  await request(app).post('/api/v1/auth/check-reset-status').send({ email }).expect(404);
  await request(app).get('/api/v1/auth/confirm-reset').expect(404);

  const reset = () => request(app).post('/api/v1/auth/reset-password')
    .send({ token, password: 'UpdatedPassword123' });
  const responses = await Promise.all([reset(), reset()]);
  expect(responses.map((response) => response.status).sort()).toEqual([200, 400]);
  await request(app).post('/api/v1/auth/refresh-token')
    .set('Cookie', session.headers['set-cookie'][0].split(';')[0]).expect(401);
});

it('returns the same SMTP outage message for registered and unknown addresses', async () => {
  const { email } = await register();
  const reset = (address) => request(app).post('/api/v1/auth/forgot-password').send({ email: address });
  const unavailable = Object.assign(new Error('Dịch vụ gửi email đặt lại mật khẩu đang gián đoạn.'), { statusCode: 503 });
  sendPasswordResetEmail.mockClear();
  verifyPasswordResetDelivery.mockRejectedValueOnce(unavailable).mockRejectedValueOnce(unavailable);
  const registered = await reset(email).expect(503);
  const unknown = await reset(`${randomUUID()}@example.com`).expect(503);
  expect(registered.body).toEqual(unknown.body);
  expect(registered.body.message).toContain('gửi email đặt lại mật khẩu đang gián đoạn');
  expect(sendPasswordResetEmail).not.toHaveBeenCalled();
  await reset(email).expect(200);
  expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);
});

it('keeps a recipient-specific SMTP failure private and avoids claiming delivery', async () => {
  const { email } = await register();
  sendPasswordResetEmail.mockRejectedValueOnce(Object.assign(new Error('Private SMTP details'), { code: 'EENVELOPE' }));
  const reset = (address) => request(app).post('/api/v1/auth/forgot-password').send({ email: address }).expect(200);
  const registered = await reset(email);
  const unknown = await reset(`${randomUUID()}@example.com`);
  expect(registered.body).toEqual(unknown.body);
  expect(registered.body.message).toContain('Đã tiếp nhận yêu cầu');
  expect(JSON.stringify(registered.body)).not.toMatch(/Private SMTP|đã được gửi/);
});
