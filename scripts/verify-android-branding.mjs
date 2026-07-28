import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const res = path.join(root, 'android', 'app', 'src', 'main', 'res');
const manifestPath = path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
const iconName = 'iranlegal_launcher';
const roundIconName = 'iranlegal_launcher_round';

function fail(message) {
  throw new Error(`[Icon verification] ${message}`);
}

function pngSize(filePath) {
  const data = fs.readFileSync(filePath);
  if (data.length < 24 || data.toString('ascii', 1, 4) !== 'PNG') fail(`PNG معتبر نیست: ${filePath}`);
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
}

function sha(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

const source = path.join(root, 'resources', 'icon-source.jpg');
if (!fs.existsSync(source)) fail('تصویر اصلی ارسالی در resources/icon-source.jpg وجود ندارد.');

const densityChecks = [
  ['mdpi', 48],
  ['hdpi', 72],
  ['xhdpi', 96],
  ['xxhdpi', 144],
  ['xxxhdpi', 192],
];

for (const [density, expected] of densityChecks) {
  for (const fileName of [`${iconName}.png`, `${roundIconName}.png`]) {
    const template = path.join(root, 'android-branding', `mipmap-${density}`, fileName);
    const generated = path.join(res, `mipmap-${density}`, fileName);
    if (!fs.existsSync(template)) fail(`فایل مرجع وجود ندارد: ${template}`);
    if (!fs.existsSync(generated)) fail(`آیکون داخل Android وجود ندارد: ${generated}`);
    const size = pngSize(generated);
    if (size.width !== expected || size.height !== expected) {
      fail(`اندازه ${generated} باید ${expected}×${expected} باشد؛ فعلی ${size.width}×${size.height} است.`);
    }
    if (sha(template) !== sha(generated)) {
      fail(`فایل ${generated} دقیقاً از آیکون مرجع کپی نشده است.`);
    }
  }
}

for (const qualifier of ['mipmap-anydpi-v26', 'mipmap-anydpi-v33']) {
  for (const fileName of [`${iconName}.xml`, `${roundIconName}.xml`]) {
    if (fs.existsSync(path.join(res, qualifier, fileName))) {
      fail(`نسخه XML تطبیقی ممکن است bitmap را override کند: ${qualifier}/${fileName}`);
    }
  }
}

if (!fs.existsSync(manifestPath)) fail('AndroidManifest.xml پیدا نشد.');
const manifest = fs.readFileSync(manifestPath, 'utf8');
if (!manifest.includes(`android:icon="@mipmap/${iconName}"`)) {
  fail(`Manifest به @mipmap/${iconName} اشاره نمی‌کند.`);
}
if (!manifest.includes(`android:roundIcon="@mipmap/${roundIconName}"`)) {
  fail(`Manifest به @mipmap/${roundIconName} اشاره نمی‌کند.`);
}
if (manifest.includes('android:icon="@mipmap/ic_launcher"')) {
  fail('Manifest هنوز از نام عمومی و قابل override یعنی ic_launcher استفاده می‌کند.');
}
if (!manifest.includes('android:theme="@style/AppTheme.NoActionBar"')) {
  fail('MainActivity باید مستقیماً از AppTheme.NoActionBar استفاده کند.');
}
if (manifest.includes('AppTheme.NoActionBarLaunch')) {
  fail('تم Launch/Splash هنوز در Manifest فعال است.');
}

const styleTexts = [];
if (fs.existsSync(res)) {
  for (const dir of fs.readdirSync(res, { withFileTypes: true })) {
    if (!dir.isDirectory() || !dir.name.startsWith('values')) continue;
    const candidate = path.join(res, dir.name, 'styles.xml');
    if (fs.existsSync(candidate)) styleTexts.push(fs.readFileSync(candidate, 'utf8'));
  }
}
if (styleTexts.join('\n').includes('AppTheme.NoActionBarLaunch')) {
  fail('استایل Splash هنوز در styles.xml باقی مانده است.');
}

const packageJson = fs.readFileSync(path.join(root, 'package.json'), 'utf8');
const capacitorConfig = fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8');
const indexHtml = fs.readFileSync(path.join(root, 'www', 'index.html'), 'utf8');
const appJs = fs.readFileSync(path.join(root, 'www', 'assets', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'www', 'assets', 'styles.css'), 'utf8');
const combined = [packageJson, capacitorConfig, indexHtml, appJs, css].join('\n');
if (/launchSplash|launch-splash|@capacitor\/splash-screen|"SplashScreen"/i.test(combined)) {
  fail('بخشی از Splash قبلی هنوز در فایل‌های پروژه باقی مانده است.');
}

console.log('Icon verification passed.');
console.log(`Manifest icon: @mipmap/${iconName}`);
console.log(`Verified bitmap variants: ${densityChecks.length * 2}`);
console.log(`Source image SHA-256: ${sha(source).slice(0, 16)}`);
console.log('Splash code/theme/plugin: removed.');
