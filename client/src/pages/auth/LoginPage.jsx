import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Modal, useToast } from '@/components/ui';
import { PhotoLayout } from '@/layouts/PhotoLayout';
import { AuthField } from './AuthField';

const demoAccounts = [
  { role: 'Sinh viên', email: 'user1@pocketly.com', password: 'User@123' },
  { role: 'Quản trị viên', email: 'admin@pocketly.com', password: 'Admin@123' },
];

export const LoginPage = () => {
  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showDemo, setShowDemo] = useState(false);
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
      const destination = location.state?.from;
      const from = destination?.pathname
        ? `${destination.pathname}${destination.search || ''}${destination.hash || ''}`
        : (user.role === 'ADMIN' ? '/admin' : '/dashboard');
      navigate(from, { replace: true });
    } catch (err) {
      const code = err.errors?.code;
      if (['EMAIL_NOT_VERIFIED', 'OTP_DELIVERY_FAILED'].includes(code)) {
        navigate('/register', { state: {
          verifyEmail: formData.email.trim().toLowerCase(),
          otpDeliveryFailed: code === 'OTP_DELIVERY_FAILED'
        } });
        return;
      }
      setError(err.message || 'Đăng nhập không thành công');
    } finally {
      setIsLoading(false);
    }
  };

  const chooseDemo = ({ email, password }) => {
    setError('');
    setShowPassword(false);
    setFormData({ email, password });
    setShowDemo(false);
  };

  return (
    <PhotoLayout
      step="login"
      defaultScene="portrait"
      title="Chào mừng trở lại"
      subtitle="Đăng nhập để tiếp tục quản lý chi tiêu của bạn."
    >
      <form onSubmit={handleSubmit} aria-busy={isLoading}>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <AuthField
          label="Địa chỉ email"
          id="login-email"
          name="email"
          type="email"
          placeholder="ban@example.com"
          autoComplete="email"
          value={formData.email}
          onChange={e => setFormData({ ...formData, email: e.target.value })}
        />
        <AuthField
          label="Mật khẩu"
          id="login-password"
          name="password"
          type={showPassword ? 'text' : 'password'}
          placeholder="Nhập mật khẩu"
          autoComplete="current-password"
          value={formData.password}
          onChange={e => setFormData({ ...formData, password: e.target.value })}
          onToggleVisibility={() => setShowPassword(v => !v)}
          labelAction={<Link to="/forgot-password" state={{ email: formData.email }}>Quên mật khẩu?</Link>}
        />
        <div className="auth-actions">
          <button type="submit" disabled={isLoading}>
            {isLoading ? 'Đang đăng nhập…' : 'Đăng nhập'}
          </button>
          <button type="button" disabled={isLoading} aria-haspopup="dialog" onClick={() => setShowDemo(true)}>
            Tài khoản mẫu
          </button>
        </div>
      </form>

      <Modal isOpen={showDemo} onClose={() => setShowDemo(false)} title="Tài khoản mẫu">
        <p className="mb-4 text-sm text-secondary">Chọn một tài khoản để điền sẵn email và mật khẩu.</p>
        <div className="grid gap-2">
          {demoAccounts.map(account => (
            <button
              key={account.email}
              type="button"
              className="flex flex-wrap items-center justify-between gap-1 rounded-control border border-border p-3 text-sm hover:bg-background"
              onClick={() => chooseDemo(account)}
            >
              <span className="font-semibold">{account.role}</span>
              <span className="text-secondary">{account.email}</span>
            </button>
          ))}
        </div>
      </Modal>
    </PhotoLayout>
  );
};
