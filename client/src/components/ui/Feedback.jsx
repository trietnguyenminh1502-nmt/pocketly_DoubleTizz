import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/utils/cn';
import { formatPercent } from '../../../../shared/formatters.js';

// Chuyển đổi đường dẫn ảnh đại diện thành URL tuyệt đối trỏ tới backend server
const resolveAvatarUrl = (src) => {
  if (!src) return null;
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('blob:') || src.startsWith('data:')) {
    return src;
  }
  const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';
  const serverOrigin = apiBase.replace(/\/api\/v1\/?$/, '');
  const cleanPath = src.startsWith('/') ? src : `/${src}`;
  return `${serverOrigin}${cleanPath}`;
};

export const Pagination = ({ currentPage = 1, totalPages = 1, onPageChange, numbered = false, className = '' }) => {
  if (totalPages <= 1 && !numbered) return null;

  const first = Math.max(1, Math.min(currentPage - 1, totalPages - 2));
  const pages = numbered
    ? [...new Set([1, first, first + 1, first + 2, totalPages])].filter((page) => page <= totalPages)
    : [];

  return (
    <div className={cn('flex items-center justify-between gap-2 text-sm', className)}>
      <span className="text-xs text-secondary">
        Trang <strong className="text-primary">{currentPage}</strong> / {totalPages}
      </span>

      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          className="rounded-md border border-border p-1.5 text-primary transition-colors duration-150 hover:bg-sand/30 dark:hover:bg-white/5 disabled:opacity-40"
          aria-label="Trang trước"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        {pages.map((page, index) => (
          <React.Fragment key={page}>
            {page > pages[index - 1] + 1 && <span aria-hidden="true" className="hidden text-secondary sm:inline">…</span>}
            <button
              type="button"
              aria-label={'Trang ' + page}
              aria-current={page === currentPage ? 'page' : undefined}
              onClick={() => onPageChange(page)}
              className="hidden rounded-md text-xs tabular-nums sm:inline-flex"
            >
              {page}
            </button>
          </React.Fragment>
        ))}
        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          className="rounded-md border border-border p-1.5 text-primary transition-colors duration-150 hover:bg-sand/30 dark:hover:bg-white/5 disabled:opacity-40"
          aria-label="Trang sau"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export const ProgressBar = ({
  progress = 0,
  color = 'auto',
  threshold = 80,
  showThreshold,
  label = 'Tiến độ',
  className = '',
  trackClassName = '',
  barClassName = '',
  barStyle
}) => {
  const numericProgress = Number(progress);
  const safeProgress = Number.isFinite(numericProgress) ? numericProgress : 0;
  const clamped = Math.min(100, Math.max(0, safeProgress));
  const numericThreshold = Number(threshold);
  const thresholdPosition = Number.isFinite(numericThreshold)
    ? Math.min(100, Math.max(0, numericThreshold))
    : 80;
  const automaticColor = safeProgress > 100
    ? 'danger'
    : safeProgress >= thresholdPosition
      ? 'warning'
      : 'safe';
  const selectedColor = color === 'auto' ? automaticColor : color;

  const colors = {
    safe: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
    primary: 'bg-primary dark:bg-lime',
    tangerine: 'bg-tangerine',
    coral: 'bg-coral',
    lime: 'bg-lime'
  };
  const markerIsVisible = showThreshold ?? color === 'auto';

  return (
    <div
      className={cn('relative w-full', className)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
    >
      <div className={cn('w-full bg-border/60 rounded-sm h-2 overflow-hidden', trackClassName)}>
        <div
          className={cn('h-full transition-all duration-150 rounded-sm', colors[selectedColor] || colors[automaticColor], barClassName)}
          style={{ width: `${clamped}%`, ...barStyle }}
        />
      </div>
      {markerIsVisible && (
        <span
          title={`Ngưỡng báo ${formatPercent(thresholdPosition)}`}
          aria-label={`Ngưỡng báo ${formatPercent(thresholdPosition)}`}
          className="absolute top-[-3px] z-10 h-[14px] w-0.5 -translate-x-1/2 rounded-sm border border-surface bg-primary"
          style={{ left: `${thresholdPosition}%` }}
        />
      )}
    </div>
  );
};

export const Avatar = ({ src, alt = '', fallback = 'U', size = 'md', className = '' }) => {
  const [failedSrc, setFailedSrc] = useState(null);
  const resolvedSrc = resolveAvatarUrl(src);

  const sizes = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-14 h-14 text-base'
  };

  const fallbackChar = (fallback || 'U').charAt(0).toUpperCase();

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-sand font-bold text-primary dark:bg-surface-dark',
        sizes[size],
        className
      )}
    >
      {resolvedSrc && resolvedSrc !== failedSrc ? (
        <img
          src={resolvedSrc}
          alt={alt}
          className="w-full h-full object-cover"
          onError={() => setFailedSrc(resolvedSrc)}
        />
      ) : (
        <span>{fallbackChar}</span>
      )}
    </div>
  );
};

export const DatePicker = ({ label, value, onChange, error, className = '' }) => {
  return (
    <div className={cn('flex flex-col gap-1.5 w-full', className)}>
      {label && (
        <label         className="text-sm font-medium text-secondary">
          {label}
        </label>
      )}
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-control border border-border bg-surface px-3.5 py-2 text-sm text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
      />
      {error && <span className="text-xs text-coral font-medium">{error}</span>}
    </div>
  );
};
