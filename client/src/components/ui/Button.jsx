import React from 'react';
import { cn } from '@/utils/cn';

/**
 * Reusable Button Component
 */
export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  isLoading = false,
  icon: Icon,
  leftIcon,
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center justify-center font-medium rounded-control transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none';

  const variants = {
    primary: 'bg-primary text-white hover:bg-primary-hover',
    secondary: 'border border-border bg-transparent text-primary hover:bg-sand/30 dark:hover:bg-white/5',
    outline: 'border border-border bg-transparent text-primary hover:bg-sand/30 dark:hover:bg-white/5',
    ghost: 'text-primary hover:bg-sand/30 dark:hover:bg-white/5',
    danger: 'border border-danger/40 bg-transparent text-danger hover:bg-danger/5',
    lime: 'border border-border bg-transparent text-primary hover:bg-sand/30 dark:hover:bg-white/5',
    auth: 'bg-auth-accent text-auth-ink hover:bg-auth-accent/90'
  };

  const sizes = {
    sm: 'text-sm min-h-9 px-3 py-1.5 gap-1.5',
    md: 'text-sm min-h-10 px-4 py-2 gap-2',
    lg: 'text-base px-5 py-2.5 gap-2'
  };

  return (
    <button
      data-variant={variant}
      className={cn(baseStyles, variants[variant], sizes[size], className)}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : Icon ? (
        <Icon className="w-4 h-4 shrink-0" />
      ) : leftIcon ? (
        leftIcon
      ) : null}
      {children}
    </button>
  );
};
