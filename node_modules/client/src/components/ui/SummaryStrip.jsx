import React from 'react';
import { cn } from '@/utils/cn';

const columnStyles = {
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
};

export const SummaryStrip = ({ children, columns = 3, className = '' }) => {
  const selectedColumns = columnStyles[columns] ? columns : 3;

  return (
    <section className={cn('grid items-stretch gap-4', columnStyles[selectedColumns], className)}>
      {React.Children.map(children, (child) => (
        <div className="h-full">{child}</div>
      ))}
    </section>
  );
};
