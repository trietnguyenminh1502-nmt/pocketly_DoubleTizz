import React, { useId } from 'react';
import { cn } from '@/utils/cn';

export const Input = React.forwardRef(
  ({ id, label, error, helperText, icon: Icon, className = '', containerClassName = '', ...props }, ref) => {
    const generatedId = useId();
    const inputId = id || (label ? `input-${generatedId}` : undefined);

    return (
      <div className={cn('flex flex-col gap-1.5 w-full', containerClassName)}>
        {label && (
          <label
            htmlFor={inputId}
            className="text-sm font-medium text-secondary"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {Icon && (
            <div className="absolute left-3.5 pointer-events-none text-secondary dark:text-ink-dark/50">
              <Icon className="w-4 h-4" />
            </div>
          )}
          <input
            id={inputId}
            ref={ref}
            className={cn(
              'w-full bg-surface text-primary border border-border rounded-control px-3.5 py-2 text-sm transition-colors duration-150 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 placeholder:text-secondary disabled:opacity-50',
              Icon ? 'pl-10' : '',
              error ? 'border-coral focus:border-coral focus:ring-coral/10' : '',
              className
            )}
            {...props}
          />
        </div>
        {error && <span className="text-xs text-coral font-medium">{error}</span>}
        {!error && helperText && <span className="text-xs text-secondary">{helperText}</span>}
      </div>
    );
  }
);
Input.displayName = 'Input';

export const Select = React.forwardRef(
  ({ id, label, error, helperText, options = [], className = '', containerClassName = '', children, ...props }, ref) => {
    const generatedId = useId();
    const selectId = id || (label ? `select-${generatedId}` : undefined);

    return (
      <div className={cn('flex flex-col gap-1.5 w-full', containerClassName)}>
        {label && (
          <label
            htmlFor={selectId}
            className="text-sm font-medium text-secondary"
          >
            {label}
          </label>
        )}
        <select
          id={selectId}
          ref={ref}
          className={cn(
            'w-full bg-surface text-primary border border-border rounded-control px-3.5 py-2 text-sm transition-colors duration-150 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10',
            error ? 'border-coral' : '',
            className
          )}
          {...props}
        >
          {options.length > 0
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        {error && <span className="text-xs text-coral font-medium">{error}</span>}
        {!error && helperText && <span className="text-xs text-secondary">{helperText}</span>}
      </div>
    );
  }
);
Select.displayName = 'Select';

export const Textarea = React.forwardRef(
  ({ id, label, error, helperText, className = '', containerClassName = '', rows = 3, ...props }, ref) => {
    const generatedId = useId();
    const textareaId = id || (label ? `textarea-${generatedId}` : undefined);

    return (
      <div className={cn('flex flex-col gap-1.5 w-full', containerClassName)}>
        {label && (
          <label
            htmlFor={textareaId}
            className="text-sm font-medium text-secondary"
          >
            {label}
          </label>
        )}
        <textarea
          id={textareaId}
          ref={ref}
          rows={rows}
          className={cn(
            'w-full bg-surface text-primary border border-border rounded-control px-3.5 py-2 text-sm transition-colors duration-150 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 placeholder:text-secondary resize-y',
            error ? 'border-coral' : '',
            className
          )}
          {...props}
        />
        {error && <span className="text-xs text-coral font-medium">{error}</span>}
        {!error && helperText && <span className="text-xs text-secondary">{helperText}</span>}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';
