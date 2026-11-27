import React, { useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { ThemeToggle, Avatar, Dropdown } from '@/components/ui';
import { NotificationBellDropdown } from '@/components/notifications/NotificationBellDropdown';
import { FloatingChatWidget } from '@/components/chat/FloatingChatWidget';
import {
  LayoutDashboard,
  ReceiptText,
  Wallet,
  PiggyBank,
  Target,
  Bot,
  Search,
  ChevronLeft,
  ChevronRight,
  LogOut,
  User,
  ShieldAlert,
  BarChart3,
  Tags
} from 'lucide-react';
import { cn } from '@/utils/cn';

export const AppLayout = () => {
  const { user, logout, isAdmin } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const navigation = [
    { name: 'Tổng quan', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Giao dịch', href: '/transactions', icon: ReceiptText },
    { name: 'Ví tiền', href: '/wallets', icon: Wallet },
    { name: 'Ngân sách', href: '/budgets', icon: PiggyBank },
    { name: 'Tiết kiệm', href: '/goals', icon: Target },
    { name: 'Báo cáo', href: '/reports', icon: BarChart3 },
    { name: 'Danh mục', href: '/categories', icon: Tags },
    { name: 'AI Chatbot', href: '/chat', icon: Bot }
  ];

  const userMenuItems = [
    { label: 'Hồ sơ cá nhân', icon: User, onClick: () => window.location.href = '/profile' },
    ...(isAdmin ? [{ label: 'Trang Quản trị Admin', icon: ShieldAlert, onClick: () => window.location.href = '/admin' }] : []),
    { label: 'Đăng xuất', icon: LogOut, danger: true, onClick: logout }
  ];

  return (
    <div className="min-h-screen bg-background text-primary flex transition-colors">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          'hidden md:flex flex-col border-r border-border bg-surface transition-[width] duration-150 z-30 shrink-0 sticky top-0 h-screen',
          collapsed ? 'w-20' : 'w-64'
        )}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-border">
          {!collapsed && (
            <Link to="/dashboard" className="flex items-center gap-2.5">
              <Wallet className="h-5 w-5 text-brand" aria-hidden="true" />
              <span className="font-semibold text-lg text-primary">Pocketly</span>
            </Link>
          )}
          {collapsed && (
            <Link to="/dashboard" className="mx-auto" aria-label="Pocketly">
              <Wallet className="h-5 w-5 text-brand" aria-hidden="true" />
            </Link>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded-md text-secondary hover:text-primary hover:bg-sand/30 dark:hover:bg-white/5 ml-auto transition-colors duration-150"
            title={collapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Nav Links */}
        <nav         className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {navigation.map((item) => {
            const isActive = location.pathname.startsWith(item.href);
            return (
              <Link
                key={item.name}
                to={item.href}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-md border-l-2 text-sm font-medium transition-colors duration-150',
                  isActive
                    ? 'border-primary bg-sand/30 text-primary dark:bg-white/5 dark:text-ink-dark'
                    : 'border-transparent text-secondary hover:text-primary hover:bg-sand/20 dark:hover:bg-white/5'
                )}
                title={collapsed ? item.name : undefined}
              >
                <item.icon className="w-5 h-5 shrink-0" />
                {!collapsed && <span>{item.name}</span>}
              </Link>
            );
          })}
        </nav>

        {/* User Card at Bottom of Sidebar */}
        <div className="p-3 border-t border-border">
          <Link
            to="/profile"
            className="flex items-center gap-3 p-2 rounded-md hover:bg-sand/20 dark:hover:bg-white/5 transition-colors duration-150 group cursor-pointer"
            title="Chỉnh sửa thông tin hồ sơ"
          >
            <Avatar src={user?.avatarUrl} fallback={user?.fullName?.charAt(0) || 'U'} size="sm" />
            {!collapsed && (
              <div className="overflow-hidden flex-1">
                <p className="text-xs font-bold truncate text-primary group-hover:text-brand dark:group-hover:text-lime transition-colors">
                  {user?.fullName}
                </p>
                <p className="text-[10px] text-secondary truncate">{user?.email}</p>
              </div>
            )}
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-surface border-b border-border px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Quick Search */}
          <div className="relative flex-1 max-w-md hidden sm:block">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-secondary" />
            <input
              type="text"
              placeholder="Tìm kiếm giao dịch, ghi chú, hóa đơn..."
              className="w-full bg-background border border-border rounded-control pl-10 pr-4 py-2 text-sm outline-none focus:border-primary"
            />
          </div>

          <div className="flex items-center gap-3 ml-auto">
            {/* Notification Bell Dropdown */}
            <NotificationBellDropdown />

            {/* Theme Toggle */}
            <ThemeToggle />

            {/* User Dropdown */}
            <Dropdown
              trigger={
                <button className="flex items-center gap-2 p-1 rounded-md hover:bg-sand/20 dark:hover:bg-white/5 transition-colors duration-150" aria-label="Mở menu tài khoản">
                  <Avatar src={user?.avatarUrl} fallback={user?.fullName?.charAt(0) || 'U'} size="sm" />
                </button>
              }
              items={userMenuItems}
            />
          </div>
        </header>

        {/* Page Content Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>

        {/* Floating Chatbot Widget on Every App Page */}
        <FloatingChatWidget />

        {/* Mobile Bottom Navigation Bar */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface border-t border-border flex items-center justify-around py-2 px-1">
          {navigation.map((item) => {
            const isActive = location.pathname.startsWith(item.href);
            return (
              <Link
                key={item.name}
                to={item.href}
                className={cn(
                  'flex flex-col items-center gap-1 py-1 px-2.5 rounded-md text-[10px] font-medium transition-colors duration-150',
                  isActive
                    ? 'text-brand dark:text-lime'
                    : 'text-secondary hover:text-ink-light dark:hover:text-ink-dark'
                )}
              >
                <item.icon className="w-5 h-5" />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
