'use client';

import { motion } from 'framer-motion';
import { Flame } from 'lucide-react';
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
    <header className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-muted">{formatDateFull(today)}</p>
        <h1 className="mt-1 truncate text-2xl font-extrabold leading-tight tracking-tight text-ink sm:text-[28px]">
          {greeting}, {firstName}
        </h1>
      </div>
      <motion.span
        key={currentStreak}
        initial={{ opacity: 0, scale: 0.86 }}
        animate={{ opacity: 1, scale: 1 }}
        whileTap={{ scale: 0.94, rotate: -2 }}
        transition={{ type: 'spring', stiffness: 380, damping: 20 }}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-warning-soft px-3.5 py-2 text-xs font-bold text-warning-strong"
        title="Consecutive days with a confirmed saving"
      >
        <Flame className="size-3.5" aria-hidden />
        {currentStreak > 0 ? `${currentStreak}-day streak` : 'Start a streak'}
      </motion.span>
    </header>
  );
}
