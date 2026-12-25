'use client';

import { useState, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';

const RINGS = [-4, -3, -2, -1, 0, 1, 2, 3, 4];

/**
 * A small CSS-3D gold coin that gently sways and flips when tapped.
 * Purely decorative play — the savings total next to it carries the data.
 */
export function Coin3D({ size = 64, className }: { size?: number; className?: string }) {
  const [spinning, setSpinning] = useState(false);

  return (
    <button
      type="button"
      aria-label="Flip the coin"
      title="Flip the coin"
      onClick={() => setSpinning(true)}
      onAnimationEnd={() => setSpinning(false)}
      className={cn('coin3d', spinning && 'coin3d--spin', className)}
      style={{ '--coin-size': `${size}px` } as CSSProperties}
    >
      <span className="coin3d__inner" aria-hidden>
        {RINGS.map((z) => (
          <span key={z} className="coin3d__ring" style={{ transform: `translateZ(${z}px)` }} />
        ))}
        <span className="coin3d__face coin3d__face--front">৳</span>
        <span className="coin3d__face coin3d__face--back">৳</span>
      </span>
    </button>
  );
}
