import { afterAll, expect, it, jest } from '@jest/globals';
import { passwordResetUrl } from '../src/utils/passwordResetUrl.js';

const verify = jest.fn();
const sendMail = jest.fn();
jest.unstable_mockModule('nodemailer', () => ({ default: { createTransport: () => ({ verify, sendMail }) } }));
const { verifyPasswordResetDelivery, sendPasswordResetEmail } = await import('../src/utils/mailer.js');

const originalEnv = process.env;
afterAll(() => { process.env = originalEnv; });

it('prefers the configured HTTPS web origin and keeps the token in the fragment', () => {
  const token = 'sample+token#';
  const url = new URL(passwordResetUrl(token, {
    PASSWORD_RESET_PUBLIC_URL: 'https://pocketly.example.com/',
    CLIENT_URL: 'http://192.168.1.10:5173',
  }));
  expect(url.origin).toBe('https://pocketly.example.com');
  expect(url.pathname).toBe('/reset-password');
  expect(url.search).toBe('');
  expect(new URLSearchParams(url.hash.slice(1)).get('token')).toBe(token);
  expect(passwordResetUrl('test', { CLIENT_URL: 'http://localhost:5173/' })).toBe('http://localhost:5173/reset-password#token=test');
});

it.each([
  { NODE_ENV: 'production' },
  { NODE_ENV: 'production', CLIENT_URL: 'http://localhost:5173' },
  { PASSWORD_RESET_PUBLIC_URL: 'http://pocketly.example.com' },
  { PASSWORD_RESET_PUBLIC_URL: 'https://pocketly.example.com/some-path' },
  { PASSWORD_RESET_PUBLIC_URL: 'https://name:pass@pocketly.example.com' },
])('rejects unsupported reset origin configurations: %o', (env) => {
  expect(() => passwordResetUrl('test', env)).toThrow();
});

it('reports transport unavailability, coalesces probes, and recovers after the short cache window', async () => {
  process.env = { ...originalEnv, NODE_ENV: 'test', PASSWORD_RESET_PUBLIC_URL: 'https://pocketly.example.com',
    SMTP_HOST: 'smtp.example.invalid', SMTP_PORT: '587', SMTP_USER: 'qa@example.invalid', SMTP_PASS: 'test-only' };
  jest.useFakeTimers();
  try {
    verify.mockRejectedValueOnce(Object.assign(new Error('Private SMTP details'), { code: 'EAUTH' })).mockResolvedValueOnce(true);
    const results = await Promise.allSettled([verifyPasswordResetDelivery(), verifyPasswordResetDelivery()]);
    for (const result of results) expect(result).toMatchObject({ status: 'rejected', reason: { statusCode: 503 } });
    await expect(verifyPasswordResetDelivery()).rejects.toHaveProperty('statusCode', 503);
    expect(verify).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(10001);
    await expect(verifyPasswordResetDelivery()).resolves.toBeUndefined();
    expect(verify).toHaveBeenCalledTimes(2);
  } finally {
    jest.useRealTimers();
  }
});

it('uses the configured link in the email and exposes delivery failure to the caller', async () => {
  process.env = { ...originalEnv, PASSWORD_RESET_PUBLIC_URL: 'https://pocketly.example.com' };
  const deliveryError = new Error('SMTP rejected the recipient');
  sendMail.mockRejectedValueOnce(deliveryError);
  await expect(sendPasswordResetEmail({ to: 'qa@example.invalid', fullName: 'A & B', token: 'sample' })).rejects.toBe(deliveryError);
  expect(sendMail.mock.lastCall[0].html).toContain('https://pocketly.example.com/reset-password#token=sample');
  expect(sendMail.mock.lastCall[0].html).toContain('A &amp; B');
});
