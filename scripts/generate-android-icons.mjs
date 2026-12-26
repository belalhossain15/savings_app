/**
 * Generates Android launcher icons (legacy + adaptive foreground) for the
 * WebView wrapper into android/app/src/main/res/mipmap-*.
 * Run with: npm run android:icons
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const resDir = path.join(root, 'android', 'app', 'src', 'main', 'res');
const sourceIcon = path.join(root, 'public', 'icons', 'icon-512.png');

const DENSITIES = [
  ['mdpi', 1],
  ['hdpi', 1.5],
  ['xhdpi', 2],
  ['xxhdpi', 3],
  ['xxxhdpi', 4],
];

/** Transparent-background die for the adaptive icon foreground layer. */
function foregroundSvg() {
  const scale = 0.94;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="die" x1="0" y1="0" x2="1" y2="1">
      <stop stop-color="#FFFFFF"/>
      <stop offset="0.55" stop-color="#FBFCF4"/>
      <stop offset="1" stop-color="#E6EAD2"/>
    </linearGradient>
    <radialGradient id="pip" cx="0.36" cy="0.3" r="0.8">
      <stop stop-color="#3D4A36"/>
      <stop offset="0.55" stop-color="#1B2218"/>
      <stop offset="1" stop-color="#0A0E08"/>
    </radialGradient>
    <radialGradient id="pipGreen" cx="0.36" cy="0.3" r="0.8">
      <stop stop-color="#F2FFB8"/>
      <stop offset="0.6" stop-color="#9CCB22"/>
      <stop offset="1" stop-color="#557A08"/>
    </radialGradient>
    <filter id="shadow" x="-30%" y="-30%" width="160%" height="170%">
      <feDropShadow dx="0" dy="20" stdDeviation="20" flood-color="#263A06" flood-opacity="0.42"/>
    </filter>
  </defs>
  <g transform="translate(256 256) scale(${scale}) rotate(-11) translate(-256 -256)">
    <rect x="116" y="116" width="280" height="280" rx="76" fill="url(#die)" filter="url(#shadow)"/>
    <rect x="128" y="128" width="256" height="256" rx="66" fill="none" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="6"/>
    <g fill="url(#pip)">
      <circle cx="186" cy="186" r="27"/>
      <circle cx="326" cy="186" r="27"/>
      <circle cx="186" cy="326" r="27"/>
      <circle cx="326" cy="326" r="27"/>
    </g>
    <circle cx="256" cy="256" r="27" fill="url(#pipGreen)"/>
  </g>
</svg>`;
}

const foreground = Buffer.from(foregroundSvg());
let count = 0;

for (const [density, factor] of DENSITIES) {
  const dir = path.join(resDir, `mipmap-${density}`);
  await mkdir(dir, { recursive: true });

  // Legacy launcher icons (48dp base).
  const legacySize = Math.round(48 * factor);
  const legacy = await sharp(sourceIcon).resize(legacySize, legacySize).png().toBuffer();
  await sharp(legacy).toFile(path.join(dir, 'ic_launcher.png'));
  await sharp(legacy).toFile(path.join(dir, 'ic_launcher_round.png'));

  // Adaptive icon foreground (108dp canvas, die sits inside the 66dp safe zone).
  const fgSize = Math.round(108 * factor);
  await sharp(foreground).resize(fgSize, fgSize).png().toFile(path.join(dir, 'ic_launcher_foreground.png'));

  count += 3;
}

console.log(`Generated ${count} Android launcher icons in android/app/src/main/res/mipmap-*.`);
