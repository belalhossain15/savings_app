'use client';

import { useId, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  CircleCheck,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  RefreshCw,
  ShieldAlert,
  Target,
  Trash2,
  Upload,
} from '@/components/ui/icons';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { useBusyAction } from '@/hooks/useBusyAction';
import { buildChallengeCsv, buildHistoryCsv } from '@/lib/data/csv';
import { downloadJson, downloadTextFile } from '@/lib/data/download';
import { parseImportText } from '@/lib/data/import-json';
import { haptic } from '@/lib/haptics';
import { formatBDT } from '@/lib/savings/currency';
import { formatDateMedium, todayInTimeZone } from '@/lib/savings/dates';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import type { ExportPayload, ImportSummary } from '@/types/domain';
import { getErrorMessage, readFileAsText } from '@/lib/utils';
import { SettingNote, SettingsSection } from './SettingsSection';

const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

interface ImportPreview {
  fileName: string;
  payload: ExportPayload;
}

/** Export (CSV/JSON), validated import with preview, and resetting all local data. */
export function DataSection() {
  const profile = useSavingsStore((state) => state.profile)!;
  const rolls = useSavingsStore((state) => state.rolls);
  const transactions = useSavingsStore((state) => state.transactions);
  const auditLogs = useSavingsStore((state) => state.auditLogs);
  const challenges = useSavingsStore((state) => state.challenges);
  const challengeSavings = useSavingsStore((state) => state.challengeSavings);
  const challengeAuditLogs = useSavingsStore((state) => state.challengeAuditLogs);
  const exportData = useSavingsStore((state) => state.exportData);
  const importData = useSavingsStore((state) => state.importData);
  const resetAllData = useSavingsStore((state) => state.resetAllData);
  const toast = useUIStore((state) => state.toast);

  const timeZone = profile.timezone;
  const today = todayInTimeZone(timeZone);

  const [csvBusy, setCsvBusy] = useState(false);
  const [challengeCsvBusy, setChallengeCsvBusy] = useState(false);
  const [jsonBusy, setJsonBusy] = useState(false);
  const [fileReading, setFileReading] = useState(false);
  const [importBusy, beginImport, endImport] = useBusyAction();
  const [importErrors, setImportErrors] = useState<string[] | null>(null);
  const [importSubmitError, setImportSubmitError] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [lastImport, setLastImport] = useState<ImportSummary | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, beginClear, endClear] = useBusyAction();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileInputId = useId();

  const confirmedCount = useMemo(
    () => transactions.filter((txn) => txn.deletedAt === null).length,
    [transactions],
  );

  const confirmedChallengeCount = useMemo(
    () => challengeSavings.filter((saving) => saving.deletedAt === null).length,
    [challengeSavings],
  );

  const previewInfo = useMemo(() => {
    if (!importPreview) return null;
    const { payload } = importPreview;
    const sortedDates = payload.rolls.map((roll) => roll.rollDate).sort();
    const activeChallengeSavings = (payload.challengeSavings ?? []).filter((saving) => !saving.deletedAt);
    return {
      rolls: payload.rolls.length,
      savings: payload.transactions.filter((txn) => !txn.deletedAt).length,
      challengeRounds: (payload.challenges ?? []).length,
      challengeSavings: activeChallengeSavings.length,
      challengeTotalMinor: activeChallengeSavings.reduce((sum, saving) => sum + saving.amountMinor, 0),
      firstDate: sortedDates[0] ?? null,
      lastDate: sortedDates[sortedDates.length - 1] ?? null,
      totalMinor: payload.transactions.filter((txn) => !txn.deletedAt).reduce((sum, txn) => sum + txn.amountMinor, 0),
      savedBy: payload.profile?.displayName || 'Unknown',
      sourceTimezone: payload.profile?.timezone || 'unknown',
      exportedAt: payload.exportedAt,
      multiplierMinor: payload.settings?.savingsMultiplierMinor ?? null,
    };
  }, [importPreview]);

  async function handleExportCsv(): Promise<void> {
    if (csvBusy) return;
    setCsvBusy(true);
    try {
      const csv = buildHistoryCsv(rolls, transactions, timeZone);
      downloadTextFile(`rollsave-history-${today}.csv`, csv, 'text/csv');
      toast(`Exported ${rolls.length} ${rolls.length === 1 ? 'row' : 'rows'} to CSV.`, 'success');
    } catch (error) {
      toast(getErrorMessage(error, 'Could not export CSV. Please try again.'), 'error');
    } finally {
      setCsvBusy(false);
    }
  }

  async function handleExportChallengeCsv(): Promise<void> {
    if (challengeCsvBusy) return;
    setChallengeCsvBusy(true);
    try {
      const csv = buildChallengeCsv(challenges, challengeSavings, timeZone);
      downloadTextFile(`rollsave-365-challenge-${today}.csv`, csv, 'text/csv');
      toast(
        `Exported ${confirmedChallengeCount} 365 Challenge ${confirmedChallengeCount === 1 ? 'saving' : 'savings'} to CSV.`,
        'success',
      );
    } catch (error) {
      toast(getErrorMessage(error, 'Could not export the 365 Challenge CSV. Please try again.'), 'error');
    } finally {
      setChallengeCsvBusy(false);
    }
  }

  async function handleExportJson(): Promise<void> {
    if (jsonBusy) return;
    setJsonBusy(true);
    try {
      const payload = await exportData();
      downloadJson(`rollsave-backup-${today}.json`, payload);
      toast('JSON backup downloaded.', 'success');
    } catch (error) {
      toast(getErrorMessage(error, 'Could not export your backup. Please try again.'), 'error');
    } finally {
      setJsonBusy(false);
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = ''; // allow choosing the same file again later
    if (!file) return;
    setImportErrors(null);
    setImportSubmitError(null);
    setLastImport(null);
    if (file.size > MAX_BACKUP_BYTES) {
      setImportErrors(['That file is larger than 5 MB. RollSave backups are usually much smaller.']);
      return;
    }
    setFileReading(true);
    try {
      const text = await readFileAsText(file);
      const result = parseImportText(text, today);
      if (!result.ok) {
        setImportErrors(result.errors);
        return;
      }
      setImportPreview({ fileName: file.name, payload: result.payload });
    } catch (error) {
      setImportErrors([getErrorMessage(error, 'Could not read that file.')]);
    } finally {
      setFileReading(false);
    }
  }

  async function handleImportConfirm(): Promise<void> {
    if (!importPreview) return;
    if (!beginImport()) return;
    setImportSubmitError(null);
    setImportErrors(null);
    try {
      const summary = await importData(importPreview.payload);
      setImportPreview(null);
      setImportSubmitError(null);
      setLastImport(summary);
      haptic('success');
      toast(
        `Import complete: ${summary.rollsImported} ${summary.rollsImported === 1 ? 'roll' : 'rolls'}, ${summary.transactionsImported} ${summary.transactionsImported === 1 ? 'saving' : 'savings'} and ${summary.challengeSavingsImported} 365 Challenge ${summary.challengeSavingsImported === 1 ? 'saving' : 'savings'} added.`,
        'success',
      );
    } catch (error) {
      // Keep the preview open so the user can retry with the same file.
      haptic('error');
      setImportSubmitError(
        getErrorMessage(error, 'Import failed. Your data was not changed. Check the file and try again.'),
      );
    } finally {
      endImport();
    }
  }

  async function handleClearLocal(): Promise<void> {
    if (!beginClear()) return;
    try {
      await resetAllData();
      setLastImport(null);
      setImportErrors(null);
      setImportSubmitError(null);
      haptic('select');
      toast('All local data cleared.', 'success');
      setClearOpen(false);
    } catch (error) {
      haptic('error');
      toast(getErrorMessage(error, 'Could not clear local data. Please try again.'), 'error');
    } finally {
      endClear();
    }
  }

  return (
    <SettingsSection
      id="data"
      icon={Database}
      title="Your data"
      description="Export a backup or CSV. Imports are validated before anything changes."
    >
      <SettingNote>
        Stored on this device right now: <span className="font-medium text-ink-soft">{rolls.length}</span>{' '}
        {rolls.length === 1 ? 'roll' : 'rolls'}, <span className="font-medium text-ink-soft">{confirmedCount}</span>{' '}
        confirmed {confirmedCount === 1 ? 'saving' : 'savings'},{' '}
        <span className="font-medium text-ink-soft">{confirmedChallengeCount}</span> 365 Challenge{' '}
        {confirmedChallengeCount === 1 ? 'saving' : 'savings'} and{' '}
        <span className="font-medium text-ink-soft">{auditLogs.length + challengeAuditLogs.length}</span> audit{' '}
        {auditLogs.length + challengeAuditLogs.length === 1 ? 'entry' : 'entries'}.
      </SettingNote>

      {/* Export */}
      <div className="grid grid-cols-1 gap-s-xs sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-s-xs rounded-tile bg-surface-2 p-s-sm">
          <div className="flex items-center gap-s-xs">
            <span className="grid size-9 place-items-center rounded-full bg-surface-3 text-ink-soft">
              <Icon icon={FileSpreadsheet} size="md" />
            </span>
            <p className="break-words text-body font-semibold text-ink">Export dice CSV</p>
          </div>
          <p className="flex-1 text-label leading-relaxed text-muted">
            One row per rolled day: dice, target, saved amount and timestamps. Plain BDT numbers for Excel or Google
            Sheets.
          </p>
          <Button variant="secondary" onClick={() => void handleExportCsv()} loading={csvBusy} disabled={rolls.length === 0}>
            {csvBusy ? null : <Icon icon={Download} size="sm" />}
            {csvBusy ? 'Exporting…' : 'Download CSV'}
          </Button>
        </div>

        <div className="flex min-w-0 flex-col gap-s-xs rounded-tile bg-surface-2 p-s-sm">
          <div className="flex items-center gap-s-xs">
            <span className="grid size-9 place-items-center rounded-full bg-surface-3 text-ink-soft">
              <Icon icon={Target} size="md" />
            </span>
            <p className="break-words text-body font-semibold text-ink">Export 365 Challenge CSV</p>
          </div>
          <p className="flex-1 text-label leading-relaxed text-muted">
            One row per saved amount: number, amount, date and late marker. Grouped by round with start date and status.
          </p>
          <Button
            variant="secondary"
            onClick={() => void handleExportChallengeCsv()}
            loading={challengeCsvBusy}
            disabled={confirmedChallengeCount === 0}
          >
            {challengeCsvBusy ? null : <Icon icon={Download} size="sm" />}
            {challengeCsvBusy ? 'Exporting…' : 'Download CSV'}
          </Button>
        </div>

        <div className="flex min-w-0 flex-col gap-s-xs rounded-tile bg-surface-2 p-s-sm sm:col-span-2 lg:col-span-1">
          <div className="flex items-center gap-s-xs">
            <span className="grid size-9 place-items-center rounded-full bg-surface-3 text-ink-soft">
              <Icon icon={FileJson} size="md" />
            </span>
            <p className="break-words text-body font-semibold text-ink">Export JSON backup</p>
          </div>
          <p className="flex-1 text-label leading-relaxed text-muted">
            Complete backup: profile, settings, every roll, saving and 365 Challenge round, plus deleted records for the
            audit trail. Use it to restore or move devices.
          </p>
          <Button variant="secondary" onClick={() => void handleExportJson()} loading={jsonBusy}>
            {jsonBusy ? null : <Icon icon={Download} size="sm" />}
            {jsonBusy ? 'Preparing backup…' : 'Download JSON'}
          </Button>
        </div>
      </div>

      {/* Import */}
      <div className="border-t border-border pt-s-md">
        <div className="flex flex-col gap-s-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="break-words text-body font-semibold text-ink">Import JSON backup</p>
            <p className="mt-s-3xs text-label leading-relaxed text-muted">
              Validated before merging. Existing records are never overwritten, so it’s safe to restore an old backup
              or move devices.
            </p>
          </div>
          <input
            ref={fileInputRef}
            id={fileInputId}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={(event) => void handleFileChange(event)}
          />
          <Button
            variant="secondary"
            onClick={() => fileInputRef.current?.click()}
            loading={fileReading}
            disabled={fileReading}
            className="shrink-0"
          >
            {fileReading ? null : <Icon icon={Upload} size="sm" />}
            {fileReading ? 'Reading file…' : 'Choose backup file'}
          </Button>
        </div>

        {importErrors ? (
          <Alert tone="danger" title="That backup could not be imported" className="mt-s-sm">
            <ul className="list-disc space-y-s-3xs ps-s-sm">
              {importErrors.map((message, index) => (
                <li key={index}>{message}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setImportErrors(null)}
              className="mt-s-2xs inline-flex min-h-11 items-center rounded-control px-s-2xs text-caption font-medium text-danger-strong underline underline-offset-2"
            >
              Dismiss
            </button>
          </Alert>
        ) : null}

        {lastImport ? (
          <Alert tone="success" title="Import finished" className="mt-s-sm">
            <p>
              Added {lastImport.rollsImported} {lastImport.rollsImported === 1 ? 'roll' : 'rolls'},{' '}
              {lastImport.transactionsImported} {lastImport.transactionsImported === 1 ? 'saving' : 'savings'},{' '}
              {lastImport.challengeRoundsImported} 365 Challenge{' '}
              {lastImport.challengeRoundsImported === 1 ? 'round' : 'rounds'} and{' '}
              {lastImport.challengeSavingsImported} 365 Challenge{' '}
              {lastImport.challengeSavingsImported === 1 ? 'saving' : 'savings'}. Skipped {lastImport.rollsSkipped}{' '}
              {lastImport.rollsSkipped === 1 ? 'roll' : 'rolls'}, {lastImport.transactionsSkipped}{' '}
              {lastImport.transactionsSkipped === 1 ? 'saving' : 'savings'}, {lastImport.challengeRoundsSkipped} challenge{' '}
              {lastImport.challengeRoundsSkipped === 1 ? 'round' : 'rounds'} and {lastImport.challengeSavingsSkipped}{' '}
              challenge {lastImport.challengeSavingsSkipped === 1 ? 'saving' : 'savings'} that already existed or could not
              be applied.
            </p>
          </Alert>
        ) : null}
      </div>

      {/* Reset local data */}
      <div className="flex flex-col gap-s-xs border-t border-border pt-s-md sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-s-xs">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-danger-soft text-danger-strong">
            <Icon icon={ShieldAlert} size="lg" />
          </span>
          <div className="min-w-0">
            <p className="break-words text-body font-semibold text-ink">Clear all local data</p>
            <p className="mt-s-3xs text-label leading-relaxed text-muted">
              Deletes every roll, saving, 365 Challenge record, setting and audit entry on this device, then starts
              fresh. Download a backup first if you want to keep anything.
            </p>
          </div>
        </div>
        <Button variant="danger" onClick={() => setClearOpen(true)} className="shrink-0">
          <Icon icon={Trash2} size="sm" />
          Clear all data
        </Button>
      </div>

      {/* Import preview */}
      <Modal
        open={Boolean(importPreview)}
        onClose={() => {
          if (importBusy) return;
          setImportPreview(null);
          setImportSubmitError(null);
        }}
        title="Import this backup?"
        description={importPreview ? importPreview.fileName : undefined}
        dismissible={!importBusy}
        icon={
          <span className="grid size-10 place-items-center rounded-full bg-surface-2 text-ink">
            <Icon icon={Upload} size="lg" />
          </span>
        }
      >
        {previewInfo ? (
          <div className="flex flex-col gap-s-sm">
            <dl className="grid grid-cols-2 gap-s-xs">
              <div className="rounded-tile bg-surface-2 p-s-sm">
                <dt className="text-caption text-muted">Rolls in file</dt>
                <dd className="mt-s-3xs text-heading-sm font-semibold text-ink numeric">{previewInfo.rolls}</dd>
              </div>
              <div className="rounded-tile bg-surface-2 p-s-sm">
                <dt className="text-caption text-muted">Dice savings in file</dt>
                <dd className="mt-s-3xs text-heading-sm font-semibold text-ink numeric">{previewInfo.savings}</dd>
              </div>
              <div className="rounded-tile bg-surface-2 p-s-sm">
                <dt className="text-caption text-muted">365 Challenge savings in file</dt>
                <dd className="mt-s-3xs text-heading-sm font-semibold text-ink numeric">{previewInfo.challengeSavings}</dd>
                <dd className="mt-s-3xs text-caption leading-snug text-muted">
                  {previewInfo.challengeRounds} {previewInfo.challengeRounds === 1 ? 'round' : 'rounds'} ·{' '}
                  {formatBDT(previewInfo.challengeTotalMinor)}
                </dd>
              </div>
              <div className="rounded-tile bg-surface-2 p-s-sm">
                <dt className="text-caption text-muted">Dice roll date range</dt>
                <dd className="mt-s-3xs text-body font-medium text-ink">
                  {previewInfo.firstDate && previewInfo.lastDate
                    ? previewInfo.firstDate === previewInfo.lastDate
                      ? formatDateMedium(previewInfo.firstDate)
                      : `${formatDateMedium(previewInfo.firstDate)} – ${formatDateMedium(previewInfo.lastDate)}`
                    : 'No rolls in this file'}
                </dd>
                <dd className="mt-s-3xs text-label text-muted">
                  Saved value in file: {formatBDT(previewInfo.totalMinor)} · made by {previewInfo.savedBy} (
                  {previewInfo.sourceTimezone})
                </dd>
              </div>
            </dl>

            <Alert tone="info" title="How merging works">
              <ul className="list-disc space-y-s-3xs ps-s-sm text-label">
                <li>Rolls are added only for dates you don’t already have; existing rolls are never replaced.</li>
                <li>A dice saving is added only for a roll from the file with no confirmed saving yet.</li>
                <li>
                  365 Challenge rounds and savings follow the same skip-existing rule: one active round, and one active
                  saving per amount and per day.
                </li>
                <li>Imported savings are marked “Imported” in the audit trail and count toward totals.</li>
                <li>Your current settings and multiplier are not changed.</li>
              </ul>
            </Alert>

            {importSubmitError ? (
              <Alert tone="danger" title="Import didn’t finish">
                <p>{importSubmitError}</p>
              </Alert>
            ) : null}

            <div className="flex flex-col-reverse gap-s-2xs sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                onClick={() => {
                  setImportPreview(null);
                  setImportSubmitError(null);
                }}
                disabled={importBusy}
              >
                Cancel
              </Button>
              <Button loading={importBusy} onClick={() => void handleImportConfirm()}>
                {importBusy ? null : <Icon icon={importSubmitError ? RefreshCw : CircleCheck} size="sm" />}
                {importBusy ? 'Importing…' : importSubmitError ? 'Try import again' : 'Import backup'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Clear confirmation */}
      <Modal
        open={clearOpen}
        onClose={() => {
          if (!clearing) setClearOpen(false);
        }}
        title="Clear all local data?"
        description="This removes every roll, saving, 365 Challenge record and setting on this device, then starts fresh."
        dismissible={!clearing}
        size="sm"
        icon={
          <span className="grid size-10 place-items-center rounded-full bg-danger-soft text-danger-strong">
            <Icon icon={Trash2} size="lg" />
          </span>
        }
      >
        <div className="flex flex-col gap-s-sm">
          <Alert tone="danger" title="This cannot be undone">
            <p>
              All rolls, confirmed savings, 365 Challenge records, audit entries and settings on this device are
              permanently deleted. Display name, multiplier, timezone and theme return to defaults. To keep them, cancel
              and download a JSON backup first.
            </p>
          </Alert>
          <div className="flex flex-col-reverse gap-s-2xs sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setClearOpen(false)} disabled={clearing}>
              Cancel
            </Button>
            <Button variant="danger" loading={clearing} onClick={() => void handleClearLocal()}>
              {clearing ? 'Clearing…' : 'Clear everything'}
            </Button>
          </div>
        </div>
      </Modal>
    </SettingsSection>
  );
}
