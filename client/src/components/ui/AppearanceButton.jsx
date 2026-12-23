import React, { useId, useState } from 'react';
import { Check, Palette, Snowflake, Sparkles } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { palettes } from '@/context/appearance';
import { cn } from '@/utils/cn';
import { Modal } from './Modal';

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

export function AppearanceButton({ withLabel = false, className }) {
  const [open, setOpen] = useState(false);
  const groupId = useId();
  const appearance = useTheme();
  if (!appearance) return null;
  const { theme, toggleTheme, palette, setPalette, effects, setEffects, snow, setSnow } = appearance;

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
          <div className="appearance-palettes">
            {palettes.map(({ id, name }) => (
              <label key={id} className="appearance-palette">
                <input
                  type="radio"
                  className="sr-only"
                  name={groupId}
                  checked={palette === id}
                  onChange={() => setPalette(id)}
                />
                <span className="appearance-swatch" data-preview-palette={id} aria-hidden="true">
                  <span /><span /><span />
                </span>
                <span className="appearance-palette-name">{name}</span>
                {palette === id && <Check className="appearance-check" size={14} aria-hidden="true" />}
              </label>
            ))}
          </div>
        </fieldset>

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
