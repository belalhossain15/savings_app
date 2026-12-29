'use client';

import {
  useEffect,
  useId,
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
} from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { formatDateTime } from '@/lib/savings/dates';
import { describeSyncSummary, syncWithLaptop } from '@/lib/sync/service';
import { loadSyncMeta, subscribeSyncUpdated } from '@/lib/sync/meta';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import type { DesktopSyncInfo, SyncMeta } from '@/types/sync';
import { getErrorMessage } from '@/lib/utils';
import { SettingsSection } from './SettingsSection';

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
      description="Keep your phone and laptop savings together over your own Wi-Fi. No account, no cloud and nothing sent to the internet."
    >
      {mode === 'checking' ? (
        <p className="rounded-2xl bg-surface-2 px-4 py-3 text-[13px] text-muted" role="status">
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
    <p className="rounded-2xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-muted">
      <span className="font-medium text-ink-soft">Last synced</span> with {partner} ·{' '}
      {formatDateTime(meta.lastSyncedAt, timezone)}
      {meta.lastSummary ? (
        <>
          <br />
          {describeSyncSummary(meta.lastSummary)}
        </>
      ) : null}
    </p>
  );
}

/* ── Laptop (Windows desktop app) ────────────────────────────────────────── */

function LaptopSync({ timezone }: { timezone: string }) {
  const toast = useUIStore((state) => state.toast);
  const [info, setInfo] = useState<DesktopSyncInfo | null>(null);
  const [infoError, setInfoError] = useState<string | null>(null);
  const [meta, setMeta] = useState<SyncMeta>(() => loadSyncMeta());
  const [rotating, setRotating] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      const bridge = window.RollSaveDesktop;
      if (!bridge) return;
      bridge.getSyncInfo().then(
        (next) => {
          if (!active) return;
          setInfo(next);
          setInfoError(null);
        },
        (error) => {
          if (!active) return;
          setInfoError(getErrorMessage(error, 'Could not read the sync address.'));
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
  }, []);

  async function copyAddress(value: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      window.setTimeout(() => setCopied((current) => (current === value ? null : current)), 1800);
    } catch {
      toast('Could not copy automatically. Select the address and copy it.', 'error');
    }
  }

  async function handleRotate(): Promise<void> {
    const bridge = window.RollSaveDesktop;
    if (!bridge || rotating) return;
    setRotating(true);
    try {
      const next = await bridge.rotateSyncCode();
      setInfo(next);
      toast('New pairing code created. The old code no longer works.', 'success');
    } catch (error) {
      toast(getErrorMessage(error, 'Could not create a new code.'), 'error');
    } finally {
      setRotating(false);
    }
  }

  if (infoError) {
    return (
      <Alert tone="danger" title="Could not read the sync settings">
        {infoError}
      </Alert>
    );
  }

  if (!info) {
    return (
      <p className="rounded-2xl bg-surface-2 px-4 py-3 text-[13px] text-muted" role="status">
        Starting sync…
      </p>
    );
  }

  if (!info.running) {
    return (
      <Alert tone="danger" title="Sync could not start">
        {info.error ??
          'RollSave could not open a sync address on this laptop. Close RollSave completely and open it again, then come back here.'}
      </Alert>
    );
  }

  return (
    <>
      <div className="flex items-start gap-3 rounded-2xl bg-accent-soft px-4 py-3.5">
        <Wifi className="mt-0.5 size-[18px] shrink-0 text-accent-strong" aria-hidden />
        <p className="text-[13px] leading-relaxed text-ink-soft">
          <span className="font-bold text-ink">Sync is ready.</span> Keep RollSave open on this laptop. On your phone,
          open RollSave → Settings → Sync laptop &amp; phone and enter the address and pairing code below. Both devices
          must be on the same Wi-Fi.
        </p>
      </div>

      {/* Addresses */}
      <div className="rounded-2xl bg-surface-2 p-4">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-full bg-surface-3 text-ink-soft">
            <Laptop className="size-[18px]" aria-hidden />
          </span>
          <p className="text-sm font-medium text-ink">This laptop’s address</p>
        </div>
        {info.addresses.length === 0 ? (
          <Alert tone="warning" title="No Wi-Fi network found" className="mt-3">
            Connect this laptop to the same Wi-Fi as your phone, then reopen RollSave (or come back to this screen).
          </Alert>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {info.addresses.map((address) => (
              <li
                key={address}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3.5 py-2.5"
              >
                <code className="min-w-0 break-all text-[14px] font-semibold leading-snug tracking-tight text-ink">
                  {address.replace(/^https?:\/\//i, '')}
                </code>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void copyAddress(address)}
                  aria-label={`Copy address ${address}`}
                >
                  {copied === address ? (
                    <Check className="size-4" aria-hidden />
                  ) : (
                    <Copy className="size-4" aria-hidden />
                  )}
                  {copied === address ? 'Copied' : 'Copy'}
                </Button>
              </li>
            ))}
          </ul>
        )}
        {info.addresses.length > 1 ? (
          <p className="mt-2 text-[12px] leading-relaxed text-muted">
            If there are several, use the one for your Wi-Fi network (usually starting with 192.168. or 10.).
          </p>
        ) : null}
      </div>

      {/* Pairing code */}
      <div className="rounded-2xl bg-surface-2 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-3 text-ink-soft">
              <KeyRound className="size-[18px]" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink">Pairing code</p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                Type this 6-digit code on your phone. Only devices with this code can sync.
              </p>
              <p
                className="mt-2.5 select-all text-[30px] font-extrabold leading-none tracking-[0.32em] text-ink tabular-nums"
                aria-label={`Pairing code ${info.code.split('').join(' ')}`}
              >
                {info.code}
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void handleRotate()} loading={rotating} className="shrink-0 self-start sm:self-center">
            {rotating ? null : <RefreshCw className="size-4" aria-hidden />}
            New code
          </Button>
        </div>
      </div>

      {/* Steps */}
      <div className="rounded-2xl bg-surface-2 p-4">
        <p className="text-sm font-medium text-ink">How to sync</p>
        <ol className="mt-2 flex list-decimal flex-col gap-1.5 ps-5 text-[13px] leading-relaxed text-muted">
          <li>Connect the phone and this laptop to the same Wi-Fi network.</li>
          <li>
            On the phone, open RollSave → <span className="font-medium text-ink-soft">Settings → Sync laptop &amp;
            phone</span>.
          </li>
          <li>Enter the address and pairing code shown above, then tap “Sync now”.</li>
          <li>The first time, if Windows asks whether to allow RollSave on the network, tick “Private networks” and
            click “Allow access”.</li>
        </ol>
        <p className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-muted">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          Both apps merge their rolls, savings and shared settings, so each ends up with the complete set. Theme and
          sound stay separate on each device.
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
  const [busy, setBusy] = useState(false);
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
    if (busy) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const outcome = await syncWithLaptop({ url, code });
      const message = describeSyncSummary(outcome.summary);
      setResult({ message, partnerName: outcome.partnerName });
      setMeta(loadSyncMeta());
      toast(message, 'success');
    } catch (err) {
      setError(
        getErrorMessage(err, 'Sync failed. Make sure both apps are open and on the same Wi-Fi, then try again.'),
      );
    } finally {
      setBusy(false);
    }
  }

  function jumpToBackups(): void {
    document.getElementById('data')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <>
      <p className="rounded-2xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-muted">
        <span className="font-medium text-ink-soft">On your laptop:</span> open RollSave → Settings →{' '}
        <span className="font-medium text-ink-soft">Sync laptop &amp; phone</span> to see its address and 6-digit
        pairing code. Keep RollSave open there and connect both devices to the same Wi-Fi.
      </p>

      <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4" noValidate>
        <Field
          label="Laptop address"
          htmlFor={urlId}
          hint="For example 192.168.0.5:47810 — http:// is added for you."
        >
          <Input
            id={urlId}
            name="laptop-url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="192.168.0.5:47810"
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            leadingIcon={<Laptop aria-hidden />}
            disabled={busy}
            trailing={
              <span className="grid size-8 place-items-center text-muted" aria-hidden>
                <Wifi className="size-4" />
              </span>
            }
          />
        </Field>

        <Field
          label="Pairing code"
          htmlFor={codeId}
          hint="The 6 digits shown in RollSave on your laptop."
        >
          <Input
            id={codeId}
            name="pairing-code"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="••••••"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            leadingIcon={<KeyRound aria-hidden />}
            disabled={busy}
            className="tracking-[0.3em] placeholder:tracking-[0.3em]"
          />
        </Field>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button type="submit" variant="accent" loading={busy} className="sm:w-auto">
            {busy ? null : <RefreshCw className="size-4" aria-hidden />}
            {busy ? 'Syncing…' : 'Sync now'}
          </Button>
          <p className="text-[12px] leading-relaxed text-muted">
            Nothing leaves your Wi-Fi network.
          </p>
        </div>
      </form>

      {error ? (
        <Alert tone="danger" title="Couldn’t sync" className="mt-0">
          {error}
        </Alert>
      ) : null}

      {result ? (
        <Alert tone="success" title={`Synced with ${result.partnerName}`} className="mt-0">
          <p className="flex items-start gap-2">
            <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            {result.message}
          </p>
        </Alert>
      ) : null}

      <LastSyncNote meta={meta} timezone={timezone} />

      <div className="flex flex-col gap-3 rounded-2xl bg-surface-2 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-3 text-ink-soft">
            <Smartphone className="size-[18px]" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">No Wi-Fi handy?</p>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">
              You can still move your data with a JSON backup: download it from “Your data” on one device and import
              it on the other.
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
