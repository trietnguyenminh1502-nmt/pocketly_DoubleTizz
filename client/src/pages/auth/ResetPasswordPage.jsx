import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '@/api/auth';
import { setSession } from '@/api/axios';
import { PhotoLayout } from '@/layouts/PhotoLayout';
import { AuthField } from './AuthField';
import { useToast } from '@/components/ui';
import { passwordError } from '../../../../shared/passwordPolicy.js';

export const ResetPasswordPage = () => {
  const { hash, search, pathname } = useLocation();
  const [token] = useState(() =>
    new URLSearchParams(hash.slice(1)).get('token') || new URLSearchParams(search).get('token')
  );
  const navigate = useNavigate();
  useEffect(() => {
    if (token && (hash || search)) navigate(pathname, { replace: true });
  }, [token, hash, search, pathname, navigate]);
  const { addToast } = useToast();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  if (!token) {
    return (
      <PhotoLayout
        step="reset"
        title="Liên kết không hợp lệ"
        subtitle="Hãy yêu cầu một liên kết mới để đặt lại mật khẩu."
        actions={[{ to: '/forgot-password', label: 'Gửi lại yêu cầu' }]}
      />
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không trùng khớp');
      return;
    }
    if (passwordError(password)) {
      setError(passwordError(password));
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      await authApi.resetPassword({ token, password });
      addToast({ message: 'Đã đặt lại mật khẩu. Vui lòng đăng nhập lại.', type: 'success' });
      setSession(null);
      window.location.replace('/login');
    } catch (err) {
      setError(err.message || 'Mã xác thực không hợp lệ hoặc đã hết hạn');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <PhotoLayout
      step="reset"
      title="Tạo mật khẩu mới"
      subtitle="Nhập mật khẩu mới cho tài khoản Pocketly của bạn."
    >
      <form onSubmit={handleSubmit} aria-busy={isLoading}>
        {error && <p role="alert" className="auth-error">{error}</p>}
        <AuthField
          id="reset-password"
          name="password"
          label="Mật khẩu mới"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="8–50 ký tự, có chữ và số"
          value={password}
          onChange={e => setPassword(e.target.value)}
          onToggleVisibility={() => setShowPassword(v => !v)}
        />
        <AuthField
          id="reset-confirm"
          name="confirmPassword"
          label="Mật khẩu xác nhận"
          type={showConfirmPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Nhập lại mật khẩu mới"
          value={confirmPassword}
          onChange={e => setConfirmPassword(e.target.value)}
          onToggleVisibility={() => setShowConfirmPassword(v => !v)}
        />
        <div className="auth-actions">
          <button type="submit" disabled={isLoading}>
            {isLoading ? 'Đang lưu…' : 'Cập nhật mật khẩu'}
          </button>
        </div>
      </form>
    </PhotoLayout>
  );
};
