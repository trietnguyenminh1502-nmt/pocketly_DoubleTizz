import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/components/ui/Toast';
import { AuthProvider } from '@/context/AuthContext';

// Layouts
import { PublicLayout } from '@/layouts/PublicLayout';
import { AppLayout } from '@/layouts/AppLayout';
import { AdminLayout } from '@/layouts/AdminLayout';

// Guards
import { ProtectedRoute, AdminRoute } from '@/routes/GuardRoutes';

// Pages
import { LandingPage } from '@/pages/LandingPage';
import { FeaturesPage } from '@/pages/FeaturesPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { NotFoundPage, ForbiddenPage, LegalPage, ContactSupportPage } from '@/pages/StaticPages';
import { DesignPreviewPage } from '@/pages/DesignPreviewPage';

const lazyPage = (load, name) => React.lazy(async () => ({ default: (await load())[name] }));
const DashboardPage = lazyPage(() => import('@/pages/DashboardPage'), 'DashboardPage');
const TransactionsPage = lazyPage(() => import('@/pages/TransactionsPage'), 'TransactionsPage');
const CategoriesPage = lazyPage(() => import('@/pages/CategoriesPage'), 'CategoriesPage');
const WalletsPage = lazyPage(() => import('@/pages/WalletsPage'), 'WalletsPage');
const BudgetsPage = lazyPage(() => import('@/pages/BudgetsPage'), 'BudgetsPage');
const SavingGoalsPage = lazyPage(() => import('@/pages/SavingGoalsPage'), 'SavingGoalsPage');
const ReportsPage = lazyPage(() => import('@/pages/ReportsPage'), 'ReportsPage');
const ChatPage = lazyPage(() => import('@/pages/ChatPage'), 'ChatPage');
const NotificationsPage = lazyPage(() => import('@/pages/NotificationsPage'), 'NotificationsPage');
const ProfilePage = lazyPage(() => import('@/pages/ProfilePage'), 'ProfilePage');
const AdminDashboardPage = lazyPage(() => import('@/pages/admin/AdminDashboardPage'), 'AdminDashboardPage');
const AdminUsersPage = lazyPage(() => import('@/pages/admin/AdminUsersPage'), 'AdminUsersPage');
const AdminCategoriesPage = lazyPage(() => import('@/pages/admin/AdminCategoriesPage'), 'AdminCategoriesPage');
const AdminChatbotPage = lazyPage(() => import('@/pages/admin/AdminChatbotPage'), 'AdminChatbotPage');
const AdminAuditLogsPage = lazyPage(() => import('@/pages/admin/AdminAuditLogsPage'), 'AdminAuditLogsPage');
const AdminSupportPage = lazyPage(() => import('@/pages/admin/AdminSupportPage'), 'AdminSupportPage');

// Khởi tạo React Query Client
const queryClient = new QueryClient({
  defaultOptions: {
    mutations: {
      networkMode: 'always',
      retry: false
    },
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 5 // 5 phút
    }
  }
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                {/* 1. Public Routes */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/features" element={<FeaturesPage />} />
                  <Route path="/terms" element={<LegalPage type="terms" />} />
                  <Route path="/privacy" element={<LegalPage type="privacy" />} />
                  <Route path="/contact" element={<ContactSupportPage />} />
                  <Route path="/support" element={<ContactSupportPage />} />
                  <Route path="/design-preview" element={<DesignPreviewPage />} />
                </Route>

                {/* 2. Authentication */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                {/* 3. Protected User App Routes */}
                <Route element={<ProtectedRoute />}>
                  <Route element={<AppLayout />}>
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/transactions" element={<TransactionsPage />} />
                    <Route path="/categories" element={<CategoriesPage />} />
                    <Route path="/wallets" element={<WalletsPage />} />
                    <Route path="/budgets" element={<BudgetsPage />} />
                    <Route path="/goals" element={<SavingGoalsPage />} />
                    <Route path="/reports" element={<ReportsPage />} />
                    <Route path="/chat" element={<ChatPage />} />
                    <Route path="/notifications" element={<NotificationsPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                  </Route>
                </Route>

                {/* 4. Protected Admin Routes */}
                <Route element={<AdminRoute />}>
                  <Route element={<AdminLayout />}>
                    <Route path="/admin" element={<AdminDashboardPage />} />
                    <Route path="/admin/users" element={<AdminUsersPage />} />
                    <Route path="/admin/categories" element={<AdminCategoriesPage />} />
                    <Route path="/admin/chatbot" element={<AdminChatbotPage />} />
                    <Route path="/admin/support" element={<AdminSupportPage />} />
                    <Route path="/admin/audit-logs" element={<AdminAuditLogsPage />} />
                  </Route>
                </Route>

                {/* 5. Error & Fallback Routes */}
                <Route path="/403" element={<ForbiddenPage />} />
                <Route path="/404" element={<NotFoundPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
