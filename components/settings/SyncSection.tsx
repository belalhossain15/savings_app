'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from 'react';
import {
  Check,
  CircleCheck,
  Copy,
  KeyRound,
  Laptop,
  Link2,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wifi,
} from '@/components/ui/icons';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Field, Input } from '@/components/ui/Input';
import { useBusyAction } from '@/hooks/useBusyAction';
import { haptic } from '@/lib/haptics';
import { formatDateTime } from '@/lib/savings/dates';
import { describeSyncSummary, syncWithLaptop } from '@/lib/sync/service';
import { loadSyncMeta, subscribeSyncUpdated } from '@/lib/sync/meta';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import type { DesktopSyncInfo, SyncMeta } from '@/types/sync';
import { getErrorMessage, preferredScrollBehavior } from '@/lib/utils';
import { SettingNote, SettingsSection } from './SettingsSection';

const noopSubscribe = () => () => undefined;

/** Optional two-way sync between the RollSave laptop app and the phone app over local Wi-Fi. */
export function SyncSection() {
  const timezone = useSavingsStore((state) => state.profile?.timezone ?? 'Asia/Dhaka');
  // null while server-rendering / hydrating, then true in the desktop app.
  const isDesktop = useSyncExternalStore<boolean | null>(
    noopSubscribe,
    () => Boolean(window.RollSaveDesktop?.isDesktop),
    () => null,
  );
  const mode = isDesktop === null ? 'checking' : isDesktop ? 'laptop' : 'phone';

  return (
    <SettingsSection
      id="sync"
      icon={Link2}
      title="Sync laptop & phone"
      tone="accent"
      description="Merge phone and laptop savings over your own Wi-Fi. No account or cloud."
    >
      {mode === 'checking' ? (
        <p className="border-s-2 border-border-strong ps-s-sm text-label text-muted" role="status">
          Checking sync options…
        </p>
      ) : mode === 'laptop' ? (
        <LaptopSync timezone={timezone} />
      ) : (
        <PhoneSync timezone={timezone} />
      )}
    </SettingsSection>
  );
}

/* ── Shared bits ─────────────────────────────────────────────────────────── */

function LastSyncNote({ meta, timezone }: { meta: SyncMeta; timezone: string }) {
  if (!meta.lastSyncedAt) return null;
  const partner = meta.lastPartnerName?.trim() || 'your other device';
  return (
    <SettingNote>
      <span className="font-medium text-ink-soft">Last synced</span> with {partner} ·{' '}
      {formatDateTime(meta.lastSyncedAt, timezone)}
      {meta.lastSummary ? (
        <>
          <br />
          {describeSyncSummary(meta.lastSummary)}
        </>
      ) : null}
    </SettingNote>
  );
}

/* ── Laptop (Windows desktop app) ────────────────────────────────────────── */

function LaptopSync({ timezone }: { timezone: string }) {
  const toast = useUIStore((state) => state.toast);
  const [info, setInfo] = useState<DesktopSyncInfo | null>(null);
  const [infoError, setInfoError] = useState<string | null>(null);
  const [meta, setMeta] = useState<SyncMeta>(() => loadSyncMeta());
  const [rotating, beginRotate, endRotate] = useBusyAction();
  const [copied, setCopied] = useState<string | null>(null);
  const [copying, setCopying] = useState<string | null>(null);
  const copyingRef = useRef<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [infoLoading, setInfoLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = () => {
      const bridge = window.RollSaveDesktop;
      if (!bridge) {
        setInfoLoading(false);
        return;
      }
      setInfoLoading(true);
      bridge.getSyncInfo().then(
        (next) => {
          if (!active) return;
          setInfo(next);
          setInfoError(null);
          setInfoLoading(false);
        },
        (error) => {
          if (!active) return;
          setInfoError(getErrorMessage(error, 'Could not read the sync address.'));
          setInfoLoading(false);
        },
      );
    };
    load();
    const unsubscribe = subscribeSyncUpdated(() => {
      setMeta(loadSyncMeta());
      load();
    });
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener('focus', onFocus);
    };
  }, [reloadKey]);

  function retryInfo(): void {
    setInfoError(null);
    setReloadKey((value) => value + 1);
  }

  async function copyAddress(value: string): Promise<void> {
    if (copyingRef.current) return;
    copyingRef.current = value;
    setCopying(value);
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      haptic('select');
      window.setTimeout(() => setCopied((current) => (current === value ? null : current)), 1800);
    } catch {
      haptic('error');
      toast('Could not copy automatically. Select the address and copy it.', 'error');
    } finally {
      copyingRef.current = null;
      setCopying(null);
    }
  }

  async function handleRotate(): Promise<void> {
    const bridge = window.RollSaveDesktop;
    if (!bridge) return;
    if (!beginRotate()) return;
    try {
      const next = await bridge.rotateSyncCode();
      setInfo(next);
      haptic('success');
      toast('New pairing code created. The old code no longer works.', 'success');
    } catch (error) {
      haptic('error');
      toast(getErrorMessage(error, 'Could not create a new code. Please try again.'), 'error');
    } finally {
      endRotate();
    }
  }

  if (infoError) {
    return (
      <Alert
        tone="danger"
        title="Could not read the sync settings"
        action={
          <Button variant="secondary" size="sm" loading={infoLoading} onClick={retryInfo}>
            Try again
          </Button>
        }
      >
        {infoError}
      </Alert>
    );
  }

  if (!info) {
    return (
      <p className="border-s-2 border-border-strong ps-s-sm text-label text-muted" role="status">
        Starting sync…
      </p>
    );
  }

  if (!info.running) {
    return (
      <Alert
        tone="danger"
        title="Sync could not start"
        action={
          <Button variant="secondary" size="sm" loading={infoLoading} onClick={retryInfo}>
            Check again
          </Button>
        }
      >
        {info.error ??
          'RollSave could not open a sync address on this laptop. Close RollSave completely and open it again, then come back here.'}
      </Alert>
    );
  }

  return (
    <>
      <SettingNote tone="accent" className="flex items-start gap-s-xs">
        <Icon icon={Wifi} size="md" className="mt-0.5 text-accent-strong" />
        <p className="text-label leading-relaxed text-ink-soft">
          <span className="font-bold text-ink">Sync is ready.</span> Keep RollSave open here. On your phone, go to
          Settings → Sync laptop &amp; phone and enter the address and pairing code below. Both devices must use the
          same Wi-Fi.
        </p>
      </SettingNote>

      {/* Addresses */}
      <div className="border-t border-border pt-s-md">
        <div className="flex items-center gap-s-xs">
          <span className="grid size-9 place-items-center rounded-full bg-surface-3 text-ink-soft">
            <Icon icon={Laptop} size="md" />
          </span>
          <p className="break-words text-body font-semibold text-ink">This laptop’s address</p>
        </div>
        {info.addresses.length === 0 ? (
          <Alert tone="warning" title="No Wi-Fi network found" className="mt-s-xs">
            Connect this laptop to the same Wi-Fi as your phone, then reopen RollSave (or come back to this screen).
          </Alert>
        ) : (
          <ul className="mt-s-xs divide-y divide-border border-y border-border">
            {info.addresses.map((address) => (
              <li
                key={address}
                className="flex items-center justify-between gap-s-xs py-s-xs"
              >
                <code className="min-w-0 break-all text-body font-semibold leading-snug tracking-tight text-ink">
                  {address.replace(/^https?:\/\//i, '')}
                </code>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={copying === address}
                  disabled={Boolean(copying)}
                  onClick={() => void copyAddress(address)}
                  aria-label={`Copy address ${address}`}
                >
                  {copying === address || copied === address ? null : <Icon icon={Copy} size="sm" />}
                  {copying === address ? null : copied === address ? (
                    <>
                      <Icon icon={Check} size="sm" />
                      Copied
                    </>
                  ) : (
                    'Copy'
                  )}
                </Button>
              </li>
            ))}
          </ul>
        )}
        {info.addresses.length > 1 ? (
          <p className="mt-s-2xs text-caption leading-relaxed text-muted">
            If there are several, use the one for your Wi-Fi network (usually starting with 192.168. or 10.).
          </p>
        ) : null}
      </div>

      {/* Pairing code */}
      <div className="border-t border-border pt-s-md">
        <div className="flex flex-col gap-s-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-s-xs">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-3 text-ink-soft">
              <Icon icon={KeyRound} size="md" />
            </span>
            <div className="min-w-0">
              <p className="break-words text-body font-semibold text-ink">Pairing code</p>
              <p className="mt-s-3xs text-label leading-relaxed text-muted">
                Enter this 6-digit code on your phone. Devices without it can’t sync.
              </p>
              <p
                className="mt-s-xs select-all text-display-sm font-extrabold leading-none tracking-[0.32em] text-ink numeric"
                aria-label={`Pairing code ${info.code.split('').join(' ')}`}
              >
                {info.code}
              </p>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleRotate()}
            loading={rotating}
            disabled={rotating}
            className="shrink-0 self-start sm:self-center"
          >
            {rotating ? null : <Icon icon={RefreshCw} size="sm" />}
            {rotating ? 'Creating code…' : 'New code'}
          </Button>
        </div>
      </div>

      {/* Steps */}
      <div className="border-t border-border pt-s-md">
        <p className="break-words text-body font-semibold text-ink">How to sync</p>
        <ol className="mt-s-2xs flex list-decimal flex-col gap-s-2xs ps-s-md text-label leading-relaxed text-muted">
          <li>Connect the phone and this laptop to the same Wi-Fi network.</li>
          <li>
            On the phone, open <span className="font-medium text-ink-soft">Settings → Sync laptop &amp; phone</span>.
          </li>
          <li>Enter the address and pairing code shown above, then tap “Sync now”.</li>
          <li>If Windows asks to allow RollSave on the network, tick “Private networks” and click “Allow access”.</li>
        </ol>
        <p className="mt-s-xs flex items-start gap-s-2xs text-caption leading-relaxed text-muted">
          <Icon icon={ShieldCheck} size="sm" className="mt-0.5" />
          Both devices merge rolls, savings and shared settings. Theme and sound stay device-specific.
        </p>
      </div>

      <LastSyncNote meta={meta} timezone={timezone} />
    </>
  );
}

/* ── Phone / browser side ────────────────────────────────────────────────── */

function PhoneSync({ timezone }: { timezone: string }) {
  const toast = useUIStore((state) => state.toast);
  const urlId = useId();
  const codeId = useId();
  const [busy, beginSync, endSync] = useBusyAction();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; partnerName: string } | null>(null);
  const [meta, setMeta] = useState<SyncMeta>(() => loadSyncMeta());
  const [url, setUrl] = useState(() => meta.laptop?.url ?? '');
  const [code, setCode] = useState(() => meta.laptop?.code ?? '');

  useEffect(
    () =>
      subscribeSyncUpdated(() => {
        const next = loadSyncMeta();
        setMeta(next);
      }),
    [],
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!beginSync()) return;
    setError(null);
    setResult(null);
    try {
      const outcome = await syncWithLaptop({ url, code });
      const message = describeSyncSummary(outcome.summary);
      setResult({ message, partnerName: outcome.partnerName });
      setMeta(loadSyncMeta());
      haptic('success');
      toast(message, 'success');
    } catch (err) {
      haptic('error');
      setError(
        getErrorMessage(err, 'Sync failed. Make sure both apps are open and on the same Wi-Fi, then try again.'),
      );
    } finally {
      endSync();
    }
  }

  function jumpToBackups(): void {
    document.getElementById('data')?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'start' });
  }

  return (
    <>
      <SettingNote>
        <span className="font-medium text-ink-soft">On your laptop:</span> open{' '}
        <span className="font-medium text-ink-soft">Settings → Sync laptop &amp; phone</span> to get its address and
        6-digit pairing code. Keep RollSave open and connect both devices to the same Wi-Fi.
      </SettingNote>

      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="flex flex-col gap-s-sm"
        noValidate
        aria-busy={busy || undefined}
      >
        <Field
          label="Laptop address"
          htmlFor={urlId}
          hint="e.g. 192.168.0.5:47810 — http:// is added automatically."
        >
          <Input
            id={urlId}
            name="laptop-url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="192.168.0.5:47810"
            inputMode="url"
            enterKeyHint="next"
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                document.getElementById(codeId)?.focus();
              }
            }}
            leadingIcon={<Icon icon={Laptop} size="md" />}
            disabled={busy}
            trailing={
              <span className="grid size-8 place-items-center text-muted" aria-hidden>
                <Icon icon={Wifi} size="sm" />
              </span>
            }
          />
        </Field>

        <Field
          label="Pairing code"
          htmlFor={codeId}
          hint="The 6-digit code shown on your laptop."
        >
          <Input
            id={codeId}
            name="pairing-code"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="••••••"
            inputMode="numeric"
            enterKeyHint="go"
            pattern="[0-9]*"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            maxLength={6}
            leadingIcon={<Icon icon={KeyRound} size="md" />}
            disabled={busy}
            className="tracking-[0.3em] placeholder:tracking-[0.3em]"
          />
        </Field>

        <div className="flex flex-col gap-s-2xs sm:flex-row sm:items-center">
          <Button id="sync-form-submit" type="submit" loading={busy} disabled={busy} className="sm:w-auto">
            {busy ? null : <Icon icon={RefreshCw} size="sm" />}
            {busy ? 'Syncing…' : 'Sync now'}
          </Button>
          <p className="text-caption leading-relaxed text-muted">
            Nothing leaves your Wi-Fi network.
          </p>
        </div>
      </form>

      {error ? (
        <Alert tone="danger" title="Couldn’t sync" className="mt-0">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => document.getElementById('sync-form-submit')?.focus()}
            className="mt-s-2xs inline-flex min-h-11 items-center rounded-control px-s-2xs text-caption font-medium text-danger-strong underline underline-offset-2"
          >
            Back to sync form
          </button>
        </Alert>
      ) : null}

      {result ? (
        <Alert tone="success" title={`Synced with ${result.partnerName}`} className="mt-0">
          <p className="flex items-start gap-s-2xs">
            <Icon icon={CircleCheck} size="sm" className="mt-0.5" />
            {result.message}
          </p>
        </Alert>
      ) : null}

      <LastSyncNote meta={meta} timezone={timezone} />

      <div className="flex flex-col gap-s-xs border-t border-border pt-s-md sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-s-xs">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-3 text-ink-soft">
            <Icon icon={Smartphone} size="md" />
          </span>
          <div className="min-w-0">
            <p className="break-words text-body font-semibold text-ink">No Wi-Fi handy?</p>
            <p className="mt-s-3xs text-label leading-relaxed text-muted">
              Move data with a JSON backup: download it from “Your data” on one device and import it on the other.
            </p>
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={jumpToBackups} className="shrink-0 self-start sm:self-center">
          Go to backups
        </Button>
      </div>
    </>
  );
}
