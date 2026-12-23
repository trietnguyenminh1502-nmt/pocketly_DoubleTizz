import React from 'react';
import { cn } from '@/utils/cn';

export const PageHeader = ({ title, description, actions, className = '', ...props }) => {
  return (
    <header
      className={cn(
        'workspace-title flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between',
        className
      )}
      {...props}
    >
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-[1.75rem] leading-tight font-semibold text-primary">{title}</h1>
        {description && <p className="mt-1 text-sm text-secondary">{description}</p>}
      </div>
      {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
};
