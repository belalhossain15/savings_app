/**
 * Builds the static RollSave site and copies it into the Android WebView app's
 * assets so the APK works completely offline.
 *
 * Run with: npm run android:sync
 * (Stop `next dev` first, then open the `android/` folder in Android Studio.)
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
const outDir = path.join(root, 'out');
const assetsDir = path.join(root, 'android', 'app', 'src', 'main', 'assets');

/**
 * Next's App Router requests RSC payloads as flat names like
 * `calendar/__next.!KGFwcCk.calendar.__PAGE__.txt`, but the export writes them
 * as `calendar/__next.!KGFwcCk/calendar/__PAGE__.txt`. Flatten those folders so
 * client-side navigation can fetch them from the WebView asset loader.
 */
function flattenRscPayloadDirs(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const full = path.join(dir, entry.name);
    if (entry.name.startsWith('__next.!')) {
      const files = [];
      const collect = (current, suffix) => {
        for (const child of readdirSync(current, { withFileTypes: true })) {
          const nextSuffix = suffix ? `${suffix}.${child.name}` : child.name;
          if (child.isDirectory()) collect(path.join(current, child.name), nextSuffix);
          else files.push({ source: path.join(current, child.name), name: `${entry.name}.${nextSuffix}` });
        }
      };
      collect(full, '');
      for (const file of files) {
        renameSync(file.source, path.join(dir, file.name));
      }
      rmSync(full, { recursive: true, force: true });
    } else {
      flattenRscPayloadDirs(full);
    }
  }
}

/** Android's AssetManager cannot open paths containing "!", so swap it for "_". */
function renameFilesWithUnsafeChars(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) renameFilesWithUnsafeChars(full);
    if (entry.name.includes('!')) {
      renameSync(full, path.join(dir, entry.name.replaceAll('!', '_')));
    }
  }
}

console.log('1/3 Building the static site…');
const result = spawnSync(process.execPath, [nextBin, 'build'], {
  cwd: root,
  env: { ...process.env, ROLLSAVE_ANDROID_EXPORT: '1' },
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

console.log('2/3 Copying files into android/app/src/main/assets…');
rmSync(assetsDir, { recursive: true, force: true });
mkdirSync(assetsDir, { recursive: true });
cpSync(outDir, assetsDir, { recursive: true });
flattenRscPayloadDirs(assetsDir);
renameFilesWithUnsafeChars(assetsDir);
// Keep the folder in git even though its generated contents are ignored.
writeFileSync(path.join(assetsDir, '.gitkeep'), '');

console.log('3/3 Done.');
console.log('\nNext: open the `android` folder in Android Studio and build the APK');
console.log('(Build → Generate Signed App Bundle / APK… or Build → Build APK(s)).');
