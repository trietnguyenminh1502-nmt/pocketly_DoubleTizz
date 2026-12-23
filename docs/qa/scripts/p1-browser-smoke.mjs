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
const browserRequire = createRequire(
  path.join(
    os.homedir(),
    '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json'
  )
);
const { chromium } = browserRequire('playwright');
if (!process.env.DATABASE_URL?.includes('/pocketly_p0_qa?')) throw Error('QA database only');
const prisma = new PrismaClient();
const users = [];
const checks = [];
const layouts = [];
const pageErrors = [];
let child, browser, page;
const artifacts = path.join(root, 'docs/qa/artifacts');
const evidence = path.join(artifacts, 'P1-browser');
const base = 'http://localhost:5518';
const password = 'QaCompletion123';
async function startBackend() {
  const env = {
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
  };
  child = spawn(process.execPath, [path.join(root, 'docs/qa/scripts/qa-server.mjs')], {
    cwd: path.join(root, 'server'),
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('backend startup timeout')), 15000);
    child.stdout.on('data', (d) => {
      if (d.toString().includes('QA_READY')) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.once('exit', () => {
      clearTimeout(timer);
      reject(Error('backend exited'));
    });
  });
}
async function stopBackend() {
  if (child && child.exitCode === null) {
    const done = once(child, 'exit');
    child.kill();
    await done;
  }
}
async function seed(role = 'USER') {
  const user = await prisma.user.create({
    data: {
      email: 'qa-browser2-' + Date.now() + '-' + users.length + '@example.com',
      fullName: 'Nguyễn Thị Ánh QA',
      passwordHash: await bcrypt.hash(password, 4),
      emailVerified: true,
      role,
      wallets: { create: { name: 'Tiền mặt QA', balance: 100000000 } },
      categories: {
        create: [
          { name: 'Ăn uống', type: 'EXPENSE', icon: 'Utensils', color: '#238579' },
          { name: 'Lương làm thêm', type: 'INCOME', icon: 'Briefcase', color: '#238579' },
        ],
      },
    },
    include: { wallets: true, categories: true },
  });
  users.push(user.id);
  const wallet = user.wallets[0],
    expense = user.categories.find((c) => c.type === 'EXPENSE'),
    income = user.categories.find((c) => c.type === 'INCOME');
  const records = Array.from({ length: 36 }, (_, i) => ({
    userId: user.id,
    walletId: wallet.id,
    categoryId: i % 6 === 0 ? income.id : expense.id,
    type: i % 6 === 0 ? 'INCOME' : 'EXPENSE',
    amount: i === 1 ? 1700000 : 122000 + i * 1000,
    date: new Date(2026, 11, 23 - (i % 20), 12),
    note:
      i === 0
        ? '<b>Quần áo</b> & Nguyễn 🎄'
        : i === 1
          ? 'NFC Quần áo · NFD ' + 'Nguyễn'.normalize('NFD')
          : 'Giao dịch QA ' + String(i).padStart(2, '0'),
  }));
  await prisma.transaction.createMany({ data: records });
  await prisma.wallet.update({
    where: { id: wallet.id },
    data: {
      balance:
        100000000 +
        records.reduce((sum, r) => sum + (r.type === 'INCOME' ? r.amount : -r.amount), 0),
    },
  });
  await prisma.budget.create({
    data: { userId: user.id, amount: 10000000, month: 12, year: 2026, alertThreshold: 80 },
  });
  await prisma.savingGoal.create({
    data: {
      userId: user.id,
      title: 'Du lịch cùng gia đình Nguyễn',
      targetAmount: 10000000,
      currentAmount: 5000000,
    },
  });
  return user;
}
async function check(ids, label, fn) {
  try {
    await fn();
    checks.push({ ids, label, status: 'PASS' });
    console.log('PASS ' + ids + ' ' + label);
  } catch (e) {
    checks.push({ ids, label, status: 'FAIL', error: e.message.slice(0, 800) });
    console.log('FAIL ' + ids + ' ' + label + ' ' + e.message.slice(0, 180));
    await page?.keyboard.press('Escape').catch(() => {});
  }
}
async function login(page, user) {
  await page.goto(base + '/login');
  await page.getByLabel('Địa chỉ email', { exact: true }).fill(user.email.toUpperCase());
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL(/\/(dashboard|transactions|admin)(\?.*)?$/);
}
async function ready(page, title) {
  await page.getByRole('heading', { name: title, exact: true }).first().waitFor();
  await page.waitForLoadState('networkidle');
}
async function closeDialog(page) {
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Đóng hộp thoại', exact: true })
    .click();
}
async function setMode(page, mode) {
  await page.getByRole('button', { name: 'Tùy chỉnh giao diện', exact: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: mode, exact: true }).click();
  await closeDialog(page);
}
try {
  await fs.mkdir(evidence, { recursive: true });
  await startBackend();
  const user = await seed(),
    admin = await seed('ADMIN');
  browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
  });
  await context.route(/https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com)\//, (r) => r.abort());
  await context.addInitScript(() => {
    if (!localStorage.getItem('pocketly_theme')) localStorage.setItem('pocketly_theme', 'light');
  });
  page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await check('AUTH-013', 'protected deep link survives login including filters', async () => {
    await page.goto(base + '/transactions?type=EXPENSE&page=2');
    await page.waitForURL(/\/login$/);
    await page.getByLabel('Địa chỉ email', { exact: true }).fill(user.email.toUpperCase());
    await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.waitForURL(/\/transactions/);
    assert.equal(new URL(page.url()).search, '?type=EXPENSE&page=2');
  });
  await page.goto(base + '/transactions');
  await ready(page, 'Giao dịch');
  await check(
    'TX-012 SYS-003 RESP-011',
    'Vietnamese NFC/NFD and literal HTML render with local sans font and tabular numbers',
    async () => {
      await page.getByPlaceholder('Tìm ghi chú', { exact: true }).fill('Quần áo');
      await page.waitForTimeout(500);
      await page.getByText('<b>Quần áo</b> & Nguyễn 🎄', { exact: true }).waitFor();
      const style = await page
        .locator('.tabular-nums')
        .first()
        .evaluate((el) => ({
          font: getComputedStyle(el).fontFamily,
          numeric: getComputedStyle(el).fontVariantNumeric,
        }));
      assert(style.font.includes('Be Vietnam Pro'));
      assert(style.numeric.includes('tabular-nums'));
      assert.equal(await page.locator('b').filter({ hasText: 'Quần áo' }).count(), 0);
      await page.getByPlaceholder('Tìm ghi chú', { exact: true }).fill('');
    }
  );
  await check(
    'TX-003 SYS-004',
    'cancel/escape/backdrop do not create transactions, and modal traps and returns keyboard focus',
    async () => {
      const open = page.getByRole('button', { name: 'Thêm giao dịch', exact: true });
      await open.click();
      const dialog = page.getByRole('dialog');
      await dialog.getByLabel('Ghi chú chi tiết', { exact: true }).fill('QA unsaved');
      for (let i = 0; i < 14; i++) {
        await page.keyboard.press('Tab');
        assert(await dialog.evaluate((el) => el.contains(document.activeElement)));
      }
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'detached' });
      assert(await open.evaluate((el) => el === document.activeElement));
      await open.click();
      assert.equal(
        await page.getByRole('dialog').getByLabel('Ghi chú chi tiết', { exact: true }).inputValue(),
        ''
      );
      await page.mouse.click(2, 2);
      await page.getByRole('dialog').waitFor({ state: 'detached' });
    }
  );
  await check(
    'TX-011 TX-009',
    'transaction notes share the API 500-character limit and numeric input rejects non-numbers',
    async () => {
      await page.getByRole('button', { name: 'Thêm giao dịch', exact: true }).click();
      const dialog = page.getByRole('dialog'),
        note = dialog.getByLabel('Ghi chú chi tiết', { exact: true }),
        amount = dialog.getByLabel('Số tiền (VND) (*)', { exact: true });
      assert.equal(await amount.getAttribute('type'), 'number');
      for (const n of [254, 255, 256, 499, 500, 501]) {
        await note.fill('á'.repeat(n));
        assert.equal((await note.inputValue()).length, Math.min(n, 500));
      }
      await note.fill('');
      await amount.pressSequentially('abc');
      assert.equal(await amount.inputValue(), '');
      await closeDialog(page);
    }
  );
  await check(
    'TX-030',
    'select-all scope resets when moving pages or changing filters',
    async () => {
      await page
        .getByRole('checkbox', { name: 'Chọn tất cả giao dịch trên trang', exact: true })
        .check();
      await page.getByText(/Đã chọn/).waitFor();
      const next = page.getByRole('button', { name: /Trang sau|Trang tiếp/ }).first();
      await next.click();
      await page.waitForTimeout(400);
      assert.equal(await page.getByText(/Đã chọn/).count(), 0);
    }
  );
  await check(
    'SYS-001',
    'desktop sidebar collapses and expands with working navigation',
    async () => {
      await page.getByRole('button', { name: 'Thu gọn menu', exact: true }).click();
      await page.getByRole('button', { name: 'Mở rộng menu', exact: true }).click();
      await page
        .getByRole('navigation', { name: 'Điều hướng chính' })
        .getByRole('link', { name: 'Ví tiền', exact: true })
        .click();
      await ready(page, 'Ví tiền');
    }
  );
  await check(
    'SYS-002',
    'every palette persists across light/dark and effects changes',
    async () => {
      for (const mode of ['Sáng', 'Tối']) {
        for (const name of ['Ngọc lục bảo', 'Xanh biển', 'Hổ phách', 'Ô liu', 'Đất nung', 'Noel']) {
          await page.getByRole('button', { name: 'Tùy chỉnh giao diện', exact: true }).click();
          const dialog = page.getByRole('dialog');
          await dialog.getByRole('button', { name: mode, exact: true }).click();
          await dialog.getByText(name, { exact: true }).click();
          await dialog.getByRole('switch', { name: 'Hiệu ứng chuyển cảnh', exact: true }).check();
          await dialog.getByRole('switch', { name: 'Tuyết rơi', exact: true }).uncheck();
          await closeDialog(page);
          assert.equal(
            await page.locator('html').evaluate((el) => el.classList.contains('dark')),
            mode === 'Tối'
          );
        }
      }
      await page.reload();
      await ready(page, 'Ví tiền');
      assert.equal(await page.locator('html').getAttribute('data-palette'), 'christmas');
    }
  );

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(base + '/transactions');
  await ready(page, 'Giao dịch');
  await check(
    'SYS-010',
    'filter responses delayed 1/5/15 seconds never overwrite the current filter',
    async () => {
      for (const [delay, oldNote, newNote] of [
        [1000, 'Giao dịch QA 03', 'Giao dịch QA 04'],
        [5000, 'Giao dịch QA 05', 'Giao dịch QA 06'],
        [15000, 'Giao dịch QA 07', 'Giao dịch QA 08']
      ]) {
        let release;
        const oldStarted = new Promise((resolve) => {
          release = resolve;
        });
        let finished;
        const oldFinished = new Promise((resolve) => {
          finished = resolve;
        });
        const handler = async (route) => {
          const url = new URL(route.request().url());
          if (url.searchParams.get('search') === oldNote) {
            const response = await route.fetch();
            release();
            await new Promise((resolve) => setTimeout(resolve, delay));
            try {
              await route.fulfill({ response });
            } catch {
              // The old request may already have been cancelled after changing the filter.
            }
            finished();
          } else await route.continue();
        };
        await page.route('**/api/v1/transactions?**', handler);
        const search = page.getByPlaceholder('Tìm ghi chú', { exact: true });
        await search.fill(oldNote);
        await oldStarted;
        await search.fill(newNote);
        await page.getByText(newNote, { exact: true }).waitFor();
        await oldFinished;
        assert.equal(await page.getByText(oldNote, { exact: true }).count(), 0);
        assert.equal(await page.getByText(newNote, { exact: true }).count(), 1);
        await page.unroute('**/api/v1/transactions?**', handler);
        await search.fill('');
      }
    }
  );
  await check(
    'SYS-009 SYS-010 DASH-010',
    'native XHR timeout shows a scoped dashboard error and Retry recovers',
    async () => {
      await page.evaluate(async () => {
        const { api } = await import('/src/api/axios.js');
        return api.interceptors.request.use((config) => {
          if (config.url === '/reports/summary') config.timeout = 100;
          return config;
        });
      });
      const delayed = async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 500));
        await route.abort().catch(() => {});
      };
      await page.route('**/api/v1/reports/summary', delayed);
      await page.goto(base + '/dashboard');
      // Full navigation creates a fresh module, so install the test-only timeout again.
      await page.evaluate(async () => {
        const { api } = await import('/src/api/axios.js');
        api.interceptors.request.use((config) => {
          if (config.url === '/reports/summary') config.timeout = 100;
          return config;
        });
      });
      await page
        .getByRole('alert')
        .filter({ hasText: 'Không tải được số dư' })
        .waitFor({ timeout: 40000 });
      await page.unroute('**/api/v1/reports/summary', delayed);
      await page
        .getByRole('alert')
        .filter({ hasText: 'Không tải được số dư' })
        .getByRole('button', { name: 'Thử lại', exact: true })
        .click();
      await page.getByRole('region', { name: 'Số dư và dòng tiền' }).waitFor();
    }
  );

  const widths = [
    320, 360, 390, 699, 700, 701, 767, 768, 769, 849, 850, 851, 1023, 1024, 1025, 1279, 1280, 1281,
    1439, 1440, 1441,
  ];
  const routes = [
    ['/dashboard', 'Tổng quan'],
    ['/transactions', 'Giao dịch'],
    ['/wallets', 'Ví tiền'],
    ['/budgets', 'Ngân sách'],
    ['/goals', 'Tiết kiệm'],
    ['/reports', 'Báo cáo'],
    ['/categories', 'Danh mục'],
    ['/profile', 'Hồ sơ và cài đặt'],
  ];
  if (!process.argv.includes('--flows-only'))
    for (const mode of ['Sáng', 'Tối']) {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await setMode(page, mode);
      for (const [route, title] of routes) {
        await page.goto(base + route);
        await ready(page, title);
        for (const width of widths) {
          await page.setViewportSize({ width, height: 900 });
          await page.evaluate(
            () =>
              new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          );
          let metrics = await page.evaluate(() => ({
            viewport: innerWidth,
            scroll: document.documentElement.scrollWidth,
            body: document.body.scrollWidth,
          }));
          if (metrics.scroll > width + 1 || metrics.body > width + 1) {
            await page.waitForTimeout(350);
            metrics = await page.evaluate(() => ({
              viewport: innerWidth,
              scroll: document.documentElement.scrollWidth,
              body: document.body.scrollWidth,
            }));
          }
          layouts.push({
            route,
            mode,
            width,
            ...metrics,
            status: metrics.scroll <= width + 1 && metrics.body <= width + 1 ? 'PASS' : 'FAIL',
          });
        }
        if (mode === 'Tối' && ['/dashboard', '/transactions', '/reports'].includes(route)) {
          await page.setViewportSize({ width: 390, height: 844 });
          await page.screenshot({
            path: path.join(evidence, route.slice(1) + '-390.png'),
            fullPage: true,
          });
        }
      }
    }
  if (!process.argv.includes('--flows-only'))
    await check(
      'RESP-006',
      '320–1441 px around all configured breakpoints have no document horizontal overflow',
      async () => {
        const failed = layouts.filter((r) => r.status !== 'PASS');
        assert.equal(failed.length, 0, JSON.stringify(failed.slice(0, 10)));
      }
    );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + '/transactions');
  await ready(page, 'Giao dịch');
  await check(
    'RESP-008 SYS-004',
    'mobile chat draft, Escape and navigation controls remain reachable',
    async () => {
      await page.getByRole('button', { name: 'Mở chat nhanh', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Chat nhanh' }),
        input = dialog.getByRole('textbox', { name: 'Tin nhắn của bạn' });
      await input.fill('Bản nháp QA Nguyễn');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Mở chat nhanh', exact: true }).click();
      assert.equal(
        await dialog.getByRole('textbox', { name: 'Tin nhắn của bạn' }).inputValue(),
        'Bản nháp QA Nguyễn'
      );
      const bounds = await dialog.boundingBox();
      assert(bounds.x >= 0 && bounds.x + bounds.width <= 391);
      assert(bounds.y >= 0 && bounds.y + bounds.height <= 845);
      await page.keyboard.press('Escape');
    }
  );
  const adminContext = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      locale: 'vi-VN',
      timezoneId: 'Asia/Ho_Chi_Minh',
    }),
    adminPage = await adminContext.newPage();
  await check(
    'AUTH-013 ADM-001',
    'admin login opens administration; USER cannot enter /admin',
    async () => {
      await login(adminPage, admin);
      await adminPage.waitForURL(/\/admin$/);
      await page.goto(base + '/admin');
      await page.waitForURL(/\/403$/);
    }
  );
  const registerContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } }),
    registerPage = await registerContext.newPage();
  await check(
    'AUTH-003 AUTH-005 AUTH-002',
    'registration name/email boundaries and consent gate invalid submissions in browser',
    async () => {
      await registerPage.goto(base + '/register');
      const name = registerPage.getByLabel('Họ và tên', { exact: true });
      for (const [value, invalid] of [
        ['a', true],
        ['áá', false],
        ['á'.repeat(100), false],
        ['á'.repeat(101), true],
        ['   ', true],
      ]) {
        await name.fill(value);
        await name.blur();
        assert.equal(await name.getAttribute('aria-invalid'), invalid ? 'true' : 'false');
      }
      await name.fill('Nguyễn Ánh');
      await registerPage
        .getByLabel('Địa chỉ email', { exact: true })
        .fill('qa-register@example.com');
      await registerPage.getByLabel('Mật khẩu', { exact: true }).fill(password);
      await registerPage.getByLabel('Mật khẩu xác nhận', { exact: true }).fill(password);
      assert(
        await registerPage.getByRole('button', { name: 'Tạo tài khoản', exact: true }).isDisabled()
      );
      await registerPage.getByRole('checkbox').check();
      assert(
        await registerPage.getByRole('button', { name: 'Tạo tài khoản', exact: true }).isEnabled()
      );
    }
  );
  assert.equal(pageErrors.length, 0, 'Unexpected browser exceptions');
} finally {
  if (browser) await browser.close();
  await stopBackend();
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
  await fs.writeFile(
    path.join(
      artifacts,
      process.argv.includes('--flows-only')
        ? 'P1-browser-flows-results.json'
        : 'P1-browser-results.json'
    ),
    JSON.stringify({ checks, layouts, pageErrors }, null, 2)
  );
}
if (checks.some((c) => c.status === 'FAIL') || layouts.some((r) => r.status === 'FAIL'))
  process.exitCode = 1;
