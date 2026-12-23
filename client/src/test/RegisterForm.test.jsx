import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('P1 registration boundaries',()=>{
 it.each([1,2,100,101])('[AUTH-003] name length %i',length=>{
  renderAuth();
  change('Họ và tên','á'.repeat(length));fireEvent.blur(screen.getByLabelText('Họ và tên'));
  expect(screen.getByLabelText('Họ và tên')).toHaveAttribute('aria-invalid',length>=2&&length<=100?'false':'true');
 });
 it.each(['abcdefg1','a'.repeat(49)+'1','abcdef1','a'.repeat(50)+'1','abcdefgh','12345678'])('[AUTH-005 AUTH-004] approved password policy %p',password=>{
  renderAuth();
  change('Mật khẩu',password);fireEvent.blur(screen.getByLabelText('Mật khẩu'));
  const valid=password.length>=8&&password.length<=50&&/[a-z]/i.test(password)&&/\d/.test(password);
  expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('aria-invalid',valid?'false':'true');
 });
 it.each(['abc','a@','   '])('[AUTH-005] rejects email %p without calling register',email=>{
  renderAuth();change('Địa chỉ email',email);fireEvent.blur(screen.getByLabelText('Địa chỉ email'));
  expect(screen.getByLabelText('Địa chỉ email')).toHaveAttribute('aria-invalid','true');
  expect(auth.register).not.toHaveBeenCalled();
 });
});

import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { authApi } from '@/api/auth';

const auth = vi.hoisted(() => ({ register: vi.fn(), handleAuthSuccess: vi.fn() }));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/api/auth', () => ({ authApi: { verifyOtp: vi.fn(), resendOtp: vi.fn() } }));
vi.mock('@/components/ui', () => ({
  useToast: () => ({ addToast: vi.fn() }),
  Modal: () => null,
}));

function renderAuth(initialEntry = '/register') {
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/dashboard" element={<h1>Tổng quan</h1>} />
      </Routes>
    </MemoryRouter>
  );
}

const button = name => screen.getByRole('button', { name });
const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const verifyEntry = { pathname: '/register', state: { verifyEmail: 'student@example.com' } };

describe('Đăng ký và xác nhận email', () => {
  beforeEach(() => vi.clearAllMocks());

  it('keeps the selected photo when switching between login and registration', () => {
    renderAuth('/login');
    fireEvent.click(button('Vịnh Hạ Long'));
    fireEvent.click(screen.getByRole('link', { name: 'Đăng ký miễn phí' }));
    expect(screen.getByLabelText('Họ và tên')).toBeVisible();
    expect(button('Vịnh Hạ Long')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(button('Góc học tập'));
    fireEvent.click(screen.getByRole('link', { name: 'Đăng nhập' }));
    expect(screen.getByRole('heading', { name: 'Chào mừng trở lại' })).toBeVisible();
    expect(button('Góc học tập')).toHaveAttribute('aria-pressed', 'true');
  });

  it('validates both passwords, requires consent and preserves the scene through OTP', async () => {
    auth.register.mockResolvedValueOnce({});
    renderAuth();
    change('Họ và tên', '  Nguyễn An  ');
    change('Địa chỉ email', 'Student@example.com');
    change('Mật khẩu', 'example123');
    change('Mật khẩu xác nhận', 'different');
    fireEvent.blur(screen.getByLabelText('Mật khẩu xác nhận'));
    expect(screen.getByRole('alert')).toHaveTextContent('không khớp');
    fireEvent.click(button('Hiện mật khẩu xác nhận'));
    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Mật khẩu xác nhận')).toHaveAttribute('type', 'text');
    change('Mật khẩu xác nhận', 'example123');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(button('Tạo tài khoản')).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(button('Gặp gỡ bạn bè'));
    fireEvent.click(button('Tạo tài khoản'));
    expect(auth.register).toHaveBeenCalledWith({
      fullName: 'Nguyễn An', email: 'student@example.com', password: 'example123', currency: 'VND',
    });
    expect(await screen.findByLabelText('Nhập mã xác thực 6 số')).toHaveFocus();
    expect(button('Gặp gỡ bạn bè')).toHaveAttribute('aria-pressed', 'true');
    expect(button(/Gửi lại mã/)).toBeDisabled();
    fireEvent.click(button('Đổi email'));
    expect(screen.getByLabelText('Mật khẩu xác nhận')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Địa chỉ email')).toHaveValue('Student@example.com');
    expect(screen.getByLabelText('Họ và tên')).toHaveValue('  Nguyễn An  ');
  });

  it('opens verification directly and allows retry after a rejected OTP', async () => {
    const user = { id: 1 };
    authApi.verifyOtp.mockRejectedValueOnce(new Error('Mã không hợp lệ'))
      .mockResolvedValueOnce({ data: { user } });
    renderAuth(verifyEntry);
    const label = 'Nhập mã xác thực 6 số';
    change(label, '12a34');
    expect(authApi.verifyOtp).not.toHaveBeenCalled();
    change(label, '123456');
    expect(await screen.findByRole('alert')).toHaveTextContent('Mã không hợp lệ');
    change(label, '065432');
    expect(await screen.findByRole('heading', { name: 'Tổng quan' })).toBeVisible();
    expect(authApi.verifyOtp).toHaveBeenLastCalledWith({ email: 'student@example.com', otp: '065432' });
    expect(auth.handleAuthSuccess).toHaveBeenCalledWith({ user });
  });

  it('enables resend after 60 seconds and restarts the countdown', async () => {
    vi.useFakeTimers();
    try {
      authApi.resendOtp.mockResolvedValueOnce({});
      renderAuth(verifyEntry);
      const resend = button(/Gửi lại mã/);
      expect(resend).toBeDisabled();
      act(() => vi.advanceTimersByTime(60000));
      expect(resend).toBeEnabled();
      await act(async () => { fireEvent.click(resend); });
      expect(authApi.resendOtp).toHaveBeenCalledWith({ email: 'student@example.com' });
      expect(resend).toBeDisabled();
    } finally {
      vi.useRealTimers();
    }
  });
});
