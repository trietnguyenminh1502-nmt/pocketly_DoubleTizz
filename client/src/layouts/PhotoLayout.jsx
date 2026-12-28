import { useState } from 'react';
import { photoScenes, photoUrl } from '@/assets/login/photos';
import { useTheme } from '@/context/ThemeContext';
import { PocketlyLogo } from '@/components/PocketlyLogo';
import { AppearanceButton } from '@/components/ui/AppearanceButton';
import { Link, useLocation } from 'react-router-dom';
import './photo-layout.css';

function PhotoHeader({ step, scene }) {
  const { hash } = useLocation();
  const onFeatures = step === 'features' || (step === 'home' && hash === '#features');
  const onLogin = step === 'login';
  const onSignup = step === 'register' || step === 'otp';
  return (
    <header className="auth-header">
      <Link to="/" className="auth-brand"><PocketlyLogo /></Link>
      <nav aria-label="Điều hướng chính">
        <Link to="/" aria-current={step === 'home' && !onFeatures ? 'page' : undefined}>Trang chủ</Link>
        <Link to="/#features" aria-current={onFeatures ? 'page' : undefined}>Tính năng</Link>
        <Link to="/support" aria-current={step === 'support' ? 'page' : undefined}>Hỗ trợ</Link>
      </nav>
      <div className="auth-header-actions" role="group" aria-label="Giao diện và tài khoản">
        <AppearanceButton />
        {onLogin
          ? <span className="auth-login" aria-current="page">Đăng nhập</span>
          : <Link className="auth-login" to="/login" state={{ scene }}>Đăng nhập</Link>}
        {onSignup ? <span className="auth-switch" aria-current="page">Đăng ký</span> : (
          <Link to="/register" state={{ scene }} className="auth-switch" aria-label="Đăng ký miễn phí">
            <span>Đăng ký<span className="signup-extra"> miễn phí</span></span>
            <span aria-hidden="true">↗</span>
          </Link>
        )}
      </div>
    </header>
  );
}

function PhotoPicker({ scenes, active, onSelect }) {
  return (
    <div className="auth-gallery" role="group" aria-label="Chọn ảnh nền">
      <span className="auth-counter" aria-hidden="true">
        {String(Math.max(0, scenes.findIndex(scene => scene.key === active) + 1)).padStart(2, '0')}
        <span />
        {String(scenes.length).padStart(2, '0')}
      </span>
      {scenes.map(scene => (
        <button
          key={scene.key}
          type="button"
          aria-label={scene.name}
          aria-pressed={active === scene.key}
          onClick={() => onSelect(scene.key)}
        >
          <img src={scene.src || photoUrl(scene.key, 224)} alt="" />
        </button>
      ))}
    </div>
  );
}

export function PhotoLayout({ step, title, subtitle, children, actions, sectionLinks, compact = false }) {
  const appearance = useTheme();
  const { state } = useLocation();
  const [localPhoto, setLocalPhoto] = useState(() => state?.scene || 'bay');
  const scenes = appearance?.workspacePhotos ?? photoScenes;
  const active = appearance?.publicPhoto ?? localPhoto;
  const selected = scenes.find(scene => scene.key === active) || scenes.find(scene => scene.key === 'bay') || scenes[0];
  const setActive = appearance?.setPublicPhoto ?? setLocalPhoto;
  const key = selected?.key;
  const isPublic = compact || Boolean(sectionLinks);
  const Content = isPublic ? 'div' : 'main';

  return (
    <div className={compact ? 'auth-page photo-banner' : 'auth-page'} data-step={step}>
      <div className="auth-backdrop" data-scene={key}>
        {selected && <img
          alt=""
          fetchPriority="high"
          src={selected.src || photoUrl(key, 2048)}
          srcSet={selected.src ? undefined : `${photoUrl(key, 960)} 960w, ${photoUrl(key, 2048)} 2048w`}
          sizes="100vw"
        />}
      </div>
      <PhotoHeader step={step} scene={key} />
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
          <PhotoPicker scenes={scenes} active={selected?.key} onSelect={setActive} />
        </div>
      )}
    </div>
  );
}
