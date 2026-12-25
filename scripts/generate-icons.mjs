/**
 * Generates RollSave PWA icons from an inline SVG using sharp.
 * Run with: npm run icons
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iconsDir = path.join(root, 'public', 'icons');
const appDir = path.join(root, 'app');

function iconSvg({ rounded = true, maskable = false } = {}) {
  const bgRadius = rounded ? 116 : 0;
  const scale = maskable ? 0.72 : 0.86;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="70" y1="40" x2="450" y2="480" gradientUnits="userSpaceOnUse">
      <stop stop-color="#9A7BFF"/>
      <stop offset="0.5" stop-color="#6A48F5"/>
      <stop offset="1" stop-color="#4726C9"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.28" cy="0.2" r="0.7">
      <stop stop-color="#FFFFFF" stop-opacity="0.34"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="die" x1="0" y1="0" x2="1" y2="1">
      <stop stop-color="#FFFFFF"/>
      <stop offset="0.55" stop-color="#F7F3FF"/>
      <stop offset="1" stop-color="#DDD0FF"/>
    </linearGradient>
    <radialGradient id="pip" cx="0.36" cy="0.3" r="0.8">
      <stop stop-color="#6E56C8"/>
      <stop offset="0.55" stop-color="#3B2A86"/>
      <stop offset="1" stop-color="#1E1545"/>
    </radialGradient>
    <radialGradient id="pipGreen" cx="0.36" cy="0.3" r="0.8">
      <stop stop-color="#6FF0BC"/>
      <stop offset="0.6" stop-color="#12A36C"/>
      <stop offset="1" stop-color="#07603E"/>
    </radialGradient>
    <filter id="shadow" x="-30%" y="-30%" width="160%" height="170%">
      <feDropShadow dx="0" dy="20" stdDeviation="20" flood-color="#1B0B5E" flood-opacity="0.45"/>
    </filter>
  </defs>
  <rect x="0" y="0" width="512" height="512" rx="${bgRadius}" fill="url(#bg)"/>
  <rect x="0" y="0" width="512" height="512" rx="${bgRadius}" fill="url(#glow)"/>
  <circle cx="404" cy="96" r="150" fill="#FFD9A8" opacity="0.22"/>
  <circle cx="86" cy="440" r="130" fill="#7CF2C0" opacity="0.16"/>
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

async function render(svg, size, outFile) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(outFile);
  console.log(`  ✓ ${path.relative(root, outFile)} (${size}px)`);
}

await mkdir(iconsDir, { recursive: true });
await mkdir(appDir, { recursive: true });

const rounded = iconSvg({ rounded: true });
const square = iconSvg({ rounded: false });
const maskable = iconSvg({ rounded: false, maskable: true });

await render(rounded, 192, path.join(iconsDir, 'icon-192.png'));
await render(rounded, 512, path.join(iconsDir, 'icon-512.png'));
await render(maskable, 512, path.join(iconsDir, 'icon-maskable-512.png'));
await render(square, 180, path.join(iconsDir, 'apple-touch-icon.png'));
await render(rounded, 64, path.join(iconsDir, 'favicon-64.png'));
await render(rounded, 256, path.join(appDir, 'icon.png'));
await render(square, 180, path.join(appDir, 'apple-icon.png'));

console.log('Icons generated.');
