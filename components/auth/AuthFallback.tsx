import { LogoMark } from '@/components/ui/Logo';

/** Suspense fallback for auth screens (useSearchParams needs a boundary). */
export function AuthFallback() {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center" role="status" aria-live="polite">
      <LogoMark className="size-12" />
      <p className="text-sm font-medium text-muted">Loading…</p>
    </div>
  );
}
