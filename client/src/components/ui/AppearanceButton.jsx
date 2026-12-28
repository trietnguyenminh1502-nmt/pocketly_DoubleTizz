import React, { useId, useState } from 'react';
import { Check, Palette, Plus, Snowflake, Sparkles, X } from 'lucide-react';
import { photoUrl } from '@/assets/login/photos';
import { useTheme } from '@/context/ThemeContext';
import { palettes } from '@/context/appearance';
import { cn } from '@/utils/cn';
import { Modal } from './Modal';
import { WorkspacePhotoForm } from './WorkspacePhotoForm';
import { Button } from './Button';

function AppearanceEffect({ icon: Icon, title, description, checked, onChange }) {
  const descriptionId = useId();

  return (
    <label className="appearance-setting appearance-effects">
      <span className="flex min-w-0 items-start gap-2.5">
        <Icon size={17} className="mt-0.5 shrink-0 text-secondary" aria-hidden="true" />
        <span>
          <span className="block text-sm font-semibold">{title}</span>
          <span id={descriptionId} className="mt-0.5 block text-xs text-secondary">{description}</span>
        </span>
      </span>
      <input
        type="checkbox"
        role="switch"
        className="appearance-switch"
        aria-label={title}
        aria-describedby={descriptionId}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

export function AppearanceButton({ withLabel = false, showWorkspacePhotos = false, className }) {
  const [open, setOpen] = useState(false);
  const [addingPhoto, setAddingPhoto] = useState(false);
  const [photoToDelete, setPhotoToDelete] = useState(null);
  const [deletingPhoto, setDeletingPhoto] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const id = useId();
  const appearance = useTheme();
  if (!appearance) return null;
  const { theme, toggleTheme, palette, setPalette, workspacePhoto, setWorkspacePhoto, workspacePhotos, removeWorkspacePhoto, photosReady, photoStorageError, effects, setEffects, snow, setSnow } = appearance;

  const confirmPhotoDeletion = async () => {
    if (deletingPhoto) return;
    setDeletingPhoto(true);
    setDeleteError('');
    try {
      await removeWorkspacePhoto(photoToDelete.key);
      setPhotoToDelete(null);
    } catch (error) {
      setDeleteError(error.message || 'Không xóa được ảnh. Bạn thử lại nhé.');
    } finally {
      setDeletingPhoto(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className={cn('appearance-trigger', withLabel && 'appearance-trigger-label', className)}
        aria-label="Tùy chỉnh giao diện"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Tùy chỉnh giao diện"
        onClick={() => setOpen(true)}
      >
        <Palette size={17} aria-hidden="true" />
        {withLabel && 'Tùy chỉnh giao diện'}
      </button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title="Tùy chỉnh giao diện" maxWidth="max-w-lg" className="appearance-dialog">
        <div className="appearance-setting">
          <span className="text-sm font-semibold">Chế độ hiển thị</span>
          <div className="appearance-mode" role="group" aria-label="Chế độ hiển thị">
            <button type="button" aria-pressed={theme === 'light'} onClick={() => theme !== 'light' && toggleTheme()}>Sáng</button>
            <button type="button" aria-pressed={theme === 'dark'} onClick={() => theme !== 'dark' && toggleTheme()}>Tối</button>
          </div>
        </div>

        <fieldset className="my-4">
          <legend className="mb-2.5 text-sm font-semibold">Bảng màu</legend>
          <div className="appearance-options">
            {palettes.map(({ id: key, name }) => (
              <label key={key} className="appearance-option">
                <input
                  type="radio"
                  className="sr-only"
                  name={`${id}-palette`}
                  checked={palette === key}
                  onChange={() => setPalette(key)}
                />
                <span className="appearance-swatch" data-preview-palette={key} aria-hidden="true">
                  <span /><span /><span />
                </span>
                <span className="appearance-option-name">{name}</span>
                {palette === key && <Check className="appearance-check" size={14} aria-hidden="true" />}
              </label>
            ))}
          </div>
        </fieldset>

        {showWorkspacePhotos && (
          <fieldset className="my-4" aria-describedby={`${id}-photo-help`}>
            <legend className="mb-1 text-sm font-semibold">Ảnh nền</legend>
            <p id={`${id}-photo-help`} className="mb-2.5 text-xs text-secondary">
              Áp dụng cho tất cả các trang sau khi đăng nhập.
            </p>
            <div className="appearance-options">
              {workspacePhotos.map(({ key, name, position, src }) => (
                <div key={key} className="appearance-photo-option">
                  <label className="appearance-option">
                    <input
                      type="radio"
                      className="sr-only"
                      name={`${id}-photo`}
                      checked={workspacePhoto === key}
                      onChange={() => { setWorkspacePhoto(key); setPhotoToDelete(null); }}
                    />
                    <img className="appearance-photo" src={src || photoUrl(key, 224)} alt="" style={{ objectPosition: position }} />
                    <span className="appearance-option-name">{name}</span>
                    {workspacePhoto === key && <Check className="appearance-check appearance-photo-check" size={14} aria-hidden="true" />}
                  </label>
                  {workspacePhoto !== key && <button type="button" className="appearance-delete-photo"
                    aria-label={`Xóa ảnh ${name}`} title={`Xóa ảnh ${name}`}
                    disabled={!photosReady || Boolean(photoStorageError) || deletingPhoto}
                    onClick={() => { setPhotoToDelete({ key, name }); setDeleteError(''); }}>
                    <X size={14} aria-hidden="true" />
                  </button>}
                </div>
              ))}
              <button type="button" className="appearance-option appearance-add-photo"
                aria-label="Thêm ảnh nền" aria-expanded={addingPhoto} aria-controls={`${id}-add-photo`}
                onClick={() => setAddingPhoto(value => !value)}>
                <Plus size={28} strokeWidth={1.6} aria-hidden="true" />
                <span className="appearance-option-name">Thêm ảnh nền</span>
              </button>
            </div>
            {photoToDelete && (
              <div className="mt-3 space-y-3 rounded-control border border-border p-3" role="group" aria-label="Xác nhận xóa ảnh">
                <p className="text-sm">Xóa ảnh “{photoToDelete.name}” khỏi danh sách trên trình duyệt này?</p>
                <div className="flex justify-end gap-2">
                  <Button type="button" size="sm" variant="secondary" disabled={deletingPhoto}
                    onClick={() => setPhotoToDelete(null)}>Hủy</Button>
                  <Button type="button" size="sm" variant="danger" isLoading={deletingPhoto}
                    onClick={confirmPhotoDeletion}>Xóa ảnh</Button>
                </div>
                {deleteError && <p role="alert" className="text-sm text-danger">{deleteError}</p>}
              </div>
            )}
            {addingPhoto && <div id={`${id}-add-photo`}><WorkspacePhotoForm onAdded={() => setAddingPhoto(false)} /></div>}
          </fieldset>
        )}

        <div className="space-y-3">
          <AppearanceEffect
            icon={Sparkles}
            title="Hiệu ứng chuyển cảnh"
            description="Làm mượt khi đổi màu và mở trang."
            checked={effects}
            onChange={setEffects}
          />
          <AppearanceEffect
            icon={Snowflake}
            title="Tuyết rơi"
            description="Bông tuyết sáu cánh rơi bên dưới thanh điều hướng. Bảng màu Noel thêm hộp quà trên banner."
            checked={snow}
            onChange={setSnow}
          />
        </div>
      </Modal>
    </>
  );
}
