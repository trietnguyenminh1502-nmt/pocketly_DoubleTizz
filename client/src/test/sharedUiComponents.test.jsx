import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CategoryIcon, InsightPanel, SummaryStrip, StatCard, Table, Select } from '@/components/ui';

describe('shared data-page components', () => {
  it('[SYS-004] shows select helper text without passing it to the DOM', () => {
    render(<Select label="Ví" helperText="Chọn ví tích lũy"><option>Tiền mặt</option></Select>);
    expect(screen.getByText('Chọn ví tích lũy')).toBeVisible();
    expect(screen.getByRole('combobox')).not.toHaveAttribute('helpertext');
  });
  it('renders summary cards in the requested grid and stretches their slots', () => {
    const { container } = render(
      <SummaryStrip columns={3}>
        <StatCard label="Thu nhập" value={1000} />
        <StatCard label="Chi tiêu" value={500} />
        <StatCard label="Còn lại" value={500} />
      </SummaryStrip>
    );

    expect(container.firstChild).toHaveClass('sm:grid-cols-3');
    expect(container.firstChild.children).toHaveLength(3);
    expect(container.firstChild.firstChild).toHaveClass('h-full');
  });

  it('omits an insight panel when no data is available', () => {
    const { container } = render(<InsightPanel title="Tháng này" />);
    expect(container.firstChild).toBeNull();
  });

  it('renders category icons using the chart palette tint', () => {
    const { container } = render(
      <CategoryIcon category={{ icon: 'Bus', color: '#3B82F6' }} />
    );

    expect(container.querySelector('.bg-chart-category-blue\\/15')).toBeInTheDocument();
    expect(container.querySelector('.lucide-bus')).toBeInTheDocument();
  });

  it('supports emphasized headers and hover-revealed action cells', () => {
    render(
      <Table
        columns={[
          { key: 'name', header: 'Tên', accessor: 'name' },
          { key: 'actions', header: 'Thao tác', isAction: true, render: () => 'Sửa' }
        ]}
        data={[{ id: '1', name: 'Ví tiền mặt' }]}
        headerVariant="emphasis"
      />
    );

    expect(screen.getByText('Tên').closest('thead')).toHaveClass('bg-sand/30');
    expect(screen.getByText('Sửa').closest('td')).toHaveClass('md:opacity-0');
    expect(screen.getByText('Sửa').closest('tr')).toHaveClass('group');
  });
});
