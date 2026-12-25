import type { DiceValue } from '@/types/domain';
import { PIP_LAYOUTS } from '@/lib/savings/dice';

/** Pips for one die face laid out on the 3×3 grid of a `.dice-face`. */
export function DicePips({ value }: { value: DiceValue }) {
  return (
    <>
      {PIP_LAYOUTS[value].map(([row, col]) => (
        <span key={`${row}-${col}`} aria-hidden className="dice-pip" style={{ gridRow: row, gridColumn: col }} />
      ))}
    </>
  );
}
