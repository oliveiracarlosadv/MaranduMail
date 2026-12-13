// Gera os ícones PNG do app a partir dos SVG em apps/web/public/icons, usando o Chromium do Playwright.
// Uso: node scripts/generate-icons.mjs
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const dir = join(import.meta.dirname, '..', 'apps', 'web', 'public', 'icons');
const jobs = [
  ['marandu.svg', 'icon-192.png', 192],
  ['marandu.svg', 'icon-512.png', 512],
  ['marandu-maskable.svg', 'maskable-512.png', 512],
  ['marandu-maskable.svg', 'apple-touch-icon-180.png', 180],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [src, out, size] of jobs) {
  const svg = readFileSync(join(dir, src), 'utf8');
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent"><img style="width:${size}px;height:${size}px;display:block" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body></html>`,
  );
  await page.screenshot({ path: join(dir, out), omitBackground: true });
  console.log(`${out} (${size}px)`);
}
await browser.close();
