// Uygulama ikonlarını ve iPhone açılış görselini üretir: node araclar/ikon.mjs (Playwright gerekir)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const MARK = '<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm-3 11.5V14l-3-3 4-3 2 3h2"/>';
const GREEN = '#4b7765';
const CREAM = '#faf7f2';
const root = new URL('../../', import.meta.url).pathname;
const res = 'mobile/android/app/src/main/res';
const ios = 'mobile/ios/App/App/Assets.xcassets';

// size: görsel kenarı, mark: işaretin kenara oranı, bg: zemin (yoksa saydam), radius: köşe oranı
const jobs = [
  ['assets/icons/icon-192.png', { size: 192, mark: 0.64, bg: GREEN, radius: 0.22 }],
  ['assets/icons/icon-512.png', { size: 512, mark: 0.64, bg: GREEN, radius: 0.22 }],
  ['assets/icons/maskable-512.png', { size: 512, mark: 0.52, bg: GREEN }],
  ['assets/icons/apple-touch-icon.png', { size: 180, mark: 0.64, bg: GREEN }],
  [`${ios}/AppIcon.appiconset/AppIcon-512@2x.png`, { size: 1024, mark: 0.64, bg: GREEN }],
  ...['', '-1', '-2'].map((n) => [`${ios}/Splash.imageset/splash-2732x2732${n}.png`, { size: 2732, mark: 0.13, bg: CREAM, stroke: GREEN }]),
  ...Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }).flatMap(([name, k]) => [
    [`${res}/mipmap-${name}/ic_launcher.png`, { size: 48 * k, mark: 0.64, bg: GREEN, radius: 0.22 }],
    [`${res}/mipmap-${name}/ic_launcher_round.png`, { size: 48 * k, mark: 0.6, bg: GREEN, radius: 0.5 }],
    [`${res}/mipmap-${name}/ic_launcher_foreground.png`, { size: 108 * k, mark: 0.42 }]
  ])
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [path, { size, mark, bg, radius = 0, stroke = CREAM }] of jobs) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}div{width:100vw;height:100vh;display:grid;place-items:center;background:${bg || 'transparent'};border-radius:${radius * 100}%}</style>
    <div><svg width="${size * mark}" height="${size * mark}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${MARK}</svg></div>`);
  await page.screenshot({ path: root + path, omitBackground: !bg || radius > 0 });
}
await browser.close();
