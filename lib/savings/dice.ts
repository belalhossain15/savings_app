import type { DiceValue } from '@/types/domain';

/** Bytes at or above this value are rejected so every face is equally likely. */
const REJECTION_LIMIT = 252; // 6 × 42

export type RandomBytesFn = (length: number) => Uint8Array;

function webCryptoBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

/**
 * Cryptographically random six-sided dice roll (1–6) using rejection sampling.
 * The same algorithm is used in the browser (offline rolls) and in the database
 * function for online rolls, so there is no modulo bias.
 */
export function rollDiceValue(randomBytes: RandomBytesFn = webCryptoBytes): DiceValue {
  for (let attempt = 0; attempt < 64; attempt += 1) {
    const byte = randomBytes(1)[0] ?? 0;
    if (byte < REJECTION_LIMIT) {
      return ((byte % 6) + 1) as DiceValue;
    }
  }
  // Astronomically unlikely; still uniform enough as a last resort.
  return ((randomBytes(1)[0] ?? 0) % 6 + 1) as DiceValue;
}

/** Savings target in paisa for a dice result and multiplier. Exact integer math. */
export function computeTargetMinor(diceResult: DiceValue, multiplierMinor: number): number {
  return diceResult * multiplierMinor;
}

export function isDiceValue(value: unknown): value is DiceValue {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5 || value === 6;
}

/**
 * Pip layout per face on a 3×3 grid as [row, column] pairs.
 * Opposites sum to 7 (1↔6, 2↔5, 3↔4).
 */
export const PIP_LAYOUTS: Record<DiceValue, ReadonlyArray<readonly [number, number]>> = {
  1: [[2, 2]],
  2: [
    [1, 1],
    [3, 3],
  ],
  3: [
    [1, 1],
    [2, 2],
    [3, 3],
  ],
  4: [
    [1, 1],
    [1, 3],
    [3, 1],
    [3, 3],
  ],
  5: [
    [1, 1],
    [1, 3],
    [2, 2],
    [3, 1],
    [3, 3],
  ],
  6: [
    [1, 1],
    [1, 3],
    [2, 1],
    [2, 3],
    [3, 1],
    [3, 3],
  ],
};
