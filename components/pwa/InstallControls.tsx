'use client';

import { Download, Smartphone } from '@/components/ui/icons';
import { Button, IconButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { useBusyAction } from '@/hooks/useBusyAction';
import { haptic } from '@/lib/haptics';
import { usePwaStore } from '@/stores/usePwaStore';
import { useUIStore } from '@/stores/useUIStore';

function useInstallAction() {
  const promptInstall = usePwaStore((state) => state.promptInstall);
  const toast = useUIStore((state) => state.toast);
  const [pending, begin, end] = useBusyAction();

  async function install(): Promise<void> {
    if (!begin()) return;
    try {
      const outcome = await promptInstall();
      if (outcome === 'accepted') {
        haptic('success');
        toast('RollSave installed. Open it from your home screen or app list.', 'success');
      } else if (outcome === 'dismissed') {
        toast('You can install RollSave any time from here.', 'info');
      } else {
        toast(
          'The browser did not show an install prompt. Use your browser menu to choose “Install app” or “Add to Home screen”.',
          'info',
        );
      }
    } finally {
      end();
    }
  }

  return { install, pending };
}

/** Compact icon button for the top bar / sidebar. Only shown when the browser offers an install prompt. */
export function InstallIconButton() {
  const canInstall = usePwaStore((state) => state.canInstall);
  const installed = usePwaStore((state) => state.installed);
  const { install, pending } = useInstallAction();
  if (!canInstall || installed) return null;
  return (
    <IconButton
      label={pending ? 'Opening install prompt…' : 'Install RollSave app'}
      variant="secondary"
      size="icon-sm"
      loading={pending}
      disabled={pending}
      onClick={() => void install()}
    >
      <Icon icon={Download} size="md" />
    </IconButton>
  );
}

/** Settings row: real install button when available, otherwise honest per-platform instructions. */
export function InstallAppRow() {
  const canInstall = usePwaStore((state) => state.canInstall);
  const installed = usePwaStore((state) => state.installed);
  const { install, pending } = useInstallAction();

  const isIos =
    typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

  let description: string;
  if (installed) {
    description = 'Installed — RollSave is running as an app.';
  } else if (pending) {
    description = 'Waiting for the browser’s install prompt…';
  } else if (canInstall) {
    description = 'Add RollSave to your home screen or desktop for a full-screen window.';
  } else if (isIos) {
    description = 'On iPhone or iPad: tap Share, then “Add to Home Screen”.';
  } else {
    description = 'Use your browser menu to choose “Install app” (or “Add to Home screen”).';
  }

  return (
    <div className="flex flex-col gap-s-xs rounded-tile bg-surface-2 px-s-sm py-s-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-s-xs">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-ink-soft" aria-hidden>
          <Icon icon={Smartphone} size="lg" />
        </span>
        <div className="min-w-0">
          <p className="break-words text-body font-semibold text-ink">Install the app</p>
          <p className="mt-s-2xs text-label leading-relaxed text-muted">{description}</p>
        </div>
      </div>
      {canInstall && !installed ? (
        <Button
          size="sm"
          className="shrink-0 self-start sm:self-auto"
          loading={pending}
          disabled={pending}
          onClick={() => void install()}
        >
          {pending ? null : <Icon icon={Download} size="sm" />}
          {pending ? 'Opening prompt…' : 'Install app'}
        </Button>
      ) : null}
    </div>
  );
}
