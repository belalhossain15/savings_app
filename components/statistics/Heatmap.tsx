import { formatCompactBDT } from '@/lib/savings/currency';
import { formatDateMedium } from '@/lib/savings/dates';
import type { HeatDay, HeatWeek } from '@/lib/savings/engine';
import { cn } from '@/lib/utils';

const ROW_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'] as const;

function cellClass(day: HeatDay, maxMinor: number): string {
  if (day.state === 'future') return 'bg-surface-2/50';
  if (day.state === 'pending') return 'bg-warning-soft ring-1 ring-inset ring-warning/60';
  if (day.state === 'none') return 'bg-surface-2';
  const ratio = maxMinor > 0 ? day.totalMinor / maxMinor : 0;
  if (ratio <= 0.34) return 'bg-[var(--heat-1)]';
  if (ratio <= 0.67) return 'bg-[var(--heat-2)]';
  return 'bg-[var(--heat-3)]';
}

function dayDescription(day: HeatDay): string {
  if (day.state === 'future') return 'Upcoming';
  if (day.state === 'pending') return 'Rolled, not confirmed';
  if (day.state === 'none') return 'No activity';
  return `Saved ${formatCompactBDT(day.totalMinor)}`;
}

/**
 * GitHub-style consistency heatmap: one column per week (Mon→Sun rows),
 * shaded by how much was confirmed that day.
 */
export function Heatmap({ weeks }: { weeks: HeatWeek[] }) {
  let maxMinor = 0;
  let savedDays = 0;
  for (const week of weeks) {
    for (const day of week.days) {
      if (day.state === 'completed') {
        savedDays += 1;
        if (day.totalMinor > maxMinor) maxMinor = day.totalMinor;
      }
    }
  }

  return (
    <div>
      <div
        className="no-scrollbar overflow-x-auto pb-1"
        role="img"
        aria-label={`Savings heatmap for the last ${weeks.length} weeks: ${savedDays} saved days. Use the table view for exact daily values.`}
      >
        <div className="min-w-max">
          {/* Month labels */}
          <div className="mb-1.5 flex gap-[3px] pl-[30px]">
            {weeks.map((week) => (
              <div key={week.weekStart} className="w-4 whitespace-nowrap text-[10px] font-medium leading-none text-muted">
                {week.monthLabel ?? '\u00A0'}
              </div>
            ))}
          </div>
          <div className="flex gap-[3px]">
            {/* Weekday labels */}
            <div className="mr-0.5 flex w-[26px] flex-col gap-[3px] pr-1">
              {ROW_LABELS.map((label, index) => (
                <span
                  key={index}
                  className="flex h-4 items-center justify-end text-[10px] font-semibold leading-none text-muted"
                >
                  {label}
                </span>
              ))}
            </div>
            {/* Week columns */}
            {weeks.map((week) => (
              <div key={week.weekStart} className="flex flex-col gap-[3px]">
                {week.days.map((day) => (
                  <span
                    key={day.date}
                    title={`${formatDateMedium(day.date)} · ${dayDescription(day)}`}
                    className={cn(
                      'size-4 rounded-[5px]',
                      cellClass(day, maxMinor),
                      day.isToday && 'outline outline-2 outline-offset-1 outline-[var(--ring)]',
                    )}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11.5px] font-medium text-muted">
        <span className="inline-flex items-center gap-1.5">
          Less
          <span className="size-3 rounded-[4px] bg-surface-2" aria-hidden />
          <span className="size-3 rounded-[4px] bg-[var(--heat-1)]" aria-hidden />
          <span className="size-3 rounded-[4px] bg-[var(--heat-2)]" aria-hidden />
          <span className="size-3 rounded-[4px] bg-[var(--heat-3)]" aria-hidden />
          More
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-[4px] bg-warning-soft ring-1 ring-inset ring-warning/60" aria-hidden />
          Rolled, not confirmed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-[4px] bg-surface-2" aria-hidden />
          No roll
        </span>
        <span className="ml-auto hidden sm:inline">
          {savedDays} saved {savedDays === 1 ? 'day' : 'days'} in {weeks.length} weeks
        </span>
      </div>
    </div>
  );
}
