import type { DiceValue } from '@/types/domain';
import { PIP_LAYOUTS } from '@/lib/savings/dice';
import { cn } from '@/lib/utils';

const COORDS = [0, 10.5, 20, 29.5] as const;
const CENTER = 20;

/** Mini 3D-styled die icon (SVG) for lists, tables and dialogs. Matches the 3D die. */
export function DiceGlyph({
  value,
  className,
  muted = false,
}: {
  value: DiceValue;
  className?: string;
  muted?: boolean;
}) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={cn('size-7 shrink-0', className)}>
      {/* bottom lip for a chunky 3D look */}
      <rect
        x="2"
        y="5"
        width="36"
        height="34"
        rx="10"
        fill={muted ? 'var(--border)' : 'var(--edge-card)'}
      />
      <rect
        x="2"
        y="1.5"
        width="36"
        height="34"
        rx="10"
        fill={muted ? 'var(--surface-2)' : 'var(--dice-face)'}
        stroke={muted ? 'var(--border-strong)' : 'var(--border-strong)'}
        strokeWidth="1.5"
      />
      {PIP_LAYOUTS[value].map(([row, col]) => (
        <circle
          key={`${row}-${col}`}
          cx={COORDS[col] ?? CENTER}
          cy={(COORDS[row] ?? CENTER) - 1.5}
          r="3.2"
          fill={muted ? 'var(--muted)' : 'var(--dice-pip)'}
          fillOpacity={muted ? 0.65 : 1}
        />
      ))}
    </svg>
  );
}
