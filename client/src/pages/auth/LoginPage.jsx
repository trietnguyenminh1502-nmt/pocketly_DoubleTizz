import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { AuthSplitLayout } from '@/layouts/AuthSplitLayout';
import { useToast, Button } from '@/components/ui';
import { Mail, Lock, LogIn, Eye, EyeOff } from 'lucide-react';

const AuthLabel = ({ htmlFor, children }) => (
  <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-secondary">
    {children}
  </label>
);

const AuthInput = React.forwardRef(({ id, icon: Icon, type = 'text', error, rightSlot, ...props }, ref) => (
  <div className="relative flex items-center">
    {Icon && (
      <span className="absolute left-3.5 text-secondary pointer-events-none flex" aria-hidden="true">
        <Icon size={18} />
      </span>
    )}
    <input
      id={id}
      ref={ref}
      type={type}
      className={`w-full h-10 bg-surface text-primary rounded-control ${Icon ? 'px-10' : 'px-3.5'} text-sm outline-none transition-colors duration-150 border focus:border-primary focus:ring-2 focus:ring-primary/10 placeholder:text-secondary/60 ${error ? 'border-danger' : 'border-border'}`}
      {...props}
    />
    {rightSlot && (
      <span className="absolute right-[14px]">
        {rightSlot}
      </span>
    )}
  </div>
));
AuthInput.displayName = 'AuthInput';

/* ─── LoginPage ──────────────────────────────────────────────── */
export const LoginPage = () => {
  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [formData, setFormData] = useState({
    email: 'user1@pocketly.com',
    password: 'User@123'
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const user = await login(formData);
      addToast({ message: `Chào mừng trở lại, ${user.fullName}.`, type: 'success' });
      const from = location.state?.from?.pathname || (user.role === 'ADMIN' ? '/admin' : '/dashboard');
      navigate(from, { replace: true });
    } catch (err) {
      if (err.errors?.code === 'EMAIL_NOT_VERIFIED') {
        navigate('/register', { state: { verifyEmail: formData.email.trim().toLowerCase() } });
        return;
      }
      setError(err.message || 'Đăng nhập không thành công');
    } finally {
      setIsLoading(false);
    }
  };

  const emailId = 'login-email';
  const passwordId = 'login-password';

  return (
    <>
      <AuthSplitLayout
        title="Đăng nhập tài khoản"
        subtitle="Nhập thông tin đăng nhập của bạn để tiếp tục quản lý chi tiêu"
      >
        <form onSubmit={handleSubmit} className="flex flex-col">

          {/* Lỗi chung */}
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-control border border-danger/30 bg-danger/5 px-4 py-3 text-sm font-medium text-danger"
            >
              {error}
            </div>
          )}

          {/* Email */}
          <div className="mb-4">
            <AuthLabel htmlFor={emailId}>Địa chỉ email</AuthLabel>
            <AuthInput
              id={emailId}
              type="email"
              placeholder="name@school.edu.vn"
              icon={Mail}
              autoComplete="email"
              value={formData.email}
              onChange={e => setFormData({ ...formData, email: e.target.value })}
              required
            />
          </div>

          {/* Mật khẩu */}
          <div className="mb-4">
            <AuthLabel htmlFor={passwordId}>Mật khẩu</AuthLabel>
            <AuthInput
              id={passwordId}
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              icon={Lock}
              autoComplete="current-password"
              value={formData.password}
              onChange={e => setFormData({ ...formData, password: e.target.value })}
              required
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="bg-transparent border-0 cursor-pointer text-auth-ink/50 flex p-1.5 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-auth-accent"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              }
            />
          </div>

          {/* Ghi nhớ + quên mật khẩu */}
          <div
            className="flex items-center justify-between mb-5 text-sm"
          >
            <label
              className="flex items-center gap-2 cursor-pointer text-secondary select-none"
            >
              <input
                type="checkbox"
                defaultChecked
                className="accent-primary w-4 h-4"
                aria-label="Ghi nhớ phiên đăng nhập"
              />
              Ghi nhớ phiên đăng nhập
            </label>
            <Link
              to="/forgot-password"
              state={{ email: formData.email }}
              className="font-medium text-primary no-underline hover:underline"
            >
              Quên mật khẩu?
            </Link>
          </div>

          {/* Nút đăng nhập */}
          <Button type="submit" variant="primary" className="w-full" isLoading={isLoading} icon={LogIn}>
            Đăng nhập
          </Button>

          {/* Link đăng ký */}
          <p
            className="text-center text-sm text-secondary mt-4"
          >
            Chưa có tài khoản Pocketly?{' '}
            <Link
              to="/register"
              className="font-medium text-primary no-underline hover:underline"
            >
              Đăng ký miễn phí
            </Link>
          </p>

          {/* Khung demo */}
          <div
            className="mt-5 rounded-control border border-border bg-background p-4"
          >
            <p
              className="mb-2 text-sm font-medium text-secondary"
            >
              Tài khoản demo
            </p>
            <div className="text-sm leading-6 text-secondary">
              <div>
                Sinh viên:{' '}
                <code className="text-primary">user1@pocketly.com</code>
                {' '}/ <code className="text-primary">User@123</code>
              </div>
              <div>
                Quản trị:{' '}
                <code className="text-primary">admin@pocketly.com</code>
                {' '}/ <code className="text-primary">Admin@123</code>
              </div>
            </div>
          </div>

        </form>
      </AuthSplitLayout>
    </>
  );
};
