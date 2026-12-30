'use client';

import { motion } from 'framer-motion';
import { Flame } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { formatDateFull } from '@/lib/savings/dates';
import { greetingForMinutes, minutesInTimeZone } from '@/hooks/useToday';

export function GreetingHeader({
  name,
  today,
  timeZone,
  currentStreak,
}: {
  name: string;
  today: string;
  timeZone: string;
  currentStreak: number;
}) {
  const firstName = name.trim().split(/\s+/)[0] || 'Saver';
  const greeting = greetingForMinutes(minutesInTimeZone(timeZone));

  return (
    <header className="flex flex-col gap-s-2xs">
      <div className="flex items-center justify-between gap-s-xs">
        <p className="min-w-0 break-words text-[13px] font-bold leading-snug text-muted">{formatDateFull(today)}</p>
        <motion.span
          key={currentStreak}
          initial={{ opacity: 0, scale: 0.86 }}
          animate={{ opacity: 1, scale: 1 }}
          whileTap={{ scale: 0.94, rotate: -2 }}
          transition={{ type: 'spring', stiffness: 380, damping: 20 }}
          className="inline-flex shrink-0 items-center gap-s-2xs rounded-full bg-ink-card px-s-sm py-s-2xs text-xs font-extrabold text-primary"
          title="Consecutive days with a confirmed saving"
        >
          <Icon icon={Flame} size="xs" active={currentStreak > 0} filled={currentStreak > 0} />
          {currentStreak > 0 ? `${currentStreak}-day streak` : 'Start a streak'}
        </motion.span>
      </div>
      <h1 className="break-words text-balance text-[30px] font-extrabold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[38px]">
        {greeting}, {firstName}
      </h1>
    </header>
  );
}
