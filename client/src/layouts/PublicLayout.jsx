import { useLayoutEffect } from 'react';
import { PocketlyLogo } from '@/components/PocketlyLogo';
import { Link, matchPath, Outlet, useLocation } from 'react-router-dom';
import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/utils/cn';
import { PhotoLayout } from './PhotoLayout';
import { PublicFaq } from '@/components/PublicFaq';
import './public.css';

export function PublicLayout() {
  const location = useLocation();
  const { pathname } = location;
  const { theme, toggleTheme } = useTheme();
  const isSupport = ['/support', '/contact'].some(path => matchPath(path, pathname));
  const isHome = pathname === '/';
  const hasPhotoSurface = isHome || isSupport || Boolean(matchPath('/features', pathname));
  const hasFaq = isHome || isSupport;

  useLayoutEffect(() => {
    const { hash } = location;
    const target = hash && document.getElementById(hash.slice(1));
    if (target) {
      target.scrollIntoView({ block: 'start' });
      target.focus({ preventScroll: true });
    } else {
      window.scrollTo(0, 0);
    }
  }, [location]);

  return (
    <div className={cn('public-site', hasPhotoSurface && 'photo-surface', isHome && 'home-page')}>
      <main>
        {pathname === '/design-preview' && (
          <PhotoLayout compact step="preview" title="Giao diện Pocketly" subtitle="Thư viện thành phần" defaultScene="study" />
        )}
        <Outlet />
      </main>
      <div className="site-ending">
        {hasFaq && <PublicFaq support={isSupport} />}
        <footer className="site-footer">
          <div className="site-width">
            <Link to="/" className="site-wordmark"><PocketlyLogo onPhoto={hasPhotoSurface} /></Link>
            <nav aria-label="Liên kết cuối trang">
              <Link to="/terms">Điều khoản sử dụng</Link>
              <Link to="/privacy">Chính sách bảo mật</Link>
              <Link to="/contact">Liên hệ hỗ trợ</Link>
              <button type="button" onClick={toggleTheme} aria-pressed={theme === 'dark'}>
                {theme === 'dark' ? 'Chế độ sáng' : 'Chế độ tối'}
              </button>
            </nav>
            <span>© 2026 Pocketly</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
