'use client';

import { useId, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  CircleCheck,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { buildHistoryCsv } from '@/lib/data/csv';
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
  const exportData = useSavingsStore((state) => state.exportData);
  const importData = useSavingsStore((state) => state.importData);
  const resetAllData = useSavingsStore((state) => state.resetAllData);
  const toast = useUIStore((state) => state.toast);

  const timeZone = profile.timezone;
  const today = todayInTimeZone(timeZone);

  const [csvBusy, setCsvBusy] = useState(false);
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

  const previewInfo = useMemo(() => {
    if (!importPreview) return null;
    const { payload } = importPreview;
    const sortedDates = payload.rolls.map((roll) => roll.rollDate).sort();
    return {
      rolls: payload.rolls.length,
      savings: payload.transactions.filter((txn) => !txn.deletedAt).length,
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
        `Import complete: ${summary.rollsImported} ${summary.rollsImported === 1 ? 'roll' : 'rolls'} and ${summary.transactionsImported} ${summary.transactionsImported === 1 ? 'saving' : 'savings'} added.`,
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
      description="Take your savings with you. Everything is stored in this browser; imports are validated before anything changes."
    >
      <p className="rounded-2xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-muted">
        Stored in this browser right now: <span className="font-medium text-ink-soft">{rolls.length}</span>{' '}
        {rolls.length === 1 ? 'roll' : 'rolls'}, <span className="font-medium text-ink-soft">{confirmedCount}</span>{' '}
        confirmed {confirmedCount === 1 ? 'saving' : 'savings'} and{' '}
        <span className="font-medium text-ink-soft">{auditLogs.length}</span> audit{' '}
        {auditLogs.length === 1 ? 'entry' : 'entries'}.
      </p>

      {/* Export */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-2xl bg-surface-2 p-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-full bg-surface-3 text-ink-soft">
              <FileSpreadsheet className="size-[18px]" aria-hidden />
            </span>
            <p className="text-sm font-medium text-ink">Export CSV</p>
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
              <FileJson className="size-[18px]" aria-hidden />
            </span>
            <p className="text-sm font-medium text-ink">Export JSON backup</p>
          </div>
          <p className="flex-1 text-[13px] leading-relaxed text-muted">
            A complete, versioned backup: profile, settings, every roll and saving (including deleted ones for the audit
            trail). Use it to restore or move devices later.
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
            <ul className="list-disc space-y-1 pl-4">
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
              Added {lastImport.rollsImported} {lastImport.rollsImported === 1 ? 'roll' : 'rolls'} and{' '}
              {lastImport.transactionsImported} {lastImport.transactionsImported === 1 ? 'saving' : 'savings'}. Skipped{' '}
              {lastImport.rollsSkipped} {lastImport.rollsSkipped === 1 ? 'roll' : 'rolls'} and{' '}
              {lastImport.transactionsSkipped} {lastImport.transactionsSkipped === 1 ? 'saving' : 'savings'} that already
              existed or could not be applied.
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
              Deletes every roll, saving, setting, preference and audit entry stored in this browser, then starts fresh
              with an empty profile. Download a backup first if you want to keep anything.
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
                <dt className="text-xs text-muted">Savings in file</dt>
                <dd className="mt-1 text-xl font-semibold text-ink">{previewInfo.savings}</dd>
              </div>
              <div className="col-span-2 rounded-2xl bg-surface-2 p-3.5">
                <dt className="text-xs text-muted">Date range</dt>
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
              <ul className="list-disc space-y-1 pl-4 text-[13px]">
                <li>A roll is only added if you don’t already have one for that date — existing rolls are never replaced.</li>
                <li>A saving is only added for a roll from the file that has no confirmed saving yet.</li>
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
        description="Every roll, saving and setting stored in this browser will be removed, and RollSave will start fresh."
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
              All rolls, confirmed savings, audit entries, settings and preferences on this device will be permanently
              deleted. Your display name, multiplier, timezone and theme return to their defaults. If you might want
              them later, cancel and download a JSON backup first.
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
