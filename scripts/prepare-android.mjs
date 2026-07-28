import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '..');
process.chdir(root);

const isWindows = process.platform === 'win32';
const npx = isWindows ? 'npx.cmd' : 'npx';

function run(command, args, label) {
  console.log(`\n[Android] ${label}`);
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: 'inherit',
    shell: false,
  });

  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${label} با کد ${result.status} متوقف شد.`);
}

for (const required of [
  'resources/icon-source.jpg',
  'resources/icon.png',
  'www/assets/app-icon.png',
  'www/index.html',
  'android-branding/mipmap-mdpi/iranlegal_launcher.png',
  'android-branding/mipmap-xxxhdpi/iranlegal_launcher.png',
]) {
  if (!fs.existsSync(path.join(root, required))) {
    throw new Error(`فایل لازم پیدا نشد: ${required}`);
  }
}

if (!fs.existsSync(path.join(root, 'android', 'settings.gradle'))) {
  run(npx, ['cap', 'add', 'android'], 'ساخت پروژه بومی Android');
}

run(npx, ['cap', 'sync', 'android'], 'همگام‌سازی فایل‌های برنامه با Android');
run(process.execPath, ['scripts/patch-android.mjs'], 'کپی مستقیم آیکون اختصاصی و حذف Splash');
run(process.execPath, ['scripts/verify-android-branding.mjs'], 'کنترل قطعی Manifest و فایل‌های آیکون');

console.log('\n[Android] آماده شد. پروژه Android Studio اکنون باید از iranlegal_launcher استفاده کند.');
