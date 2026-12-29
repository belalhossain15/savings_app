'use client';

import { useMemo, useState } from 'react';
import { Target } from 'lucide-react';
import { Card, CardTitle } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { useToday } from '@/hooks/useToday';
import {
  CHALLENGE_365_NUMBERS,
  currentChallengeRound,
  getChallengeProgress,
  isChallengeRoundEditable,
  sortChallengeEntries,
  sortChallengeRounds,
} from '@/lib/challenge/engine';
import { formatDateMedium } from '@/lib/savings/dates';
import { useSavingsStore } from '@/stores/useSavingsStore';
import type { ChallengeSaving } from '@/types/domain';
import { ChallengeAuditDialog } from './ChallengeAuditDialog';
import { ChallengeDeleteModal } from './ChallengeDeleteModal';
import { ChallengeDetailDialog } from './ChallengeDetailDialog';
import { ChallengeEditModal } from './ChallengeEditModal';
import { ChallengeEntryModal } from './ChallengeEntryModal';
import { ChallengeGrid } from './ChallengeGrid';
import { ChallengeHistoryCard } from './ChallengeHistoryCard';
import { ChallengeMissedDays } from './ChallengeMissedDays';
import { ChallengeSummary } from './ChallengeSummary';
import type { ChallengeSavingTarget } from './types';

const HOW_IT_WORKS = [
  'Pick any unsaved amount from ৳1 to ৳365. There is no fixed order — just whatever fits your day.',
  'Set the money aside and confirm “I’ve Saved It”. That strikes the number off and starts your challenge on the first saving.',
  'One amount per calendar day. Missed days can be filled later and are marked late; future days can never be filled.',
  'Finish all 365 amounts to reach ৳66,795. Start a new round whenever you like after that — old rounds stay in your history.',
] as const;

/**
 * 365-Day Challenge page. Completely separate from the dice game: its own
 * rounds, savings, totals, streak, history and audit trail.
 */
export function ChallengeView() {
  const profile = useSavingsStore((state) => state.profile)!;
  const challenges = useSavingsStore((state) => state.challenges);
  const challengeSavings = useSavingsStore((state) => state.challengeSavings);
  const today = useToday(profile.timezone);

  const [selectedRoundId, setSelectedRoundId] = useState<string | null>(null);
  const [entryRequest, setEntryRequest] = useState<{ number: number | null; date: string | null } | null>(null);
  const [detailSavingId, setDetailSavingId] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<ChallengeSavingTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChallengeSavingTarget | null>(null);
  const [auditSavingId, setAuditSavingId] = useState<string | null>(null);

  const currentRound = useMemo(() => currentChallengeRound(challenges), [challenges]);

  const round = useMemo(() => {
    if (selectedRoundId) {
      const selected = challenges.find((item) => item.id === selectedRoundId);
      if (selected) return selected;
    }
    return currentRound;
  }, [challenges, currentRound, selectedRoundId]);

  const progress = useMemo(
    () => (round ? getChallengeProgress(round, challengeSavings, today) : null),
    [round, challengeSavings, today],
  );
  const currentProgress = useMemo(
    () => (currentRound ? getChallengeProgress(currentRound, challengeSavings, today) : null),
    [currentRound, challengeSavings, today],
  );

  const isCurrentRound = Boolean(round && currentRound && round.id === currentRound.id);
  const editable = Boolean(round && isChallengeRoundEditable(challenges, round.id));
  const activeCurrent = currentRound && currentRound.status === 'active' ? currentRound : null;
  const canAddNumber =
    !round || (isCurrentRound && activeCurrent !== null && Boolean(currentProgress?.canAdd));

  const savedByNumber = useMemo(() => {
    const map = new Map<number, ChallengeSaving>();
    if (!round) return map;
    for (const saving of challengeSavings) {
      if (saving.challengeId === round.id && saving.deletedAt === null) {
        map.set(saving.number, saving);
      }
    }
    return map;
  }, [round, challengeSavings]);

  const entries = useMemo(
    () => (round ? sortChallengeEntries(challengeSavings, round.id) : []),
    [round, challengeSavings],
  );

  const roundOptions = useMemo(
    () =>
      sortChallengeRounds(challenges).map((item) => ({
        value: item.id,
        label: `${formatDateMedium(item.startDate)} · ${
          item.status === 'active' ? 'Active' : item.status === 'completed' ? 'Completed' : 'Archived'
        }${item.id === currentRound?.id ? ' (current)' : ''}`,
      })),
    [challenges, currentRound],
  );

  /* Entry confirmation modal: additions always belong to the active round;
     with no active round (first ever saving or after completing one) the
     confirmation starts a brand-new round for today. */
  const entryActiveRound = activeCurrent;
  const entryAvailableNumbers = useMemo(() => {
    if (!entryActiveRound || !currentProgress) return [...CHALLENGE_365_NUMBERS];
    return CHALLENGE_365_NUMBERS.filter((number) => !currentProgress.savedNumbers.has(number));
  }, [entryActiveRound, currentProgress]);
  const entryAvailableDates = useMemo(
    () => (entryActiveRound && currentProgress ? currentProgress.availableDates : [today]),
    [entryActiveRound, currentProgress, today],
  );
  const entryActiveCount = entryActiveRound && currentProgress ? currentProgress.activeCount : 0;

  function openEntryForToday(): void {
    setEntryRequest({ number: null, date: today });
  }

  function openEntryForCatchUp(): void {
    setEntryRequest({ number: null, date: currentProgress?.missedDates[0] ?? null });
  }

  function openStartNew(): void {
    setSelectedRoundId(null);
    setEntryRequest({ number: null, date: today });
  }

  function openEditFor(saving: ChallengeSaving): void {
    const savingRound = challenges.find((item) => item.id === saving.challengeId);
    if (!savingRound) return;
    setDetailSavingId(null);
    setEditTarget({ saving, round: savingRound });
  }

  function openDeleteFor(saving: ChallengeSaving): void {
    const savingRound = challenges.find((item) => item.id === saving.challengeId);
    if (!savingRound) return;
    setDetailSavingId(null);
    setDeleteTarget({ saving, round: savingRound });
  }

  function handleDetailEdit(savingId: string): void {
    const saving = challengeSavings.find((item) => item.id === savingId && item.deletedAt === null);
    if (saving) openEditFor(saving);
  }

  function handleDetailDelete(savingId: string): void {
    const saving = challengeSavings.find((item) => item.id === savingId && item.deletedAt === null);
    if (saving) openDeleteFor(saving);
  }

  const detailSaving = useMemo(
    () =>
      detailSavingId
        ? challengeSavings.find((item) => item.id === detailSavingId && item.deletedAt === null) ?? null
        : null,
    [challengeSavings, detailSavingId],
  );
  const detailEditable = detailSaving
    ? isChallengeRoundEditable(challenges, detailSaving.challengeId)
    : false;

  let gridHint: string;
  if (!round) {
    gridHint = 'Tap any number to start the challenge with that amount for today.';
  } else if (round.status === 'completed' || progress?.isComplete) {
    gridHint = editable
      ? 'All 365 amounts are struck off. Tap a struck-off number to see its details, audit trail or correct it.'
      : 'All 365 amounts are struck off. Tap a struck-off number to see its details and audit trail.';
  } else if (canAddNumber) {
    gridHint =
      'Tap an unsaved number to save it for today or a missed day. Tap a struck-off number to see its details or correct it.';
  } else if (isCurrentRound && progress?.todayEntry && progress.missedDates.length === 0) {
    gridHint =
      'Today’s saving is logged and no missed days are waiting. Come back tomorrow, or tap a struck-off number for details.';
  } else {
    gridHint = 'This past round is read-only. Tap a struck-off number to see its details and audit trail.';
  }

  return (
    <div className="flex flex-col gap-5 lg:gap-6">
      <PageHeader
        title="365-Day Challenge"
        subtitle={`Save ৳1–৳365 in any order, one amount per calendar day. All 365 amounts add up to ৳66,795 — tracked separately from your dice game, with its own totals, streak, history and audit trail.`}
      />

      {challenges.length > 1 && round ? (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">Challenge rounds</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
              You have {challenges.length} rounds. Older rounds stay available here as read-only history.
            </p>
          </div>
          <Select
            aria-label="Choose a challenge round to view"
            value={round.id}
            onChange={(event) => {
              const value = event.target.value;
              setSelectedRoundId(currentRound && value === currentRound.id ? null : value);
            }}
            options={roundOptions}
            wrapperClassName="w-full sm:w-[320px]"
          />
        </Card>
      ) : null}

      <ChallengeSummary
        round={round}
        progress={progress}
        currentRound={currentRound}
        timeZone={profile.timezone}
        today={today}
        onAddToday={openEntryForToday}
        onCatchUp={openEntryForCatchUp}
        onStartNew={openStartNew}
        onBackToCurrent={() => setSelectedRoundId(null)}
      />

      {round && progress && progress.missedDates.length > 0 ? (
        <ChallengeMissedDays
          missedDates={progress.missedDates}
          remainingCount={progress.totalCount - progress.activeCount}
          onPickDate={(date) => setEntryRequest({ number: null, date })}
        />
      ) : null}

      <ChallengeGrid
        round={round}
        savedByNumber={savedByNumber}
        canAddNumber={canAddNumber}
        hint={gridHint}
        onAddNumber={(number) => setEntryRequest({ number, date: null })}
        onOpenSaving={(savingId) => setDetailSavingId(savingId)}
      />

      {round ? (
        <ChallengeHistoryCard
          round={round}
          entries={entries}
          editable={editable}
          onEdit={openEditFor}
          onDelete={openDeleteFor}
          onAudit={(savingId) => setAuditSavingId(savingId)}
        />
      ) : (
        <Card className="p-4 sm:p-5">
          <CardTitle
            icon={Target}
            tone="warning"
            title="How the 365-Day Challenge works"
            description="Four small rules keep the challenge simple and honest."
          />
          <ol className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {HOW_IT_WORKS.map((text, index) => (
              <li key={index} className="flex items-start gap-3 rounded-2xl bg-surface-2 p-3.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-tile-lime text-[13px] font-extrabold text-on-tile">
                  {index + 1}
                </span>
                <p className="text-[13px] leading-relaxed text-ink-soft">{text}</p>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <ChallengeEntryModal
        open={entryRequest !== null}
        onClose={() => setEntryRequest(null)}
        onSaved={() => setSelectedRoundId(null)}
        today={today}
        activeRound={entryActiveRound}
        availableNumbers={entryAvailableNumbers}
        availableDates={entryAvailableDates}
        activeCount={entryActiveCount}
        initialNumber={entryRequest?.number ?? null}
        initialDate={entryRequest?.date ?? null}
        timeZone={profile.timezone}
      />

      <ChallengeDetailDialog
        savingId={detailSaving ? detailSaving.id : null}
        editable={detailEditable}
        onClose={() => setDetailSavingId(null)}
        onEdit={handleDetailEdit}
        onDelete={handleDetailDelete}
      />

      <ChallengeAuditDialog savingId={auditSavingId} onClose={() => setAuditSavingId(null)} />

      <ChallengeEditModal
        open={Boolean(editTarget)}
        target={editTarget}
        today={today}
        onClose={() => setEditTarget(null)}
      />

      <ChallengeDeleteModal
        open={Boolean(deleteTarget)}
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
