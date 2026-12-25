/**
 * Only allow same-origin, in-app redirect targets after signing in.
 * Anything else (absolute URLs, protocol-relative paths, auth screens) falls
 * back to the dashboard so `?next=` can never be used as an open redirect.
 */
const AUTH_PREFIXES = ['/login', '/register', '/forgot-password', '/reset-password', '/auth'];

export function sanitizeNextPath(raw: string | null | undefined, fallback = '/dashboard'): string {
  if (!raw) return fallback;
  const value = raw.trim();
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
  if (value === '/') return fallback;
  const lower = value.toLowerCase();
  if (AUTH_PREFIXES.some((prefix) => lower === prefix || lower.startsWith(`${prefix}/`) || lower.startsWith(`${prefix}?`))) {
    return fallback;
  }
  return value;
}
