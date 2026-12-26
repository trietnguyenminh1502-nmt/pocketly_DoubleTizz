import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { authApi } from '@/api/auth';
import { PhotoLayout } from '@/layouts/PhotoLayout';
import { useToast } from '@/components/ui';
import { AuthField } from './AuthField';

/* ─── Hàm che bớt email (vd: t***t@domain.com) ─── */
const maskEmail = (email) => {
  if (!email || !email.includes('@')) return email;
  const [local, domain] = email.split('@');
  if (local.length <= 2) return `${local[0]}***@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
};

export const RegisterPage = () => {
  const { register: registerUser, handleAuthSuccess } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const { verifyEmail, otpDeliveryFailed } = useLocation().state ?? {};

  // Màn hình: 'form' (Form đăng ký) | 'otp' (Xác nhận email 6 số)
  const [screen, setScreen] = useState(verifyEmail ? 'otp' : 'form');

  // Form state
  const [formData, setFormData] = useState({
    fullName: '',
    email: verifyEmail || '',
    password: '',
    confirmPassword: '',
  });

  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [agreed, setAgreed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Toggle ẩn/hiện mật khẩu
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // OTP state (Single controlled value pattern - chống nhảy số, chống Unikey duplicate)
  const [otpValue, setOtpValue] = useState('');
  const [otpError, setOtpError] = useState('');
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(otpDeliveryFailed ? 0 : 60);
  const [awaitingOtpDelivery, setAwaitingOtpDelivery] = useState(Boolean(otpDeliveryFailed));
  const [isResending, setIsResending] = useState(false);
  const [isOtpFocused, setIsOtpFocused] = useState(false);
  const otpInputRef = useRef(null);

  /* ═══════════════════════════════════════════════════════════════
     VALIDATION ENGINE (Client-side)
  ═══════════════════════════════════════════════════════════════ */
  const validateField = useCallback((field, value, allValues = formData) => {
    const val = (value ?? allValues[field] ?? '').trim();

    switch (field) {
      case 'fullName':
        if (!val) return 'Vui lòng nhập họ và tên';
        if (val.length < 2) return 'Họ và tên tối thiểu 2 ký tự';
        if (val.length > 100) return 'Họ và tên tối đa 100 ký tự';
        return '';

      case 'email':
        if (!val) return 'Vui lòng nhập địa chỉ email';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
          return 'Email không đúng định dạng';
        }
        return '';

      case 'password': {
        const rawPwd = value ?? allValues.password ?? '';
        if (!rawPwd) return 'Vui lòng nhập mật khẩu';
        if (rawPwd.length < 8) return 'Mật khẩu phải có tối thiểu 8 ký tự';
        if (rawPwd.length > 50) return 'Mật khẩu tối đa 50 ký tự';
        if (!/[a-zA-Z]/.test(rawPwd) || !/[0-9]/.test(rawPwd)) {
          return 'Mật khẩu phải chứa cả chữ và số';
        }
        return '';
      }

      case 'confirmPassword': {
        const rawConfirm = value ?? allValues.confirmPassword ?? '';
        const rawPwd = allValues.password ?? '';
        if (!rawConfirm) return 'Vui lòng xác nhận mật khẩu';
        if (rawConfirm !== rawPwd) return 'Mật khẩu xác nhận không khớp';
        return '';
      }

      default:
        return '';
    }
  }, [formData]);

  // Kiểm tra tính hợp lệ toàn bộ form
  const isFormValid =
    !validateField('fullName', formData.fullName) &&
    !validateField('email', formData.email) &&
    !validateField('password', formData.password) &&
    !validateField('confirmPassword', formData.confirmPassword) &&
    agreed;

  const handleBlur = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateField(field, formData[field]);
    setErrors((prev) => ({ ...prev, [field]: err }));
  };

  const handleChange = (field, value) => {
    const updated = { ...formData, [field]: value };
    setFormData(updated);

    // Validate realtime nếu trường đó đã được tương tác
    if (touched[field]) {
      const err = validateField(field, value, updated);
      setErrors((prev) => ({ ...prev, [field]: err }));
    }

    // Nếu sửa mật khẩu chính, kiểm tra lại khớp với ô xác nhận
    if (field === 'password' && touched.confirmPassword) {
      const confirmErr = validateField('confirmPassword', updated.confirmPassword, updated);
      setErrors((prev) => ({ ...prev, confirmPassword: confirmErr }));
    }
  };

  /* ═══════════════════════════════════════════════════════════════
     SUBMIT ĐĂNG KÝ
  ═══════════════════════════════════════════════════════════════ */
  const handleSubmitRegister = async (e) => {
    e.preventDefault();

    // Đánh dấu tất cả trường đã touch
    const allTouched = { fullName: true, email: true, password: true, confirmPassword: true };
    setTouched(allTouched);

    const newErrors = {
      fullName: validateField('fullName', formData.fullName),
      email: validateField('email', formData.email),
      password: validateField('password', formData.password),
      confirmPassword: validateField('confirmPassword', formData.confirmPassword),
    };
    setErrors(newErrors);

    if (Object.values(newErrors).some(Boolean) || !agreed) {
      return;
    }

    setIsSubmitting(true);
    let deliveryFailed = false;
    try {
      // 1. Gọi backend register API thực tế
      await registerUser({
        fullName: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        currency: 'VND'
      });

    } catch (err) {
      if (err.errors?.code !== 'OTP_DELIVERY_FAILED') {
        setErrors((prev) => ({
          ...prev,
          email: err.message || 'Không thể đăng ký tài khoản. Vui lòng thử lại.'
        }));
        return;
      }
      deliveryFailed = true;
    } finally {
      setIsSubmitting(false);
    }
    setShowPassword(false);
    setShowConfirmPassword(false);
    setScreen('otp');
    setAwaitingOtpDelivery(deliveryFailed);
    setResendCooldown(deliveryFailed ? 0 : 60);
    setOtpValue('');
    setOtpError('');
  };

  /* ═══════════════════════════════════════════════════════════════
     XỬ LÝ 6 Ô OTP (Single Input Pattern)
  ═══════════════════════════════════════════════════════════════ */
  // Đếm ngược 60s nút gửi lại
  useEffect(() => {
    if (screen !== 'otp' || resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [screen, resendCooldown]);

  // Tự động focus ô nhập khi mở màn hình OTP
  useLayoutEffect(() => {
    if (screen === 'otp') otpInputRef.current?.focus();
  }, [screen]);

  // Xử lý thay đổi mã OTP (chỉ lấy số, tối đa 6 ký tự)
  const handleOtpChange = (e) => {
    const cleanDigits = e.target.value.replace(/\D/g, '').slice(0, 6);
    setOtpValue(cleanDigits);
    setOtpError('');
  };

  // Tự động gửi khi đã điền đủ 6 số
  useEffect(() => {
    if (screen === 'otp' && otpValue.length === 6 && !isVerifyingOtp) {
      handleVerifyOtp(otpValue);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otpValue, screen]);

  // Xác minh mã OTP
  const handleVerifyOtp = async (code) => {
    setIsVerifyingOtp(true);
    setOtpError('');

    try {
      // Gọi API xác minh OTP thực tế từ backend
      const res = await authApi.verifyOtp({
        email: formData.email.trim().toLowerCase(),
        otp: code
      });

      // Nếu có token và user trả về, tự động lưu phiên đăng nhập
      if (res?.data?.accessToken || res?.data?.user) {
        handleAuthSuccess?.(res.data);
      }

      addToast({
        message: 'Tài khoản đã được xác thực.',
        type: 'success'
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setOtpError(err?.response?.data?.message || err.message || 'Mã xác nhận không đúng hoặc đã hết hạn. Vui lòng kiểm tra lại.');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  // Gửi lại mã OTP
  const handleResendOtp = async () => {
    if (resendCooldown > 0 || isResending) return;

    setIsResending(true);
    setOtpError('');
    setOtpValue('');
    try {
      await authApi.resendOtp({ email: formData.email.trim().toLowerCase() });
      setAwaitingOtpDelivery(false);
      setResendCooldown(60);
      addToast({
        message: `Đã gửi mã xác nhận đến ${formData.email}.`,
        type: 'success'
      });
      otpInputRef.current?.focus();
    } catch (err) {
      setOtpError(err?.response?.data?.message || err.message || 'Không thể gửi lại mã lúc này. Vui lòng thử lại sau.');
    } finally {
      setIsResending(false);
    }
  };

  const fieldProps = (field) => ({
    id: `reg-${field}`,
    name: field,
    value: formData[field],
    onChange: e => handleChange(field, e.target.value),
    onBlur: () => handleBlur(field),
    error: touched[field] && errors[field],
  });

  const isForm = screen === 'form';

  return (
    <PhotoLayout
      step={isForm ? 'register' : 'otp'}
      title={isForm ? 'Tạo tài khoản' : 'Xác nhận email'}
      subtitle={isForm ? 'Bắt đầu quản lý chi tiêu cùng Pocketly.' : <>
        {awaitingOtpDelivery ? 'Chưa gửi được mã xác thực đến ' : 'Nhập mã 6 chữ số đã gửi đến '}
        <strong>{maskEmail(formData.email.trim())}</strong>.
        {awaitingOtpDelivery && ' Chọn Gửi lại mã để tiếp tục.'}
      </>}
    >
      {isForm ? (
        <form onSubmit={handleSubmitRegister} noValidate aria-busy={isSubmitting}>
          <AuthField
            {...fieldProps('fullName')}
            label="Họ và tên"
            autoComplete="name"
            placeholder="Nguyễn Văn A"
          />
          <AuthField
            {...fieldProps('email')}
            label="Địa chỉ email"
            type="email"
            autoComplete="email"
            placeholder="ban@example.com"
            error={touched.email && errors.email && (
              <>
                {errors.email}
                {errors.email.includes('đăng ký') && <> <Link to="/login">Đăng nhập?</Link></>}
              </>
            )}
          />
          <AuthField
            {...fieldProps('password')}
            label="Mật khẩu"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Từ 8 ký tự, có chữ và số"
            onToggleVisibility={() => setShowPassword(prev => !prev)}
          />
          <AuthField
            {...fieldProps('confirmPassword')}
            label="Mật khẩu xác nhận"
            type={showConfirmPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Nhập lại mật khẩu"
            onToggleVisibility={() => setShowConfirmPassword(prev => !prev)}
          />
          <label className="auth-agreement">
            <input
              type="checkbox"
              checked={agreed}
              onChange={e => setAgreed(e.target.checked)}
              required
            />
            <span>
              Tôi đồng ý với{' '}
              <a href="/terms" target="_blank" rel="noopener noreferrer">Điều khoản dịch vụ</a> và{' '}
              <a href="/privacy" target="_blank" rel="noopener noreferrer">Chính sách bảo mật</a>.
            </span>
          </label>
          <div className="auth-actions">
            <button type="submit" disabled={!isFormValid || isSubmitting}>
              {isSubmitting ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}
            </button>
          </div>
        </form>
      ) : (
        <div className="auth-otp" aria-busy={isVerifyingOtp}>
          <div className="auth-otp-code">
            <input
              ref={otpInputRef}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              maxLength={6}
              value={otpValue}
              onChange={handleOtpChange}
              onFocus={() => setIsOtpFocused(true)}
              onBlur={() => setIsOtpFocused(false)}
              readOnly={isVerifyingOtp || isResending}
              aria-label="Nhập mã xác thực 6 số"
              aria-invalid={Boolean(otpError)}
              aria-describedby={otpError ? 'otp-error' : 'otp-hint'}
            />
            {Array.from({ length: 6 }, (_, index) => (
              <span
                key={index}
                aria-hidden="true"
                data-active={isOtpFocused && index === Math.min(otpValue.length, 5)}
              >
                {otpValue[index]}
              </span>
            ))}
          </div>
          {otpError && <p className="auth-error" role="alert" id="otp-error">{otpError}</p>}
          <p role="status" id="otp-hint">
            {isVerifyingOtp ? 'Đang kiểm tra mã…' : 'Nếu chưa nhận được mã, hãy kiểm tra thư rác.'}
          </p>
          <div className="auth-actions">
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resendCooldown > 0 || isResending || isVerifyingOtp}
            >
              {isResending ? 'Đang gửi…' : resendCooldown > 0 ? `Gửi lại mã (${resendCooldown}s)` : 'Gửi lại mã'}
            </button>
            <button
              type="button"
              disabled={isVerifyingOtp || isResending}
              onClick={() => {
                setScreen('form');
                setOtpValue('');
                setOtpError('');
              }}
            >
              Đổi email
            </button>
          </div>
        </div>
      )}
    </PhotoLayout>
  );
};
