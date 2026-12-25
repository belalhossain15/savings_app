'use client';

import { Download, Smartphone } from 'lucide-react';
import { Button, IconButton } from '@/components/ui/Button';
import { usePwaStore } from '@/stores/usePwaStore';
import { useUIStore } from '@/stores/useUIStore';

function useInstallAction() {
  const promptInstall = usePwaStore((state) => state.promptInstall);
  const toast = useUIStore((state) => state.toast);
  return async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      toast('RollSave was installed. Open it any time from your home screen or app list.', 'success');
    } else if (outcome === 'dismissed') {
      toast('No problem — you can install RollSave whenever you like.', 'info');
    }
  };
}

/** Compact icon button for the top bar / sidebar. Only shown when the browser offers an install prompt. */
export function InstallIconButton() {
  const canInstall = usePwaStore((state) => state.canInstall);
  const installed = usePwaStore((state) => state.installed);
  const install = useInstallAction();
  if (!canInstall || installed) return null;
  return (
    <IconButton label="Install RollSave app" variant="secondary" size="icon-sm" onClick={() => void install()}>
      <Download className="size-[18px]" aria-hidden />
    </IconButton>
  );
}

/** Settings row: real install button when available, otherwise honest per-platform instructions. */
export function InstallAppRow() {
  const canInstall = usePwaStore((state) => state.canInstall);
  const installed = usePwaStore((state) => state.installed);
  const install = useInstallAction();

  const isIos =
    typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

  let description: string;
  if (installed) {
    description = 'Installed — you’re using RollSave as an app right now.';
  } else if (canInstall) {
    description = 'Add RollSave to your home screen or desktop. It opens full-screen in its own window.';
  } else if (isIos) {
    description = 'On iPhone or iPad: tap the Share button, then “Add to Home Screen”.';
  } else {
    description = 'Open your browser menu and choose “Install app” (or “Add to Home screen”). It opens full-screen in its own window.';
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-surface-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-ink-soft" aria-hidden>
          <Smartphone className="size-[18px]" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">Install the app</p>
          <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{description}</p>
        </div>
      </div>
      {canInstall && !installed ? (
        <Button size="sm" className="shrink-0 self-start sm:self-auto" onClick={() => void install()}>
          <Download className="size-4" aria-hidden />
          Install app
        </Button>
      ) : null}
    </div>
  );
}
