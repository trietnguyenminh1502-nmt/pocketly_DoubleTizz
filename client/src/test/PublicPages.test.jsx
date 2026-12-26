import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { PublicLayout } from '@/layouts/PublicLayout';
import { LandingPage } from '@/pages/LandingPage';
import { FeaturesPage } from '@/pages/FeaturesPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { ProtectedRoute } from '@/routes/GuardRoutes';
import { useAuth } from '@/context/AuthContext';
import { ContactSupportPage, LegalPage, ForbiddenPage, NotFoundPage } from '@/pages/StaticPages';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { authApi } from '@/api/auth';
import { supportApi } from '@/api/support';

const toggleTheme = vi.fn();
const scrollIntoView = vi.fn();
vi.mock('@/context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light', toggleTheme }) }));
vi.mock('@/api/support', () => ({ supportApi: { createTicket: vi.fn() } }));
vi.mock('@/api/auth', () => ({ authApi: { forgotPassword: vi.fn(), resetPassword: vi.fn() } }));
vi.mock('@/components/ui', async (importOriginal) => ({
  ...await importOriginal(),
  useToast: () => ({ addToast: vi.fn() }),
}));

function CurrentPath() {
  const { pathname, search, hash } = useLocation();
  return <output>{pathname + search + hash}</output>;
}

function openPage(entry) {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/terms" element={<LegalPage />} />
          <Route path="/privacy" element={<LegalPage type="privacy" />} />
          <Route path="/support" element={<ContactSupportPage />} />
          <Route path="/contact" element={<ContactSupportPage />} />
        </Route>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/budgets" element={<h1>Ngân sách của tôi</h1>} />
        </Route>
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/403" element={<ForbiddenPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <CurrentPath />
    </MemoryRouter>
  );
}

const button = name => screen.getByRole('button', { name });
const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useAuth).mockReturnValue({ isAuthenticated: false });
  vi.stubGlobal('scrollTo', vi.fn());
  HTMLElement.prototype.scrollIntoView = scrollIntoView;
});
afterEach(() => {
  delete HTMLElement.prototype.scrollIntoView;
  vi.unstubAllGlobals();
});

describe('Trang công khai', () => {
  it('keeps feature links, sample report, theme control and auth entry points on the homepage', () => {
    openPage('/');
    expect(screen.getByRole('link', { name: 'Tạo tài khoản' })).toHaveAttribute('href', '/register');
    const featureLinks = screen.getAllByRole('link', { name: 'Tính năng' });
    expect(featureLinks).toHaveLength(2);
    for (const link of featureLinks) expect(link).toHaveAttribute('href', '/#features');
    expect(screen.getByRole('region', { name: 'Ví dụ báo cáo tài chính' })).toBeVisible();
    const nav = within(screen.getByRole('navigation', { name: 'Điều hướng chính' }));
    expect(nav.queryByRole('button', { name: 'Đổi giao diện' })).not.toBeInTheDocument();
    const shortcuts = screen.getByRole('group', { name: 'Giao diện và tài khoản' });
    const appearance = within(shortcuts).getByRole('button', { name: 'Tùy chỉnh giao diện' });
    const login = within(shortcuts).getByRole('link', { name: 'Đăng nhập' });
    const signup = within(shortcuts).getByRole('link', { name: 'Đăng ký miễn phí' });
    expect([...shortcuts.children]).toEqual([appearance, login, signup]);
    expect(login).toHaveAttribute('href', '/login');
    expect(signup).toHaveAttribute('href', '/register');
    fireEvent.click(appearance);
    const dialog = within(screen.getByRole('dialog', { name: 'Tùy chỉnh giao diện' }));
    expect(dialog.getByRole('button', { name: 'Sáng' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(dialog.getByRole('button', { name: 'Tối' }));
    expect(toggleTheme).toHaveBeenCalledOnce();
    fireEvent.click(dialog.getByRole('button', { name: 'Đóng hộp thoại' }));
    for (const id of ['features', 'how-it-works', 'faq']) {
      expect(document.getElementById(id)).toBeInTheDocument();
    }
    expect(screen.getByRole('group', { name: 'Chọn ảnh nền' })).toBeInTheDocument();
  });

  it.each(['/', '/features', '/support', '/login'])('scrolls to the three tools from the main navigation on %s', entry => {
    openPage(entry);
    const nav = () => within(screen.getByRole('navigation', { name: 'Điều hướng chính' }));
    fireEvent.click(nav().getByRole('link', { name: 'Tính năng' }));
    expect(screen.getByRole('status').textContent).toBe('/#features');
    const section = screen.getByRole('region', { name: 'Công cụ quản lý tiền' });
    expect(scrollIntoView.mock.contexts.at(-1)).toBe(section);
    expect(section).toHaveFocus();
    expect(within(section).getAllByRole('article')).toHaveLength(3);
    expect(nav().getByRole('link', { current: 'page' })).toHaveTextContent('Tính năng');
    expect(nav().getByRole('link', { name: 'Trang chủ' })).not.toHaveAttribute('aria-current');
  });

  it('scrolls on opening a bookmark and on a repeated click from the hero', () => {
    openPage('/?source=share#features');
    expect(screen.getByRole('status').textContent).toBe('/?source=share#features');
    const section = screen.getByRole('region', { name: 'Công cụ quản lý tiền' });
    expect(scrollIntoView.mock.contexts).toEqual([section]);
    const heroLink = screen.getAllByRole('link', { name: 'Tính năng' })[1];
    fireEvent.click(heroLink);
    fireEvent.click(heroLink);
    expect(scrollIntoView.mock.contexts).toEqual([section, section, section]);
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('returns to the selected tool after signing in from the features page', async () => {
    const login = async () => {
      vi.mocked(useAuth).mockReturnValue({ isAuthenticated: true });
      return { fullName: 'Nguyễn An', role: 'USER' };
    };
    vi.mocked(useAuth).mockReturnValue({ isAuthenticated: false, login });
    openPage('/#features');
    fireEvent.click(screen.getByRole('link', { name: 'Xem tất cả tính năng' }));
    expect(screen.getByRole('status').textContent).toBe('/features');
    fireEvent.click(screen.getByRole('link', { name: 'Ngân sách' }));
    expect(screen.getByRole('status').textContent).toBe('/login');
    change('Địa chỉ email', 'an@example.com');
    change('Mật khẩu', 'example123');
    fireEvent.click(button('Đăng nhập'));
    expect(await screen.findByRole('heading', { name: 'Ngân sách của tôi' })).toBeVisible();
    expect(screen.getByRole('status').textContent).toBe('/budgets');
  });

  it('switches between both legal pages without losing the article', () => {
    openPage('/terms');
    expect(screen.getByRole('article')).toHaveTextContent('Điều kiện đăng ký');
    const nav = within(screen.getByRole('navigation', { name: 'Thông tin Pocketly' }));
    fireEvent.click(nav.getByRole('link', { name: 'Chính sách bảo mật' }));
    expect(screen.getByRole('article')).toHaveTextContent('Dữ liệu chúng tôi thu thập');
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(5);
    expect(screen.queryByRole('region', { name: 'Câu hỏi thường gặp' })).toBeNull();
  });

  it.each([
    ['/', 'Dữ liệu tài chính có được chia sẻ không?', '/privacy'],
    ['/support', 'Tôi quên mật khẩu thì phải làm sao?', '/forgot-password'],
    ['/contact', 'Tôi quên mật khẩu thì phải làm sao?', '/forgot-password'],
  ])('opens and closes the FAQ on %s while keeping footer controls available', (page, question, href) => {
    openPage(page);
    const faq = screen.getByRole('region', { name: 'Câu hỏi thường gặp' });
    expect(faq).toHaveAttribute('id', 'faq');
    const summary = within(faq).getByText(question);
    const details = summary.closest('details');
    fireEvent.click(summary);
    expect(details).toHaveAttribute('open');
    expect(within(details).getByRole('link')).toHaveAttribute('href', href);
    const footer = within(screen.getByRole('contentinfo'));
    expect(footer.getByRole('link', { name: 'Pocketly' })).toHaveAttribute('href', '/');
    fireEvent.click(footer.getByRole('button', { name: 'Tùy chỉnh giao diện' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Tùy chỉnh giao diện' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Tối' }));
    expect(toggleTheme).toHaveBeenCalledOnce();
    fireEvent.click(dialog.getByRole('button', { name: 'Đóng hộp thoại' }));
    fireEvent.click(summary);
    expect(details).not.toHaveAttribute('open');
  });

  it('links both Pocketly logos to the homepage and keeps the setup guide in one section', () => {
    openPage('/');
    const logos = screen.getAllByRole('img', { name: 'Pocketly' });
    expect(logos).toHaveLength(2);
    for (const logo of logos) {
      expect(logo.closest('a')).toHaveAttribute('href', '/');
      expect(logo.querySelector('image').getAttribute('href')).toContain('pocketly-obsidian.png');
    }
    const guide = within(screen.getByRole('region', { name: 'Bắt đầu với Pocketly' }));
    expect(guide.getAllByRole('listitem')).toHaveLength(3);
    expect(guide.getByRole('link', { name: 'Đăng ký miễn phí' })).toHaveAttribute('href', '/register');
    const report = guide.getByRole('region', { name: 'Ví dụ báo cáo tài chính' });
    expect(report).toHaveTextContent('12.450.000');
    expect(report).toHaveTextContent('2.350.000');
  });

  it('retains the support form on photo changes and resets it after sending', async () => {
    supportApi.createTicket.mockResolvedValueOnce({});
    openPage('/support');
    change('Họ và tên', 'Nguyễn An');
    change('Địa chỉ email', 'an@example.com');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'account' } });
    change('Nội dung', 'Tôi muốn đổi email.');
    fireEvent.click(button('Góc học tập'));
    fireEvent.click(button('Gửi yêu cầu hỗ trợ'));
    expect(await screen.findByRole('heading', { name: 'Đã nhận yêu cầu' })).toBeInTheDocument();
    expect(supportApi.createTicket).toHaveBeenCalledWith({
      fullName: 'Nguyễn An', email: 'an@example.com', topic: 'account', message: 'Tôi muốn đổi email.',
    });
    fireEvent.click(button('Gửi yêu cầu khác'));
    expect(screen.getByLabelText('Nội dung')).toHaveValue('');
    expect(button('Góc học tập')).toHaveAttribute('aria-pressed', 'true');
  });

  it.each(['/support', '/contact'])('links the support form to the contact section on %s', page => {
    openPage(page);
    const contact = screen.getByRole('region', { name: 'Thông tin liên hệ' });
    expect(contact.id).toBe('contact');
    expect(screen.getByRole('link', { name: 'Thông tin liên hệ' })).toHaveAttribute('href', '#contact');
    const links = within(contact);
    expect(links.getByRole('link', { name: /@/ })).toHaveAttribute('href', 'mailto:tvocabs1502@gmail.com');
    expect(links.getByRole('link', { name: '038 5814 985' })).toHaveAttribute('href', 'tel:0385814985');
    expect(links.getByRole('link', { name: 'trợ lý tài chính' })).toHaveAttribute('href', '/chat');
  });

  it.each([['/403', 'Về tổng quan', '/dashboard'], ['/missing', 'Về trang chủ', '/']])(
    'offers a working return link on %s', (page, name, href) => {
      openPage(page);
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
    }
  );
});

describe('Khôi phục mật khẩu', () => {
  it('keeps the email from login and lets the user correct it after submission', async () => {
    authApi.forgotPassword.mockResolvedValueOnce({});
    openPage({ pathname: '/forgot-password', state: { email: 'an@example.com' } });
    fireEvent.click(button('Gửi liên kết'));
    expect(await screen.findByRole('heading', { name: 'Kiểm tra email' })).toBeInTheDocument();
    expect(screen.getByText(/mục Thư rác/)).toHaveTextContent('Đã tiếp nhận yêu cầu');
    expect(authApi.forgotPassword).toHaveBeenCalledWith('an@example.com');
    fireEvent.click(button('Đổi email'));
    expect(screen.getByLabelText('Địa chỉ email')).toHaveValue('an@example.com');
  });

  it('shows a mail outage without losing the email and lets the user retry', async () => {
    const message = 'Dịch vụ gửi email đặt lại mật khẩu đang gián đoạn. Vui lòng thử lại sau ít phút.';
    authApi.forgotPassword.mockRejectedValueOnce(new Error(message)).mockResolvedValueOnce({});
    openPage({ pathname: '/forgot-password', state: { email: 'an@example.com' } });
    fireEvent.click(button('Gửi liên kết'));
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByLabelText('Địa chỉ email')).toHaveValue('an@example.com');
    fireEvent.click(button('Gửi liên kết'));
    expect(await screen.findByRole('heading', { name: 'Kiểm tra email' })).toBeInTheDocument();
    expect(authApi.forgotPassword).toHaveBeenNthCalledWith(2, 'an@example.com');
  });

  it('offers a new recovery request if the reset link has no token', () => {
    openPage('/reset-password');
    fireEvent.click(screen.getByRole('link', { name: 'Gửi lại yêu cầu' }));
    expect(button('Gửi liên kết')).toBeEnabled();
    expect(authApi.resetPassword).not.toHaveBeenCalled();
  });

  it.each(['#', '?'])('clears the %s token from the URL and validates password confirmation', async delimiter => {
    authApi.resetPassword.mockRejectedValueOnce(new Error('Liên kết đã hết hạn'));
    openPage('/reset-password' + delimiter + 'token=test-value');
    expect(screen.getByRole('status')).toHaveTextContent(/^\/reset-password$/);
    change('Mật khẩu mới', 'example123');
    change('Mật khẩu xác nhận', 'different');
    fireEvent.click(button('Cập nhật mật khẩu'));
    expect(screen.getByRole('alert')).toHaveTextContent('không trùng khớp');
    expect(authApi.resetPassword).not.toHaveBeenCalled();
    change('Mật khẩu xác nhận', 'example123');
    fireEvent.click(button('Cập nhật mật khẩu'));
    expect(await screen.findByText('Liên kết đã hết hạn')).toBeInTheDocument();
    expect(authApi.resetPassword).toHaveBeenCalledWith({ token: 'test-value', password: 'example123' });
  });
});
