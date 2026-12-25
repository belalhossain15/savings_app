'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { DiceValue } from '@/types/domain';
import { cn } from '@/lib/utils';
import { DiceCss } from './DiceCss';
import type { DiePhase, DieScene as DieSceneInstance } from './die-scene';

export type { DiePhase as DicePhase } from './die-scene';

export interface Dice3DProps {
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
 * The real 3D die: a WebGL (three.js) rounded die with studio lighting, cast
 * shadows and a physical-looking throw. three.js is loaded lazily, and if
 * WebGL is unavailable the CSS cube is rendered instead.
 */
export function Dice3D({ value, phase, onSettled, wobbleSignal = 0, className, label }: Dice3DProps) {
  const reducedMotion = useReducedMotion();
  const reduced = Boolean(reducedMotion);

  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<DieSceneInstance | null>(null);
  const onSettledRef = useRef(onSettled);
  const latestRef = useRef({ phase, value, reduced });
  const appliedRef = useRef<{ phase: DiePhase; value: DiceValue | null } | null>(null);
  const lastWobbleRef = useRef(wobbleSignal);
  const [mode, setMode] = useState<'pending' | 'webgl' | 'css'>('pending');

  useEffect(() => {
    onSettledRef.current = onSettled;
    latestRef.current = { phase, value, reduced };
  });

  // Boot the WebGL scene once the canvas exists.
  useEffect(() => {
    let cancelled = false;
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return undefined;

    (async () => {
      try {
        const { DieScene } = await import('./die-scene');
        if (cancelled) return;
        const instance = new DieScene(host, canvas, {
          reducedMotion: latestRef.current.reduced,
          onSettled: () => onSettledRef.current?.(),
        });
        sceneRef.current = instance;
        appliedRef.current = { phase: latestRef.current.phase, value: latestRef.current.value };
        instance.setState(latestRef.current.phase, latestRef.current.value);
        setMode('webgl');
      } catch (error) {
        if (cancelled) return;
        console.warn('RollSave: WebGL is unavailable, falling back to the CSS die.', error);
        setMode('css');
      }
    })();

    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Forward roll state changes to the scene.
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const applied = appliedRef.current;
    if (applied && applied.phase === phase && applied.value === value) return;
    appliedRef.current = { phase, value };
    scene.setState(phase, value);
  }, [phase, value, mode]);

  useEffect(() => {
    sceneRef.current?.setReducedMotion(reduced);
  }, [reduced, mode]);

  useEffect(() => {
    if (wobbleSignal === lastWobbleRef.current) return;
    lastWobbleRef.current = wobbleSignal;
    sceneRef.current?.wobble();
  }, [wobbleSignal, mode]);

  if (mode === 'css') {
    return (
      <DiceCss
        value={value}
        phase={phase}
        onSettled={onSettled}
        wobbleSignal={wobbleSignal}
        className={className}
        label={label}
      />
    );
  }

  return (
    <div
      className={cn('dice3d', className)}
      role="img"
      aria-label={label ?? (value ? `3D dice showing ${value}` : '3D dice ready to roll')}
      data-renderer={mode}
    >
      <div ref={hostRef} className="dice3d__host" aria-hidden>
        <canvas ref={canvasRef} className="dice3d__canvas" />
      </div>
    </div>
  );
}
