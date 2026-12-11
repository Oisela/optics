// Makes the preview pictures of the overview: node tools/thumbs.mjs [slug ...]
// Without arguments every ready animation is photographed in the light and the dark theme.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './shot.mjs';
import { ITEMS } from '../assets/catalog.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const only = process.argv.slice(2);
const { server, port } = await serve();
const browser = await chromium.launch();
fs.mkdirSync(path.join(root, 'thumbs'), { recursive: true });
for (const it of ITEMS.filter((i) => i.ready && (!only.length || only.includes(i.slug)))) {
  for (const theme of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: 760, height: 900 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`http://127.0.0.1:${port}/${it.slug}/?theme=${theme}&embed=1`);
    await page.waitForTimeout(3200);
    await page.locator('.canvas-wrap').screenshot({ path: path.join(root, 'thumbs', `${it.slug}-${theme}.jpg`), type: 'jpeg', quality: 80 });
    console.log(`${it.slug}-${theme}${errors.length ? ` ERRORS ${errors.join('; ')}` : ''}`);
    await page.close();
  }
}
await browser.close();
server.close();
