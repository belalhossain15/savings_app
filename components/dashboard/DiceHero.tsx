'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, Check, CircleCheck, Dices, TriangleAlert } from 'lucide-react';
import { Dice3D, type DicePhase } from '@/components/dice/Dice3D';
import { Button } from '@/components/ui/Button';
import { fireConfetti } from '@/lib/confetti';
import { formatBDT } from '@/lib/savings/currency';
import type { TodayView } from '@/lib/savings/engine';
import { playConfirmSound, playLandSound, playRollSound } from '@/lib/sound/synth';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import { getErrorMessage, sleep } from '@/lib/utils';

/** How long the "shaking" windup runs before the throw starts. */
const WINDUP_MS = 600;

/**
 * The heart of the dashboard: the 3D die and today's flow
 * idle → windup → tumbling → pending (confirm) → completed.
 */
export function DiceHero({
  view,
  multiplierMinor,
}: {
  view: TodayView;
  multiplierMinor: number;
}) {
  const rollToday = useSavingsStore((state) => state.rollToday);
  const confirmSaving = useSavingsStore((state) => state.confirmSaving);
  const soundEnabled = useUIStore((state) => state.soundEnabled);
  const toast = useUIStore((state) => state.toast);

  const [phase, setPhase] = useState<DicePhase>(() => (view.roll ? 'done' : 'idle'));
  const [confirming, setConfirming] = useState(false);
  const [wobble, setWobble] = useState(0);

  const rolling = phase === 'windup' || phase === 'tumbling';

  // The phase is initialised from the saved roll on mount and advanced only by
  // the handlers below. DashboardView re-mounts this component when the
  // calendar day changes, so a fresh day always starts from "idle".

  const handleSettled = useCallback(() => {
    setPhase('done');
    if (useUIStore.getState().soundEnabled) playLandSound();
  }, []);

  async function handleRoll(): Promise<void> {
    if (rolling) return;
    if (view.roll) {
      // Already rolled today: never reroll. Just a playful wobble + a reminder.
      setWobble((n) => n + 1);
      toast(`Today’s roll is locked in at ${view.roll.diceResult}. One roll per day — see you tomorrow!`, 'info');
      return;
    }
    setPhase('windup');
    if (soundEnabled) playRollSound();
    try {
      await Promise.all([sleep(WINDUP_MS), rollToday()]);
      // The windup takes at least as long as the network call, so the result
      // is known and committed before the throw animation starts.
      setPhase('tumbling');
    } catch (error) {
      setPhase('idle');
      toast(getErrorMessage(error, 'Could not roll the dice. Please try again.'), 'error');
    }
  }

  async function handleConfirm(): Promise<void> {
    if (!view.roll || confirming || view.txn) return;
    setConfirming(true);
    try {
      const txn = await confirmSaving(view.roll.id);
      setPhase('done');
      fireConfetti();
      if (useUIStore.getState().soundEnabled) playConfirmSound();
      toast(`Saved ${formatBDT(txn.amountMinor)} for today. Streak secured!`, 'success');
    } catch (error) {
      toast(getErrorMessage(error, 'Could not confirm your saving. Please try again.'), 'error');
    } finally {
      setConfirming(false);
    }
  }

  const pending = phase === 'done' && view.state === 'pending' && view.roll;
  const completed = phase === 'done' && view.state === 'completed' && view.roll && view.txn;
  const atRisk = view.yesterdayMissed && view.state !== 'completed' && !rolling;

  let heading = 'Roll the dice.';
  let body = `One roll a day. Your roll × ${formatBDT(multiplierMinor)} becomes today’s savings target.`;
  if (phase === 'windup') {
    heading = 'Shaking things up…';
    body = 'A little luck, a little discipline.';
  } else if (phase === 'tumbling') {
    heading = 'Round and round it goes…';
    body = 'Where it lands sets today’s target.';
  } else if (pending && view.roll) {
    heading = `You rolled a ${view.roll.diceResult}.`;
    body = `Set aside ${formatBDT(view.roll.targetAmountMinor)} and confirm below.`;
  } else if (completed && view.roll && view.txn) {
    heading = 'Saved for today!';
    body = `You rolled a ${view.roll.diceResult} and saved ${formatBDT(view.txn.amountMinor)}.`;
  }

  const diceCaption = rolling
    ? 'Rolling…'
    : view.roll
      ? phase === 'done'
        ? `${view.roll.diceResult} × ${formatBDT(view.roll.multiplierMinor)} = ${formatBDT(view.roll.targetAmountMinor)}`
        : 'Settling…'
      : 'Tap the die to roll';

  return (
    <section aria-labelledby="dice-hero-heading" className="dice-hero px-5 pb-6 pt-5 sm:p-8 lg:p-10">
      <div className="flex flex-col items-center gap-4 lg:grid lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-10">
        {/* The die */}
        <div className="order-1 flex flex-col items-center justify-center lg:order-2">
          <motion.button
            type="button"
            onClick={() => void handleRoll()}
            disabled={rolling}
            whileTap={rolling ? undefined : { scale: 0.95 }}
            aria-label={
              rolling
                ? 'Dice are rolling'
                : view.roll
                  ? `Dice showing ${view.roll.diceResult}. Today’s roll is locked in.`
                  : 'Roll today’s dice'
            }
            className="cursor-pointer rounded-[36px] outline-none focus-visible:ring-4 focus-visible:ring-primary/45 disabled:cursor-wait"
          >
            <Dice3D
              value={view.roll?.diceResult ?? null}
              phase={phase}
              onSettled={handleSettled}
              wobbleSignal={wobble}
              label={undefined}
            />
          </motion.button>
          <p className="mt-0.5 text-[13px] font-bold text-white/60">{diceCaption}</p>
        </div>

        {/* Copy + actions */}
        <div className="order-2 flex w-full flex-col items-center text-center lg:order-1 lg:items-start lg:text-start">
          <h2
            id="dice-hero-heading"
            className="max-w-md break-words text-balance text-[28px] font-extrabold leading-[1.08] tracking-[-0.03em] text-white sm:text-[38px]"
          >
            {heading}
          </h2>
          <p className="mt-2.5 max-w-sm break-words text-sm leading-relaxed text-white/65 sm:text-[15px]">{body}</p>

          {atRisk ? (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-2 text-start text-[13px] font-bold text-[#ffd9a6]">
              <TriangleAlert className="size-4 shrink-0" aria-hidden />
              You missed yesterday — save today to start a fresh streak.
            </p>
          ) : null}

          <div className="mt-5 flex w-full flex-col items-center gap-2 lg:w-auto lg:items-start">
            {rolling ? (
              <Button size="lg" loading className="w-full sm:w-auto">
                Rolling…
              </Button>
            ) : pending && view.roll ? (
              <>
                <Button
                  size="lg"
                  className="w-full sm:w-auto"
                  onClick={() => void handleConfirm()}
                  loading={confirming}
                >
                  {confirming ? null : <Check className="size-5" strokeWidth={3} aria-hidden />}
                  {confirming ? 'Saving…' : 'I’ve Saved It'}
                </Button>
                <span className="text-xs leading-relaxed text-white/55">
                  Confirm only after you’ve set the money aside.
                </span>
              </>
            ) : completed ? (
              <>
                <Link href="/history" className="w-full sm:w-auto">
                  <Button
                    variant="ghost"
                    size="lg"
                    className="w-full bg-white/10 font-bold text-white hover:bg-white/15 hover:text-white sm:w-auto"
                  >
                    <CircleCheck className="size-[18px]" aria-hidden />
                    View in history
                    <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
                  </Button>
                </Link>
                <span className="text-xs leading-relaxed text-white/55">A fresh roll unlocks tomorrow.</span>
              </>
            ) : (
              <>
                <Button size="lg" className="w-full sm:w-auto" onClick={() => void handleRoll()}>
                  <Dices className="size-5" aria-hidden />
                  Roll the dice
                </Button>
                <span className="text-xs leading-relaxed text-white/55">One roll per day · no rerolls</span>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
