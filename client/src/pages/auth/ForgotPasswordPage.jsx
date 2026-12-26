import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { authApi } from '@/api/auth';
import { PhotoLayout } from '@/layouts/PhotoLayout';
import { AuthField } from './AuthField';

export const ForgotPasswordPage = () => {
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || '');
  const [submitted, setSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      await authApi.forgotPassword(email);
      setSubmitted(true);
    } catch (err) {
      setError(err.message || 'Có lỗi xảy ra khi gửi yêu cầu');
    } finally {
      setIsLoading(false);
    }
  };

  if (submitted) {
    return (
      <PhotoLayout
        step="forgot"
        title="Kiểm tra email"
        subtitle={<>Đã tiếp nhận yêu cầu. Nếu <strong>{email}</strong> đã đăng ký Pocketly, hãy kiểm tra hộp thư và mục Thư rác. Nếu sau ít phút vẫn chưa thấy thư, hãy kiểm tra lại địa chỉ rồi gửi yêu cầu mới.</>}
      >
        <div className="auth-actions">
          <Link to="/login">Đăng nhập</Link>
          <button type="button" onClick={() => setSubmitted(false)}>Đổi email</button>
        </div>
      </PhotoLayout>
    );
  }

  return (
    <PhotoLayout
      step="forgot"
      title="Quên mật khẩu?"
      subtitle="Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu."
    >
      <form onSubmit={handleSubmit} aria-busy={isLoading}>
        <AuthField
          id="recovery-email"
          name="email"
          label="Địa chỉ email"
          type="email"
          autoComplete="email"
          placeholder="ban@example.com"
          value={email}
          onChange={e => { setEmail(e.target.value); setError(''); }}
          error={error}
        />
        <div className="auth-actions">
          <button type="submit" disabled={isLoading}>{isLoading ? 'Đang gửi…' : 'Gửi liên kết'}</button>
          <Link to="/login">Đăng nhập</Link>
        </div>
      </form>
    </PhotoLayout>
  );
};
