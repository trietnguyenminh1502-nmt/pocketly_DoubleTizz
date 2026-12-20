import React, { useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { ThemeToggle, Avatar, Dropdown, Modal } from '@/components/ui';
import { NotificationBellDropdown } from '@/components/notifications/NotificationBellDropdown';
import { FloatingChatWidget } from '@/components/chat/FloatingChatWidget';
import {
  LayoutDashboard, ReceiptText, Wallet, PiggyBank, Target, MessageCircle, Search,
  PanelLeftClose, PanelLeftOpen, LogOut, User, ShieldAlert, BarChart3, Tags, Menu
} from 'lucide-react';
import { cn } from '@/utils/cn';

const financePaths = ['/dashboard', '/transactions', '/wallets', '/budgets', '/goals', '/reports', '/categories'];

const navigation = [
  { name: 'Tổng quan', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Giao dịch', href: '/transactions', icon: ReceiptText },
  { name: 'Ví tiền', href: '/wallets', icon: Wallet },
  { name: 'Ngân sách', href: '/budgets', icon: PiggyBank },
  { name: 'Tiết kiệm', href: '/goals', icon: Target },
  { name: 'Báo cáo', href: '/reports', icon: BarChart3 },
  { name: 'Danh mục', href: '/categories', icon: Tags },
  { name: 'Trợ lý tài chính', href: '/chat', icon: MessageCircle, short: 'Trợ lý' }
];
const shortcuts = navigation.filter((item) => [
  '/dashboard', '/transactions', '/wallets', '/chat'
].includes(item.href));

const Brand = ({ compact }) => (
  <Link to="/dashboard" aria-label="Pocketly" className="flex items-center gap-2.5">
    <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
      <rect width="32" height="32" rx="9" className="fill-brand" />
      <path d="M7 9h18v8c0 4-5 6-9 8-4-2-9-4-9-8Z" className="fill-mint" />
      <path d="m7 9 9 7 9-7" fill="none" className="stroke-brand" strokeWidth="2" />
    </svg>
    {!compact && <span className="wordmark text-[22px]">Pocketly</span>}
  </Link>
);

export const AppLayout = () => {
  const { user, logout, isAdmin } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const currentPath = pathname.replace(/\/$/, '');
  const isChat = currentPath === '/chat';
  const userMenuItems = [
    { label: 'Hồ sơ cá nhân', icon: User, onClick: () => navigate('/profile') },
    ...(isAdmin ? [{ label: 'Trang quản trị', icon: ShieldAlert, onClick: () => navigate('/admin') }] : []),
    { label: 'Đăng xuất', icon: LogOut, danger: true, onClick: logout }
  ];

  const search = (event) => {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get('search').trim();
    navigate(query ? '/transactions?search=' + encodeURIComponent(query) : '/transactions');
  };

  const navLink = (item, compact = false) => (
    <Link
      key={item.href}
      to={item.href}
      aria-label={item.name}
      aria-current={currentPath === item.href ? 'page' : undefined}
      onClick={() => setMoreOpen(false)}
      title={compact ? item.name : undefined}
      className={cn(
        'flex min-h-11 items-center gap-3 rounded-control px-3 text-sm font-medium transition-colors',
        compact && 'justify-center',
        currentPath === item.href
          ? 'bg-primary-light font-semibold text-brand dark:bg-mint/10 dark:text-mint'
          : 'text-secondary hover:bg-background hover:text-primary'
      )}
    >
      <item.icon className="size-[19px] shrink-0" strokeWidth={1.8} />
      {!compact && item.name}
    </Link>
  );

  return (
    <div className={cn('flex bg-background text-primary', financePaths.includes(currentPath) && 'finance-ui', isChat ? 'h-dvh overflow-hidden' : 'min-h-dvh')}>
      <aside className={cn(
        'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-surface md:flex',
        collapsed ? 'w-[4.5rem]' : 'w-52 xl:w-56'
      )}>
        <div className="flex h-16 shrink-0 items-center px-5"><Brand compact={collapsed} /></div>
        <nav aria-label="Điều hướng chính" className="flex-1 space-y-1 overflow-y-auto px-3 pt-4">
          {navigation.slice(0, 3).map((item) => navLink(item, collapsed))}
          <div className="py-3"><hr className="border-border" /></div>
          {navigation.slice(3, 7).map((item) => navLink(item, collapsed))}
          <div className="py-3"><hr className="border-border" /></div>
          {navLink(navigation[7], collapsed)}
        </nav>
        <button
          className="m-3 flex h-11 shrink-0 items-center gap-3 rounded-control px-3 text-sm text-secondary hover:bg-background hover:text-primary"
          aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? <PanelLeftOpen size={19} /> : <><PanelLeftClose size={19} />Thu gọn</>}
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="finance-topbar sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-4 md:h-16 md:px-6 lg:px-8">
          <div className="md:hidden"><Brand /></div>
          {pathname !== '/transactions' && (
            <form role="search" onSubmit={search} className="hidden w-full max-w-sm items-center gap-3 md:flex">
              <Search size={18} className="text-secondary" />
              <input
                type="search" name="search"
                placeholder="Tìm giao dịch theo ghi chú"
                aria-label="Tìm giao dịch theo ghi chú"
                className="min-w-0 flex-1 rounded-md bg-transparent py-2 text-sm placeholder:text-secondary"
              />
            </form>
          )}
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <NotificationBellDropdown />
            <ThemeToggle />
            <Dropdown
              trigger={
                <button className="flex items-center rounded-full p-1 hover:bg-background" aria-label="Mở menu tài khoản">
                  <Avatar src={user?.avatarUrl} fallback={user?.fullName?.charAt(0) || 'U'} size="sm" />
                </button>
              }
              items={userMenuItems}
            />
          </div>
        </header>

        <main className={cn('mx-auto w-full min-w-0 flex-1', isChat
          ? 'min-h-0'
          : 'max-w-7xl p-4 pb-[calc(9rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-6 md:pb-24 lg:px-8')}>
          <React.Suspense fallback={<p role="status" className="p-4 text-sm text-secondary">Đang tải…</p>}>
            <Outlet />
          </React.Suspense>
        </main>

        {!isChat && <FloatingChatWidget key={currentPath} />}

        <nav aria-label="Điều hướng di động" className={cn(
          'inset-x-0 bottom-0 z-20 grid shrink-0 grid-cols-5 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] text-[11px] font-medium text-secondary md:hidden',
          !isChat && 'fixed'
        )}>
          {shortcuts.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              aria-current={currentPath === item.href ? 'page' : undefined}
              className="flex min-h-[60px] flex-col items-center justify-center gap-1 whitespace-nowrap aria-[current=page]:bg-primary-light aria-[current=page]:font-semibold aria-[current=page]:text-brand dark:aria-[current=page]:bg-mint/10 dark:aria-[current=page]:text-mint"
            >
              <item.icon className="size-5" />
              {item.short || item.name}
            </Link>
          ))}
          <button onClick={() => setMoreOpen(true)} aria-expanded={moreOpen}
            className={cn('flex flex-col items-center justify-center gap-1',
              !shortcuts.some((item) => item.href === pathname) && 'font-semibold text-brand dark:text-mint')}>
            <Menu className="size-5" />Thêm
          </button>
        </nav>
      </div>
      <Modal isOpen={moreOpen} onClose={() => setMoreOpen(false)} title="Thêm tính năng">
        <nav>{navigation.filter((item) => !shortcuts.includes(item)).map((item) => navLink(item))}</nav>
      </Modal>
    </div>
  );
};
