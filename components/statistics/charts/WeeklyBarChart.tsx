'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatBDT, formatCompactBDT } from '@/lib/savings/currency';
import type { WeeklyPoint } from '@/lib/savings/engine';

interface TooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: WeeklyPoint }>;
}

function WeeklyTooltip({ active, payload }: TooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-tile border border-border bg-surface px-s-sm py-s-xs shadow-overlay">
      <p className="text-xs text-muted">
        Week of {point.rangeLabel}
        {point.isCurrent ? ' · this week' : ''}
      </p>
      <p className="mt-0.5 text-base font-semibold tracking-tight text-ink">{formatBDT(point.totalMinor)}</p>
      <p className="mt-0.5 text-xs text-muted">
        {point.completedDays} of 7 {point.completedDays === 1 ? 'day' : 'days'} saved
      </p>
    </div>
  );
}

/** Monday-to-Sunday weekly totals for the last 8 weeks, with an average line. */
export function WeeklyBarChart({ data, averageMinor }: { data: WeeklyPoint[]; averageMinor: number }) {
  return (
    <div className="h-[260px] w-full" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 4, left: -14, bottom: 0 }} barCategoryGap="28%">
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
          <Tooltip cursor={{ fill: 'var(--surface-2)', radius: 12 }} content={<WeeklyTooltip />} />
          {averageMinor > 0 ? (
            <ReferenceLine y={averageMinor} stroke="var(--warning-strong)" strokeDasharray="5 5" strokeWidth={1.5} />
          ) : null}
          <Bar dataKey="totalMinor" radius={[8, 8, 4, 4]} maxBarSize={34}>
            {data.map((point) => (
              <Cell key={point.weekStart} fill={point.isCurrent ? 'var(--chart-active)' : 'var(--chart-muted)'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
