import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { AppearanceButton } from '@/components/ui/AppearanceButton';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import { PhotoLayout } from '@/layouts/PhotoLayout';
import { MemoryRouter } from 'react-router-dom';
import { deleteWorkspacePhoto, loadWorkspacePhotos, saveWorkspacePhoto, loadPhoto, photoFromFile } from '@/utils/workspacePhotos';

vi.mock('@/utils/workspacePhotos', async importOriginal => ({
  ...await importOriginal(),
  loadWorkspacePhotos: vi.fn().mockResolvedValue([]),
  saveWorkspacePhoto: vi.fn().mockResolvedValue(undefined),
  deleteWorkspacePhoto: vi.fn().mockResolvedValue(undefined),
  loadPhoto: vi.fn().mockResolvedValue({}),
  photoFromFile: vi.fn().mockResolvedValue('data:image/webp;base64,test')
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
  loadWorkspacePhotos.mockResolvedValue([]);
  saveWorkspacePhoto.mockResolvedValue(undefined);
  deleteWorkspacePhoto.mockReset().mockResolvedValue(undefined);
  const root = document.documentElement;
  root.classList.remove('dark');
  delete root.dataset.palette;
  delete root.dataset.effects;
  root.style.removeProperty('--workspace-photo');
  root.style.removeProperty('--workspace-photo-compact');
  root.style.removeProperty('--workspace-photo-position');
});

function openAppearance() {
  fireEvent.click(screen.getByRole('button', { name: 'Tùy chỉnh giao diện' }));
  return within(screen.getByRole('dialog', { name: 'Tùy chỉnh giao diện' }));
}

function SharedPhotoPreview() {
  const { addWorkspacePhoto } = useTheme();
  return <>
    <button onClick={() => addWorkspacePhoto({ name: 'Ảnh dùng chung', src: 'https://example.com/shared.jpg' })}>Thêm ảnh kiểm thử</button>
    <PhotoLayout step="home" title="Pocketly" subtitle="Quản lý tài chính" />
  </>;
}

describe('Appearance preferences', () => {
  it('defaults public pages to the bay, shares added images and remembers a manual public selection', async () => {
    localStorage.setItem('pocketly_workspace_photo', 'portrait');
    const ui = <ThemeProvider><MemoryRouter><SharedPhotoPreview /></MemoryRouter></ThemeProvider>;
    const view = render(ui);
    const gallery = within(screen.getByRole('group', { name: 'Chọn ảnh nền' }));
    expect(gallery.getByRole('button', { name: 'Vịnh Hạ Long' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Thêm ảnh kiểm thử' }));
    const added = await gallery.findByRole('button', { name: 'Ảnh dùng chung' });
    expect(gallery.getByRole('button', { name: 'Vịnh Hạ Long' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(added);
    expect(document.querySelector('.auth-backdrop img')).toHaveAttribute('src', 'https://example.com/shared.jpg');
    expect(document.querySelector('.auth-backdrop img')).not.toHaveAttribute('srcset');
    const photo = saveWorkspacePhoto.mock.calls[0][0];
    expect(localStorage.getItem('pocketly_public_photo')).toBe(photo.key);
    view.unmount();
    loadWorkspacePhotos.mockResolvedValue([photo]);
    render(ui);
    const restored = within(screen.getByRole('group', { name: 'Chọn ảnh nền' }));
    expect(await restored.findByRole('button', { name: photo.name })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(restored.getByRole('button', { name: 'Vịnh Hạ Long' }));
    expect(document.querySelector('.auth-backdrop')).toHaveAttribute('data-scene', 'bay');
  });

  it('keeps the final selected photo protected and the add button available', async () => {
    loadWorkspacePhotos.mockResolvedValue(['cafe', 'friends', 'study', 'portrait'].map(key => ({ key, hidden: true })));
    render(<ThemeProvider><AppearanceButton showWorkspacePhotos /></ThemeProvider>);
    const dialog = openAppearance();
    await act(async () => {});
    expect(dialog.queryByRole('button', { name: /Xóa ảnh/ })).toBeNull();
    expect(dialog.getByRole('radio', { name: 'Vịnh Hạ Long' })).toBeChecked();
    fireEvent.click(dialog.getByRole('button', { name: 'Thêm ảnh nền' }));
    expect(dialog.getByRole('button', { name: 'Thêm và áp dụng' })).toBeEnabled();
  });

  it('shows delete controls only on unselected photos and remembers removal', async () => {
    const ui = <ThemeProvider><AppearanceButton showWorkspacePhotos /></ThemeProvider>;
    const view = render(ui);
    const dialog = openAppearance();
    expect(dialog.queryByRole('button', { name: 'Xóa ảnh Vịnh Hạ Long' })).toBeNull();
    fireEvent.click(dialog.getByRole('radio', { name: 'Buổi sáng ở quán cà phê' }));
    expect(dialog.queryByRole('button', { name: 'Xóa ảnh Buổi sáng ở quán cà phê' })).toBeNull();
    const remove = dialog.getByRole('button', { name: 'Xóa ảnh Vịnh Hạ Long' });
    await waitFor(() => expect(remove).toBeEnabled());
    fireEvent.click(remove);
    const confirmation = within(dialog.getByRole('group', { name: 'Xác nhận xóa ảnh' }));
    fireEvent.click(confirmation.getByRole('button', { name: 'Hủy' }));
    expect(deleteWorkspacePhoto).not.toHaveBeenCalled();
    expect(dialog.getByRole('radio', { name: 'Buổi sáng ở quán cà phê' })).toBeChecked();
    fireEvent.click(remove);
    fireEvent.click(within(dialog.getByRole('group', { name: 'Xác nhận xóa ảnh' })).getByRole('button', { name: 'Xóa ảnh' }));
    await waitFor(() => expect(dialog.queryByRole('radio', { name: 'Vịnh Hạ Long' })).toBeNull());
    expect(deleteWorkspacePhoto).toHaveBeenCalledWith('bay', true);
    expect(dialog.getByRole('radio', { name: 'Buổi sáng ở quán cà phê' })).toBeChecked();
    view.unmount();
    loadWorkspacePhotos.mockResolvedValue([{ key: 'bay', hidden: true }]);
    render(ui);
    const restored = openAppearance();
    await waitFor(() => expect(restored.queryByRole('radio', { name: 'Vịnh Hạ Long' })).toBeNull());
  });

  it('keeps a custom photo when deletion fails and removes it after retry', async () => {
    const photo = { key: 'custom-test', name: 'Ảnh của tôi', src: 'https://example.com/photo.jpg' };
    loadWorkspacePhotos.mockResolvedValue([photo]);
    localStorage.setItem('pocketly_workspace_photo', photo.key);
    deleteWorkspacePhoto.mockRejectedValueOnce(new Error('Không xóa được ảnh'));
    render(<ThemeProvider><AppearanceButton showWorkspacePhotos /></ThemeProvider>);
    const dialog = openAppearance();
    await dialog.findByRole('radio', { name: photo.name });
    expect(dialog.queryByRole('button', { name: 'Xóa ảnh Ảnh của tôi' })).toBeNull();
    fireEvent.click(dialog.getByRole('radio', { name: 'Vịnh Hạ Long' }));
    const remove = await dialog.findByRole('button', { name: 'Xóa ảnh Ảnh của tôi' });
    await waitFor(() => expect(remove).toBeEnabled());
    fireEvent.click(remove);
    const confirmation = within(dialog.getByRole('group', { name: 'Xác nhận xóa ảnh' }));
    fireEvent.click(confirmation.getByRole('button', { name: 'Xóa ảnh' }));
    expect(await confirmation.findByRole('alert')).toHaveTextContent('Không xóa được ảnh');
    expect(dialog.getByRole('radio', { name: photo.name })).toBeInTheDocument();
    fireEvent.click(confirmation.getByRole('button', { name: 'Xóa ảnh' }));
    await waitFor(() => expect(dialog.queryByRole('radio', { name: photo.name })).toBeNull());
    expect(deleteWorkspacePhoto).toHaveBeenLastCalledWith(photo.key, false);
    expect(dialog.getByRole('radio', { name: 'Vịnh Hạ Long' })).toBeChecked();
  });

  it('adds a named URL image and restores its selection after remount', async () => {
    const ui = <ThemeProvider><AppearanceButton showWorkspacePhotos /></ThemeProvider>;
    const view = render(ui);
    const dialog = openAppearance();
    const addPhoto = dialog.getByRole('button', { name: 'Thêm ảnh nền' });
    expect(addPhoto.parentElement.lastElementChild).toBe(addPhoto);
    expect(addPhoto.parentElement.querySelectorAll('.appearance-photo')).toHaveLength(5);
    fireEvent.click(addPhoto);
    expect(addPhoto).toHaveAttribute('aria-expanded', 'true');
    const submit = dialog.getByRole('button', { name: 'Thêm và áp dụng' });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    expect(dialog.getByRole('alert')).toHaveTextContent('đặt tên');
    fireEvent.change(dialog.getByLabelText('Tên ảnh'), { target: { value: 'Biển mùa hè' } });
    fireEvent.click(dialog.getByRole('button', { name: 'URL ảnh' }));
    fireEvent.change(dialog.getByLabelText('Đường dẫn ảnh'), { target: { value: 'https://example.com/beach.jpg' } });
    fireEvent.click(submit);
    expect(await dialog.findByRole('radio', { name: 'Biển mùa hè' })).toBeChecked();
    expect(dialog.queryByRole('form', { name: 'Thêm ảnh nền' })).toBeNull();
    expect(addPhoto).toHaveAttribute('aria-expanded', 'false');
    expect(loadPhoto).toHaveBeenCalledWith('https://example.com/beach.jpg');
    const photo = saveWorkspacePhoto.mock.calls[0][0];
    expect(photo).toMatchObject({ name: 'Biển mùa hè', src: 'https://example.com/beach.jpg' });
    expect(document.documentElement.style.getPropertyValue('--workspace-photo')).toContain(photo.src);
    view.unmount();
    loadWorkspacePhotos.mockResolvedValue([photo]);
    render(ui);
    expect(await openAppearance().findByRole('radio', { name: 'Biển mùa hè' })).toBeChecked();
  });

  it('keeps the current image when storage fails and allows retrying a local upload', async () => {
    saveWorkspacePhoto.mockRejectedValueOnce(new Error('Không đủ dung lượng'));
    render(<ThemeProvider><AppearanceButton showWorkspacePhotos /></ThemeProvider>);
    const dialog = openAppearance();
    fireEvent.click(dialog.getByRole('button', { name: 'Thêm ảnh nền' }));
    const submit = dialog.getByRole('button', { name: 'Thêm và áp dụng' });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.change(dialog.getByLabelText('Tên ảnh'), { target: { value: 'Ảnh từ máy' } });
    const file = new File(['image'], 'photo.png', { type: 'image/png' });
    fireEvent.change(dialog.getByLabelText(/Chọn ảnh từ máy/), { target: { files: [file] } });
    fireEvent.click(submit);
    expect(await dialog.findByRole('alert')).toHaveTextContent('Không đủ dung lượng');
    expect(dialog.getByRole('radio', { name: 'Vịnh Hạ Long' })).toBeChecked();
    fireEvent.click(submit);
    expect(await dialog.findByRole('radio', { name: 'Ảnh từ máy' })).toBeChecked();
    expect(dialog.queryByRole('form', { name: 'Thêm ảnh nền' })).toBeNull();
    fireEvent.click(dialog.getByRole('button', { name: 'Thêm ảnh nền' }));
    expect(dialog.getByLabelText('Tên ảnh')).toHaveValue('');
    expect(photoFromFile).toHaveBeenCalledWith(file);
  });

  it('defaults to Vịnh Hạ Long and remembers the same workspace photo in both modes', async () => {
    localStorage.setItem('pocketly_workspace_photo', 'missing-photo');
    const ui = <ThemeProvider><AppearanceButton showWorkspacePhotos /></ThemeProvider>;
    const { unmount } = render(ui);
    await act(async () => {});
    let dialog = openAppearance();
    const photos = within(dialog.getByRole('group', { name: 'Ảnh nền' }));
    const root = document.documentElement;
    expect(photos.getAllByRole('radio')).toHaveLength(5);
    expect(photos.getByRole('radio', { name: 'Vịnh Hạ Long' })).toBeChecked();
    expect(root.style.getPropertyValue('--workspace-photo')).toContain('bay-2048.webp');
    expect(root.style.getPropertyValue('--workspace-photo-compact')).toContain('bay-960.webp');

    fireEvent.click(photos.getByRole('radio', { name: 'Góc học tập' }));
    fireEvent.click(dialog.getByRole('radio', { name: 'Noel' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Tối' }));
    expect(root.style.getPropertyValue('--workspace-photo')).toContain('study-2048.webp');
    expect(root.style.getPropertyValue('--workspace-photo-compact')).toContain('study-960.webp');
    expect(localStorage.getItem('pocketly_workspace_photo')).toBe('study');
    unmount();

    render(ui);
    dialog = openAppearance();
    await act(async () => {});
    expect(dialog.getByRole('radio', { name: 'Góc học tập' })).toBeChecked();
    expect(dialog.getByRole('button', { name: 'Tối' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('applies palette choices independently from mode and persists effects across mounts', async () => {
    const ui = <ThemeProvider><AppearanceButton /></ThemeProvider>;
    const { unmount } = render(ui);
    await act(async () => {});
    let dialog = openAppearance();
    expect(dialog.getAllByRole('radio')).toHaveLength(6);
    fireEvent.click(dialog.getByRole('radio', { name: 'Hổ phách' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Tối' }));
    fireEvent.click(dialog.getByRole('switch', { name: 'Hiệu ứng chuyển cảnh' }));
    const root = document.documentElement;
    expect(root).toHaveAttribute('data-palette', 'amber');
    expect(root).toHaveAttribute('data-effects', 'on');
    expect(root).toHaveClass('dark');
    unmount();

    render(ui);
    await act(async () => {});
    dialog = openAppearance();
    expect(dialog.getByRole('radio', { name: 'Hổ phách' })).toBeChecked();
    expect(dialog.getByRole('button', { name: 'Tối' })).toHaveAttribute('aria-pressed', 'true');
    expect(dialog.getByRole('switch', { name: 'Hiệu ứng chuyển cảnh' })).toBeChecked();
    fireEvent.click(dialog.getByRole('radio', { name: 'Ngọc lục bảo' }));
    expect(root).toHaveAttribute('data-palette', 'emerald');
    expect(root).toHaveClass('dark');
  });

  it('keeps the snow preference for Noel separate from the other palettes', async () => {
    const view = render(<ThemeProvider><AppearanceButton /></ThemeProvider>);
    await act(async () => {});
    const dialog = openAppearance();
    const snow = dialog.getByRole('switch', { name: 'Tuyết rơi' });
    expect(snow).not.toBeChecked();
    expect(document.querySelector('.holiday-decor')).toBeNull();

    fireEvent.click(dialog.getByRole('radio', { name: 'Noel' }));
    expect(snow).toBeChecked();
    expect(document.querySelector('.holiday-snow')).not.toBeNull();
    expect(document.querySelector('.holiday-decor')).toHaveAttribute('data-festive', 'true');
    fireEvent.click(snow);
    expect(document.querySelector('.holiday-snow')).toBeNull();
    expect(document.querySelector('.holiday-decor')).toHaveAttribute('data-festive', 'true');

    fireEvent.click(dialog.getByRole('radio', { name: 'Hổ phách' }));
    fireEvent.click(snow);
    expect(localStorage.getItem('pocketly_snow')).toBe('on');
    expect(document.querySelector('.holiday-snow')).not.toBeNull();
    expect(document.querySelector('.holiday-decor')).toHaveAttribute('data-festive', 'false');
    view.unmount();

    render(<ThemeProvider><AppearanceButton /></ThemeProvider>);
    await act(async () => {});
    const restored = openAppearance();
    expect(restored.getByRole('switch', { name: 'Tuyết rơi' })).toBeChecked();
    fireEvent.click(restored.getByRole('radio', { name: 'Noel' }));
    expect(restored.getByRole('switch', { name: 'Tuyết rơi' })).not.toBeChecked();
  });
});
