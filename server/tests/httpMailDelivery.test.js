import { afterAll, beforeEach, expect, it, jest } from '@jest/globals';

const smtpSend = jest.fn();
jest.unstable_mockModule('nodemailer', () => ({
  default: { createTransport: () => ({ verify: jest.fn(), sendMail: smtpSend }) }
}));
const originalEnv = process.env;
const originalFetch = global.fetch;
const fetchMock = jest.fn();
const { sendOtpEmail, sendPasswordResetEmail, verifyPasswordResetDelivery } = await import('../src/utils/mailer.js');

beforeEach(() => {
  process.env = { ...originalEnv, MAIL_PROVIDER: 'brevo', BREVO_API_KEY: 'test-key',
    MAIL_FROM: 'sender@example.com', PASSWORD_RESET_PUBLIC_URL: 'https://pocketly.example.com' };
  global.fetch = fetchMock;
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({ messageId: 'test-message' }) });
  smtpSend.mockReset();
});
afterAll(() => { process.env = originalEnv; global.fetch = originalFetch; });

it('sends OTP over HTTPS with the configured sender', async () => {
  await expect(sendOtpEmail({ to: 'recipient@example.com', fullName: 'Nguyễn An', otp: '123456' }))
    .resolves.toEqual({ messageId: 'test-message' });
  const [url, options] = fetchMock.mock.lastCall;
  expect(url).toBe('https://api.brevo.com/v3/smtp/email');
  expect(JSON.parse(options.body)).toMatchObject({
    sender: { email: 'sender@example.com', name: 'Pocketly' },
    to: [{ email: 'recipient@example.com' }], htmlContent: expect.stringContaining('123456')
  });
  expect(smtpSend).not.toHaveBeenCalled();
});

it('retains the public reset link and propagates HTTP delivery failures', async () => {
  await sendPasswordResetEmail({ to: 'recipient@example.com', token: 'sample' });
  expect(JSON.parse(fetchMock.mock.lastCall[1].body).htmlContent)
    .toContain('https://pocketly.example.com/reset-password#token=sample');
  fetchMock.mockResolvedValueOnce({ ok: false, status: 429 });
  await expect(sendPasswordResetEmail({ to: 'recipient@example.com', token: 'sample' }))
    .rejects.toHaveProperty('code', 'MAIL_HTTP_429');
});

it('checks the provider without sending an email and rejects missing credentials', async () => {
  await verifyPasswordResetDelivery();
  expect(fetchMock).toHaveBeenCalledWith('https://api.brevo.com/v3/account', expect.any(Object));
  delete process.env.BREVO_API_KEY;
  await expect(sendOtpEmail({ to: 'recipient@example.com', otp: '123456' }))
    .rejects.toHaveProperty('statusCode', 503);
});
