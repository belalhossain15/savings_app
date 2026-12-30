'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatBDT, formatCompactBDT } from '@/lib/savings/currency';
import type { MonthlyPoint } from '@/lib/savings/engine';

interface TooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: MonthlyPoint }>;
}

function MonthlyTooltip({ active, payload }: TooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-tile border border-border bg-surface px-s-sm py-s-xs shadow-overlay">
      <p className="text-xs text-muted">{point.fullLabel}</p>
      <p className="mt-0.5 text-base font-semibold tracking-tight text-ink">{formatBDT(point.totalMinor)}</p>
      <p className="mt-0.5 text-xs text-muted">
        {point.completedDays} saved {point.completedDays === 1 ? 'day' : 'days'}
      </p>
    </div>
  );
}

/** Last 12 months of confirmed savings as vertical bars (current month highlighted). */
export function MonthlyBarChart({ data }: { data: MonthlyPoint[] }) {
  return (
    <div className="h-[280px] w-full" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 4, left: -14, bottom: 0 }} barCategoryGap="26%">
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            interval={0}
            dy={8}
            tick={{ fill: 'var(--muted)', fontSize: 11, fontWeight: 600 }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={56}
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            tickFormatter={(value: number) => formatCompactBDT(value)}
          />
          <Tooltip cursor={{ fill: 'var(--surface-2)', radius: 12 }} content={<MonthlyTooltip />} />
          <Bar dataKey="totalMinor" radius={[8, 8, 4, 4]} maxBarSize={36}>
            {data.map((point) => (
              <Cell key={point.key} fill={point.isCurrent ? 'var(--chart-active)' : 'var(--chart-muted)'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
