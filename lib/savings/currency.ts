import { CURRENCY_SYMBOL } from '@/lib/config';

/**
 * Currency helpers. All money is handled as integer paisa (1 BDT = 100 paisa).
 * No floating point is used to store or compute amounts.
 */

const groupFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export interface FormatBDTOptions {
  /** true = always show paisa, false = never, "auto" (default) = only when paisa ≠ 0. */
  decimals?: boolean | 'auto';
}

/** Format minor units as BDT: 6000 → "৳60", 6050 → "৳60.50", 125000 → "৳1,250". */
export function formatBDT(minor: number, options: FormatBDTOptions = {}): string {
  const decimals = options.decimals ?? 'auto';
  const rounded = Math.round(minor);
  const negative = rounded < 0;
  const abs = Math.abs(rounded);
  const taka = Math.floor(abs / 100);
  const paisa = abs % 100;
  const showPaisa = decimals === true || (decimals === 'auto' && paisa !== 0);
  const body = `${groupFormatter.format(taka)}${showPaisa ? `.${String(paisa).padStart(2, '0')}` : ''}`;
  return `${negative ? '−' : ''}${CURRENCY_SYMBOL}${body}`;
}

/** Plain decimal string without symbol or grouping: 6050 → "60.50". Used in CSV exports. */
export function formatMinorPlain(minor: number): string {
  const abs = Math.abs(Math.round(minor));
  const taka = Math.floor(abs / 100);
  const paisa = abs % 100;
  return `${minor < 0 ? '-' : ''}${taka}.${String(paisa).padStart(2, '0')}`;
}

export function formatNumber(value: number): string {
  return groupFormatter.format(Math.round(value));
}

function trimZeros(fixed: string): string {
  return fixed.replace(/\.0+$|(\.\d*[1-9])0+$/, '$1');
}

/** Compact BDT for tight spaces and chart axes: ৳60, ৳1.2k, ৳2.5L, ৳1.2Cr. */
export function formatCompactBDT(minor: number): string {
  const taka = Math.abs(minor) / 100;
  const sign = minor < 0 ? '−' : '';
  if (taka === 0) return `${CURRENCY_SYMBOL}0`;
  if (taka < 1000) return `${sign}${CURRENCY_SYMBOL}${trimZeros(taka.toFixed(taka % 1 === 0 ? 0 : 1))}`;
  if (taka < 100_000) return `${sign}${CURRENCY_SYMBOL}${trimZeros((taka / 1000).toFixed(1))}k`;
  if (taka < 10_000_000) return `${sign}${CURRENCY_SYMBOL}${trimZeros((taka / 100_000).toFixed(2))}L`;
  return `${sign}${CURRENCY_SYMBOL}${trimZeros((taka / 10_000_000).toFixed(2))}Cr`;
}

/** 6000 → "60", 6050 → "60.5", 6005 → "60.05". For populating amount inputs. */
export function minorToInput(minor: number): string {
  const abs = Math.abs(Math.round(minor));
  const taka = Math.floor(abs / 100);
  const paisa = abs % 100;
  if (paisa === 0) return `${minor < 0 ? '-' : ''}${taka}`;
  return `${minor < 0 ? '-' : ''}${taka}.${String(paisa).padStart(2, '0').replace(/0+$/, '')}`;
}

export type ParseResult = { ok: true; minor: number } | { ok: false; error: string };

/**
 * Parse a user-typed BDT amount into integer paisa.
 * Accepts "60", "60.5", "৳1,250.50", "BDT 60", "Tk. 60". Rejects negatives and > 2 decimals.
 */
export function parseBDT(raw: string): ParseResult {
  let cleaned = raw.replace(/[৳,\s]/g, '');
  cleaned = cleaned.replace(/^BDT/i, '').replace(/^Tk\.?/i, '');
  if (!cleaned) return { ok: false, error: 'Enter an amount.' };
  if (cleaned.startsWith('-')) return { ok: false, error: 'Amount cannot be negative.' };
  const match = /^(\d+)(?:\.(\d*))?$/.exec(cleaned);
  if (!match) return { ok: false, error: 'Use a number like 60 or 60.50.' };
  const intPart = match[1] ?? '';
  const fracPart = match[2] ?? '';
  if (fracPart.length > 2) return { ok: false, error: 'Use at most 2 decimal places.' };
  if (intPart.replace(/^0+(?=\d)/, '').length > 9) return { ok: false, error: 'That amount is too large.' };
  const taka = parseInt(intPart, 10);
  const paisa = parseInt((fracPart + '00').slice(0, 2), 10);
  const minor = taka * 100 + paisa;
  if (!Number.isSafeInteger(minor)) return { ok: false, error: 'That amount is too large.' };
  return { ok: true, minor };
}
