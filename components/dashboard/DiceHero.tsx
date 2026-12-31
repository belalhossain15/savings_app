'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, CircleCheck, Dices, TriangleAlert } from '@/components/ui/icons';
import { Dice3D, type DicePhase } from '@/components/dice/Dice3D';
import { Button } from '@/components/ui/Button';
import { buttonClassName } from '@/components/ui/button-styles';
import { Icon } from '@/components/ui/Icon';
import { useBusyAction } from '@/hooks/useBusyAction';
import { fireConfetti } from '@/lib/confetti';
import { haptic } from '@/lib/haptics';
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
  const [rollBusy, beginRoll, endRoll] = useBusyAction();
  const [confirming, beginConfirm, endConfirm] = useBusyAction();
  const [wobble, setWobble] = useState(0);

  const rolling = phase === 'windup' || phase === 'tumbling' || rollBusy;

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
      haptic('select');
      toast(`Today’s roll is locked in at ${view.roll.diceResult}. One roll per day — see you tomorrow!`, 'info');
      return;
    }
    if (!beginRoll()) return;
    setPhase('windup');
    if (soundEnabled) playRollSound();
    try {
      await Promise.all([sleep(WINDUP_MS), rollToday()]);
      // The windup takes at least as long as the persistence call, so the result
      // is known and committed before the throw animation starts.
      setPhase('tumbling');
    } catch (error) {
      setPhase('idle');
      haptic('error');
      toast(getErrorMessage(error, 'Could not roll the dice. Please try again.'), 'error');
    } finally {
      endRoll();
    }
  }

  async function handleConfirm(): Promise<void> {
    if (!view.roll || view.txn) return;
    if (!beginConfirm()) return;
    try {
      const txn = await confirmSaving(view.roll.id);
      setPhase('done');
      haptic('success');
      fireConfetti();
      if (useUIStore.getState().soundEnabled) playConfirmSound();
      toast(`Saved ${formatBDT(txn.amountMinor)} for today. Streak secured!`, 'success');
    } catch (error) {
      haptic('error');
      toast(getErrorMessage(error, 'Could not confirm your saving. Please try again.'), 'error');
    } finally {
      endConfirm();
    }
  }

  const pending = phase === 'done' && view.state === 'pending' && view.roll;
  const completed = phase === 'done' && view.state === 'completed' && view.roll && view.txn;
  const atRisk = view.yesterdayMissed && view.state !== 'completed' && !rolling;

  let heading = 'Roll the dice.';
  let body = `One roll a day. Your roll × ${formatBDT(multiplierMinor)} becomes today’s savings target.`;
  if (phase === 'windup') {
    heading = 'Shaking the dice…';
    body = 'One roll for today.';
  } else if (phase === 'tumbling') {
    heading = 'Rolling the dice…';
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
    <section aria-labelledby="dice-hero-heading" className="dice-hero px-s-md pb-s-md pt-s-md sm:p-s-lg lg:p-s-xl">
      <div className="flex flex-col items-center gap-s-sm lg:grid lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-s-xl">
        {/* The die */}
        <div className="order-1 flex flex-col items-center justify-center lg:order-2">
          <motion.button
            type="button"
            onClick={() => void handleRoll()}
            disabled={rolling}
            aria-busy={rolling || undefined}
            whileTap={rolling ? undefined : { scale: 0.95 }}
            aria-label={
              rolling
                ? 'Dice are rolling'
                : view.roll
                  ? `Dice showing ${view.roll.diceResult}. Today’s roll is locked in.`
                  : 'Roll today’s dice'
            }
            className="cursor-pointer rounded-hero disabled:cursor-wait"
          >
            <Dice3D
              value={view.roll?.diceResult ?? null}
              phase={phase}
              onSettled={handleSettled}
              wobbleSignal={wobble}
              label={undefined}
            />
          </motion.button>
          <p className="mt-s-3xs text-label font-bold text-on-ink-card-muted">{diceCaption}</p>
        </div>

        {/* Copy + actions */}
        <div className="order-2 flex w-full flex-col items-center text-center lg:order-1 lg:items-start lg:text-start">
          <h2
            id="dice-hero-heading"
            className="max-w-md break-words text-balance text-heading font-extrabold tracking-[-0.03em] text-on-ink-card sm:text-display-sm"
          >
            {heading}
          </h2>
          <p className="mt-s-xs max-w-sm break-words text-body leading-relaxed text-on-ink-card-muted sm:text-input">{body}</p>

          {atRisk ? (
            <p className="mt-s-sm inline-flex items-center gap-s-2xs rounded-full bg-ink-card-fill px-s-sm py-s-2xs text-start text-label font-bold text-on-ink-card-warning">
              <Icon icon={TriangleAlert} size="sm" />
              You missed yesterday — save today to start a fresh streak.
            </p>
          ) : null}

          <div className="mt-s-md flex w-full flex-col items-center gap-s-2xs lg:w-auto lg:items-start">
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
                  {confirming ? null : <Icon icon={CircleCheck} size="sm" />}
                  {confirming ? 'Saving…' : 'I’ve Saved It'}
                </Button>
                <span className="text-caption leading-relaxed text-on-ink-card-muted">
                  Confirm only after you’ve set the money aside.
                </span>
              </>
            ) : completed ? (
              <>
                <Link
                  href="/history"
                  className={buttonClassName({ variant: 'on-dark', size: 'lg', className: 'w-full sm:w-auto' })}
                >
                  <Icon icon={CircleCheck} size="sm" />
                  View in history
                  <Icon icon={ArrowRight} size="sm" className="rtl:rotate-180" />
                </Link>
                <span className="text-caption leading-relaxed text-on-ink-card-muted">A fresh roll unlocks tomorrow.</span>
              </>
            ) : (
              <>
                <Button size="lg" className="w-full sm:w-auto" onClick={() => void handleRoll()}>
                  <Icon icon={Dices} size="sm" />
                  Roll the dice
                </Button>
                <span className="text-caption leading-relaxed text-on-ink-card-muted">One roll per day · no rerolls</span>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
