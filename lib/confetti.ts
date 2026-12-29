/**
 * Lightweight canvas confetti burst (no dependency, ~1.5 s, auto-cleanup).
 * Does nothing when the user prefers reduced motion.
 */

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  spin: number;
  shape: 'rect' | 'circle' | 'ribbon';
  wobble: number;
  wobbleSpeed: number;
}

const FALLBACK_COLORS = ['#c9f24d', '#27b36a', '#8fb8ff', '#ffb45c', '#ff9aa2', '#ffffff'];
const COLOR_TOKENS = ['--primary', '--accent', '--tile-blue', '--tile-orange', '--tile-rose', '--on-ink-card'];

/** Read the current theme's brand/status colours so the burst follows light/dark tokens. */
function readPalette(): string[] {
  const styles = getComputedStyle(document.documentElement);
  const colors = COLOR_TOKENS.map((token) => styles.getPropertyValue(token).trim()).filter(Boolean);
  return colors.length > 0 ? colors : FALLBACK_COLORS;
}

export function fireConfetti(): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const palette = readPalette();

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:100;';
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.scale(dpr, dpr);

  const originX = width / 2;
  const originY = height * 0.42;
  const particles: Particle[] = [];
  const count = width < 640 ? 80 : 130;

  for (let i = 0; i < count; i += 1) {
    const angle = (-90 + (Math.random() - 0.5) * 120) * (Math.PI / 180);
    const speed = 7 + Math.random() * 11;
    const kind = Math.random();
    particles.push({
      x: originX + (Math.random() - 0.5) * 60,
      y: originY + (Math.random() - 0.5) * 20,
      vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 4,
      vy: Math.sin(angle) * speed,
      size: 5 + Math.random() * 7,
      color: palette[Math.floor(Math.random() * palette.length)] ?? '#c9f24d',
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.35,
      shape: kind < 0.55 ? 'rect' : kind < 0.8 ? 'ribbon' : 'circle',
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.08 + Math.random() * 0.1,
    });
  }

  const started = performance.now();
  let last = started;

  const frame = (now: number): void => {
    const dt = Math.min(32, now - last) / 16.667;
    last = now;
    const elapsed = now - started;
    ctx.clearRect(0, 0, width, height);

    let alive = 0;
    for (const p of particles) {
      p.vy += 0.3 * dt;
      p.vx *= 0.988;
      p.vy *= 0.992;
      p.x += (p.vx + Math.sin(p.wobble) * 0.7) * dt;
      p.y += p.vy * dt;
      p.rotation += p.spin * dt;
      p.wobble += p.wobbleSpeed * dt;

      if (p.y < height + 40) {
        alive += 1;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = Math.max(0, Math.min(1, (1900 - elapsed) / 500));
        ctx.fillStyle = p.color;
        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'ribbon') {
          ctx.fillRect(-p.size * 0.25, -p.size * 0.9, p.size * 0.5, p.size * 1.8);
        } else {
          ctx.fillRect(-p.size * 0.55, -p.size * 0.35, p.size * 1.1, p.size * 0.7);
        }
        ctx.restore();
      }
    }

    if (alive > 0 && elapsed < 2100) {
      requestAnimationFrame(frame);
    } else {
      canvas.remove();
    }
  };

  requestAnimationFrame(frame);
}
