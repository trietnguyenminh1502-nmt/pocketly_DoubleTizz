import { spawn } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const require = createRequire(path.join(root, 'package.json'));
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
if (!process.env.DATABASE_URL?.includes('/pocketly_p0_qa?')) throw Error('QA database only');
const prisma = new PrismaClient();
const users = [];
const checks = [];
const mails = [];
let mailMode = 'success',
  releaseMail,
  child;
const apiBase = 'http://127.0.0.1:5502/api/v1';
const env = {
  ...process.env,
  NODE_ENV: 'test',
  TZ: 'Asia/Ho_Chi_Minh',
  PORT: '5502',
  CLIENT_URL: 'http://localhost:5518',
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '2526',
  SMTP_SECURE: 'false',
  SMTP_USER: 'qa@example.invalid',
  SMTP_PASS: 'qa-local-only',
};
const smtp = net.createServer((socket) => {
  socket.setEncoding('utf8');
  socket.write('220 QA SMTP\r\n');
  let pending = '',
    inData = false,
    lines = [];
  socket.on('data', (chunk) => {
    pending += chunk;
    let split;
    while ((split = pending.indexOf('\r\n')) >= 0) {
      const line = pending.slice(0, split);
      pending = pending.slice(split + 2);
      if (inData) {
        if (line === '.') {
          inData = false;
          const raw = lines.join('\r\n');
          lines = [];
          mails.push(raw);
          const deliver = () => socket.write('250 QA accepted\r\n');
          if (mailMode === 'fail') socket.write('451 QA temporary failure\r\n');
          else if (mailMode === 'delay') releaseMail = deliver;
          else deliver();
        } else lines.push(line);
      } else if (/^EHLO|^HELO/.test(line)) socket.write('250-QA\r\n250 AUTH PLAIN\r\n');
      else if (/^AUTH/.test(line)) socket.write('235 QA authenticated\r\n');
      else if (/^DATA/.test(line)) {
        inData = true;
        socket.write('354 Send data\r\n');
      } else if (/^QUIT/.test(line)) {
        socket.end('221 bye\r\n');
      } else socket.write('250 OK\r\n');
    }
  });
  socket.on('error', () => {});
});
async function start() {
  child = spawn(process.execPath, [path.join(root, 'docs/qa/scripts/qa-server.mjs')], {
    cwd: path.join(root, 'server'),
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let stderr = '';
  child.stderr.on('data', (data) => {
    stderr += data.toString();
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Error('QA backend startup timeout ' + stderr.slice(-200))),
      15000
    );
    child.stdout.on('data', (data) => {
      if (data.toString().includes('QA_READY')) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.once('exit', () => {
      clearTimeout(timer);
      reject(Error('QA backend exited before ready'));
    });
  });
}
async function stop() {
  if (child && child.exitCode === null) {
    const exited = once(child, 'exit');
    child.kill();
    await exited;
  }
}
async function call(method, url, data, headers = {}) {
  const response = await fetch(apiBase + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  return {
    status: response.status,
    body: await response.json(),
    cookie: response.headers.get('set-cookie')?.split(';')[0],
  };
}
async function check(ids, label, fn) {
  try {
    await fn();
    checks.push({ ids, label, status: 'PASS' });
    console.log('PASS ' + ids + ' ' + label);
  } catch (e) {
    checks.push({ ids, label, status: 'FAIL', error: e.message });
    throw e;
  }
}
const decoded = (raw) =>
  raw
    .replace(/=\r\n/g, '')
    .replace(/=([A-F0-9]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\r\n[ \t]+/g, '')
    .replace(/=\?UTF-8\?B\?([^?]+)\?=/gi, (_, b64) => Buffer.from(b64, 'base64').toString());
function otp() {
  const subject = decoded(mails.at(-1))
    .split('\r\n')
    .find((l) => /^Subject:/i.test(l));
  const match = subject?.match(/(?:^|\D)(\d{6})(?:\D|$)/);
  assert(match, 'SMTP must contain a six digit OTP');
  return match[1];
}
async function newUser(emailVerified = true) {
  const user = await prisma.user.create({
    data: {
      email: 'qa-runtime-' + Date.now() + '-' + users.length + '@example.com',
      fullName: 'Nguyễn runtime QA',
      passwordHash: await bcrypt.hash('QaCompletion123', 4),
      emailVerified,
      wallets: { create: { name: 'QA cash', balance: 1000000 } },
      categories: {
        create: { name: 'QA expense', type: 'EXPENSE', icon: 'Tag', color: '#238579' },
      },
    },
    include: { wallets: true, categories: true },
  });
  users.push(user.id);
  return user;
}
try {
  await new Promise((resolve) => smtp.listen(2526, '127.0.0.1', resolve));
  await start();
  const owner = await newUser(),
    unverified = await newUser(false);
  const login = await call('POST', '/auth/login', {
    email: owner.email,
    password: 'QaCompletion123',
  });
  assert.equal(login.status, 200);
  const authorization = 'Bearer ' + login.body.data.accessToken;
  const category = owner.categories[0];
  const wallet = owner.wallets[0];
  const created = await call(
    'POST',
    '/transactions',
    {
      walletId: wallet.id,
      categoryId: category.id,
      type: 'EXPENSE',
      amount: 100000,
      date: '2026-12-23',
      note: 'Runtime persists',
    },
    { Authorization: authorization }
  );
  assert.equal(created.status, 201);
  const form = new FormData();
  form.append(
    'avatar',
    new Blob([await fs.readFile(path.join(root, 'docs/qa/fixtures/avatar.png'))], {
      type: 'image/png',
    }),
    'qa.png'
  );
  const avatarResponse = await fetch(apiBase + '/users/avatar', {
    method: 'POST',
    headers: { Authorization: authorization },
    body: form,
  });
  assert.equal(avatarResponse.status, 200);
  const avatar = (await avatarResponse.json()).data.user.avatarUrl;
  const sent = await call('POST', '/auth/resend-otp', { email: unverified.email });
  assert.equal(sent.status, 200);
  const oldOtp = otp();
  await stop();
  await start();
  await check(
    'SYS-016',
    'restart preserves ledger, cookie refresh and avatar; old in-memory OTP requires resend',
    async () => {
      const refreshed = await call('POST', '/auth/refresh-token', {}, { Cookie: login.cookie });
      assert.equal(refreshed.status, 200);
      const r = await call('GET', '/transactions', undefined, {
        Authorization: 'Bearer ' + refreshed.body.data.accessToken,
      });
      assert.equal(r.status, 200);
      assert(r.body.data.transactions.some((tx) => tx.id === created.body.data.transaction.id));
      assert.equal((await fetch('http://127.0.0.1:5502' + avatar)).status, 200);
      assert.equal(
        (await call('POST', '/auth/verify-otp', { email: unverified.email, otp: oldOtp })).status,
        400
      );
      assert.equal(
        (await call('POST', '/auth/resend-otp', { email: unverified.email })).status,
        200
      );
      assert.equal(
        (await call('POST', '/auth/verify-otp', { email: unverified.email, otp: otp() })).status,
        200
      );
    }
  );
  await check(
    'AUTH-017',
    'local SMTP captures reset link for configured environment; public response does not reveal account existence',
    async () => {
      const existing = await call('POST', '/auth/forgot-password', { email: owner.email });
      for (
        let i = 0;
        i < 100 && !mails.some((m) => decoded(m).includes('/reset-password#token='));
        i++
      )
        await new Promise((resolve) => setTimeout(resolve, 25));
      const reset = mails.map(decoded).find((m) => m.includes('/reset-password#token='));
      assert(reset?.includes('http://localhost:5518/reset-password#token='));
      assert(/#token=[a-f0-9]{64}/.test(reset));
      const count = mails.length;
      const absent = await call('POST', '/auth/forgot-password', {
        email: 'absent-' + Date.now() + '@example.com',
      });
      assert.equal(existing.status, 200);
      assert.deepEqual(absent.body, existing.body);
      assert.equal(mails.length, count);
    }
  );
  await check(
    'AUTH-009 SYS-015',
    'real nodemailer transport reports SMTP failure and can recover using resend',
    async () => {
      const candidate = await newUser(false);
      mailMode = 'fail';
      assert.equal(
        (await call('POST', '/auth/resend-otp', { email: candidate.email })).status,
        503
      );
      const failed = otp();
      assert.equal(
        (await call('POST', '/auth/verify-otp', { email: candidate.email, otp: failed })).status,
        400
      );
      mailMode = 'success';
      assert.equal(
        (await call('POST', '/auth/resend-otp', { email: candidate.email })).status,
        200
      );
      assert.equal(
        (await call('POST', '/auth/verify-otp', { email: candidate.email, otp: otp() })).status,
        200
      );
    }
  );
  await check(
    'AUTH-009',
    'slow SMTP response keeps request pending and account unverified until user verifies OTP',
    async () => {
      const candidate = await newUser(false);
      mailMode = 'delay';
      releaseMail = undefined;
      let completed = false;
      const pending = call('POST', '/auth/resend-otp', { email: candidate.email }).then((r) => {
        completed = true;
        return r;
      });
      for (let i = 0; i < 100 && !releaseMail; i++)
        await new Promise((resolve) => setTimeout(resolve, 25));
      assert(releaseMail);
      assert.equal(completed, false);
      assert.equal(
        (await prisma.user.findUnique({ where: { id: candidate.id } })).emailVerified,
        false
      );
      mailMode = 'success';
      releaseMail();
      assert.equal((await pending).status, 200);
    }
  );
} finally {
  await stop();
  smtp.close();
  for (const userId of users) {
    const dir = path.join(root, 'server/uploads/avatars');
    for (const name of await fs.readdir(dir).catch(() => []))
      if (name.startsWith('avatar-' + userId + '-')) await fs.unlink(path.join(dir, name));
  }
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
  await fs.writeFile(
    path.join(root, 'docs/qa/artifacts/P1-runtime-results.json'),
    JSON.stringify({ checks }, null, 2)
  );
}
