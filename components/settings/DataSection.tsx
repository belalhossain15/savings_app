'use client';

import { useId, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  CircleCheck,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  ShieldAlert,
  Target,
  Trash2,
  Upload,
} from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { buildChallengeCsv, buildHistoryCsv } from '@/lib/data/csv';
import { downloadJson, downloadTextFile } from '@/lib/data/download';
import { parseImportText } from '@/lib/data/import-json';
import { formatBDT } from '@/lib/savings/currency';
import { formatDateMedium, todayInTimeZone } from '@/lib/savings/dates';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import type { ExportPayload, ImportSummary } from '@/types/domain';
import { getErrorMessage, readFileAsText } from '@/lib/utils';
import { SettingsSection } from './SettingsSection';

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
  const [importBusy, setImportBusy] = useState(false);
  const [importErrors, setImportErrors] = useState<string[] | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [lastImport, setLastImport] = useState<ImportSummary | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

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
    if (!importPreview || importBusy) return;
    setImportBusy(true);
    setImportErrors(null);
    try {
      const summary = await importData(importPreview.payload);
      setImportPreview(null);
      setLastImport(summary);
      toast(
        `Import complete: ${summary.rollsImported} ${summary.rollsImported === 1 ? 'roll' : 'rolls'}, ${summary.transactionsImported} ${summary.transactionsImported === 1 ? 'saving' : 'savings'} and ${summary.challengeSavingsImported} 365 Challenge ${summary.challengeSavingsImported === 1 ? 'saving' : 'savings'} added.`,
        'success',
      );
    } catch (error) {
      setImportPreview(null);
      setImportErrors([getErrorMessage(error, 'Import failed. Your data was not changed.')]);
    } finally {
      setImportBusy(false);
    }
  }

  async function handleClearLocal(): Promise<void> {
    if (clearing) return;
    setClearing(true);
    try {
      await resetAllData();
      setLastImport(null);
      setImportErrors(null);
      toast('All local data cleared. RollSave is fresh again.', 'success');
      setClearOpen(false);
    } catch (error) {
      toast(getErrorMessage(error, 'Could not clear local data. Please try again.'), 'error');
    } finally {
      setClearing(false);
    }
  }

  return (
    <SettingsSection
      id="data"
      icon={Database}
      title="Your data"
      description="Take your savings with you. Everything is stored on this device; imports are validated before anything changes."
    >
      <p className="rounded-2xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-muted">
        Stored on this device right now: <span className="font-medium text-ink-soft">{rolls.length}</span>{' '}
        {rolls.length === 1 ? 'roll' : 'rolls'}, <span className="font-medium text-ink-soft">{confirmedCount}</span>{' '}
        confirmed {confirmedCount === 1 ? 'saving' : 'savings'},{' '}
        <span className="font-medium text-ink-soft">{confirmedChallengeCount}</span> 365 Challenge{' '}
        {confirmedChallengeCount === 1 ? 'saving' : 'savings'} and{' '}
        <span className="font-medium text-ink-soft">{auditLogs.length + challengeAuditLogs.length}</span> audit{' '}
        {auditLogs.length + challengeAuditLogs.length === 1 ? 'entry' : 'entries'}.
      </p>

      {/* Export */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-3 rounded-2xl bg-surface-2 p-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-full bg-surface-3 text-ink-soft">
              <FileSpreadsheet className="size-[18px]" aria-hidden />
            </span>
            <p className="text-sm font-medium text-ink">Export dice CSV</p>
          </div>
          <p className="flex-1 text-[13px] leading-relaxed text-muted">
            One row per rolled day with dice, target, saved amount and timestamps. Amounts are plain BDT numbers, ready
            for Excel or Google Sheets.
          </p>
          <Button variant="secondary" onClick={() => void handleExportCsv()} loading={csvBusy} disabled={rolls.length === 0}>
            {csvBusy ? null : <Download className="size-4" aria-hidden />}
            Download CSV
          </Button>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl bg-surface-2 p-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-full bg-surface-3 text-ink-soft">
              <Target className="size-[18px]" aria-hidden />
            </span>
            <p className="text-sm font-medium text-ink">Export 365 Challenge CSV</p>
          </div>
          <p className="flex-1 text-[13px] leading-relaxed text-muted">
            One row per struck-off amount with its number, saved amount, saving day and late marker. Challenge rounds are
            grouped and include their start date and status.
          </p>
          <Button
            variant="secondary"
            onClick={() => void handleExportChallengeCsv()}
            loading={challengeCsvBusy}
            disabled={confirmedChallengeCount === 0}
          >
            {challengeCsvBusy ? null : <Download className="size-4" aria-hidden />}
            Download CSV
          </Button>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl bg-surface-2 p-4 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-full bg-surface-3 text-ink-soft">
              <FileJson className="size-[18px]" aria-hidden />
            </span>
            <p className="text-sm font-medium text-ink">Export JSON backup</p>
          </div>
          <p className="flex-1 text-[13px] leading-relaxed text-muted">
            A complete, versioned backup: profile, settings, every dice roll and saving, every 365 Challenge round and
            saving (including deleted ones for the audit trail). Use it to restore or move devices later.
          </p>
          <Button variant="secondary" onClick={() => void handleExportJson()} loading={jsonBusy}>
            {jsonBusy ? null : <Download className="size-4" aria-hidden />}
            Download JSON
          </Button>
        </div>
      </div>

      {/* Import */}
      <div className="rounded-2xl bg-surface-2 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">Import JSON backup</p>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">
              Validated against the RollSave backup format before anything is merged. Existing records are never
              overwritten, which makes it safe to restore an old backup or move your savings to a new device.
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
            className="shrink-0"
          >
            {fileReading ? null : <Upload className="size-4" aria-hidden />}
            Choose backup file
          </Button>
        </div>

        {importErrors ? (
          <Alert tone="danger" title="That backup could not be imported" className="mt-4">
            <ul className="list-disc space-y-1 ps-4">
              {importErrors.map((message, index) => (
                <li key={index}>{message}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setImportErrors(null)}
              className="mt-2 rounded-lg text-xs font-medium text-danger-strong underline underline-offset-2"
            >
              Dismiss
            </button>
          </Alert>
        ) : null}

        {lastImport ? (
          <Alert tone="success" title="Import finished" className="mt-4">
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
      <div className="flex flex-col gap-3 rounded-2xl bg-surface-2 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-danger-soft text-danger-strong">
            <ShieldAlert className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">Clear all local data</p>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">
              Deletes every roll, saving, 365 Challenge round, setting, preference and audit entry stored on this device,
              then starts fresh with an empty profile. Download a backup first if you want to keep anything.
            </p>
          </div>
        </div>
        <Button variant="danger" onClick={() => setClearOpen(true)} className="shrink-0">
          <Trash2 className="size-4" aria-hidden />
          Clear all data
        </Button>
      </div>

      {/* Import preview */}
      <Modal
        open={Boolean(importPreview)}
        onClose={() => {
          if (!importBusy) setImportPreview(null);
        }}
        title="Import this backup?"
        description={importPreview ? importPreview.fileName : undefined}
        dismissible={!importBusy}
        icon={
          <span className="grid size-10 place-items-center rounded-full bg-surface-2 text-ink">
            <Upload className="size-5" aria-hidden />
          </span>
        }
      >
        {previewInfo ? (
          <div className="flex flex-col gap-4">
            <dl className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-surface-2 p-3.5">
                <dt className="text-xs text-muted">Rolls in file</dt>
                <dd className="mt-1 text-xl font-semibold text-ink">{previewInfo.rolls}</dd>
              </div>
              <div className="rounded-2xl bg-surface-2 p-3.5">
                <dt className="text-xs text-muted">Dice savings in file</dt>
                <dd className="mt-1 text-xl font-semibold text-ink">{previewInfo.savings}</dd>
              </div>
              <div className="rounded-2xl bg-surface-2 p-3.5">
                <dt className="text-xs text-muted">365 Challenge savings in file</dt>
                <dd className="mt-1 text-xl font-semibold text-ink">{previewInfo.challengeSavings}</dd>
                <dd className="mt-1 text-[12px] leading-snug text-muted">
                  {previewInfo.challengeRounds} {previewInfo.challengeRounds === 1 ? 'round' : 'rounds'} ·{' '}
                  {formatBDT(previewInfo.challengeTotalMinor)}
                </dd>
              </div>
              <div className="rounded-2xl bg-surface-2 p-3.5">
                <dt className="text-xs text-muted">Dice roll date range</dt>
                <dd className="mt-1 text-sm font-medium text-ink">
                  {previewInfo.firstDate && previewInfo.lastDate
                    ? previewInfo.firstDate === previewInfo.lastDate
                      ? formatDateMedium(previewInfo.firstDate)
                      : `${formatDateMedium(previewInfo.firstDate)} – ${formatDateMedium(previewInfo.lastDate)}`
                    : 'No rolls in this file'}
                </dd>
                <dd className="mt-1 text-[13px] text-muted">
                  Saved value in file: {formatBDT(previewInfo.totalMinor)} · made by {previewInfo.savedBy} (
                  {previewInfo.sourceTimezone})
                </dd>
              </div>
            </dl>

            <Alert tone="info" title="How merging works">
              <ul className="list-disc space-y-1 ps-4 text-[13px]">
                <li>A roll is only added if you don’t already have one for that date — existing rolls are never replaced.</li>
                <li>A dice saving is only added for a roll from the file that has no confirmed saving yet.</li>
                <li>
                  365 Challenge rounds and savings use the same skip-existing rule: at most one active round, and one
                  active saving per amount and per day.
                </li>
                <li>Imported savings are marked “Imported” in the audit trail and count toward your totals.</li>
                <li>Your current settings and multiplier are not changed by an import.</li>
              </ul>
            </Alert>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setImportPreview(null)} disabled={importBusy}>
                Cancel
              </Button>
              <Button loading={importBusy} onClick={() => void handleImportConfirm()}>
                {importBusy ? null : <CircleCheck className="size-4" aria-hidden />}
                Import backup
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
        description="Every roll, saving, 365 Challenge record and setting stored on this device will be removed, and RollSave will start fresh."
        dismissible={!clearing}
        size="sm"
        icon={
          <span className="grid size-10 place-items-center rounded-full bg-danger-soft text-danger-strong">
            <Trash2 className="size-5" aria-hidden />
          </span>
        }
      >
        <div className="flex flex-col gap-4">
          <Alert tone="danger" title="This cannot be undone">
            <p>
              All rolls, confirmed savings, 365 Challenge rounds, savings and audit entries, plus settings and
              preferences on this device will be permanently deleted. Your display name, multiplier, timezone and theme
              return to their defaults. If you might want them later, cancel and download a JSON backup first.
            </p>
          </Alert>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setClearOpen(false)} disabled={clearing}>
              Cancel
            </Button>
            <Button variant="danger" loading={clearing} onClick={() => void handleClearLocal()}>
              Clear everything
            </Button>
          </div>
        </div>
      </Modal>
    </SettingsSection>
  );
}
