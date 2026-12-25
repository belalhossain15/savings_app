/**
 * Tiny synthesised sound effects using the Web Audio API.
 * No audio files are shipped. Sounds are OFF by default and only ever play
 * when the user has enabled them (or explicitly pressed "Play sample").
 */

let audioContext: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!audioContext) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      audioContext = new Ctor();
    }
    if (audioContext.state === 'suspended') {
      void audioContext.resume().catch(() => undefined);
    }
    return audioContext;
  } catch {
    return null;
  }
}

/** Short band-passed noise burst — the click-clack of a die hitting the table. */
function rattle(ctx: AudioContext, startAt: number, duration: number, peak: number, frequency: number): void {
  const length = Math.max(1, Math.ceil(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    const envelope = Math.sin((i / length) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * envelope * envelope;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = 1.1;

  const gain = ctx.createGain();
  gain.gain.value = peak;

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(startAt);
  source.stop(startAt + duration + 0.02);
}

function tone(
  ctx: AudioContext,
  type: OscillatorType,
  startAt: number,
  duration: number,
  frequency: number,
  peak: number,
  endFrequency?: number,
): void {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, startAt);
  if (endFrequency) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), startAt + duration);
  }
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.03);
}

/** Rattle of dice in hand / on the table while the roll starts. */
export function playRollSound(): void {
  const ctx = getContext();
  if (!ctx) return;
  const t0 = ctx.currentTime + 0.02;
  const bursts = [0.05, 0.04, 0.06, 0.04, 0.05, 0.045, 0.09];
  let t = t0;
  for (const duration of bursts) {
    rattle(ctx, t, duration, 0.1 + Math.random() * 0.06, 1300 + Math.random() * 1500);
    t += duration + 0.05 + Math.random() * 0.055;
  }
}

/** Soft thud when the dice land on their final face. */
export function playLandSound(): void {
  const ctx = getContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  tone(ctx, 'sine', t, 0.18, 150, 0.28, 58);
  rattle(ctx, t, 0.035, 0.16, 900);
  rattle(ctx, t + 0.09, 0.03, 0.07, 1500);
}

/** Two-note celebratory chime for a confirmed saving. */
export function playConfirmSound(): void {
  const ctx = getContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  tone(ctx, 'triangle', t, 0.32, 659.25, 0.16);
  tone(ctx, 'sine', t, 0.32, 1318.5, 0.05);
  tone(ctx, 'triangle', t + 0.11, 0.5, 987.77, 0.15);
  tone(ctx, 'sine', t + 0.22, 0.55, 1318.51, 0.07);
}
