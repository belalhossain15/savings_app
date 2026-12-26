/**
 * Builds the static RollSave site and copies it into the Electron desktop app
 * (`desktop/app`), plus generates the Windows icon files.
 *
 * Run with: npm run desktop:sync
 * Then package the installer with: npm run desktop:dist
 * (One-time: install desktop dependencies with `npm run desktop:install`.)
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
const outDir = path.join(root, 'out');
const appDir = path.join(root, 'desktop', 'app');
const assetsDir = path.join(root, 'desktop', 'assets');
const sourceIcon = path.join(root, 'public', 'icons', 'icon-512.png');

/** Build a multi-size PNG-compressed .ico (Windows Vista+ reads PNG entries). */
async function writeWindowsIcon(source, target) {
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const pngs = [];
  for (const size of sizes) {
    pngs.push(await sharp(source).resize(size, size).png().toBuffer());
  }
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  pngs.forEach((png, index) => {
    const entry = 6 + index * 16;
    const size = sizes[index];
    header.writeUInt8(size >= 256 ? 0 : size, entry);
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    header.writeUInt8(0, entry + 2);
    header.writeUInt8(0, entry + 3);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  writeFileSync(target, Buffer.concat([header, ...pngs]));
}

console.log('1/4 Building the static site…');
const result = spawnSync(process.execPath, [nextBin, 'build'], {
  cwd: root,
  env: { ...process.env, ROLLSAVE_STATIC_EXPORT: '1' },
  stdio: 'inherit',
});

if (result.status !== 0) {
  console.error('\nStatic export failed. Fix the errors above and run the command again.');
  process.exit(result.status ?? 1);
}

if (!existsSync(outDir)) {
  console.error('\nExpected an `out/` folder after the export, but it is missing.');
  process.exit(1);
}

console.log('2/4 Copying files into desktop/app…');
rmSync(appDir, { recursive: true, force: true });
mkdirSync(appDir, { recursive: true });
cpSync(outDir, appDir, { recursive: true });

console.log('3/4 Generating desktop icons…');
mkdirSync(assetsDir, { recursive: true });
await sharp(sourceIcon).resize(512, 512).png().toFile(path.join(assetsDir, 'icon.png'));
await writeWindowsIcon(sourceIcon, path.join(assetsDir, 'icon.ico'));

console.log('4/4 Done.');
console.log('\nNext: run `npm run desktop:dist` to build the Windows installer (release/RollSave-Setup-<version>.exe).');
