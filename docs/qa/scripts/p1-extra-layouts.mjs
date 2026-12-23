import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const require = createRequire(path.join(root, 'package.json'));
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const pw = createRequire(
  path.join(
    os.homedir(),
    '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json'
  )
);
const { chromium } = pw('playwright');
if (!process.env.DATABASE_URL?.includes('/pocketly_p0_qa?')) throw Error('QA database only');
const prisma = new PrismaClient(),
  users = [],
  checks = [],
  layouts = [],
  httpFailures = [],
  pageErrors = [];
const base = 'http://localhost:5518',
  password = 'QaCompletion123';
let child, browser;
const artifact = path.join(root, 'docs/qa/artifacts');
async function check(ids, label, operation) {
  try {
    await operation();
    checks.push({ ids, label, status: 'PASS' });
    console.info('PASS ' + ids + ' ' + label);
  } catch (error) {
    checks.push({ ids, label, status: 'FAIL', error: error.message.slice(0, 1000) });
    console.info('FAIL ' + ids + ' ' + label + ' ' + error.message.slice(0, 150));
  }
}
async function start() {
  child = spawn(process.execPath, [path.join(root, 'docs/qa/scripts/qa-server.mjs')], {
    cwd: path.join(root, 'server'),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      TZ: 'Asia/Ho_Chi_Minh',
      PORT: '5502',
      CLIENT_URL: base,
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: '9',
      SMTP_USER: 'qa@example.invalid',
      SMTP_PASS: 'qa-local-only',
      GEMINI_API_KEY: '',
      GROQ_API_KEY: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('QA server timeout')), 15000);
    child.stdout.on('data', (data) => {
      if (data.toString().includes('QA_READY')) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.once('exit', () => {
      clearTimeout(timer);
      reject(Error('QA server exited'));
    });
  });
}
async function seed(role = 'USER') {
  const user = await prisma.user.create({
    data: {
      email: 'qa-extra-layouts-' + Date.now() + '-' + users.length + '@example.com',
      fullName: 'Nguyễn QA giao diện',
      passwordHash: await bcrypt.hash(password, 4),
      emailVerified: true,
      role,
      wallets: { create: { name: 'Tiền mặt QA', balance: 1000000 } },
      categories: {
        create: { name: 'Ăn uống QA', type: 'EXPENSE', icon: 'Utensils', color: '#238579' },
      },
    },
    include: { wallets: true, categories: true },
  });
  users.push(user.id);
  await prisma.transaction.createMany({
    data: Array.from({ length: 7 }, (_, i) => ({
      userId: user.id,
      walletId: user.wallets[0].id,
      categoryId: user.categories[0].id,
      type: 'EXPENSE',
      amount: (i + 1) * 1000,
      date: new Date(2026, 11, 23 - i, 12),
      note: 'QA gần đây ' + i,
    })),
  });
  await prisma.wallet.update({ where: { id: user.wallets[0].id }, data: { balance: 972000 } });
  await prisma.budget.create({
    data: { userId: user.id, amount: 35000, month: 12, year: 2026, alertThreshold: 80 },
  });
  await prisma.savingGoal.create({
    data: { userId: user.id, title: 'QA Tiết kiệm', targetAmount: 1000000, currentAmount: 500000 },
  });
  await prisma.notification.createMany({
    data: [1, 2, 3].map((i) => ({
      userId: user.id,
      title: 'QA thông báo ' + i,
      message: 'Nguyễn QA',
      type: 'INFO',
    })),
  });
  return user;
}
async function login(page, user, destination = '/dashboard') {
  await page.goto(base + destination);
  await page.waitForURL(/\/login$/);
  await page.getByLabel('Địa chỉ email', { exact: true }).fill(user.email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL(/\/(dashboard|admin)(\/support)?$/);
}
async function context() {
  const c = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
  });
  await c.route('**/*', (route) => {
    const url = new URL(route.request().url());
    return /^https?:$/.test(url.protocol) && !['localhost', '127.0.0.1'].includes(url.hostname)
      ? route.abort()
      : route.continue();
  });
  const page = await c.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('response', (r) => {
    if (r.url().includes('/api/v1/') && r.status() >= 400)
      httpFailures.push({ path: new URL(r.url()).pathname, status: r.status() });
  });
  return page;
}
const widths = [
  320, 360, 390, 699, 700, 701, 767, 768, 769, 849, 850, 851, 1023, 1024, 1025, 1279, 1280, 1281,
  1439, 1440, 1441,
];
async function scan(page, routes, group) {
  for (const mode of ['light', 'dark']) {
    await page.goto(base);
    await page.waitForLoadState('networkidle');
    await page.evaluate((value) => {
      localStorage.setItem('pocketly_theme', value);
      localStorage.setItem('pocketly_effects', 'off');
      localStorage.setItem('pocketly_snow', 'off');
    }, mode);
    for (const route of routes) {
      await page.goto(base + route);
      await page.waitForLoadState('networkidle');
      assert.equal(
        new URL(page.url()).pathname,
        route,
        'Layout scan must be on the intended route'
      );
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(
          () =>
            new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        );
        let scroll = await page.evaluate(() =>
          Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)
        );
        if (scroll > width + 1) {
          await page.waitForTimeout(350);
          scroll = await page.evaluate(() =>
            Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)
          );
        }
        const result = {
          group,
          route,
          mode,
          width,
          scroll,
          status: scroll <= width + 1 ? 'PASS' : 'FAIL',
        };
        layouts.push(result);
        if (result.status === 'FAIL' && layouts.filter((r) => r.status === 'FAIL').length <= 8) {
          result.offenders = await page.evaluate(() =>
            [...document.querySelectorAll('body *')]
              .filter((el) => {
                const r = el.getBoundingClientRect();
                return r.width > 0 && r.right > innerWidth + 1;
              })
              .slice(0, 8)
              .map((el) => ({ tag: el.tagName, className: String(el.className).slice(0, 120) }))
          );
          await page.screenshot({
            path: path.join(
              artifact,
              'P1-browser',
              'overflow-' + group + '-' + route.replaceAll('/', '_') + '-' + width + '.png'
            ),
            fullPage: false,
          });
        }
      }
    }
  }
  console.info(group + ' layouts completed');
}
try {
  await start();
  const owner = await seed(),
    admin = await seed('ADMIN');
  browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  const userPage = await context(),
    adminPage = await context(),
    publicPage = await context();
  await login(userPage, owner);
  await login(adminPage, admin, '/admin/support');
  await check('AUTH-013', 'admin deep link returns to support after login', async () =>
    assert.equal(new URL(adminPage.url()).pathname, '/admin/support')
  );
  await check(
    'DASH-008 DASH-009',
    'dashboard recent rows and 80% budget / 50% goal agree with independent fixture',
    async () => {
      await userPage.goto(base + '/dashboard');
      await userPage.waitForLoadState('networkidle');
      const expected = await prisma.transaction.findMany({
        where: { userId: owner.id },
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        take: 5,
      });
      assert.deepEqual(
        await userPage.locator('.dashboard-transaction p[title]').allTextContents(),
        expected.map((t) => t.note)
      );
      assert.equal(
        await userPage
          .getByRole('progressbar', { name: 'Đã dùng ngân sách tổng', exact: true })
          .getAttribute('aria-valuenow'),
        '80'
      );
      assert.equal(
        await userPage
          .getByRole('progressbar', { name: 'QA Tiết kiệm', exact: true })
          .getAttribute('aria-valuenow'),
        '50'
      );
    }
  );
  await check(
    'AUTH-020',
    'profile save/reload updates Vietnamese name and supported currency',
    async () => {
      await userPage.goto(base + '/profile');
      await userPage.getByLabel('Họ và tên', { exact: true }).fill('Nguyễn Hồ sơ QA');
      await userPage.getByLabel('Đơn vị tiền tệ chính', { exact: true }).selectOption('USD');
      await userPage.getByRole('button', { name: 'Lưu thông tin', exact: true }).click();
      await userPage.getByRole('heading', { name: 'Nguyễn Hồ sơ QA', exact: true }).waitFor();
      await userPage.reload();
      assert.equal(
        await userPage.getByLabel('Họ và tên', { exact: true }).inputValue(),
        'Nguyễn Hồ sơ QA'
      );
      assert.equal(
        await userPage.getByLabel('Đơn vị tiền tệ chính', { exact: true }).inputValue(),
        'USD'
      );
    }
  );
  await check(
    'SYS-005',
    'notification read/delete updates badge and persists without affecting another account',
    async () => {
      await userPage.goto(base + '/notifications');
      await userPage.waitForLoadState('networkidle');
      const bell = userPage.getByRole('button', { name: 'Thông báo', exact: true });
      assert((await bell.innerText()).includes('3'));
      await userPage
        .getByRole('button', { name: 'Đánh dấu đã đọc: QA thông báo 1', exact: true })
        .click();
      await userPage.waitForFunction(() =>
        [...document.querySelectorAll('button')]
          .find((el) => el.getAttribute('aria-label') === 'Thông báo')
          ?.innerText.includes('2')
      );
      await userPage
        .getByRole('button', { name: 'Xóa thông báo: QA thông báo 2', exact: true })
        .click();
      await userPage.getByRole('button', { name: 'Đánh dấu đã đọc', exact: true }).click();
      await userPage.waitForFunction(
        () =>
          [...document.querySelectorAll('button')]
            .find((el) => el.getAttribute('aria-label') === 'Thông báo')
            ?.innerText.trim() === ''
      );
      await userPage.reload();
      assert.equal(
        await userPage.getByRole('button', { name: 'Thông báo', exact: true }).innerText(),
        ''
      );
      assert.equal(
        await prisma.notification.count({ where: { userId: admin.id, isRead: false } }),
        3
      );
    }
  );

  await check(
    'SYS-002',
    'all six palettes in both modes keep readable financial content and theme preferences',
    async () => {
      await userPage.setViewportSize({ width: 1440, height: 1000 });
      await userPage.goto(base + '/dashboard');
      await userPage.waitForLoadState('networkidle');
      for (const [mode, modeName] of [
        ['light', 'Sáng'],
        ['dark', 'Tối'],
      ]) {
        for (const [id, name] of [
          ['emerald', 'Ngọc lục bảo'],
          ['ocean', 'Xanh biển'],
          ['amber', 'Hổ phách'],
          ['olive', 'Ô liu'],
          ['terracotta', 'Đất nung'],
          ['christmas', 'Noel'],
        ]) {
          await userPage
            .getByRole('button', { name: 'Tùy chỉnh giao diện', exact: true })
            .first()
            .click();
          const dialog = userPage.getByRole('dialog', { name: 'Tùy chỉnh giao diện' });
          await dialog.getByRole('button', { name: modeName, exact: true }).click();
          await dialog.getByText(name, { exact: true }).click();
          await dialog.getByRole('switch', { name: 'Tuyết rơi', exact: true }).uncheck();
          await dialog.getByRole('button', { name: 'Đóng hộp thoại', exact: true }).click();
          await userPage.waitForTimeout(200);
          assert.equal(await userPage.locator('html').getAttribute('data-palette'), id);
          assert.equal(
            await userPage.locator('html').evaluate((el) => el.classList.contains('dark')),
            mode === 'dark'
          );
          await userPage.screenshot({
            path: path.join(artifact, 'P1-browser', 'theme-' + mode + '-' + id + '.png'),
            clip: { x: 240, y: 64, width: 1000, height: 740 },
          });
        }
      }
    }
  );

  if (!process.argv.includes('--themes-only')) {
    await Promise.all([
      scan(
        userPage,
        [
          '/dashboard',
          '/transactions',
          '/wallets',
          '/budgets',
          '/goals',
          '/reports',
          '/categories',
          '/profile',
          '/notifications',
          '/chat',
        ],
        'user'
      ),
      scan(
        adminPage,
        [
          '/admin',
          '/admin/users',
          '/admin/categories',
          '/admin/chatbot',
          '/admin/support',
          '/admin/audit-logs',
        ],
        'admin'
      ),
      scan(
        publicPage,
        [
          '/',
          '/features',
          '/support',
          '/login',
          '/register',
          '/forgot-password',
          '/reset-password',
          '/terms',
          '/privacy',
          '/403',
          '/missing',
        ],
        'public'
      ),
    ]);
    await check(
      'RESP-006',
      '27 public/user/admin routes at 21 widths in both modes have no horizontal document overflow',
      async () => {
        assert.equal(layouts.length, 1134);
        assert.equal(
          layouts.filter((r) => r.status === 'FAIL').length,
          0,
          JSON.stringify(layouts.filter((r) => r.status === 'FAIL').slice(0, 8))
        );
      }
    );
    await check('RESP-006', 'layout scans contain no API failures or page exceptions', async () => {
      assert.deepEqual(httpFailures, []);
      assert.deepEqual(pageErrors, []);
    });
  }
} finally {
  if (browser) await browser.close();
  if (child && child.exitCode === null) {
    const done = once(child, 'exit');
    child.kill();
    await done;
  }
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
  await fs.writeFile(
    path.join(
      artifact,
      process.argv.includes('--themes-only') ? 'P1-theme-results.json' : 'P1-extra-layouts.json'
    ),
    JSON.stringify({ checks, layouts, httpFailures, pageErrors }, null, 2)
  );
}
if (checks.some((r) => r.status === 'FAIL')) process.exitCode = 1;
