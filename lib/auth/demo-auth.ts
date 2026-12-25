/**
 * Demo authentication for the Phase 2 UI preview.
 *
 * This is NOT real authentication: it validates input shape and keeps a
 * session marker in localStorage so the interface can be explored. Real
 * Supabase Auth replaces this module's internals in Phase 3 — the store and
 * screens are written against the same small interface.
 */

import { STORAGE_KEYS } from '@/lib/config';
import { hashString, sleep } from '@/lib/utils';
import type { AuthUser } from './types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class AuthError extends Error {}

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

/** Stable demo UUID derived from an email address. */
export function demoUserId(email: string): string {
  const h = hashString(email.trim().toLowerCase()).toString(16).padStart(8, '0');
  const h2 = hashString(`rollsave:${email.trim().toLowerCase()}`).toString(16).padStart(8, '0');
  return `d0000000-0000-4000-8000-${h}${h2}`.slice(0, 36);
}

function titleCaseFromEmail(email: string): string {
  const local = email.split('@')[0] ?? 'Saver';
  const words = local.replace(/[._-]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'Saver';
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

export const DEMO_ACCOUNT = {
  email: 'demo@rollsave.app',
  password: 'rollsave-demo',
  displayName: 'Demo Saver',
} as const;

export function readDemoSession(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.demoSession);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (typeof parsed.id !== 'string' || typeof parsed.email !== 'string' || typeof parsed.displayName !== 'string') {
      return null;
    }
    return { id: parsed.id, email: parsed.email, displayName: parsed.displayName };
  } catch {
    return null;
  }
}

function writeDemoSession(user: AuthUser): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEYS.demoSession, JSON.stringify(user));
}

export function clearDemoSession(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_KEYS.demoSession);
}

export async function demoSignIn(emailInput: string, password: string): Promise<AuthUser> {
  const email = emailInput.trim().toLowerCase();
  if (!isValidEmail(email)) throw new AuthError('Enter a valid email address.');
  if (password.length < 6) throw new AuthError('Password must be at least 6 characters.');
  await sleep(450);

  const isDemoAccount = email === DEMO_ACCOUNT.email;
  const existing = readDemoSession();
  const displayName =
    isDemoAccount ? DEMO_ACCOUNT.displayName : existing && existing.email === email ? existing.displayName : titleCaseFromEmail(email);
  const user: AuthUser = { id: demoUserId(email), email, displayName };
  writeDemoSession(user);
  return user;
}

export async function demoSignUp(nameInput: string, emailInput: string, password: string): Promise<AuthUser> {
  const name = nameInput.trim();
  const email = emailInput.trim().toLowerCase();
  if (name.length < 1) throw new AuthError('Tell us what to call you.');
  if (name.length > 60) throw new AuthError('Name must be 60 characters or fewer.');
  if (!isValidEmail(email)) throw new AuthError('Enter a valid email address.');
  if (password.length < 8) throw new AuthError('Password must be at least 8 characters.');
  await sleep(500);
  const user: AuthUser = { id: demoUserId(email), email, displayName: name };
  writeDemoSession(user);
  return user;
}
