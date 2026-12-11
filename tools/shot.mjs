// Screenshot helper: node tools/shot.mjs <slug>[?query] [--narrow] [--dark] [--full] [--t=3] [--out=file.png]
// Serves the repo root on a local port, opens the page, waits, and saves a PNG. Prints console errors.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Playwright is installed globally in the build container, so resolve it the CommonJS way.
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };

export function serve(port = 0) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(root, p);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const flag = (n) => args.includes(`--${n}`);
  const opt = (n, d) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.split('=')[1] : d; };
  const targets = args.filter((a) => !a.startsWith('--'));
  const { server, port } = await serve();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: flag('narrow') ? { width: 390, height: 844 } : { width: +opt('w', 1180), height: +opt('h', 900) },
    deviceScaleFactor: +opt('dpr', 1),
    colorScheme: flag('dark') ? 'dark' : 'light',
  });
  for (const target of targets) {
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    const [slug, query = ''] = target.split('?');
    await page.goto(`http://127.0.0.1:${port}/${slug === 'index' ? '' : `${slug}/`}${query ? `?${query}` : ''}`);
    await page.waitForTimeout(+opt('wait', 1200));
    const t = opt('t');
    if (t != null) { await page.evaluate((tt) => { window.__app.play(false); window.__app.t = tt; }, +t); await page.waitForTimeout(250); }
    const name = opt('out', `/tmp/shots/${slug}${flag('narrow') ? '-narrow' : ''}${flag('dark') ? '-dark' : ''}.png`);
    fs.mkdirSync(path.dirname(name), { recursive: true });
    if (flag('stage')) await page.locator('.canvas-wrap').screenshot({ path: name });
    else await page.screenshot({ path: name, fullPage: flag('full') });
    console.log(`${name}${errors.length ? `\n  ERRORS: ${errors.join('\n  ')}` : ''}`);
    await page.close();
  }
  await browser.close();
  server.close();
}
