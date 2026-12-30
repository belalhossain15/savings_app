'use client';

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatBDT, formatCompactBDT } from '@/lib/savings/currency';
import { formatDateFull } from '@/lib/savings/dates';
import type { DailyPoint } from '@/lib/savings/engine';

interface TooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: DailyPoint }>;
}

const STATE_LABEL: Record<DailyPoint['state'], string> = {
  completed: 'Saved',
  pending: 'Rolled, not confirmed',
  missed: 'No roll that day',
  none: 'No activity',
};

function DailyTooltip({ active, payload }: TooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-tile border border-border bg-surface px-s-sm py-s-xs shadow-overlay">
      <p className="text-xs text-muted">{formatDateFull(point.date)}</p>
      <p className="mt-0.5 text-base font-semibold tracking-tight text-ink">
        {point.state === 'completed' ? formatBDT(point.totalMinor) : STATE_LABEL[point.state]}
      </p>
      {point.state === 'completed' ? <p className="mt-0.5 text-xs text-muted">Confirmed saving</p> : null}
    </div>
  );
}

/** Last 30 days of confirmed savings as a soft area/line chart. */
export function DailyAreaChart({ data }: { data: DailyPoint[] }) {
  return (
    <div className="h-[280px] w-full" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 6, left: -14, bottom: 0 }}>
          <defs>
            <linearGradient id="rsDailyFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-line)" stopOpacity={0.2} />
              <stop offset="100%" stopColor="var(--chart-line)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            minTickGap={26}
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
          <Tooltip
            cursor={{ stroke: 'var(--border-strong)', strokeWidth: 1.5, strokeDasharray: '4 4' }}
            content={<DailyTooltip />}
          />
          <Area
            type="monotone"
            dataKey="totalMinor"
            stroke="var(--chart-line)"
            strokeWidth={2}
            fill="url(#rsDailyFill)"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)', fill: 'var(--chart-line)' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
