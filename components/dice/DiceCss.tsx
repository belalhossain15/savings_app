'use client';

import { useEffect, useRef } from 'react';
import { motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import type { DiceValue } from '@/types/domain';
import { cn } from '@/lib/utils';
import { DicePips } from './DicePips';
import type { DiePhase } from './die-scene';

/** Rotation of the cube (degrees) that brings each face to the front. */
function diceFaceRotation(value: DiceValue): { x: number; y: number } {
  switch (value) {
    case 1:
      return { x: 0, y: 0 };
    case 2:
      return { x: -90, y: 0 };
    case 3:
      return { x: 0, y: -90 };
    case 4:
      return { x: 0, y: 90 };
    case 5:
      return { x: 90, y: 0 };
    case 6:
      return { x: 0, y: 180 };
  }
}

/** Next angle ≥ from + minTurns×360 that lands on `base` (mod 360). */
function nextAngle(from: number, base: number, minTurns: number): number {
  const remainder = (((base - from) % 360) + 360) % 360;
  return from + minTurns * 360 + remainder;
}

const FACE_TILT = { x: -14, y: 18 };
const THROW_DURATION = 1.55;
/** Keyframe timings — lengths must match the keyframe arrays below. */
const SPIN_TIMES = [0, 0.24, 0.5, 0.74, 0.88, 0.96, 1];
const BOUNCE_TIMES = [0, 0.2, 0.42, 0.56, 0.72, 0.82, 0.9, 0.95, 1];

export interface DiceCssProps {
  /** Face to show. `null` before the first roll (shows a decorative 5). */
  value: DiceValue | null;
  phase: DiePhase;
  /** Called once the tumbling animation has landed on the result face. */
  onSettled?: () => void;
  /** Increment to play a "nice try" wobble (e.g. tapping the die after it landed). */
  wobbleSignal?: number;
  className?: string;
  label?: string;
}

/**
 * CSS-only fallback die for browsers without WebGL. Six real faces (opposites
 * sum to 7) animated with Framer Motion: windup shake → big tumble with
 * bounces → settles exactly on the rolled face.
 */
export function DiceCss({ value, phase, onSettled, wobbleSignal = 0, className, label }: DiceCssProps) {
  const reducedMotion = useReducedMotion();
  const cube = useAnimationControls();
  const bounce = useAnimationControls();
  const shadow = useAnimationControls();

  /** Un-tilted cube rotation (multiples of 360 accumulate across rolls). */
  const rotationRef = useRef({ x: 0, y: 0 });
  const tokenRef = useRef(0);
  const onSettledRef = useRef(onSettled);
  const lastWobbleRef = useRef(wobbleSignal);
  const phaseRef = useRef<DiePhase>(phase);

  useEffect(() => {
    onSettledRef.current = onSettled;
    phaseRef.current = phase;
  });

  useEffect(() => {
    const token = ++tokenRef.current;
    const face: DiceValue = value ?? 5;
    const base = diceFaceRotation(face);

    if (phase === 'idle' || phase === 'done') {
      rotationRef.current = { x: base.x, y: base.y };
      cube.set({ rotateX: base.x, rotateY: base.y });
      bounce.set({ y: 0, scale: 1 });
      shadow.set({ scaleX: 1, opacity: 1 });
      return undefined;
    }

    if (reducedMotion) {
      // Reduced motion still gets a gentler, shorter roll so every roll visibly tumbles.
      if (phase === 'windup') {
        const from = rotationRef.current;
        void cube.start({
          rotateX: [from.x, from.x + 6, from.x - 4, from.x],
          rotateY: [from.y, from.y - 5, from.y + 4, from.y],
          transition: { duration: 0.4, ease: 'easeInOut' },
        });
        return undefined;
      }
      if (phase === 'tumbling') {
        const from = rotationRef.current;
        const targetX = nextAngle(from.x, base.x, 1);
        const targetY = nextAngle(from.y, base.y, 1);
        const deltaX = targetX - from.x;
        const deltaY = targetY - from.y;
        cube
          .start({
            rotateX: [from.x, from.x + deltaX * 0.72, targetX - 14, targetX],
            rotateY: [from.y, from.y + deltaY * 0.72, targetY - 18, targetY],
            transition: { duration: 1.15, times: [0, 0.62, 0.88, 1], ease: 'easeInOut' },
          })
          .then(() => {
            if (tokenRef.current !== token) return;
            rotationRef.current = { x: targetX, y: targetY };
            onSettledRef.current?.();
          })
          .catch(() => undefined);
        return undefined;
      }
      return undefined;
    }

    if (phase === 'windup') {
      const from = rotationRef.current;
      void cube.start({
        rotateX: [from.x, from.x + 20, from.x - 12, from.x + 7, from.x],
        rotateY: [from.y, from.y - 16, from.y + 12, from.y - 5, from.y],
        transition: { duration: 0.42, ease: 'easeInOut' },
      });
      void bounce.start({
        y: [0, 8, -14, 4, 0],
        transition: { duration: 0.42, ease: 'easeInOut' },
      });
      return undefined;
    }

    // phase === 'tumbling'
    const from = rotationRef.current;
    const targetX = nextAngle(from.x, base.x, 2);
    const targetY = nextAngle(from.y, base.y, 2);

    bounce
      .start({
        y: [0, -78, 0, -46, 0, -20, 0, -7, 0],
        transition: { duration: THROW_DURATION, times: BOUNCE_TIMES, ease: 'easeInOut' },
      })
      .catch(() => undefined);
    shadow
      .start({
        scaleX: [1, 0.52, 1, 0.68, 1, 0.84, 1, 0.94, 1],
        opacity: [1, 0.42, 1, 0.58, 1, 0.78, 1, 0.9, 1],
        transition: { duration: THROW_DURATION, times: BOUNCE_TIMES, ease: 'easeInOut' },
      })
      .catch(() => undefined);

    const deltaX = targetX - from.x;
    const deltaY = targetY - from.y;
    cube
      .start({
        rotateX: [from.x, from.x + deltaX * 0.3, from.x + deltaX * 0.68, targetX - 70, targetX - 24, targetX - 6, targetX],
        rotateY: [from.y, from.y + deltaY * 0.25, from.y + deltaY * 0.6, targetY - 80, targetY - 48, targetY - 14, targetY],
        transition: { duration: THROW_DURATION, times: SPIN_TIMES, ease: 'easeInOut' },
      })
      .then(() => {
        if (tokenRef.current !== token) return;
        rotationRef.current = { x: targetX, y: targetY };
        void bounce.start({ y: 0, scale: 1, transition: { duration: 0.12 } });
        void shadow.start({ scaleX: 1, opacity: 1, transition: { duration: 0.12 } });
        onSettledRef.current?.();
      })
      .catch(() => undefined);

    return undefined;
  }, [phase, value, reducedMotion, cube, bounce, shadow]);

  // "Nice try" wobble when the user taps the die after it has landed.
  useEffect(() => {
    if (wobbleSignal === lastWobbleRef.current) return;
    lastWobbleRef.current = wobbleSignal;
    if (reducedMotion) return;
    if (phaseRef.current !== 'done') return;
    const { x, y } = rotationRef.current;
    void cube.start({
      rotateX: [x, x + 14, x - 9, x + 5, x - 2, x],
      rotateY: [y, y - 12, y + 9, y - 5, y + 2, y],
      transition: { duration: 0.55, ease: 'easeInOut' },
    });
    void bounce.start({
      scale: [1, 1.07, 0.97, 1.02, 1],
      transition: { duration: 0.55, ease: 'easeInOut' },
    });
  }, [wobbleSignal, reducedMotion, cube, bounce]);

  return (
    <div
      className={cn('dice-scene', className)}
      role="img"
      aria-label={label ?? (value ? `Dice showing ${value}` : 'Dice ready to roll')}
    >
      <motion.div className="dice-shadow" animate={shadow} aria-hidden />
      <div className={cn('dice-floaty', phase === 'idle' && 'dice-floaty--idle')}>
        <motion.div className="dice-bounce" animate={bounce}>
          <div
            className="dice-tilt"
            style={{
              transform: `rotateX(${FACE_TILT.x}deg) rotateY(${FACE_TILT.y}deg)`,
            }}
          >
            <motion.div className="dice-cube" animate={cube}>
              <div className="dice-face dice-face--front">
                <DicePips value={1} />
              </div>
              <div className="dice-face dice-face--back">
                <DicePips value={6} />
              </div>
              <div className="dice-face dice-face--right">
                <DicePips value={3} />
              </div>
              <div className="dice-face dice-face--left">
                <DicePips value={4} />
              </div>
              <div className="dice-face dice-face--top">
                <DicePips value={2} />
              </div>
              <div className="dice-face dice-face--bottom">
                <DicePips value={5} />
              </div>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
