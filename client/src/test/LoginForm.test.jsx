import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter, MemoryRouter, useLocation } from 'react-router-dom';
import { LoginPage } from '@/pages/auth/LoginPage';

// Mock AuthContext
const mockLogin = vi.fn();
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    login: mockLogin,
    user: null
  })
}));

// Mock Toast
const mockAddToast = vi.fn();
vi.mock('@/components/ui', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useToast: () => ({
      addToast: mockAddToast
    })
  };
});

describe('LoginPage Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders login form with inputs and submit button', () => {
    render(
      <BrowserRouter>
        <LoginPage />
      </BrowserRouter>
    );

    expect(screen.getByLabelText(/địa chỉ email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^mật khẩu$/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /đăng nhập/i })).toBeInTheDocument();
  });

  it('updates form inputs when typed into', () => {
    render(
      <BrowserRouter>
        <LoginPage />
      </BrowserRouter>
    );

    const emailInput = screen.getByLabelText(/địa chỉ email/i);
    const passwordInput = screen.getByLabelText(/^mật khẩu$/i);

    fireEvent.change(emailInput, { target: { value: 'student@pocketly.vn' } });
    fireEvent.change(passwordInput, { target: { value: 'Student@123' } });

    expect(emailInput.value).toBe('student@pocketly.vn');
    expect(passwordInput.value).toBe('Student@123');
  });

  it('keeps both fields intact when changing the background photo', () => {
    render(<MemoryRouter><LoginPage /></MemoryRouter>);
    const email = screen.getByLabelText('Địa chỉ email');
    const password = screen.getByLabelText('Mật khẩu');
    fireEvent.change(email, { target: { value: 'student@example.com' } });
    fireEvent.change(password, { target: { value: 'example' } });

    const bay = screen.getByRole('button', { name: 'Vịnh Hạ Long' });
    fireEvent.click(bay);
    expect(bay).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Buổi sáng ở quán cà phê' }))
      .toHaveAttribute('aria-pressed', 'false');
    expect(email).toHaveValue('student@example.com');
    expect(password).toHaveValue('example');
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('only fills a demo account on request and masks its password without submitting', () => {
    render(<MemoryRouter><LoginPage /></MemoryRouter>);
    const email = screen.getByLabelText('Địa chỉ email');
    const password = screen.getByLabelText('Mật khẩu');
    expect(email).toHaveValue('');
    expect(password).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }));
    expect(password).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: 'Tài khoản mẫu' }));
    fireEvent.click(screen.getByRole('button', { name: /Sinh viên/ }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(email).toHaveValue('user1@pocketly.com');
    expect(password).not.toHaveValue('');
    expect(password).toHaveAttribute('type', 'password');
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('forwards only the email to the password recovery page', () => {
    function LocationInfo() {
      const { pathname, state } = useLocation();
      return <output>{JSON.stringify({ pathname, state })}</output>;
    }

    render(<MemoryRouter><LoginPage /><LocationInfo /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Địa chỉ email'), { target: { value: 'test@example.com' } });
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'example' } });
    fireEvent.click(screen.getByRole('link', { name: 'Quên mật khẩu?' }));
    expect(JSON.parse(screen.getByRole('status').textContent)).toEqual({
      pathname: '/forgot-password',
      state: { email: 'test@example.com' }
    });
  });

  it('calls login function upon form submission', async () => {
    mockLogin.mockResolvedValueOnce({
      id: '123',
      fullName: 'Nguyễn Văn A',
      email: 'student@pocketly.vn',
      role: 'USER'
    });

    render(
      <BrowserRouter>
        <LoginPage />
      </BrowserRouter>
    );

    const emailInput = screen.getByLabelText(/địa chỉ email/i);
    const passwordInput = screen.getByLabelText(/^mật khẩu$/i);
    const submitButton = screen.getByRole('button', { name: /đăng nhập/i });

    fireEvent.change(emailInput, { target: { value: 'student@pocketly.vn' } });
    fireEvent.change(passwordInput, { target: { value: 'Student@123' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        email: 'student@pocketly.vn',
        password: 'Student@123'
      });
    });
  });

  it('displays error message when login fails', async () => {
    mockLogin.mockRejectedValueOnce(new Error('Mật khẩu không chính xác'));

    render(
      <BrowserRouter>
        <LoginPage />
      </BrowserRouter>
    );

    fireEvent.change(screen.getByLabelText(/địa chỉ email/i), {
      target: { value: 'student@pocketly.vn' }
    });
    fireEvent.change(screen.getByLabelText(/^mật khẩu$/i), {
      target: { value: 'wrong-password' }
    });
    const submitButton = screen.getByRole('button', { name: /đăng nhập/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Mật khẩu không chính xác')).toBeInTheDocument();
    });
  });
});
