import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

const base = 'http://localhost:5173';
const api = 'http://localhost:5000/api/v1';
const config = dotenv.parse(await readFile(new URL('../../../server/.env', import.meta.url)));
const db = new URL(config.DATABASE_URL);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(db.hostname), 'Local database required');
assert.equal((await fetch(`${api}/health`)).status, 200);

const playwright = createRequire(path.join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json'));
const { chromium } = playwright('playwright');
const prisma = new PrismaClient({ datasources: { db: { url: db.href } } });
const email = `qa-finance-${randomUUID()}@example.invalid`;
const password = randomUUID() + 'A1';
const checks = [];
let browser;
let account;

try {
  account = await prisma.user.create({
    data: {
      email,
      fullName: 'Kiểm thử Pocketly',
      passwordHash: await bcrypt.hash(password, 4),
      emailVerified: true,
      wallets: { create: [{ name: 'Tiền mặt QA', balance: 400 }, { name: 'Ngân hàng QA', balance: 1000 }] },
      categories: { create: { name: 'Chi tiêu QA', type: 'EXPENSE', icon: 'Tag', color: '#238579' } },
      savingGoals: { create: { title: 'Mục tiêu QA', targetAmount: 10000 } }
    },
    include: { wallets: true, categories: true, savingGoals: true }
  });
  const cash = account.wallets.find(wallet => wallet.name === 'Tiền mặt QA');
  const bank = account.wallets.find(wallet => wallet.name === 'Ngân hàng QA');
  const [category] = account.categories;
  const [goal] = account.savingGoals;
  const balance = async id => Number((await prisma.wallet.findUniqueOrThrow({ where: { id } })).balance);

  browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true
  });
  const page = await browser.newPage({ locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' });
  page.setDefaultTimeout(10000);
  await page.route(/https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com)\//, route => route.abort());
  const field = name => page.getByLabel(name, { exact: true });
  const click = name => page.getByRole('button', { name, exact: true }).first().click();
  const open = async (route, button) => {
    await page.goto(base + route);
    await click(button);
  };
  const check = async (id, scenario, run) => {
    try {
      checks.push({ id, scenario, status: 'PASS', actual: await run() });
    } catch (error) {
      checks.push({ id, scenario, status: 'FAIL', error: error.message.slice(0, 600) });
      console.error(error.message.slice(0, 260));
    }
    console.info(`${checks.at(-1).status} ${id} ${scenario}`);
  };
  const post = async (route, button, status) => {
    const [response] = await Promise.all([
      page.waitForResponse(response => new URL(response.url()).pathname === '/api/v1' + route && response.request().method() === 'POST'),
      click(button)
    ]);
    assert.equal(response.status(), status);
    return response;
  };
  const invalidInput = async (name, values) => {
    const amount = field(name);
    for (const value of values) {
      await amount.fill(value);
      assert.equal(await amount.evaluate(input => input.checkValidity()), false, name + ' accepted ' + value);
    }
  };

  await page.goto(base + '/login');
  await field('Địa chỉ email').fill(email);
  await field('Mật khẩu').fill(password);
  await click('Đăng nhập');
  await page.waitForURL('**/dashboard');

  await check('LOCAL-TX-01', 'Chi 500 từ ví Tiền mặt còn 400, sau đó chi đúng 400', async () => {
    await open('/transactions', 'Thêm giao dịch');
    await field('Ví thanh toán (*)').selectOption(cash.id);
    await field('Danh mục (*)').selectOption(category.id);
    await field('Ghi chú chi tiết').fill('Kiểm thử số dư');
    await field('Số tiền (VND) (*)').fill('500');
    const rejection = await post('/transactions', 'Tạo giao dịch', 400);
    const request = rejection.request().postDataJSON();
    assert.equal(request.walletId, cash.id);
    assert.equal(request.type, 'EXPENSE');
    assert.equal(request.amount, 500);
    await page.getByRole('dialog').getByRole('alert').filter({ hasText: 'Số dư ví không đủ' }).waitFor();
    const count = () => prisma.transaction.count({ where: { userId: account.id } });
    assert.equal(await balance(cash.id), 400);
    assert.equal(await count(), 0);
    for (const input of ['-500', '0', '0.001']) {
      await field('Số tiền (VND) (*)').fill(input);
      await click('Tạo giao dịch');
      await page.getByRole('dialog').getByText(/Số tiền phải lớn hơn 0|Nhập số tiền nguyên/).waitFor();
      assert.equal(await count(), 0);
    }
    await field('Số tiền (VND) (*)').fill('400');
    await post('/transactions', 'Tạo giao dịch', 201);
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    assert.equal(await balance(cash.id), 0);
    assert.equal(await count(), 1);
    return { rejectedStatus: 400, unchangedBalance: 400, rejectedRows: 0, acceptedStatus: 201, finalBalance: 0 };
  });

  await check('LOCAL-WALLET', 'Tạo ví số dư âm và chuyển vượt số dư bị chặn', async () => {
    await open('/wallets', 'Thêm ví');
    await field('Tên ví (*)').fill('Ví âm QA');
    await invalidInput('Số dư ban đầu (VND)', ['-1', '0.5', '10000000000000']);
    await click('Tạo ví ngay');
    assert.equal(await prisma.wallet.count({ where: { userId: account.id } }), 2);
    await open('/wallets', 'Chuyển tiền');
    await field('Chuyển từ ví nguồn (*)').selectOption(bank.id);
    await field('Chuyển đến ví đích (*)').selectOption(cash.id);
    await invalidInput('Số tiền chuyển (VND) (*)', ['-1', '0']);
    await field('Số tiền chuyển (VND) (*)').fill('1001');
    await post('/wallets/transfer', 'Xác nhận chuyển tiền', 400);
    assert.equal(await balance(bank.id), 1000);
  });

  await check('LOCAL-BUDGET', 'Hạn mức âm, lẻ, quá lớn hoặc ngưỡng cảnh báo âm đều không hợp lệ', async () => {
    await open('/budgets', 'Tạo ngân sách');
    await invalidInput('Hạn mức số tiền (VND) (*)', ['-1', '0', '0.5', '10000000000000']);
    await field('Hạn mức số tiền (VND) (*)').fill('500');
    await invalidInput('Ngưỡng cảnh báo sớm (%)', ['-1', '101']);
    await click('Lưu ngân sách');
    assert.equal(await prisma.budget.count({ where: { userId: account.id } }), 0);
  });

  await check('LOCAL-SAVINGS', 'Mục tiêu và nạp tiền âm, nạp vượt số dư ví bị chặn', async () => {
    await open('/goals', 'Tạo mục tiêu');
    await invalidInput('Số tiền mục tiêu (VND) (*)', ['-1', '0', '0.5', '10000000000000']);
    await invalidInput('Số tiền đã có sẵn (VND)', ['-1']);
    await open('/goals', 'Tích lũy');
    await invalidInput('Số tiền nạp thêm (VND) (*)', ['-1', '0']);
    await field('Trừ tiền từ ví (Tùy chọn)').selectOption(bank.id);
    await field('Số tiền nạp thêm (VND) (*)').fill('1001');
    await post(`/saving-goals/${goal.id}/contribute`, 'Xác nhận nạp tiền', 400);
    assert.equal(await balance(bank.id), 1000);
    assert.equal(Number((await prisma.savingGoal.findUniqueOrThrow({ where: { id: goal.id } })).currentAmount), 0);
  });

  await check('LOCAL-FILTER', 'Khoảng ngày đảo chiều báo lỗi và khóa xuất file', async () => {
    await page.goto(base + '/transactions?startDate=2026-10-31&endDate=2026-10-01');
    await page.getByRole('alert').filter({ hasText: 'Ngày kết thúc phải từ ngày bắt đầu trở đi' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Xuất file' }).isDisabled(), true);
    await click('Đặt lại');
    await page.waitForURL(base + '/transactions');
  });

  await check('LOCAL-REPORT', 'Tháng bắt đầu và kết thúc không tạo khoảng đảo chiều', async () => {
    await page.goto(base + '/reports');
    await field('Từ tháng').selectOption('12');
    await field('Đến tháng').selectOption('1');
    assert.equal(await field('Từ tháng').inputValue(), '1');
    assert.equal(await field('Đến tháng').inputValue(), '1');
  });
} finally {
  if (browser) await browser.close();
  if (account) await prisma.user.delete({ where: { id: account.id, email } });
  await prisma.$disconnect();
  await writeFile(new URL('../artifacts/Finance-Local-Retest.json', import.meta.url), JSON.stringify({ checks }, null, 2) + '\n');
}

if (checks.some(check => check.status !== 'PASS')) process.exitCode = 1;
