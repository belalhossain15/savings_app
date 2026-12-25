'use client';

import { ChartColumn, Table2 } from 'lucide-react';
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
          icon: <ChartColumn className="size-3.5" aria-hidden />,
        },
        {
          value: 'table',
          label: 'Table',
          icon: <Table2 className="size-3.5" aria-hidden />,
        },
      ]}
    />
  );
}
