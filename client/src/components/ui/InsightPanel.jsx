import React from 'react';
import { Card, CardHeader } from './Card';
import { cn } from '@/utils/cn';

export const InsightPanel = ({
  title,
  observations = [],
  children,
  className = ''
}) => {
  const availableObservations = observations.filter(
    (observation) => typeof observation === 'string' && observation.trim()
  );

  if (availableObservations.length === 0 && !children) return null;

  return (
    <Card className={cn('h-fit min-w-0', className)}>
      <CardHeader title={title} />
      {availableObservations.length > 0 && (
        <ul className="space-y-2 text-sm text-secondary">
          {availableObservations.map((observation, index) => (
            <li key={`${index}-${observation}`}>{observation}</li>
          ))}
        </ul>
      )}
      {children && (
        <div className={cn(availableObservations.length > 0 && 'mt-4')}>
          {children}
        </div>
      )}
    </Card>
  );
};
