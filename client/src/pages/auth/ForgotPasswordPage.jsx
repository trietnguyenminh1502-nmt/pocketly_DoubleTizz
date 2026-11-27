import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { authApi } from '@/api/auth';
import { AuthSplitLayout } from '@/layouts/AuthSplitLayout';
import { Input, Button } from '@/components/ui';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';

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

  return (
    <AuthSplitLayout
      title="Khôi phục mật khẩu"
      subtitle="Nhập email của bạn để nhận liên kết đặt lại mật khẩu"
    >
      {submitted ? (
        <div className="space-y-4 border border-border p-6 text-center">
          <CheckCircle2 className="mx-auto h-6 w-6 text-success" aria-hidden="true" />
          <h3 className="text-base font-medium text-primary">Kiểm tra email của bạn</h3>
          <p className="text-sm leading-relaxed text-secondary">
            Nếu <strong>{email}</strong> có tài khoản, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu.
          </p>
          <Link to="/login" className="inline-block mt-2">
            <Button variant="outline" size="sm">Quay về trang đăng nhập</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="border border-danger/30 p-3.5 text-sm text-danger">
              {error}
            </div>
          )}

          <Input
            label="Email"
            type="email"
            placeholder="student@school.edu.vn"
            icon={Mail}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <Button type="submit" variant="primary" className="w-full" isLoading={isLoading}>
            Gửi liên kết đặt lại mật khẩu
          </Button>

          <div className="text-center pt-2">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-sm text-secondary transition-colors duration-150 hover:text-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Quay lại đăng nhập
            </Link>
          </div>
        </form>
      )}
    </AuthSplitLayout>
  );
};
