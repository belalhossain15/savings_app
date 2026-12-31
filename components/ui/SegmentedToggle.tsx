'use client';

import { ChartColumn, Table2 } from '@/components/ui/icons';
import { Icon } from './Icon';
import { SegmentedControl } from './SegmentedControl';

export type ChartViewMode = 'chart' | 'table';

/** Shared "Chart / Table" toggle so every data visualisation has a text alternative. */
export function ChartViewToggle({
  value,
  onChange,
  className,
}: {
  value: ChartViewMode;
  onChange: (mode: ChartViewMode) => void;
  className?: string;
}) {
  return (
    <SegmentedControl<ChartViewMode>
      ariaLabel="Show as chart or table"
      value={value}
      onChange={onChange}
      size="sm"
      className={className}
      options={[
        {
          value: 'chart',
          label: 'Chart',
          icon: <Icon icon={ChartColumn} size="xs" />,
        },
        {
          value: 'table',
          label: 'Table',
          icon: <Icon icon={Table2} size="xs" />,
        },
      ]}
    />
  );
}
