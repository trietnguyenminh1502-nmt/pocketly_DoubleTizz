import { useId, useState } from 'react';
import { useTheme } from '@/context/ThemeContext';
import { loadPhoto, photoFromFile, photoUrlFromInput } from '@/utils/workspacePhotos';
import { Button } from './Button';

export function WorkspacePhotoForm({ onAdded }) {
  const id = useId();
  const { addWorkspacePhoto, photosReady, photoStorageError } = useTheme();
  const [name, setName] = useState('');
  const [source, setSource] = useState('file');
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    setError('');
    const title = name.trim();
    if (!title) return setError('Bạn đặt tên ảnh trước khi thêm nhé.');
    setBusy(true);
    try {
      let src;
      if (source === 'file') {
        src = await photoFromFile(file);
      } else {
        src = photoUrlFromInput(url);
        await loadPhoto(src);
      }
      await addWorkspacePhoto({ name: title, src });
      onAdded();
    } catch (failure) {
      setError(failure.message || 'Không thêm được ảnh. Bạn thử lại nhé.');
    } finally {
      setBusy(false);
    }
  };

  return (
      <form onSubmit={submit} className="mt-3 space-y-3 rounded-control border border-border p-3" aria-label="Thêm ảnh nền" aria-busy={busy}>
        <p className="text-xs text-secondary">Ảnh được lưu trên trình duyệt này. URL cần trỏ trực tiếp đến ảnh.</p>
        <fieldset disabled={busy || !photosReady || Boolean(photoStorageError)} className="space-y-3">
          <label htmlFor={`${id}-name`} className="block text-sm font-medium">
            Tên ảnh
            <input id={`${id}-name`} type="text" maxLength={60} value={name}
              onChange={event => setName(event.target.value)} placeholder="Ví dụ Vịnh biển buổi sáng"
              className="mt-1 w-full rounded-control border border-border bg-background px-3 py-2 text-sm" />
          </label>
          <div className="appearance-mode" role="group" aria-label="Nguồn ảnh">
            <button type="button" aria-pressed={source === 'file'} onClick={() => { setSource('file'); setError(''); }}>Từ máy</button>
            <button type="button" aria-pressed={source === 'url'} onClick={() => { setSource('url'); setError(''); }}>URL ảnh</button>
          </div>
          {source === 'file' ? (
            <label key="file" className="block text-sm font-medium">
              Chọn ảnh từ máy
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                onChange={event => setFile(event.target.files?.[0] || null)}
                className="mt-1 block w-full min-w-0 text-xs" aria-describedby={`${id}-file-help`} />
              <span id={`${id}-file-help`} className="mt-1 block text-xs font-normal text-secondary">JPG, PNG, WebP, AVIF, GIF · Tối đa 10 MB.</span>
            </label>
          ) : (
            <label key="url" className="block text-sm font-medium">
              Đường dẫn ảnh
              <input type="url" value={url} onChange={event => setUrl(event.target.value)} placeholder="https://…"
                className="mt-1 w-full rounded-control border border-border bg-background px-3 py-2 text-sm" />
            </label>
          )}
          <Button type="submit" size="sm" disabled={busy || !photosReady || Boolean(photoStorageError)}>
            {busy ? 'Đang thêm ảnh…' : 'Thêm và áp dụng'}
          </Button>
        </fieldset>
        {(error || photoStorageError) && <p role="alert" className="text-sm text-danger">{error || photoStorageError}</p>}
      </form>
  );
}
