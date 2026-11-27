import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { authApi } from '@/api/auth';
import { AuthSplitLayout } from '@/layouts/AuthSplitLayout';
import { Button } from '@/components/ui';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

export const VerifyEmailPage = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [status, setStatus] = useState('loading'); // loading, success, error
  const [message, setMessage] = useState('');

  useEffect(() => {
    const verify = async () => {
      if (!token) {
        setStatus('error');
        setMessage('Mã xác thực email không được cung cấp');
        return;
      }

      try {
        await authApi.verifyEmail(token);
        setStatus('success');
      } catch (err) {
        setStatus('error');
        setMessage(err.message || 'Mã xác thực không hợp lệ hoặc đã hết hạn');
      }
    };

    verify();
  }, [token]);

  return (
    <AuthSplitLayout
      title="Xác thực tài khoản"
      subtitle="Xác nhận địa chỉ email cho tài khoản của bạn."
    >
      <div className="space-y-4 border border-border p-6 text-center">
        {status === 'loading' && (
          <div className="py-8 space-y-3">
            <Loader2 className="w-10 h-10 animate-spin text-brand dark:text-lime mx-auto" />
            <p className="text-sm text-secondary">Đang kiểm tra liên kết xác thực.</p>
          </div>
        )}

        {status === 'success' && (
          <>
            <CheckCircle2 className="mx-auto h-7 w-7 text-success" aria-hidden="true" />
            <h3 className="text-base font-medium text-primary">Email đã được xác thực.</h3>
            <p className="text-sm text-secondary">Bạn có thể đăng nhập.</p>
            <div className="pt-2">
              <Link to="/login">
                <Button variant="primary" size="sm">Đăng nhập vào Pocketly</Button>
              </Link>
            </div>
          </>
        )}

        {status === 'error' && (
          <>
            <AlertCircle className="mx-auto h-7 w-7 text-danger" aria-hidden="true" />
            <h3 className="text-base font-bold text-primary">
              Xác thực không thành công
            </h3>
            <p className="text-sm text-danger">{message}</p>
            <div className="pt-2">
              <Link to="/login">
                <Button variant="outline" size="sm">Về trang Đăng nhập</Button>
              </Link>
            </div>
          </>
        )}
      </div>
    </AuthSplitLayout>
  );
};
