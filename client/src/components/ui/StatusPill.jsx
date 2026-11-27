import React from 'react';
import { cn } from '@/utils/cn';

const statusStyles = {
  safe: 'border-success/30 text-success',
  warning: 'border-warning/30 text-warning',
  danger: 'border-danger/30 text-danger'
};

const defaultLabels = {
  safe: 'An toàn',
  warning: 'Cảnh báo',
  danger: 'Nguy hiểm'
};

export const StatusPill = ({ status = 'safe', children, className = '', ...props }) => {
  const normalizedStatus = statusStyles[status] ? status : 'safe';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border bg-transparent px-2 py-1 text-xs font-medium',
        statusStyles[normalizedStatus],
        className
      )}
      {...props}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {children ?? defaultLabels[normalizedStatus]}
    </span>
  );
};
