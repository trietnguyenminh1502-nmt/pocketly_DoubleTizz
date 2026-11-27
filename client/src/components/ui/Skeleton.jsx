import React from 'react';
import { cn } from '@/utils/cn';
import { Button } from './Button';

export const Skeleton = ({ className = '', ...props }) => {
  return (
    <div
      className={cn(
        'animate-pulse rounded-16 bg-border-light/70 dark:bg-border-dark',
        className
      )}
      {...props}
    />
  );
};

export const EmptyState = ({
  icon: Icon,
  title = 'Chưa có dữ liệu nào',
  description = '',
  action,
  actionLabel,
  onAction,
  className = ''
}) => {
  const generatedAction = actionLabel && onAction ? (
    <Button variant="primary" size="sm" onClick={onAction}>
      {actionLabel}
    </Button>
  ) : null;

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center border-y border-border py-8 text-center',
        className
      )}
    >
      {Icon && <Icon className="mb-3 h-5 w-5 text-secondary" aria-hidden="true" />}
      <h4 className="mb-1 text-base font-medium text-primary">{title}</h4>
      {description && <p className="mb-4 max-w-sm text-sm text-secondary">{description}</p>}
      {(action || generatedAction) && <div>{action || generatedAction}</div>}
    </div>
  );
};
