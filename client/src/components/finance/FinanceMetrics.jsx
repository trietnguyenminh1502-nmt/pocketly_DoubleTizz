import React from 'react';
import { Money } from '@/components/ui';

export const FinanceMetrics = ({ label, items }) => (
  <dl aria-label={label} className="finance-metrics">
    {items.map(({ name, value, type, detail, formatter, showSign }) => (
      <div key={name}>
        <dt className="text-sm font-medium text-secondary">{name}</dt>
        <dd className="metric-value">
          {formatter
            ? <span className="tabular-nums">{formatter(value)}</span>
            : <Money amount={value} type={type} showSign={showSign} />}
        </dd>
        {detail && <dd className="metric-detail text-xs leading-5 text-secondary">{detail}</dd>}
      </div>
    ))}
  </dl>
);
