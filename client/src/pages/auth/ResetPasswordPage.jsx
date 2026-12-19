import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { authApi } from '@/api/auth';
import { setSession } from '@/api/axios';
import { AuthSplitLayout } from '@/layouts/AuthSplitLayout';
import { Input, Button, useToast } from '@/components/ui';
import { Lock, Check, XCircle } from 'lucide-react';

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

  // Token không tồn tại trong URL → báo lỗi ngay
  if (!token) {
    return (
      <AuthSplitLayout
        title="Liên kết không hợp lệ"
        subtitle="Yêu cầu đặt lại mật khẩu không hợp lệ hoặc đã hết hạn"
      >
        <div className="space-y-4 border border-danger/30 p-6 text-center">
          <XCircle className="mx-auto h-8 w-8 text-danger" />
          <p className="text-sm text-secondary">
            Liên kết không hợp lệ hoặc đã hết hạn. Gửi lại yêu cầu để tiếp tục.
          </p>
          <Link to="/forgot-password">
            <Button variant="primary" size="sm">Gửi lại yêu cầu</Button>
          </Link>
        </div>
      </AuthSplitLayout>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không trùng khớp');
      return;
    }
    if (password.length < 6) {
      setError('Mật khẩu mới phải có ít nhất 6 ký tự');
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
    <AuthSplitLayout
      title="Tạo mật khẩu mới"
      subtitle="Thiết lập mật khẩu bảo mật mới cho tài khoản Pocketly của bạn"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className="border border-danger/30 p-3.5 text-sm text-danger">
            {error}
          </div>
        )}

        <Input
          label="Mật khẩu mới"
          type="password"
          placeholder="Tối thiểu 6 ký tự"
          icon={Lock}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <Input
          label="Xác nhận mật khẩu mới"
          type="password"
          placeholder="Nhập lại mật khẩu mới"
          icon={Lock}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
        />

        <Button type="submit" variant="primary" className="w-full mt-2" isLoading={isLoading} icon={Check}>
          Cập nhật mật khẩu mới
        </Button>

        <div className="text-center pt-2">
          <Link to="/login" className="text-xs text-secondary hover:underline">
            Quay lại trang Đăng nhập
          </Link>
        </div>
      </form>
    </AuthSplitLayout>
  );
};
