import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const androidRoot = path.join(root, 'android');
const appMain = path.join(androidRoot, 'app', 'src', 'main');
const resRoot = path.join(appMain, 'res');
const gradlePath = path.join(androidRoot, 'app', 'build.gradle');
const manifestPath = path.join(appMain, 'AndroidManifest.xml');
const brandingRoot = path.join(root, 'android-branding');
const packageName = 'com.iranlegal.tools';
const versionCode = '5';
const versionName = '0.4.4';
const iconName = 'iranlegal_launcher';
const roundIconName = 'iranlegal_launcher_round';

function requireFile(filePath, message) {
  if (!fs.existsSync(filePath)) throw new Error(message);
}

function copyBrandingIcons() {
  for (const density of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
    const folder = `mipmap-${density}`;
    const sourceDir = path.join(brandingRoot, folder);
    const targetDir = path.join(resRoot, folder);
    fs.mkdirSync(targetDir, { recursive: true });

    for (const fileName of [`${iconName}.png`, `${roundIconName}.png`]) {
      const source = path.join(sourceDir, fileName);
      const target = path.join(targetDir, fileName);
      requireFile(source, `فایل آیکون آماده پیدا نشد: android-branding/${folder}/${fileName}`);
      fs.copyFileSync(source, target);
    }
  }

  // Never create an adaptive resource with this custom name. Android therefore
  // resolves the exact bitmap above instead of a stale/default ic_launcher XML.
  for (const qualifier of ['mipmap-anydpi-v26', 'mipmap-anydpi-v33']) {
    for (const fileName of [`${iconName}.xml`, `${roundIconName}.xml`]) {
      fs.rmSync(path.join(resRoot, qualifier, fileName), { force: true });
    }
  }
}

function removeSplashResourcesAndThemes() {
  if (!fs.existsSync(resRoot)) return;

  for (const entry of fs.readdirSync(resRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(resRoot, entry.name);

    if (entry.name.startsWith('drawable')) {
      for (const fileName of fs.readdirSync(dir)) {
        if (/^splash(?:[-_.].*)?\.(?:png|webp|jpg|jpeg|xml)$/i.test(fileName)) {
          fs.rmSync(path.join(dir, fileName), { force: true });
        }
      }
    }

    if (entry.name.startsWith('values')) {
      const stylesPath = path.join(dir, 'styles.xml');
      if (!fs.existsSync(stylesPath)) continue;
      let xml = fs.readFileSync(stylesPath, 'utf8');
      xml = xml.replace(/\s*<style\s+name="AppTheme\.NoActionBarLaunch"[\s\S]*?<\/style>/g, '');
      fs.writeFileSync(stylesPath, xml);
    }
  }
}

requireFile(gradlePath, 'android/app/build.gradle پیدا نشد. ابتدا npm run android:prepare را اجرا کنید.');
requireFile(manifestPath, 'AndroidManifest.xml پیدا نشد.');
requireFile(path.join(root, 'resources', 'icon-source.jpg'), 'resources/icon-source.jpg پیدا نشد.');

let gradle = fs.readFileSync(gradlePath, 'utf8');
gradle = gradle
  .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
  .replace(/versionName\s+"[^"]+"/, `versionName "${versionName}"`);
fs.writeFileSync(gradlePath, gradle);

copyBrandingIcons();
removeSplashResourcesAndThemes();

const javaDir = path.join(appMain, 'java', ...packageName.split('.'));
fs.mkdirSync(javaDir, { recursive: true });
const mainActivityPath = path.join(javaDir, 'MainActivity.java');
const mainActivity = `package ${packageName};

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final String LOCAL_HOME = "https://localhost/";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.parseColor("#FBF6F0"));
        getWindow().setNavigationBarColor(Color.parseColor("#FBF6F0"));
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        );
    }

    @Override
    public void onBackPressed() {
        WebView webView = getBridge().getWebView();
        String currentUrl = webView != null ? webView.getUrl() : null;

        if (currentUrl != null &&
            (currentUrl.startsWith("https://www.iran-legal.com") ||
             currentUrl.startsWith("https://iran-legal.com"))) {
            webView.loadUrl(LOCAL_HOME);
            return;
        }

        super.onBackPressed();
    }
}
`;
fs.writeFileSync(mainActivityPath, mainActivity);

const javaRoot = path.join(appMain, 'java');
for (const oldPath of [
  path.join(javaRoot, 'com', 'iranlegal', 'app', 'MainActivity.java'),
  path.join(javaRoot, 'co', 'median', 'android', 'pkkxyj', 'MainActivity.java'),
]) {
  if (oldPath !== mainActivityPath && fs.existsSync(oldPath)) fs.rmSync(oldPath, { force: true });
}

let manifest = fs.readFileSync(manifestPath, 'utf8');
const applicationMatch = manifest.match(/<application\b[\s\S]*?>/);
if (!applicationMatch) throw new Error('تگ application در AndroidManifest.xml پیدا نشد.');
let applicationTag = applicationMatch[0];

if (/android:icon="[^"]*"/.test(applicationTag)) {
  applicationTag = applicationTag.replace(/android:icon="[^"]*"/, `android:icon="@mipmap/${iconName}"`);
} else {
  applicationTag = applicationTag.replace('<application', `<application\n        android:icon="@mipmap/${iconName}"`);
}
if (/android:roundIcon="[^"]*"/.test(applicationTag)) {
  applicationTag = applicationTag.replace(/android:roundIcon="[^"]*"/, `android:roundIcon="@mipmap/${roundIconName}"`);
} else {
  applicationTag = applicationTag.replace('<application', `<application\n        android:roundIcon="@mipmap/${roundIconName}"`);
}
manifest = manifest.replace(applicationMatch[0], applicationTag);

const activityTags = [...manifest.matchAll(/<activity\b[^>]*>/g)];
const activityMatch = activityTags.find((match) =>
  /android:name="(?:\.MainActivity|com\.iranlegal\.tools\.MainActivity)"/.test(match[0]),
);
if (!activityMatch) throw new Error('تگ MainActivity در AndroidManifest.xml پیدا نشد.');
let activityTag = activityMatch[0];
if (/android:theme="[^"]*"/.test(activityTag)) {
  activityTag = activityTag.replace(/android:theme="[^"]*"/, 'android:theme="@style/AppTheme.NoActionBar"');
} else {
  activityTag = activityTag.replace('<activity', '<activity\n            android:theme="@style/AppTheme.NoActionBar"');
}
manifest = manifest.replace(activityMatch[0], activityTag);
fs.writeFileSync(manifestPath, manifest);

// Prevent Android Studio/Gradle from reusing a previously compiled launcher icon.
fs.rmSync(path.join(androidRoot, 'app', 'build'), { recursive: true, force: true });

console.log(`Android patched: ${packageName}, versionCode ${versionCode}, versionName ${versionName}`);
console.log(`Launcher icon: @mipmap/${iconName}`);
console.log('Splash plugin, web splash and native launch theme are not used.');
