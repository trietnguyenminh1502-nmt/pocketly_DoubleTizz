import React from 'react';
import { cn } from '@/utils/cn';

export const Card = ({ children, className = '', hover = false, ...props }) => {
  return (
    <div
      className={cn(
        'workspace-card bg-surface border border-border rounded-control p-5 shadow-none transition-colors duration-150',
        hover ? 'hover:border-primary/40' : '',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader = ({ title, subtitle, action, className = '' }) => {
  return (
    <div className={cn('flex items-center justify-between pb-3 border-b border-border mb-4', className)}>
      <div>
        <h3 className="text-base font-semibold text-primary">{title}</h3>
        {subtitle && <p className="text-sm text-secondary mt-1">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
};

export const Badge = ({ children, variant = 'neutral', className = '' }) => {
  const variants = {
    primary: 'text-primary',
    tangerine: 'text-warning',
    lime: 'text-secondary',
    coral: 'text-danger',
    sand: 'text-secondary',
    neutral: 'text-secondary'
  };

  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-md border border-border text-xs font-medium',
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
};
