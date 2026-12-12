import { createRequire } from 'node:module';
import { serve } from './shot.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const slugs = process.argv.slice(2);
const { server, port } = await serve();
const browser = await chromium.launch();
let bad = 0;
for (const scheme of ['light', 'dark']) for (const vp of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
  const ctx = await browser.newContext({ viewport: vp, colorScheme: scheme });
  for (const slug of slugs) {
    const page = await ctx.newPage(); const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`http://127.0.0.1:${port}/${slug}/`); await page.waitForTimeout(400);
    const n = await page.locator('.presets .chip').count();
    for (let i = 0; i < n; i++) { await page.locator('.presets .chip').nth(i).click(); await page.waitForTimeout(150); }
    const btns = page.locator('.ctl-actions button'); const m = await btns.count();
    for (let i = 0; i < m; i++) { if (await btns.nth(i).isVisible()) { await btns.nth(i).click(); await page.waitForTimeout(80); } }
    if (errors.length) { bad++; console.log('ERR', scheme, vp.width, slug, errors.join(' | ')); }
    await page.close();
  }
  await ctx.close();
}
await browser.close(); server.close(); console.log('checked', slugs.join(', '), 'errors:', bad);
