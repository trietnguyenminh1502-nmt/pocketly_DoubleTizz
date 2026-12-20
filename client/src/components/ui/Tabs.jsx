import React from 'react';
import { cn } from '@/utils/cn';

export const Tabs = ({ tabs = [], activeTab, onChange, variant = 'default', className = '' }) => {
  const isFilter = variant === 'filter';

  return (
    <div
      className={cn(
        isFilter
          ? 'inline-flex flex-wrap items-center gap-1 p-1 bg-surface border border-border rounded-control'
          : 'inline-flex p-1 bg-surface border border-border rounded-control',
        className
      )}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              isFilter
                ? 'px-3 py-1.5 rounded-md text-sm font-medium transition-colors duration-150 flex items-center gap-1.5'
                : 'px-3 py-1.5 rounded-md text-sm font-medium transition-colors duration-150 flex items-center gap-1.5',
              isActive
                ? 'bg-primary text-white'
                : isFilter
                  ? 'text-secondary hover:text-primary hover:bg-primary/5 dark:hover:text-ink-dark dark:hover:bg-white/5'
                  : 'text-secondary hover:text-ink-light dark:hover:text-ink-dark'
            )}
          >
            {tab.icon && <tab.icon className="w-3.5 h-3.5" />}
            {tab.label}
          </button>
        );
      })}
    </div>
  );
};

export const SegmentedControl = Tabs;
