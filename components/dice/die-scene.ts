/**
 * Real-time WebGL die rendered with three.js.
 *
 * Loaded lazily from Dice3D so three.js stays out of the initial bundle. The
 * die is a rounded, glossy ivory cube with inset pips, studio reflections and
 * a soft contact shadow. Every throw tumbles through the air, bounces and
 * lands exactly on the rolled face. Reduced-motion users get the same throw
 * with fewer turns and a smaller bounce rather than no animation at all.
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { DiceValue } from '@/types/domain';

export type DiePhase = 'idle' | 'windup' | 'tumbling' | 'done';

type Pip = readonly [number, number];

const DIE_SIZE = 1.7;
const HALF = DIE_SIZE / 2;
const CORNER_RADIUS = 0.3;
const PIP_SPACING = 0.41;
const PIP_RADIUS = 0.094;
const PIP_LIFT = 0.006;

/** Pip layouts on a 3×3 grid, plus the rotation that turns each face's +Z outward. */
const FACES: Record<DiceValue, { euler: readonly [number, number, number]; pips: readonly Pip[] }> = {
  1: { euler: [0, 0, 0], pips: [[0, 0]] },
  2: { euler: [-Math.PI / 2, 0, 0], pips: [[-1, -1], [1, 1]] },
  3: { euler: [0, Math.PI / 2, 0], pips: [[-1, -1], [0, 0], [1, 1]] },
  4: { euler: [0, -Math.PI / 2, 0], pips: [[-1, -1], [-1, 1], [1, -1], [1, 1]] },
  5: { euler: [Math.PI / 2, 0, 0], pips: [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]] },
  6: { euler: [0, Math.PI, 0], pips: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] },
};

const FACE_ROTATION: Record<DiceValue, THREE.Quaternion> = {} as Record<DiceValue, THREE.Quaternion>;
for (const key of [1, 2, 3, 4, 5, 6] as const) {
  const [x, y, z] = FACES[key].euler;
  FACE_ROTATION[key] = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'XYZ'));
}

/** Presentation tilt so the settled die shows its face plus two neighbouring sides. */
const TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.24, 0.36, 0.035, 'XYZ'));

/** Cube rotation that brings `value` to the camera, tilted slightly for depth. */
function landingQuaternion(value: DiceValue): THREE.Quaternion {
  return TILT.clone().multiply(FACE_ROTATION[value].clone().invert());
}

const CAMERA_FOV = 30;
const CAMERA_Z = 5.4;
const CAMERA_Y = 0.12;
const LOOK_Y = 0.06;
const FLOOR_Y = -1.02;

const WINDUP_DURATION = 0.6;
const THROW_DURATION = 1.6;
const GENTLE_THROW_DURATION = 1.25;
const WOBBLE_DURATION = 0.6;

/** Decaying bounce arcs for the throw: [from, to, height] in normalised time. */
const BOUNCES: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0.46, 0.58],
  [0.46, 0.76, 0.24],
  [0.76, 0.92, 0.085],
  [0.92, 1, 0.022],
];

function throwHeight(u: number, scale: number): number {
  for (const [from, to, height] of BOUNCES) {
    if (u < to) {
      const s = (u - from) / (to - from);
      return 4 * height * scale * s * (1 - s);
    }
  }
  return 0;
}

function randomUnitVector(): THREE.Vector3 {
  const sign = () => (Math.random() < 0.5 ? -1 : 1);
  const v = new THREE.Vector3(
    sign() * (0.45 + Math.random() * 0.55),
    sign() * (0.45 + Math.random() * 0.55),
    sign() * (0.2 + Math.random() * 0.5),
  );
  if (v.lengthSq() < 0.01) v.set(1, 0.6, 0.3);
  return v.normalize();
}

/** Soft radial blob used as the die's contact shadow. */
function createShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 122);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
    gradient.addColorStop(0.35, 'rgba(0, 0, 0, 0.5)');
    gradient.addColorStop(0.62, 'rgba(0, 0, 0, 0.16)');
    gradient.addColorStop(0.85, 'rgba(0, 0, 0, 0.03)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface ThrowAnim {
  kind: 'throw';
  start: number;
  duration: number;
  from: THREE.Quaternion;
  to: THREE.Quaternion;
  axis: THREE.Vector3;
  angle: number;
  axis2: THREE.Vector3;
  angle2: number;
  bounceScale: number;
  gentle: boolean;
}

interface WindupAnim {
  kind: 'windup';
  start: number;
  duration: number;
  base: THREE.Quaternion;
  gentle: boolean;
}

interface WobbleAnim {
  kind: 'wobble';
  start: number;
  duration: number;
  base: THREE.Quaternion;
  gentle: boolean;
}

type Anim = ThrowAnim | WindupAnim | WobbleAnim;

export class DieScene {
  private readonly host: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly die: THREE.Group;
  private readonly shadowMesh: THREE.Mesh;
  private readonly shadowMaterial: THREE.MeshBasicMaterial;
  private readonly shadowTexture: THREE.CanvasTexture;
  private readonly environment: THREE.Texture;
  private readonly resizeObserver: ResizeObserver;
  private readonly intersectionObserver: IntersectionObserver;
  private readonly themeObserver: MutationObserver;
  private readonly onVisibilityChange: () => void;
  private readonly onThemeChange: () => void;

  private phase: DiePhase = 'idle';
  private value: DiceValue | null = null;
  private reduced: boolean;
  private onSettled?: () => void;
  private base: THREE.Quaternion;
  private current: THREE.Quaternion;
  private anim: Anim | null = null;
  private raf: number | null = null;
  private visible = true;
  private disposed = false;
  private dark = false;

  constructor(
    host: HTMLElement,
    canvas: HTMLCanvasElement,
    options: { reducedMotion: boolean; onSettled?: () => void },
  ) {
    this.host = host;
    this.reduced = options.reducedMotion;
    this.onSettled = options.onSettled;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;

    this.scene = new THREE.Scene();

    // Studio reflections make the rounded edges catch the light like real plastic.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.environment = pmrem.fromScene(room, 0.04).texture;
    this.scene.environment = this.environment;
    room.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 30);
    this.camera.position.set(0, CAMERA_Y, CAMERA_Z);
    this.camera.lookAt(0, LOOK_Y, 0);

    const key = new THREE.DirectionalLight(0xfff6ea, 2.1);
    key.position.set(3.2, 5.6, 4.6);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xd9e4ff, 0.55);
    fill.position.set(-4.4, 0.8, 3.4);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffffff, 0.9);
    rim.position.set(-1.6, 2.6, -4.2);
    this.scene.add(rim);

    // Soft blob shadow under the die (kept as a mesh so it can react to bounces).
    this.shadowTexture = createShadowTexture();
    this.shadowMaterial = new THREE.MeshBasicMaterial({
      map: this.shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.34,
      toneMapped: false,
    });
    this.shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), this.shadowMaterial);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.set(0.03, FLOOR_Y, -0.08);
    this.shadowMesh.renderOrder = -1;
    this.scene.add(this.shadowMesh);

    // The die itself: a rounded body plus glossy inset pips on all six faces.
    this.die = new THREE.Group();
    this.scene.add(this.die);

    const bodyGeometry = new RoundedBoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE, 7, CORNER_RADIUS);
    const bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xf5f1e8,
      roughness: 0.26,
      metalness: 0,
      clearcoat: 0.7,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.0,
    });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    this.die.add(body);

    const pipMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x151518,
      roughness: 0.32,
      metalness: 0,
      clearcoat: 0.45,
      clearcoatRoughness: 0.3,
      envMapIntensity: 0.7,
    });
    const pipGeometry = new THREE.CylinderGeometry(PIP_RADIUS, PIP_RADIUS, 0.03, 32);
    // Point the disc along local +Z so each face frame can orient it outward.
    pipGeometry.rotateX(Math.PI / 2);

    for (const face of [1, 2, 3, 4, 5, 6] as const) {
      const frame = new THREE.Group();
      frame.quaternion.copy(FACE_ROTATION[face]);
      for (const [px, py] of FACES[face].pips) {
        const pip = new THREE.Mesh(pipGeometry, pipMaterial);
        pip.position.set(px * PIP_SPACING, py * PIP_SPACING, HALF + PIP_LIFT);
        frame.add(pip);
      }
      this.die.add(frame);
    }

    this.base = landingQuaternion(5);
    this.current = this.base.clone();

    this.dark = document.documentElement.dataset.theme === 'dark';

    this.resize();
    this.applyFrame(performance.now());

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);

    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        this.visible = entry ? entry.isIntersecting : true;
      },
      { threshold: 0 },
    );
    this.intersectionObserver.observe(host);

    this.onVisibilityChange = () => {
      if (!document.hidden) this.applyFrame(performance.now());
    };
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.onThemeChange = () => {
      this.dark = document.documentElement.dataset.theme === 'dark';
      this.applyFrame(performance.now());
    };
    this.themeObserver = new MutationObserver(this.onThemeChange);
    this.themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    this.startLoop();
  }

  /* ── Public API ──────────────────────────────────────────────────────────── */

  setState(phase: DiePhase, value: DiceValue | null): void {
    if (this.disposed) return;
    const previous = this.phase;
    this.phase = phase;
    this.value = value;
    const target = landingQuaternion(value ?? 5);

    if (phase === 'idle' || phase === 'done') {
      this.anim = null;
      this.base.copy(target);
      this.current.copy(target);
      this.applyFrame(performance.now());
      return;
    }

    if (phase === 'windup') {
      // A value arriving mid-windup must not restart the shake.
      if (previous === 'windup' && this.anim?.kind === 'windup') return;
      this.anim = {
        kind: 'windup',
        start: performance.now(),
        duration: WINDUP_DURATION,
        base: this.base.clone(),
        gentle: this.reduced,
      };
      return;
    }

    // phase === 'tumbling': always play a real throw, gentler with reduced motion.
    const gentle = this.reduced;
    const turns = gentle ? 1 + Math.floor(Math.random() * 2) : 2 + Math.floor(Math.random() * 2);
    this.anim = {
      kind: 'throw',
      start: performance.now(),
      duration: gentle ? GENTLE_THROW_DURATION : THROW_DURATION,
      from: this.current.clone(),
      to: target,
      axis: randomUnitVector(),
      angle: turns * Math.PI * 2,
      axis2: randomUnitVector(),
      angle2: gentle ? 0.18 : 0.35 + Math.random() * 0.3,
      bounceScale: gentle ? 0.3 : 1,
      gentle,
    };
  }

  /** A short "nice try" wobble when the die is tapped after landing. */
  wobble(): void {
    if (this.disposed) return;
    if (this.phase !== 'done' && this.phase !== 'idle') return;
    this.anim = {
      kind: 'wobble',
      start: performance.now(),
      duration: WOBBLE_DURATION,
      base: this.base.clone(),
      gentle: this.reduced,
    };
  }

  setReducedMotion(reduced: boolean): void {
    if (this.disposed || this.reduced === reduced) return;
    this.reduced = reduced;
    const anim = this.anim;
    if (reduced && anim?.kind === 'throw') {
      // Finish any in-flight throw straight away when the preference flips on.
      this.anim = null;
      this.base.copy(anim.to);
      this.current.copy(anim.to);
      this.applyFrame(performance.now());
      if (this.phase === 'tumbling') this.onSettled?.();
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.raf != null) cancelAnimationFrame(this.raf);
    this.raf = null;
    this.resizeObserver.disconnect();
    this.intersectionObserver.disconnect();
    this.themeObserver.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      const material = object.material as THREE.Material | THREE.Material[];
      if (Array.isArray(material)) material.forEach((item) => item.dispose());
      else material.dispose();
    });
    this.shadowTexture.dispose();
    this.environment.dispose();
    this.renderer.dispose();
  }

  /* ── Internals ───────────────────────────────────────────────────────────── */

  private startLoop(): void {
    if (this.raf != null || this.disposed) return;
    this.raf = requestAnimationFrame(this.tick);
  }

  private readonly tick = (time: number): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.tick);
    if (!this.visible || document.hidden) return;
    this.applyFrame(time);
  };

  private resize(): void {
    const width = this.host.clientWidth || 260;
    const height = this.host.clientHeight || 260;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.applyFrame(performance.now());
  }

  /** Compute the pose for the current time and draw one frame. */
  private applyFrame(time: number): void {
    if (this.disposed) return;

    let y = 0;
    let quaternion: THREE.Quaternion;
    const anim = this.anim;

    if (anim) {
      const raw = (time - anim.start) / 1000 / anim.duration;
      const u = Math.min(1, Math.max(0, raw));
      const strength = anim.gentle ? 0.4 : 1;

      if (anim.kind === 'windup') {
        const env = Math.sin(Math.PI * u);
        const shake = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(
            Math.sin(u * Math.PI * 7) * 0.1 * env * strength,
            Math.sin(u * Math.PI * 5 + 0.9) * 0.12 * env * strength,
            Math.sin(u * Math.PI * 6) * 0.07 * env * strength,
            'XYZ',
          ),
        );
        quaternion = anim.base.clone().multiply(shake);
        y = (0.045 * env + Math.abs(Math.sin(u * Math.PI * 6)) * 0.022 * env) * strength;
        if (u >= 1) {
          this.anim = null;
          quaternion = this.base.clone();
          y = 0;
        }
      } else if (anim.kind === 'wobble') {
        const decay = 1 - u;
        const tilt = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(
            Math.sin(u * Math.PI * 4) * 0.2 * decay * strength,
            Math.sin(u * Math.PI * 3) * 0.26 * decay * strength,
            Math.sin(u * Math.PI * 5) * 0.08 * decay * strength,
            'XYZ',
          ),
        );
        quaternion = anim.base.clone().multiply(tilt);
        y = 0.075 * Math.sin(Math.PI * u) * decay * strength;
        if (u >= 1) {
          this.anim = null;
          quaternion = this.base.clone();
          y = 0;
        }
      } else {
        // Throw: slerp towards the landing face while an extra spin winds down to zero.
        const eased = 1 - Math.pow(1 - u, 3.2);
        const slerped = anim.from.clone().slerp(anim.to, eased);
        const spin = new THREE.Quaternion().setFromAxisAngle(anim.axis, anim.angle * (1 - eased));
        const drift = new THREE.Quaternion().setFromAxisAngle(anim.axis2, Math.sin(Math.PI * u) * anim.angle2);
        quaternion = slerped.multiply(spin).multiply(drift);
        y = throwHeight(u, anim.bounceScale);

        if (u >= 1) {
          this.anim = null;
          this.base.copy(anim.to);
          this.current.copy(anim.to);
          quaternion = anim.to.clone();
          y = 0;
          this.drawFrame(quaternion, y);
          if (this.phase === 'tumbling') this.onSettled?.();
          return;
        }
      }
    } else if (this.phase === 'idle' && !this.reduced) {
      // Gentle hover + tiny sway while waiting for today's roll.
      const t = time / 1000;
      y = 0.055 + Math.sin(t * 1.35) * 0.055;
      const sway = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(Math.sin(t * 0.85) * 0.05, Math.cos(t * 0.65) * 0.035, Math.sin(t * 0.75) * 0.03, 'XYZ'),
      );
      quaternion = this.base.clone().multiply(sway);
    } else {
      quaternion = this.base.clone();
    }

    this.current.copy(quaternion);
    this.drawFrame(quaternion, y);
  }

  private drawFrame(quaternion: THREE.Quaternion, dieY: number): void {
    this.die.quaternion.copy(quaternion);
    this.die.position.y = dieY;

    // The shadow spreads and fades as the die rises, then tightens on landing.
    const lift = Math.min(1, Math.max(0, dieY) / 0.6);
    this.shadowMaterial.opacity = (this.dark ? 0.6 : 0.32) * (1 - 0.6 * lift);
    this.shadowMesh.scale.set(1.06 + 0.26 * lift, 0.66 + 0.16 * lift, 1);

    // Let the camera rise a little with the die so big bounces stay in frame.
    const follow = dieY * 0.55;
    this.camera.position.set(0, CAMERA_Y + follow, CAMERA_Z);
    this.camera.lookAt(0, LOOK_Y + follow, 0);
    this.renderer.render(this.scene, this.camera);
  }
}
