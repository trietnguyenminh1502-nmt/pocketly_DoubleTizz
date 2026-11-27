import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { userApi } from '@/api/chatNotificationUser';
import {
  Card,
  CardHeader,
  Button,
  Input,
  Select,
  Avatar,
  ConfirmDialog,
  useToast,
  PageHeader
} from '@/components/ui';
import { Lock, Camera, Moon, Sun, Trash2, Save } from 'lucide-react';

export const ProfilePage = () => {
  const { user, updateUserState, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { addToast } = useToast();

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Form State Cập nhật Profile
  const [profileData, setProfileData] = useState({
    fullName: user?.fullName || '',
    currency: user?.currency || 'VND'
  });

  // Form State Đổi Mật Khẩu
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: ''
  });

  // 1. Mutation Cập nhật Profile
  const updateProfileMutation = useMutation({
    mutationFn: (data) => userApi.updateProfile(data),
    onSuccess: (res) => {
      updateUserState(res.data.user);
      addToast({ message: 'Đã cập nhật thông tin cá nhân.', type: 'success' });
    },
    onError: (err) => {
      addToast({ message: err.message || 'Lỗi khi cập nhật thông tin', type: 'error' });
    }
  });

  // 2. Mutation Upload Avatar
  const uploadAvatarMutation = useMutation({
    mutationFn: (file) => {
      const formData = new FormData();
      formData.append('avatar', file);
      return userApi.updateAvatar(formData);
    },
    onSuccess: (res) => {
      updateUserState({ avatarUrl: res.data.user.avatarUrl });
      addToast({ message: 'Đã cập nhật ảnh đại diện.', type: 'success' });
    },
    onError: (err) => {
      addToast({ message: err.message || 'Lỗi khi tải ảnh đại diện', type: 'error' });
    }
  });

  // 3. Mutation Đổi Mật Khẩu
  const changePasswordMutation = useMutation({
    mutationFn: (data) => userApi.changePassword(data),
    onSuccess: () => {
      addToast({ message: 'Đã đổi mật khẩu. Vui lòng đăng nhập lại.', type: 'success' });
      setPasswordData({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
      setTimeout(() => logout(), 1500);
    },
    onError: (err) => {
      addToast({ message: err.message || 'Lỗi khi đổi mật khẩu', type: 'error' });
    }
  });

  // 4. Mutation Xóa Tài Khoản
  const deleteAccountMutation = useMutation({
    mutationFn: () => userApi.deleteAccount(),
    onSuccess: () => {
      addToast({ message: 'Tài khoản của bạn đã được xóa hoàn toàn.', type: 'info' });
      logout();
    },
    onError: (err) => {
      addToast({ message: err.message || 'Không thể xóa tài khoản', type: 'error' });
    }
  });

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 3 * 1024 * 1024) {
        addToast({ message: 'Kích thước file ảnh tối đa là 3MB', type: 'error' });
        return;
      }
      uploadAvatarMutation.mutate(file);
    }
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmNewPassword) {
      addToast({ message: 'Mật khẩu xác nhận không trùng khớp.', type: 'error' });
      return;
    }
    if (passwordData.newPassword.length < 6) {
      addToast({ message: 'Mật khẩu mới phải có ít nhất 6 ký tự.', type: 'error' });
      return;
    }

    changePasswordMutation.mutate({
      currentPassword: passwordData.currentPassword,
      newPassword: passwordData.newPassword
    });
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeader title="Hồ sơ và cài đặt" />

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Left Column: Avatar & Account Info Card */}
        <Card className="md:col-span-5 flex flex-col items-center text-center p-6 space-y-4">
          <div className="relative group">
            <Avatar
              src={user?.avatarUrl}
              fallback={user?.fullName?.charAt(0) || 'U'}
              size="lg"
              className="w-24 h-24 text-2xl border-2 border-primary/20 dark:border-lime/30"
            />
            <label className="absolute bottom-0 right-0 rounded-md bg-primary p-2 text-white transition-colors duration-150 hover:bg-primary-hover cursor-pointer">
              <Camera className="w-4 h-4" />
              <input
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
                disabled={uploadAvatarMutation.isPending}
              />
            </label>
          </div>

          <div>
            <h3 className="text-lg font-bold text-primary">{user?.fullName}</h3>
            <p className="text-xs text-secondary mt-0.5">{user?.email}</p>
            <div className="mt-2 text-xs text-secondary">
              Vai trò: {user?.role === 'ADMIN' ? 'Quản trị viên' : 'Sinh viên'}
            </div>
          </div>

          <div className="w-full pt-4 border-t border-border/60 text-left space-y-3">
            <span className="text-sm font-medium text-secondary">Giao diện</span>
            <div className="flex items-center justify-between border-y border-border py-3">
              <div className="flex items-center gap-2.5 text-sm">
                {theme === 'dark' ? <Moon className="w-4 h-4 text-lime" /> : <Sun className="w-4 h-4 text-brand" />}
                <span>Chế độ: {theme === 'dark' ? 'Tối (Dark)' : 'Sáng (Light)'}</span>
              </div>
              <Button variant="secondary" size="sm" onClick={toggleTheme}>
                Đổi giao diện
              </Button>
            </div>
          </div>
        </Card>

        {/* Right Column: Forms */}
        <div className="md:col-span-7 space-y-6">
          {/* Form 1: Cập nhật Thông Tin Cá Nhân & Tiền tệ */}
          <Card className="p-6">
            <CardHeader
              title="Thông tin tài khoản"
              subtitle="Cập nhật tên hiển thị và tiền tệ mặc định."
            />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateProfileMutation.mutate(profileData);
              }}
              className="space-y-4"
            >
              <Input
                label="Họ và tên"
                value={profileData.fullName}
                onChange={(e) => setProfileData({ ...profileData, fullName: e.target.value })}
                required
              />

              <Input
                label="Email"
                value={user?.email || ''}
                readOnly
                disabled
                helperText="Email không thể thay đổi."
              />

              <Select
                label="Đơn vị tiền tệ chính"
                value={profileData.currency}
                onChange={(e) => setProfileData({ ...profileData, currency: e.target.value })}
              >
                <option value="VND">VND (Việt Nam Đồng - ₫)</option>
                <option value="USD">USD (Đô la Mỹ - $)</option>
              </Select>

              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  icon={Save}
                  isLoading={updateProfileMutation.isPending}
                >
                  Lưu thông tin
                </Button>
              </div>
            </form>
          </Card>

          {/* Form 2: Đổi Mật Khẩu */}
          <Card className="p-6">
            <CardHeader
              title="Đổi mật khẩu"
              subtitle="Mật khẩu cần có ít nhất 6 ký tự."
            />
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <Input
                label="Mật khẩu hiện tại"
                type="password"
                placeholder="••••••••"
                icon={Lock}
                value={passwordData.currentPassword}
                onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                required
              />

              <Input
                label="Mật khẩu mới"
                type="password"
                placeholder="Tối thiểu 6 ký tự"
                icon={Lock}
                value={passwordData.newPassword}
                onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                required
              />

              <Input
                label="Xác nhận mật khẩu mới"
                type="password"
                placeholder="Nhập lại mật khẩu mới"
                icon={Lock}
                value={passwordData.confirmNewPassword}
                onChange={(e) => setPasswordData({ ...passwordData, confirmNewPassword: e.target.value })}
                required
              />

              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={changePasswordMutation.isPending}
                >
                  Đổi mật khẩu
                </Button>
              </div>
            </form>
          </Card>

          {/* Khu Vực Nguy Hiểm: Xóa Tài Khoản */}
          <Card className="p-6 border-danger/40">
            <CardHeader
              title="Xóa tài khoản"
              subtitle="Thao tác này sẽ xóa dữ liệu tài chính của bạn."
            />
            <p className="text-xs text-secondary leading-relaxed mb-4">
              Không thể hoàn tác sau khi xóa tài khoản.
            </p>
            <Button
              variant="danger"
              size="sm"
              icon={Trash2}
              onClick={() => setIsDeleteModalOpen(true)}
            >
              Yêu cầu xóa tài khoản
            </Button>
          </Card>
        </div>
      </div>

      {/* Confirm Dialog Xóa Tài Khoản */}
      <ConfirmDialog
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={() => deleteAccountMutation.mutate()}
        title="Xóa tài khoản"
        message="Tất cả giao dịch, ví và mục tiêu tiết kiệm sẽ bị xóa. Thao tác này không thể hoàn tác."
        confirmText="Xóa tài khoản của tôi"
        isDanger
        isLoading={deleteAccountMutation.isPending}
      />
    </div>
  );
};
