import { useState } from 'react';
import { PocketlyLogo } from '@/components/PocketlyLogo';
import { Link, useLocation } from 'react-router-dom';
import { useTheme } from '@/context/ThemeContext';
import './photo-layout.css';

const photos = import.meta.glob('../assets/login/*.webp', { eager: true, import: 'default' });
const photoUrl = (key, width) => photos[`../assets/login/${key}-${width}.webp`];
const scenes = [
  { key: 'cafe', name: 'Buổi sáng ở quán cà phê' },
  { key: 'friends', name: 'Gặp gỡ bạn bè' },
  { key: 'study', name: 'Góc học tập' },
  { key: 'bay', name: 'Vịnh Hạ Long' },
];

const authLabels = {
  login: 'Đăng nhập',
  register: 'Đăng ký',
  otp: 'Đăng ký',
  forgot: 'Quên mật khẩu',
  reset: 'Đặt lại mật khẩu',
};

function ThemeButton() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button type="button" onClick={toggleTheme} aria-label="Đổi giao diện" aria-pressed={theme === 'dark'}>
      {theme === 'dark' ? 'Chế độ sáng' : 'Chế độ tối'}
    </button>
  );
}

function PhotoHeader({ step, scene, isPublic }) {
  const { hash } = useLocation();
  const onFeatures = step === 'features' || (step === 'home' && hash === '#features');
  const showSignup = step === 'login' || !authLabels[step];
  return (
    <header className="auth-header">
      <Link to="/" className="auth-brand"><PocketlyLogo onPhoto /></Link>
      <nav aria-label="Điều hướng chính">
        <Link to="/" aria-current={step === 'home' && !onFeatures ? 'page' : undefined}>Trang chủ</Link>
        <Link to="/#features" aria-current={onFeatures ? 'page' : undefined}>Tính năng</Link>
        <Link to="/support" aria-current={step === 'support' ? 'page' : undefined}>Hỗ trợ</Link>
        {authLabels[step]
          ? <span aria-current="page">{authLabels[step]}</span>
          : <Link to="/login" state={{ scene }}>Đăng nhập</Link>}
        {isPublic && <ThemeButton />}
      </nav>
      {isPublic && <Link className="mobile-login" to="/login" state={{ scene }}>Đăng nhập</Link>}
      <Link
        to={showSignup ? '/register' : '/login'}
        state={{ scene }}
        className="auth-switch"
        aria-label={showSignup ? 'Đăng ký miễn phí' : 'Đăng nhập'}
      >
        {showSignup ? <span>Đăng ký<span className="signup-extra"> miễn phí</span></span> : 'Đăng nhập'}
        <span aria-hidden="true">↗</span>
      </Link>
    </header>
  );
}

function PhotoPicker({ active, onSelect }) {
  return (
    <div className="auth-gallery" role="group" aria-label="Chọn ảnh nền">
      <span className="auth-counter" aria-hidden="true">
        {String(active + 1).padStart(2, '0')}
        <span />
        {String(scenes.length).padStart(2, '0')}
      </span>
      {scenes.map((scene, index) => (
        <button
          key={scene.key}
          type="button"
          aria-label={scene.name}
          aria-pressed={active === index}
          onClick={() => onSelect(index)}
        >
          <img src={photoUrl(scene.key, 224)} alt="" />
        </button>
      ))}
    </div>
  );
}

export function PhotoLayout({ step, title, subtitle, children, actions, sectionLinks, compact = false, defaultScene = 'cafe' }) {
  const { state } = useLocation();
  const [active, setActive] = useState(() =>
    Math.max(0, scenes.findIndex(scene => scene.key === (state?.scene ?? defaultScene)))
  );
  const { key } = scenes[active];
  const isPublic = compact || Boolean(sectionLinks);
  const Content = isPublic ? 'div' : 'main';

  return (
    <div className={compact ? 'auth-page photo-banner' : 'auth-page'} data-step={step}>
      <div className="auth-backdrop" data-scene={key}>
        <img
          alt=""
          fetchPriority="high"
          src={photoUrl(key, 2048)}
          srcSet={`${photoUrl(key, 960)} 960w, ${photoUrl(key, 2048)} 2048w`}
          sizes="100vw"
        />
      </div>
      <PhotoHeader step={step} scene={key} isPublic={isPublic} />
      <Content className="auth-content">
        <h1>{title}</h1>
        <p>{subtitle}</p>
        {children}
        {actions && (
          <div className="auth-actions">
            {actions.map(({ to, label }) => (
              <Link key={to} to={to} state={{ scene: key }}>{label}</Link>
            ))}
          </div>
        )}
      </Content>
      {!compact && (
        <div className="auth-footer">
          <div className="auth-links">
            {sectionLinks || (
              <>
                <span>© 2026 Pocketly</span>
                <Link to="/terms">Điều khoản</Link>
                <Link to="/privacy">Quyền riêng tư</Link>
                <Link to="/support" className="auth-mobile-support">Hỗ trợ</Link>
              </>
            )}
          </div>
          <PhotoPicker active={active} onSelect={setActive} />
        </div>
      )}
    </div>
  );
}
