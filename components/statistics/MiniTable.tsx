import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface TableColumn<T> {
  key: string;
  label: string;
  align?: 'start' | 'end';
  render: (row: T, index: number) => ReactNode;
}

/** Compact, scrollable data table used as the accessible "table view" for charts. */
export function MiniTable<T>({
  columns,
  rows,
  caption,
  rowKey,
}: {
  columns: Array<TableColumn<T>>;
  rows: T[];
  caption: string;
  rowKey: (row: T, index: number) => string;
}) {
  return (
    <div className="max-h-[300px] overflow-auto rounded-tile border border-border">
      <table className="w-full border-collapse text-start text-[13px]">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 z-10 bg-surface-2 text-[11px] uppercase tracking-[0.06em] text-muted">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn('whitespace-nowrap px-s-sm py-s-xs font-bold', column.align === 'end' && 'text-end')}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={rowKey(row, index)} className="border-t border-border">
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cn(
                    'px-s-sm py-s-xs text-ink-soft',
                    column.align === 'end' && 'text-end tabular-nums',
                  )}
                >
                  {column.render(row, index)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
