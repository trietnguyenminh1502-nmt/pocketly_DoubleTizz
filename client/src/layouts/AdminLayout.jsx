import React from 'react';
import { PocketlyLogo } from '@/components/PocketlyLogo';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { AppearanceButton, Avatar, Dropdown } from '@/components/ui';
import {
  LayoutDashboard,
  Users,
  Tags,
  Bot,
  FileSpreadsheet,
  MessageSquare,
  ArrowLeft,
  LogOut,
  User
} from 'lucide-react';
import { cn } from '@/utils/cn';

export const AdminLayout = () => {
  const { logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const adminUserMenuItems = [
    { label: 'Hồ sơ cá nhân', icon: User, onClick: () => navigate('/profile') },
    { label: 'Quay lại Ứng dụng', icon: ArrowLeft, onClick: () => navigate('/dashboard') },
    { label: 'Đăng xuất Admin', icon: LogOut, danger: true, onClick: logout }
  ];

  const adminNav = [
    { name: 'Tổng quan', href: '/admin', icon: LayoutDashboard },
    { name: 'Người dùng', href: '/admin/users', icon: Users },
    { name: 'Danh mục hệ thống', href: '/admin/categories', icon: Tags },
    { name: 'Hội thoại trợ lý', href: '/admin/chatbot', icon: Bot },
    { name: 'Yêu cầu hỗ trợ', href: '/admin/support', icon: MessageSquare },
    { name: 'Nhật ký quản trị', href: '/admin/audit-logs', icon: FileSpreadsheet }
  ];

  return (
    <div className="finance-ui min-h-screen bg-background text-primary flex transition-colors">
      {/* Sidebar Admin */}
      <aside className="hidden w-64 border-r border-border bg-surface lg:flex flex-col shrink-0 sticky top-0 h-screen">
        <div className="h-16 flex items-center gap-2.5 px-6 border-b border-border">
          <Link to="/admin" className="w-32 shrink-0"><PocketlyLogo /></Link>
          <span className="text-sm font-semibold text-primary">Quản trị</span>
        </div>

        <nav aria-label="Điều hướng quản trị" className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {adminNav.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.name}
                to={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors duration-150',
                  isActive
                    ? 'border-primary bg-sand/30 text-primary dark:bg-white/5 dark:text-ink-dark'
                    : 'border-transparent text-secondary hover:text-primary hover:bg-sand/20 dark:hover:bg-white/5'
                )}
              >
                <item.icon className="w-5 h-5 shrink-0" />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-border space-y-2">
          <Link
            to="/dashboard"
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-secondary hover:text-primary transition-colors duration-150"
          >
            <ArrowLeft className="w-4 h-4" /> Quay lại Ứng dụng
          </Link>
          <button
            onClick={logout}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-danger hover:bg-danger/5 rounded-md transition-colors duration-150"
          >
            <LogOut className="w-4 h-4" /> Đăng xuất Admin
          </button>
        </div>
      </aside>

      {/* Admin Content Area */}
      <div className="workspace flex-1 flex flex-col min-w-0">
        <header className="finance-topbar sticky top-0 z-30 h-16 border-b border-border bg-surface px-4 sm:px-6 flex items-center justify-between gap-3">
          <h2 className="hidden text-sm font-medium text-secondary lg:block">Quản trị hệ thống</h2>
          <Link to="/admin" className="w-8 shrink-0 lg:hidden">
            <PocketlyLogo compact />
          </Link>
          <select
            aria-label="Điều hướng quản trị"
            value={location.pathname}
            onChange={(event) => navigate(event.target.value)}
            className="min-w-0 rounded-control border border-border bg-surface px-2 py-2 text-sm font-medium lg:hidden"
          >
            {adminNav.map((item) => <option key={item.href} value={item.href}>{item.name}</option>)}
            <option value="/dashboard">Quay lại Pocketly</option>
          </select>
          <div className="flex items-center gap-3">
            <AppearanceButton showWorkspacePhotos />
            <Dropdown
              trigger={
                <button
                  type="button"
                  className="flex items-center gap-2 p-1 pl-1.5 pr-2.5 rounded-md hover:bg-sand/20 dark:hover:bg-white/5 transition-colors duration-150 cursor-pointer"
                  title="Menu tài khoản Quản trị viên"
                >
                  <Avatar fallback="A" size="sm" className="bg-tangerine text-white" />
                  <span className="text-xs font-bold text-primary hidden sm:inline">Admin</span>
                </button>
              }
              items={adminUserMenuItems}
            />
          </div>
        </header>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <React.Suspense fallback={<p role="status" className="p-4 text-sm text-secondary">Đang tải…</p>}>
            <Outlet />
          </React.Suspense>
        </main>
      </div>
    </div>
  );
};
