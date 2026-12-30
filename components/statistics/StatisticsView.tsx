'use client';

import { useMemo, useState, type ReactNode } from 'react';
import {
  Activity,
  CalendarClock,
  CalendarDays,
  CalendarX,
  ChartColumn,
  ChartLine,
  CircleCheck,
  Flame,
  Gauge,
  Grid3x3,
  PiggyBank,
  Sparkles,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { Badge } from '@/components/ui/Badge';
import { Card, CardTitle, type TileTone } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { ChartViewToggle, type ChartViewMode } from '@/components/ui/SegmentedToggle';
import { StatTile } from '@/components/ui/StatTile';
import { useToday } from '@/hooks/useToday';
import { formatBDT } from '@/lib/savings/currency';
import { addDays, formatDateMedium, formatDateShort, formatDateFull } from '@/lib/savings/dates';
import {
  buildHeatmap,
  computeStats,
  dailySeries,
  monthlySeries,
  profileStartDate,
  weeklySeries,
  type DailyPoint,
  type MonthlyPoint,
  type WeeklyPoint,
} from '@/lib/savings/engine';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { DailyAreaChart, MonthlyBarChart, WeeklyBarChart } from './Charts';
import { Heatmap } from './Heatmap';
import { MiniTable, type TableColumn } from './MiniTable';

interface Kpi {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  hint: string;
  tone: TileTone;
}

const MONTHLY_COLUMNS: Array<TableColumn<MonthlyPoint>> = [
  { key: 'month', label: 'Month', render: (row) => <span className="font-semibold text-ink">{row.fullLabel}</span> },
  { key: 'saved', label: 'Saved', align: 'end', render: (row) => formatBDT(row.totalMinor) },
  { key: 'days', label: 'Saved days', align: 'end', render: (row) => row.completedDays },
];

const DAILY_STATE_LABEL: Record<DailyPoint['state'], { label: string; tone: 'accent' | 'warning' | 'neutral' }> = {
  completed: { label: 'Saved', tone: 'accent' },
  pending: { label: 'Pending', tone: 'warning' },
  missed: { label: 'Missed', tone: 'neutral' },
  none: { label: 'No activity', tone: 'neutral' },
};

const DAILY_COLUMNS: Array<TableColumn<DailyPoint>> = [
  { key: 'date', label: 'Date', render: (row) => <span className="font-semibold text-ink">{formatDateMedium(row.date)}</span> },
  { key: 'saved', label: 'Saved', align: 'end', render: (row) => (row.state === 'completed' ? formatBDT(row.totalMinor) : '—') },
  {
    key: 'state',
    label: 'Status',
    render: (row) => {
      const meta = DAILY_STATE_LABEL[row.state];
      return <Badge tone={meta.tone}>{meta.label}</Badge>;
    },
  },
];

const WEEKLY_COLUMNS: Array<TableColumn<WeeklyPoint>> = [
  { key: 'week', label: 'Week', render: (row) => <span className="font-semibold text-ink">{row.rangeLabel}</span> },
  { key: 'saved', label: 'Saved', align: 'end', render: (row) => formatBDT(row.totalMinor) },
  { key: 'days', label: 'Days saved', align: 'end', render: (row) => `${row.completedDays} / 7` },
  {
    key: 'note',
    label: '',
    render: (row) => (row.isCurrent ? <Badge tone="accent">This week</Badge> : null),
  },
];

interface HeatRow {
  weekStart: string;
  rangeLabel: string;
  totalMinor: number;
  savedDays: number;
}

const HEAT_COLUMNS: Array<TableColumn<HeatRow>> = [
  { key: 'week', label: 'Week', render: (row) => <span className="font-semibold text-ink">{row.rangeLabel}</span> },
  { key: 'saved', label: 'Saved', align: 'end', render: (row) => formatBDT(row.totalMinor) },
  { key: 'days', label: 'Days saved', align: 'end', render: (row) => row.savedDays },
];

/** Statistics: nine KPIs plus four visualisations, each with a table alternative. */
export function StatisticsView() {
  const profile = useSavingsStore((state) => state.profile)!;
  const rolls = useSavingsStore((state) => state.rolls);
  const transactions = useSavingsStore((state) => state.transactions);

  const today = useToday(profile.timezone);
  const startDate = profileStartDate(profile);

  const stats = useMemo(() => computeStats(rolls, transactions, today, startDate), [rolls, transactions, today, startDate]);
  const monthly = useMemo(() => monthlySeries(rolls, transactions, today, 12), [rolls, transactions, today]);
  const daily = useMemo(() => dailySeries(rolls, transactions, today, 30, startDate), [rolls, transactions, today, startDate]);
  const weekly = useMemo(() => weeklySeries(rolls, transactions, today, 8), [rolls, transactions, today]);
  const heatWeeks = useMemo(() => buildHeatmap(rolls, transactions, today, 26), [rolls, transactions, today]);

  const weeklyAverageMinor = useMemo(
    () => (weekly.length > 0 ? Math.round(weekly.reduce((sum, point) => sum + point.totalMinor, 0) / weekly.length) : 0),
    [weekly],
  );

  const heatRows = useMemo<HeatRow[]>(
    () =>
      heatWeeks.map((week) => {
        let totalMinor = 0;
        let savedDays = 0;
        for (const day of week.days) {
          if (day.state === 'completed') {
            totalMinor += day.totalMinor;
            savedDays += 1;
          }
        }
        return {
          weekStart: week.weekStart,
          rangeLabel: `${formatDateShort(week.weekStart)} – ${formatDateShort(addDays(week.weekStart, 6))}`,
          totalMinor,
          savedDays,
        };
      }),
    [heatWeeks],
  );

  const [monthlyView, setMonthlyView] = useState<ChartViewMode>('chart');
  const [dailyView, setDailyView] = useState<ChartViewMode>('chart');
  const [weeklyView, setWeeklyView] = useState<ChartViewMode>('chart');
  const [heatView, setHeatView] = useState<ChartViewMode>('chart');

  const kpis: Kpi[] = [
    {
      icon: PiggyBank,
      label: 'Total saved',
      value: <AnimatedNumber value={stats.totalMinor} format={(value) => formatBDT(Math.round(value))} className="tabular-nums" />,
      hint: `Confirmed savings since ${formatDateMedium(startDate)}.`,
      tone: 'primary',
    },
    {
      icon: Flame,
      label: 'Current streak',
      value: `${stats.currentStreak} ${stats.currentStreak === 1 ? 'day' : 'days'}`,
      hint: stats.currentStreak > 0 ? 'Consecutive saved days, up to today.' : 'Save today to start a new streak.',
      tone: 'warning',
    },
    {
      icon: Trophy,
      label: 'Best streak',
      value: `${stats.bestStreak} ${stats.bestStreak === 1 ? 'day' : 'days'}`,
      hint: 'Your longest run of consecutive saved days.',
      tone: 'primary',
    },
    {
      icon: CircleCheck,
      label: 'Confirmed days',
      value: String(stats.completedDays),
      hint:
        stats.pendingCount > 0
          ? `${stats.pendingCount} pending ${stats.pendingCount === 1 ? 'roll' : 'rolls'} not counted yet.`
          : `Out of ${stats.totalRolls} ${stats.totalRolls === 1 ? 'roll' : 'rolls'} so far.`,
      tone: 'accent',
    },
    {
      icon: Gauge,
      label: 'Avg per saved day',
      value: formatBDT(stats.avgPerSavedDayMinor),
      hint: 'Total saved divided by confirmed days.',
      tone: 'neutral',
    },
    {
      icon: CalendarDays,
      label: 'This month',
      value: formatBDT(stats.thisMonthMinor),
      hint: `${stats.monthCompletedDays} of ${stats.monthElapsedDays} days saved so far this month.`,
      tone: 'primary',
    },
    {
      icon: CalendarClock,
      label: 'This week',
      value: formatBDT(stats.thisWeekMinor),
      hint: 'Confirmed savings from Monday through Sunday.',
      tone: 'accent',
    },
    {
      icon: Sparkles,
      label: 'Highest day',
      value: formatBDT(stats.highestDayMinor),
      hint: 'Your biggest single confirmed saving.',
      tone: 'warning',
    },
    {
      icon: CalendarX,
      label: 'Missed days',
      value: String(stats.missedDays),
      hint: 'Days with no roll at all since you joined.',
      tone: 'danger',
    },
  ];

  return (
    <div className="flex flex-col gap-s-md lg:gap-s-lg">
      <PageHeader
        title="Statistics"
        subtitle="Confirmed savings only. Pending and deleted savings are excluded."
      />

      <div className="grid grid-cols-2 gap-s-xs sm:gap-s-sm lg:grid-cols-3">
        {kpis.map((kpi) => (
          <StatTile
            key={kpi.label}
            icon={kpi.icon}
            label={kpi.label}
            value={kpi.value}
            hint={kpi.hint}
            tone={kpi.tone}
            className="h-full"
            valueClassName="tabular-nums"
          />
        ))}
      </div>

      {/* Monthly bars */}
      <Card className="p-s-md sm:p-s-md">
        <CardTitle
          icon={ChartColumn}
          title="Monthly savings"
          description="Confirmed savings for each of the last 12 months"
          action={<ChartViewToggle value={monthlyView} onChange={setMonthlyView} />}
        />
        <div className="mt-s-md">
          {monthlyView === 'chart' ? (
            <MonthlyBarChart data={monthly} />
          ) : (
            <MiniTable
              caption="Monthly savings for the last 12 months"
              columns={MONTHLY_COLUMNS}
              rows={[...monthly].reverse()}
              rowKey={(row) => row.key}
            />
          )}
        </div>
        <p className="mt-s-xs text-xs text-muted">The current month is highlighted; earlier months are faded.</p>
      </Card>

      <div className="grid gap-s-md xl:grid-cols-2 xl:gap-s-lg">
        {/* Daily area */}
        <Card className="p-s-md sm:p-s-md">
          <CardTitle
            icon={ChartLine}
            title="Daily savings"
            description="Last 30 days · days without a confirmed saving drop to zero"
            tone="accent"
            action={<ChartViewToggle value={dailyView} onChange={setDailyView} />}
          />
          <div className="mt-s-md">
            {dailyView === 'chart' ? (
              <DailyAreaChart data={daily} />
            ) : (
              <MiniTable
                caption="Daily savings for the last 30 days"
                columns={DAILY_COLUMNS}
                rows={[...daily].reverse()}
                rowKey={(row) => row.date}
              />
            )}
          </div>
          <p className="mt-s-xs text-xs text-muted">
            30-day total: <span className="font-semibold text-ink">{formatBDT(daily.reduce((sum, point) => sum + point.totalMinor, 0))}</span>
          </p>
        </Card>

        {/* Weekly comparison */}
        <Card className="p-s-md sm:p-s-md">
          <CardTitle
            icon={Activity}
            title="Weekly comparison"
            description="Monday-to-Sunday totals for the last 8 weeks"
            tone="warning"
            action={<ChartViewToggle value={weeklyView} onChange={setWeeklyView} />}
          />
          <div className="mt-s-md">
            {weeklyView === 'chart' ? (
              <WeeklyBarChart data={weekly} averageMinor={weeklyAverageMinor} />
            ) : (
              <MiniTable
                caption="Weekly totals for the last 8 weeks"
                columns={WEEKLY_COLUMNS}
                rows={[...weekly].reverse()}
                rowKey={(row) => row.weekStart}
              />
            )}
          </div>
          <p className="mt-s-xs text-xs text-muted">
            {weeklyAverageMinor > 0 ? (
              <>
                <span className="me-s-3xs inline-block h-0.5 w-4 translate-y-[-3px] border-t-2 border-dashed border-warning-strong align-middle" aria-hidden />
                8-week average: <span className="font-semibold text-ink">{formatBDT(weeklyAverageMinor)}</span> · this week:{' '}
                <span className="font-semibold text-ink">{formatBDT(stats.thisWeekMinor)}</span>
              </>
            ) : (
              'No confirmed savings in the last 8 weeks yet.'
            )}
          </p>
        </Card>
      </div>

      {/* Heatmap */}
      <Card className="p-s-md sm:p-s-md">
        <CardTitle
          icon={Grid3x3}
          title="Consistency heatmap"
          description="Last 26 weeks · each square is a day; darker means more saved"
          action={<ChartViewToggle value={heatView} onChange={setHeatView} />}
        />
        <div className="mt-s-md">
          {heatView === 'chart' ? (
            <Heatmap weeks={heatWeeks} />
          ) : (
            <MiniTable
              caption="Weekly totals for the last 26 weeks"
              columns={HEAT_COLUMNS}
              rows={[...heatRows].reverse()}
              rowKey={(row) => row.weekStart}
            />
          )}
        </div>
        <p className="mt-s-xs text-xs text-muted">
          Today is <span className="font-medium text-ink-soft">{formatDateFull(today)}</span>. An outline marks today&apos;s
          square; hatched squares were rolled but not confirmed.
        </p>
      </Card>
    </div>
  );
}
