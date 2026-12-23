import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const require = createRequire(path.join(root, 'server/package.json'));
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const ExcelJS = require('exceljs');
const { chromium } = createRequire(path.join(os.homedir(),
  '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json'))('playwright');
if (process.env.NODE_ENV !== 'test' || !process.env.DATABASE_URL?.includes('/pocketly_p0_qa?'))
  throw Error('Only isolated QA database is allowed');

const prisma = new PrismaClient();
const artifacts = path.join(root, 'docs/qa/artifacts');
const evidence = path.join(artifacts, 'P2-browser');
const apiBase = 'http://localhost:5503/api/v1';
const base = 'http://localhost:5519';
const password = 'QaP2Local123';
const users = [], checks = [], metrics = [], timings = [], errors = [];
let backend, vite, browser, page, user, wallet, category, token;
const reportPath = path.join(artifacts, process.argv.includes('--after') ? 'P2-after.json' : 'P2-before.json');

async function check(id, label, fn) {
  const start = performance.now();
  try {
    const details = await fn();
    checks.push({ id, label, status: 'PASS', ms: Math.round(performance.now() - start), details });
    console.info('PASS ' + id + ' ' + label);
  } catch (error) {
    checks.push({ id, label, status: 'FAIL', error: error.message.slice(0, 900) });
    console.info('FAIL ' + id + ' ' + label + ': ' + error.message.slice(0, 200));
    if (page) await page.screenshot({ path: path.join(evidence, 'failure-' + checks.length + '.png') }).catch(() => {});
    if (page) await page.keyboard.press('Escape').catch(() => {});
  }
}
async function startBackend() {
  backend = spawn(process.execPath, [path.join(root, 'docs/qa/scripts/p2-qa-server.mjs')], {
    cwd: path.join(root, 'server'), windowsHide: true,
    env: { ...process.env, CLIENT_URL: base, GEMINI_API_KEY: '', GROQ_API_KEY: '' },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('QA backend startup timeout')), 15000);
    backend.on('message', (message) => {
      if (message.type === 'metrics') metrics.push(message);
      if (message.type === 'ready') { clearTimeout(timer); resolve(); }
    });
    backend.once('exit', () => { clearTimeout(timer); reject(Error('QA backend exited')); });
  });
}
async function stop(child) {
  if (child && child.exitCode === null) {
    const exited = once(child, 'exit');
    child.kill();
    await exited;
  }
}
async function api(method, url, data, authenticated = true) {
  const start = performance.now();
  const response = await fetch(apiBase + url, {
    method, signal: AbortSignal.timeout(30000),
    headers: { 'Content-Type': 'application/json', ...(authenticated ? { Authorization: 'Bearer ' + token } : {}) },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  const body = await response.json();
  timings.push({ method, route: url.split('?')[0].replace(/\/[0-9a-f-]{36}/g, '/:id'), status: response.status,
    ms: Math.round(performance.now() - start) });
  assert(response.ok, method + ' ' + url.split('?')[0] + ' HTTP ' + response.status);
  return body.data;
}
async function seed() {
  user = await prisma.user.create({ data: {
    email: 'qa-p2-' + randomUUID() + '@example.invalid', fullName: 'Nguyễn Thị Ánh QA',
    passwordHash: await bcrypt.hash(password, 4), emailVerified: true,
    wallets: { create: { name: 'Tiền mặt QA', balance: 1000000000 } },
    categories: { create: { name: 'Ăn uống', type: 'EXPENSE', icon: 'Utensils', color: '#238579' } },
  }, include: { wallets: true, categories: true } });
  users.push(user.id);
  wallet = user.wallets[0]; category = user.categories[0];
  const other = await prisma.user.create({ data: {
    email: 'qa-p2-other-' + randomUUID() + '@example.invalid', fullName: 'User B QA',
    passwordHash: user.passwordHash, emailVerified: true,
    categories: { create: { name: 'Riêng tư QA', type: 'EXPENSE', icon: 'Tag', color: '#238579' } },
  }, include: { categories: true } });
  users.push(other.id);
  await prisma.transaction.create({ data: { userId: other.id, categoryId: other.categories[0].id,
    amount: 99999999, type: 'EXPENSE', note: 'P2-L-OTHER-USER' } });
  const rows = Array.from({ length: 10001 }, (_, i) => ({ id: randomUUID(), userId: user.id,
    walletId: wallet.id, categoryId: category.id, type: 'EXPENSE', amount: 1000 + i * 5,
    date: new Date(Date.UTC(2026, i % 12, i % 27 + 1, 5)),
    note: 'P2-L-' + i + ' · Quần áo Nguyễn Ánh, "QA"\n' + 'Dữ liệu tổng hợp. '.repeat(14),
  }));
  await prisma.transaction.createMany({ data: rows });
  await prisma.wallet.update({ where: { id: wallet.id }, data: {
    balance: 1000000000 - rows.reduce((sum, row) => sum + row.amount, 0),
  } });
  const session = await prisma.chatSession.create({ data: { userId: user.id, title: 'Lịch sử dài QA' } });
  await prisma.chatMessage.createMany({ data: Array.from({ length: 1200 }, (_, i) => ({
    sessionId: session.id, role: i % 2 ? 'assistant' : 'user',
    content: i % 2 ? 'Lịch sử AI không phải nguồn số liệu. '.repeat(12) : 'Giao dịch tất cả thời gian',
    createdAt: new Date(Date.now() - 2000000 + i * 1000),
  })) });
  const login = await api('POST', '/auth/login', { email: user.email, password }, false);
  token = login.accessToken;
  return { rows, session };
}
async function verifyExport(result, expected) {
  const workbook = new ExcelJS.Workbook();
  const sheet = result.format === 'excel'
    ? (await workbook.xlsx.load(result.buffer)).worksheets[0]
    : await workbook.csv.read(Readable.from([result.buffer]), { map: (value) => value });
  assert.equal(sheet.rowCount, expected.size + 1, 'Export row count including header');
  const seen = new Set(); let amount = 0;
  sheet.eachRow((row, index) => {
    if (index === 1) return;
    const id = row.getCell(1).value;
    assert(expected.has(id), 'Unexpected/foreign row in export');
    assert(!seen.has(id), 'Duplicate export row'); seen.add(id);
    const source = expected.get(id);
    assert.equal(Number(row.getCell(6).value), source.amount);
    assert.equal(row.getCell(7).value, source.note);
    amount += Number(row.getCell(6).value);
  });
  assert.equal(amount, [...expected.values()].reduce((sum, row) => sum + row.amount, 0));
  return { format: result.format, rows: seen.size, bytes: result.buffer.length, ms: result.ms };
}
async function loadTest(rows, session) {
  const expected = new Map(rows.map((row) => [row.id, row]));
  const rounds = [];
  const before = Number((await prisma.wallet.findUnique({ where: { id: wallet.id } })).balance);
  let writeCount = 0;
  for (const concurrency of [2, 4, 6]) {
    console.info('LOAD concurrency=' + concurrency);
    const results = await Promise.all([
      ...Array.from({ length: concurrency }, async (_, i) => {
        const format = i % 2 ? 'csv' : 'excel'; const start = performance.now();
        const response = await fetch(apiBase + '/transactions/export/' + format + '?search=P2-L-', {
          headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(30000),
        });
        assert.equal(response.status, 200);
        assert.match(response.headers.get('content-disposition'), /attachment/);
        const buffer = Buffer.from(await response.arrayBuffer());
        return { format, buffer, ms: Math.round(performance.now() - start) };
      }),
      ...Array.from({ length: 3 }, async () => {
        const sessionCopy = await api('POST', '/chat/sessions', {});
        const id = sessionCopy.session?.id || sessionCopy.id;
        const reply = await api('POST', '/chat/sessions/' + id + '/messages', { content: 'giao dịch nào nhiều tiền nhất' });
        assert.match(reply.assistantMessage.content, /51\.000/);
        assert(!reply.assistantMessage.content.includes('99.999.999'));
      }),
      api('POST', '/chat/sessions/' + session.id + '/messages', { content: 'giao dịch nào nhiều tiền nhất' })
        .then((reply) => assert.match(reply.assistantMessage.content, /51\.000/)),
      ...Array.from({ length: 4 }, async (_, i) => {
        await new Promise((resolve) => setTimeout(resolve, i * 80));
        await api('GET', '/health', undefined, false);
        await api('POST', '/auth/login', { email: user.email, password }, false);
        await api('POST', '/transactions', { walletId: wallet.id, categoryId: category.id,
          type: 'EXPENSE', amount: 1000, date: '2026-12-23', note: 'P2-W-' + concurrency + '-' + i });
        writeCount++;
      }),
    ]);
    const exports = [];
    for (const result of results.slice(0, concurrency)) exports.push(await verifyExport(result, expected));
    rounds.push({ concurrency, exports });
  }
  assert.equal(await prisma.transaction.count({ where: { userId: user.id, note: { startsWith: 'P2-W-' } } }), writeCount);
  assert.equal(Number((await prisma.wallet.findUnique({ where: { id: wallet.id } })).balance), before - writeCount * 1000);
  return { rounds, successfulWrites: writeCount, longHistoryMessages: 1200,
    provider: 'local deterministic stub, 150 ms; no real AI/network benchmark' };
}
async function openAppearance() {
  await page.getByRole('button', { name: 'Tùy chỉnh giao diện', exact: true }).first().click();
  return page.getByRole('dialog', { name: 'Tùy chỉnh giao diện' });
}
async function closeDialog(dialog) {
  await dialog.getByRole('button', { name: 'Đóng hộp thoại', exact: true }).click();
}
async function browserTests() {
  vite = spawn(process.execPath, [path.join(root, 'client/node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', '5519', '--strictPort'], {
    cwd: path.join(root, 'client'), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, VITE_API_BASE_URL: apiBase },
  });
  for (let i = 0; i < 50; i++) {
    if (await fetch(base).then((r) => r.ok).catch(() => false)) break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' });
  page = await context.newPage(); page.setDefaultTimeout(12000);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(base + '/login');
  await page.getByLabel('Địa chỉ email', { exact: true }).fill(user.email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL(/\/dashboard$/);
  await page.goto(base + '/transactions');
  await page.getByRole('heading', { name: 'Giao dịch', exact: true }).waitFor();
  await page.waitForLoadState('networkidle');
  for (const width of [1440, 390]) for (const mode of ['Sáng', 'Tối']) for (const motion of ['no-preference', 'reduce']) {
    await check('RESP-015', `Noel ${width}px ${mode} motion=${motion}`, async () => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      await page.emulateMedia({ reducedMotion: motion });
      const dialog = await openAppearance();
      await dialog.getByText('Noel', { exact: true }).click();
      assert(await dialog.getByRole('radio', { name: 'Noel', exact: true }).isChecked());
      await dialog.getByRole('button', { name: mode, exact: true }).click();
      await dialog.getByRole('switch', { name: 'Hiệu ứng chuyển cảnh' }).check();
      await dialog.getByRole('switch', { name: 'Tuyết rơi' }).check();
      await closeDialog(dialog);
      const state = await page.evaluate(() => {
        const snow = document.querySelector('.holiday-snow');
        const flakes = [...snow.querySelectorAll('i')];
        const headerControls = [...document.querySelectorAll('.finance-topbar button, .finance-topbar input')]
          .filter((el) => el.getBoundingClientRect().width > 0);
        return { snowDisplay: getComputedStyle(snow).display,
          visibleFlakes: flakes.filter((el) => getComputedStyle(el).display !== 'none').length,
          pointerEvents: getComputedStyle(snow).pointerEvents,
          hiddenFromAT: snow.closest('[aria-hidden]')?.getAttribute('aria-hidden'),
          coveredControls: headerControls.filter((el) => {
            const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return !el.contains(hit) && hit !== el;
          }).length,
          snowTop: snow.getBoundingClientRect().top,
          topbarBottom: document.querySelector('.finance-topbar')?.getBoundingClientRect().bottom,
          animations: document.getAnimations().filter((a) => a.playState === 'running').map((a) => ({ duration: a.effect.getTiming().duration, iterations: a.effect.getTiming().iterations })),
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
        };
      });
      assert.equal(state.pointerEvents, 'none'); assert.equal(state.hiddenFromAT, 'true');
      assert.equal(state.coveredControls, 0); assert.equal(state.overflow, false);
      if (motion === 'reduce') {
        assert.equal(state.snowDisplay, 'none');
        assert(state.animations.every((a) => a.duration <= 0.02 && a.iterations === 1));
      } else {
        assert(state.snowTop >= state.topbarBottom - 1);
        assert.equal(state.snowDisplay, 'block'); assert.equal(state.visibleFlakes, width === 390 ? 19 : 30);
      }
      await page.getByRole('button', { name: 'Thêm giao dịch', exact: true }).click();
      await closeDialog(page.getByRole('dialog', { name: 'Thêm giao dịch' }));
      await page.screenshot({ path: path.join(evidence, `noel-${width}-${mode === 'Tối' ? 'dark' : 'light'}-${motion}.png`) });
      return state;
    });
  }
  await check('RESP-015', '6x CPU throttling: settings, snow off persistence and transaction controls', async () => {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    try {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      const dialog = await openAppearance();
      await dialog.getByRole('switch', { name: 'Tuyết rơi' }).uncheck();
      await dialog.getByRole('switch', { name: 'Hiệu ứng chuyển cảnh' }).uncheck();
      await closeDialog(dialog);
      assert.equal(await page.locator('.holiday-snow').count(), 0);
      await page.reload();
      await page.getByRole('heading', { name: 'Giao dịch', exact: true }).waitFor();
      assert.equal(await page.locator('.holiday-snow').count(), 0);
      const restored = await openAppearance();
      assert.equal(await restored.getByRole('switch', { name: 'Tuyết rơi' }).isChecked(), false);
      await closeDialog(restored);
    } finally { await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); }
  });
  for (const fault of ['backend-stopped', 'offline', 'wrong-server']) {
    await check('RESP-013', fault + ': no false success, no replay, draft preserved and manual recovery', async () => {
      await page.getByText('Đã thêm giao dịch.', { exact: true }).waitFor({ state: 'hidden' });
      const before = await prisma.transaction.count({ where: { userId: user.id } });
      await page.getByRole('button', { name: 'Thêm giao dịch', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Thêm giao dịch' });
      await dialog.getByLabel('Số tiền (VND) (*)', { exact: true }).fill('123000');
      const note = 'P2-OFFLINE-' + fault;
      await dialog.getByLabel('Ghi chú chi tiết').fill(note);
      if (fault === 'backend-stopped') await stop(backend);
      else if (fault === 'offline') await context.setOffline(true);
      else await page.route(apiBase + '/**', (route) => route.abort('connectionrefused'));
      try {
        await dialog.getByRole('button', { name: 'Tạo giao dịch', exact: true }).click();
        await dialog.getByRole('alert').waitFor();
        const message = await dialog.getByRole('alert').innerText();
        assert.equal(await dialog.getByLabel('Ghi chú chi tiết').inputValue(), note);
        assert.equal(await prisma.transaction.count({ where: { userId: user.id } }), before);
        assert.equal(await page.getByText('Đã thêm giao dịch.', { exact: true }).count(), 0);
        await page.screenshot({ path: path.join(evidence, fault + '.png') });
        assert.match(message, /kết nối|máy chủ|kiểm tra.*lưu/i, 'Need actionable Vietnamese connectivity guidance; actual: ' + message);
      } finally {
        if (fault === 'backend-stopped') await startBackend();
        else if (fault === 'offline') await context.setOffline(false);
        else await page.unroute(apiBase + '/**');
      }
      await page.waitForTimeout(800);
      assert.equal(await prisma.transaction.count({ where: { userId: user.id, note } }), 0, 'Must not auto-replay');
      await dialog.getByRole('button', { name: 'Tạo giao dịch', exact: true }).click();
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(await prisma.transaction.count({ where: { userId: user.id, note } }), 1);
    });
    // A failed assertion must not leave a dialog blocking the next independent variant.
    await page.keyboard.press('Escape');
  }
  assert.equal(errors.length, 0, 'Browser exceptions');
}

try {
  await fs.mkdir(evidence, { recursive: true });
  await startBackend();
  const fixture = await seed();
  if (!process.argv.includes('--browser-only'))
    await check('SYS-014', '10001 transactions: concurrent CSV/XLSX exports, long-history chat, login and writes',
      () => loadTest(fixture.rows, fixture.session));
  await browserTests();
} catch (error) {
  checks.push({ id: 'RUNNER', status: 'FAIL', error: error.message.slice(0, 900) });
  console.error('RUNNER FAIL ' + error.message.slice(0, 200));
} finally {
  if (browser) await browser.close();
  await stop(vite); await stop(backend);
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  const remainingFixtures = await prisma.user.count({ where: { id: { in: users } } });
  await prisma.$disconnect();
  const stats = (values) => {
    const sorted = [...values].sort((a, b) => a - b);
    return { count: sorted.length, p95: sorted[Math.max(0, Math.ceil(sorted.length * .95) - 1)] ?? null, max: sorted.at(-1) ?? null };
  };
  await fs.writeFile(reportPath, JSON.stringify({
    generatedAt: new Date().toISOString(), checks, apiTimings: timings,
    latencyMs: stats(timings.map((r) => r.ms)),
    resources: { samples: metrics.length, peakRssMiB: Math.round(Math.max(0, ...metrics.map((m) => m.rss)) / 1048576),
      peakHeapMiB: Math.round(Math.max(0, ...metrics.map((m) => m.heapUsed)) / 1048576),
      cpuMs: Math.round(metrics.reduce((sum, m) => sum + m.cpuMs, 0)),
      eventLoopMaxMs: Math.round(Math.max(0, ...metrics.map((m) => m.eventLoopMaxMs))) },
    pageErrors: errors, remainingFixtures,
    limitations: ['Loopback network failure emulation is not a real Wi-Fi/QR/mobile test.',
      '6x Chrome CPU throttling is not validation on a physical low-end device.',
      'AI provider is a deterministic local stub; no real-provider performance claim.',
      'Reported timing is observational, not an agreed performance SLO.'],
  }, null, 2));
  console.info('Evidence: ' + path.relative(root, reportPath));
}
if (checks.some((row) => row.status === 'FAIL')) process.exitCode = 1;
