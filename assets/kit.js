// Shared kit for every animation page: page chrome (title, copy link, embed), a responsive
// canvas with a render loop, controls that mirror their values into the URL, and small
// drawing helpers. An animation only describes its controls and its draw function.

import { CHAPTERS, ITEMS, SITE } from './catalog.js';

const params = new URLSearchParams(location.search);
export const EMBED = params.has('embed');

// ---------- theme ----------
function storedTheme() {
  try { return localStorage.getItem('optics-theme'); } catch { return null; }
}
export function applyTheme(theme) {
  const sys = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme || params.get('theme') || storedTheme() || sys;
}
export function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('optics-theme', next); } catch { /* private mode */ }
  applyTheme(next);
  window.dispatchEvent(new Event('themechange'));
}
applyTheme();

export function palette() {
  const cs = getComputedStyle(document.documentElement);
  const v = (n) => cs.getPropertyValue(n).trim();
  return {
    dark: document.documentElement.dataset.theme === 'dark',
    bg: v('--sheet'), panel: v('--faint'), paper: v('--paper'), ink: v('--ink'), muted: v('--muted'),
    rule: v('--rule'), ruleStrong: v('--rule-strong'), accent: v('--accent'),
    blue: v('--c-blue'), red: v('--c-red'), green: v('--c-green'),
    orange: v('--c-orange'), violet: v('--c-violet'), teal: v('--c-teal'),
  };
}

// ---------- small helpers ----------
export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => t * t * (3 - 2 * t);
export const deg = (r) => (r * 180) / Math.PI;
export const rad = (d) => (d * Math.PI) / 180;

// "#rrggbb" with alpha -> rgba() string
export function fade(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
export function mix(hexA, hexB, t) {
  const p = (hx) => { const n = parseInt(hx.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const a = p(hexA), b = p(hexB);
  return `#${a.map((x, i) => Math.round(lerp(x, b[i], t)).toString(16).padStart(2, '0')).join('')}`;
}

// Approximate colour of a vacuum wavelength in nm, as [r, g, b] in 0..255.
export function wavelengthRGB(nm) {
  let r = 0, g = 0, b = 0;
  if (nm < 380) nm = 380;
  if (nm > 750) nm = 750;
  if (nm < 440) { r = -(nm - 440) / 60; b = 1; }
  else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
  else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
  else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
  else { r = 1; }
  let f = 1;
  if (nm < 420) f = 0.35 + (0.65 * (nm - 380)) / 40;
  else if (nm > 700) f = 0.35 + (0.65 * (750 - nm)) / 50;
  const ch = (c) => Math.round(255 * Math.pow(c * f, 0.8));
  return [ch(r), ch(g), ch(b)];
}
export function wavelengthCSS(nm, a = 1) {
  const [r, g, b] = wavelengthRGB(nm);
  return `rgba(${r},${g},${b},${a})`;
}

// Deterministic random numbers, so an animation looks the same on every load.
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('on'), 1800);
}

export async function copyText(text, button, okLabel = 'Copied') {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch {
    // Clipboard API is blocked in some iframes; fall back to a hidden field.
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.append(ta); ta.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
  }
  toast(ok ? `${okLabel}: ${text.length > 70 ? `${text.slice(0, 67)}…` : text}` : 'Could not copy. Select the address bar instead.');
  if (button && ok) {
    button.classList.add('done');
    setTimeout(() => button.classList.remove('done'), 1500);
  }
  return ok;
}

// ---------- view settings: wide page, explanation panel ----------
function stored(key) { try { return localStorage.getItem(key); } catch { return null; } }
function store(key, val) { try { localStorage.setItem(key, val); } catch { /* private mode */ } }
const docEl = document.documentElement;
if ((params.get('wide') ?? stored('optics-wide')) === '1') docEl.dataset.wide = 'on';
if ((params.get('side') ?? stored('optics-side')) !== '1') docEl.dataset.side = 'off';
if (stored('optics-side-w')) docEl.style.setProperty('--side-w', `${stored('optics-side-w')}px`);

// Feedback goes to the issue tracker of the repository, with the page and its settings filled in.
export function feedbackURL(title, url) {
  const q = new URLSearchParams({ title: `Feedback: ${title}`, body: `Page: ${url}\n\nWhat should be different?\n\n` });
  return `https://github.com/${SITE.repo}/issues/new?${q}`;
}

const ICON = {
  chat: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M2 3.5h12v8H7l-3 2.5v-2.5H2z"/></svg>',
  wide: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 8h13M4.5 5l-3 3 3 3M11.5 5l3 3-3 3"/></svg>',
  side: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="1.5" y="2.5" width="13" height="11" rx="1.5"/><path d="M10 2.5v11"/></svg>',
  link: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M6.8 9.2a3 3 0 0 0 4.2 0l2.2-2.2a3 3 0 0 0-4.2-4.2l-.9.9"/><path d="M9.2 6.8a3 3 0 0 0-4.2 0L2.8 9a3 3 0 0 0 4.2 4.2l.9-.9"/></svg>',
  code: '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 4 1.5 8l4 4M10.5 4l4 4-4 4"/></svg>',
  theme: '<svg viewBox="0 0 16 16" width="15" height="15"><path fill="currentColor" d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Zm0 1.5v11a5.5 5.5 0 0 1 0-11Z"/></svg>',
  play: '<svg viewBox="0 0 16 16"><path d="M4 2.5v11l9-5.5z"/></svg>',
  pause: '<svg viewBox="0 0 16 16"><path d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z"/></svg>',
  reset: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 8a5.5 5.5 0 1 0 1.7-4"/><path d="M2.5 2.5v3h3" /></svg>',
};

// Where the site root is, seen from the current page ("./" on the overview, "../" on an animation).
function rootPath() {
  return document.body.dataset.root || '../';
}

export function pageURL(slug, search = '') {
  const base = new URL(rootPath(), location.href);
  return `${base.href}${slug}/${search}`;
}

// ---------- drawing helpers bound to one 2D context ----------
function makeG(ctx) {
  const g = {
    ctx, W: 0, H: 0, narrow: false, C: palette(),
    clear() { ctx.clearRect(0, 0, g.W, g.H); },
    line(x1, y1, x2, y2, color = g.C.ink, width = 1.5, dash) {
      ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; if (dash) ctx.setLineDash(dash);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore();
    },
    arrow(x1, y1, x2, y2, color = g.C.ink, width = 2, head = 8) {
      const a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 0.5) return;
      const h = Math.min(head, len * 0.6);
      ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(a) * h * 0.8, y2 - Math.sin(a) * h * 0.8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - h * Math.cos(a - 0.42), y2 - h * Math.sin(a - 0.42));
      ctx.lineTo(x2 - h * Math.cos(a + 0.42), y2 - h * Math.sin(a + 0.42));
      ctx.closePath(); ctx.fill(); ctx.restore();
    },
    circle(x, y, r, fill, stroke, width = 1.5) {
      ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
    },
    // pts: [[x, y], ...]
    poly(pts, color = g.C.ink, width = 1.5, o = {}) {
      if (pts.length < 2) return;
      ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      if (o.dash) ctx.setLineDash(o.dash);
      if (o.alpha != null) ctx.globalAlpha = o.alpha;
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      if (o.close) ctx.closePath();
      if (o.fill) { ctx.fillStyle = o.fill; ctx.fill(); }
      if (width > 0) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); }
      ctx.restore();
    },
    rect(x, y, w, h, o = {}) {
      ctx.save(); ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, o.r ?? 0); else ctx.rect(x, y, w, h);
      if (o.fill) { ctx.fillStyle = o.fill; ctx.fill(); }
      if (o.stroke) { ctx.strokeStyle = o.stroke; ctx.lineWidth = o.width ?? 1; if (o.dash) ctx.setLineDash(o.dash); ctx.stroke(); }
      ctx.restore();
    },
    text(s, x, y, o = {}) {
      ctx.save();
      ctx.font = `${o.italic ? 'italic ' : ''}${o.weight ?? 400} ${o.size ?? 13}px ${o.mono ? 'ui-monospace, Menlo, Consolas, monospace' : 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'}`;
      ctx.textAlign = o.align ?? 'left'; ctx.textBaseline = o.base ?? 'alphabetic';
      if (o.halo) { ctx.strokeStyle = o.halo === true ? g.C.bg : o.halo; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
      ctx.fillStyle = o.color ?? g.C.ink; ctx.fillText(s, x, y);
      const w = ctx.measureText(s).width; ctx.restore(); return w;
    },
    // A quiet framed area with a small caption; returns the inner rectangle.
    panel(r, title, o = {}) {
      g.rect(r.x, r.y, r.w, r.h, { fill: o.fill ?? fade(g.C.panel, g.C.dark ? 0.55 : 0.6), r: 10 });
      if (title) g.text(title, r.x + 12, r.y + 20, { size: 12, color: g.C.muted, weight: 600 });
      const top = title ? 30 : 10;
      return { x: r.x + 10, y: r.y + top, w: r.w - 20, h: r.h - top - 10 };
    },
    inset(r, p) { return { x: r.x + p, y: r.y + p, w: r.w - 2 * p, h: r.h - 2 * p }; },
    cols(r, fr, gap = 12) {
      const sum = fr.reduce((a, b) => a + b, 0), avail = r.w - gap * (fr.length - 1);
      let x = r.x; return fr.map((f) => { const w = (avail * f) / sum; const o = { x, y: r.y, w, h: r.h }; x += w + gap; return o; });
    },
    rows(r, fr, gap = 12) {
      const sum = fr.reduce((a, b) => a + b, 0), avail = r.h - gap * (fr.length - 1);
      let y = r.y; return fr.map((f) => { const h = (avail * f) / sum; const o = { x: r.x, y, w: r.w, h }; y += h + gap; return o; });
    },
    // Side by side on wide canvases, stacked on narrow ones.
    split(r, fr, gap = 12, narrowFr) { return g.narrow ? g.rows(r, narrowFr ?? fr, gap) : g.cols(r, fr, gap); },
    // Axes inside rect r. Returns mapping functions X(v), Y(v) and the plot rectangle.
    axes(r, o) {
      const padL = o.padL ?? (o.yl || o.yt ? 38 : 10), padB = o.padB ?? (o.xl || o.xt ? 30 : 10), padT = o.padT ?? 8, padR = o.padR ?? 10;
      const p = { x: r.x + padL, y: r.y + padT, w: r.w - padL - padR, h: r.h - padT - padB };
      const [x0, x1] = o.x, [y0, y1] = o.y;
      const X = (v) => p.x + ((v - x0) / (x1 - x0)) * p.w;
      const Y = (v) => p.y + p.h - ((v - y0) / (y1 - y0)) * p.h;
      const col = g.C.rule;
      if (o.grid !== false) {
        for (const t of o.xt ?? []) g.line(X(t), p.y, X(t), p.y + p.h, fade(g.C.ruleStrong, 0.25), 1);
        for (const t of o.yt ?? []) g.line(p.x, Y(t), p.x + p.w, Y(t), fade(g.C.ruleStrong, 0.25), 1);
      }
      g.line(p.x, p.y + p.h, p.x + p.w, p.y + p.h, col, 1.2);
      g.line(p.x, p.y, p.x, p.y + p.h, col, 1.2);
      if (y0 < 0 && y1 > 0 && o.zero !== false) g.line(p.x, Y(0), p.x + p.w, Y(0), col, 1);
      const fmt = o.fmt ?? ((v) => `${+v.toFixed(2)}`);
      for (const t of o.xt ?? []) g.text((o.xfmt ?? fmt)(t), X(t), p.y + p.h + 14, { size: 11, color: g.C.muted, align: 'center' });
      for (const t of o.yt ?? []) g.text((o.yfmt ?? fmt)(t), p.x - 6, Y(t), { size: 11, color: g.C.muted, align: 'right', base: 'middle' });
      if (o.xl) g.text(o.xl, p.x + p.w, p.y + p.h + (o.xt ? 27 : 16), { size: 12, color: g.C.muted, align: 'right' });
      if (o.yl) g.text(o.yl, r.x + 2, p.y - 0, { size: 12, color: g.C.muted, base: 'top' });
      return { X, Y, p };
    },
    // Sampled curve y = f(x) in data coordinates of an axes() result.
    curve(ax, f, x0, x1, color, width = 2, o = {}) {
      const n = o.n ?? Math.max(60, Math.round(ax.p.w / 2));
      const pts = [];
      for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; const y = f(x); if (Number.isFinite(y)) pts.push([ax.X(x), ax.Y(y)]); }
      ctx.save(); ctx.beginPath(); ctx.rect(ax.p.x - 1, ax.p.y - 1, ax.p.w + 2, ax.p.h + 2); ctx.clip();
      g.poly(pts, color, width, o); ctx.restore();
    },
    clip(r, fn) { ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip(); fn(); ctx.restore(); },
    alpha(a, fn) { ctx.save(); ctx.globalAlpha *= a; fn(); ctx.restore(); },
    // Soft round glow, used for photons and bright spots.
    glow(x, y, r, color, a = 1) {
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, fade(color, 0.95 * a)); gr.addColorStop(0.35, fade(color, 0.45 * a)); gr.addColorStop(1, fade(color, 0));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    },
    // Small legend row: [[color, label], ...]
    legend(x, y, items, o = {}) {
      let cx = x;
      for (const [color, label] of items) {
        g.line(cx, y, cx + 16, y, color, 3);
        cx += 21; cx += g.text(label, cx, y, { size: o.size ?? 12, color: g.C.muted, base: 'middle' }) + 14;
      }
      return cx;
    },
  };
  return g;
}

// ---------- page chrome ----------
function buildChrome(item) {
  const ready = ITEMS.filter((i) => i.ready);
  const idx = ready.findIndex((i) => i.slug === item.slug);
  const ch = CHAPTERS.find((c) => c.n === item.ch);
  const root = rootPath();
  document.title = `${item.title} · ${SITE.short}`;
  let meta = document.querySelector('meta[name="description"]');
  if (!meta) { meta = document.createElement('meta'); meta.name = 'description'; document.head.append(meta); }
  meta.content = item.blurb;

  const main = document.querySelector('main');
  main.classList.add('wrap');

  const bar = document.createElement('nav');
  bar.className = 'bar';
  bar.innerHTML = `<a class="home" href="${root}">Optics<span>,</span> animated</a><span class="sep">/</span>
    <a class="crumb" href="${root}#ch${ch.n}">${ch.n} · ${ch.title}</a><span class="grow"></span>
    <button class="tool" id="sideBtn" title="Show or hide the explanation next to the animation (key E)">${ICON.side}<span>Explanation</span></button>
    <button class="tool" id="wideBtn" title="Use the full width of the window, for a projector">${ICON.wide}<span>Wide</span></button>
    <button class="tool" id="fbBtn" title="Say what should be different on this page">${ICON.chat}<span>Feedback</span></button>
    <button class="ghost" id="themeBtn" title="Switch between light and dark" aria-label="Switch between light and dark">${ICON.theme}</button>`;

  const head = document.createElement('header');
  head.className = 'head';
  head.innerHTML = `<div class="chapter">Chapter ${ch.n} · Section ${item.sec}</div>
    <h1>${item.title}</h1><p class="lead">${item.blurb}</p>
    <div class="actions">
      <button class="primary" id="copyLink">${ICON.link} Copy link</button>
      <button id="copyState" title="Link that opens this page with the current slider settings">${ICON.link} Copy link with these settings</button>
      <button id="embedBtn">${ICON.code} Embed</button>
    </div>`;
  main.prepend(bar, head);

  const pager = document.createElement('nav');
  pager.className = 'pager';
  const prev = ready[idx - 1], next = ready[idx + 1];
  pager.innerHTML = `${prev ? `<a class="prev" href="${root}${prev.slug}/"><small>← Previous</small><span>${prev.title}</span></a>` : '<span></span>'}
    ${next ? `<a class="next" href="${root}${next.slug}/"><small>Next →</small><span>${next.title}</span></a>` : ''}`;
  const foot = document.createElement('footer');
  foot.className = 'foot';
  foot.innerHTML = `<a href="${root}">All animations</a> · Made for a course on classical and quantum optics. · Version ${SITE.version}`;
  main.append(pager, foot);

  const embedLink = document.createElement('div');
  embedLink.className = 'embed-link';
  embedLink.innerHTML = `<a href="${pageURL(item.slug)}" target="_blank" rel="noopener">${item.title} · open full page with explanation ↗</a>`;
  main.append(embedLink);

  // The animation and its explanation sit side by side; the divider can be dragged.
  const stage = document.getElementById('stage'), prose = document.querySelector('.prose');
  const work = document.createElement('div'); work.className = 'work';
  const handle = document.createElement('div'); handle.className = 'handle'; handle.title = 'Drag to resize';
  const side = document.createElement('aside'); side.className = 'side prose';
  stage.before(work); work.append(stage, handle, side);
  if (prose) for (const sec of [...prose.children]) if (!sec.classList.contains('wide')) side.append(sec);
  const hide = document.createElement('button'); hide.className = 'side-hide'; hide.title = 'Hide the explanation (key E)'; hide.innerHTML = 'Hide <span aria-hidden="true">›</span>';
  side.prepend(hide);
  const show = document.createElement('button'); show.className = 'side-show'; show.title = 'What you see, and things to try (key E)'; show.innerHTML = `${ICON.side}<span>Show explanation</span>`;
  head.querySelector('.actions').prepend(show);
  handle.addEventListener('pointerdown', (e) => {
    handle.setPointerCapture(e.pointerId); e.preventDefault();
    const move = (ev) => {
      const w = Math.round(Math.max(240, Math.min(work.getBoundingClientRect().right - ev.clientX, work.clientWidth * 0.6)));
      docEl.style.setProperty('--side-w', `${w}px`); store('optics-side-w', String(w));
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', () => handle.removeEventListener('pointermove', move), { once: true });
  });

  const sideBtn = bar.querySelector('#sideBtn'), wideBtn = bar.querySelector('#wideBtn');
  const sync = () => { sideBtn.setAttribute('aria-pressed', String(docEl.dataset.side !== 'off')); wideBtn.setAttribute('aria-pressed', String(docEl.dataset.wide === 'on')); };
  const toggleSide = () => { if (docEl.dataset.side === 'off') { delete docEl.dataset.side; store('optics-side', '1'); } else { docEl.dataset.side = 'off'; store('optics-side', '0'); } sync(); };
  sideBtn.onclick = hide.onclick = show.onclick = toggleSide;
  document.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'e' && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '')) toggleSide();
  });
  wideBtn.onclick = () => { if (docEl.dataset.wide === 'on') { delete docEl.dataset.wide; store('optics-wide', '0'); } else { docEl.dataset.wide = 'on'; store('optics-wide', '1'); } sync(); };
  sync();
  bar.querySelector('#fbBtn').onclick = () => window.open(feedbackURL(item.title, location.href), '_blank', 'noopener');
  bar.querySelector('#themeBtn').onclick = toggleTheme;
  return head;
}

function renderMath(root) {
  const run = () => {
    if (!window.renderMathInElement) return;
    window.renderMathInElement(root, {
      delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
      throwOnError: false,
    });
  };
  const base = `${rootPath()}assets/katex/`;
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = `${base}katex.min.css`; document.head.append(css);
  const s1 = document.createElement('script'); s1.src = `${base}katex.min.js`;
  s1.onload = () => { const s2 = document.createElement('script'); s2.src = `${base}auto-render.min.js`; s2.onload = run; document.head.append(s2); };
  document.head.append(s1);
}

// ---------- the app ----------
export function init(opts) {
  const item = ITEMS.find((i) => i.slug === opts.slug);
  if (!item) throw new Error(`Unknown animation: ${opts.slug}`);
  if (EMBED) document.body.classList.add('embed');
  const head = buildChrome(item);

  const host = document.getElementById('stage');
  host.className = 'stage';
  host.innerHTML = `<div class="canvas-wrap"><canvas role="img" aria-label="${item.title}: interactive animation"></canvas></div>
    <div class="stage-bar"><div class="readout" aria-live="off"></div>
    <div class="stage-tools"><button id="playBtn" title="Pause or play (space)" aria-label="Pause or play">${ICON.pause}</button><button id="resetBtn" class="labelled" title="Back to the starting values" aria-label="Reset">${ICON.reset}<span>Reset</span></button></div></div>
    <div class="presets" hidden><div class="chips"><span class="k">Try</span></div><p class="note" hidden></p></div>
    <div class="controls"></div>`;
  const canvas = host.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const readoutEl = host.querySelector('.readout');
  const controlsEl = host.querySelector('.controls');
  const playBtn = host.querySelector('#playBtn');
  const g = makeG(ctx);

  const aspect = opts.aspect ?? 16 / 9;
  const narrowAspect = opts.narrowAspect ?? 0.8;
  const s = {};            // current values
  const defs = {};         // id -> control definition
  const widgets = {};      // id -> function that syncs the DOM to s[id]
  const listeners = [];
  let drawFn = null, t = 0, playing = !opts.startPaused, dirty = true, visible = true, speed = 1;
  let lastStr = '', zoom = 1;

  function resize() {
    const w = Math.max(280, host.querySelector('.canvas-wrap').clientWidth);
    g.narrow = w < 640;
    let h = Math.round(g.narrow ? w / narrowAspect : w / aspect);
    if (EMBED && !g.narrow) h = Math.max(240, Math.min(h, innerHeight - 60));
    // Keep the whole picture on one screen, also on a projector in wide mode.
    else if (!g.narrow) h = Math.max(340, Math.min(h, innerHeight - 110));
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    canvas.style.height = `${h}px`;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    // On a large stage (projector, wide mode) the whole drawing is magnified, so labels stay readable.
    zoom = g.narrow ? 1 : clamp(Math.min(w / 1040, h / 560), 1, 2.4);
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, 0, 0);
    g.W = w / zoom; g.H = h / zoom; dirty = true;
  }
  new ResizeObserver(resize).observe(host.querySelector('.canvas-wrap'));
  window.addEventListener('resize', resize);
  window.addEventListener('themechange', () => { g.C = palette(); dirty = true; });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyTheme(); g.C = palette(); dirty = true; });
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(canvas);

  function setPlaying(p) {
    playing = p; playBtn.innerHTML = p ? ICON.pause : ICON.play; dirty = true;
  }
  playBtn.onclick = () => setPlaying(!playing);
  if (opts.static) playBtn.style.display = 'none';
  host.querySelector('#resetBtn').onclick = () => {
    const patch = {}; for (const id in defs) patch[id] = defs[id].value;
    app.set(patch); t = 0; for (const fn of resetFns) fn();
  };
  const resetFns = [];
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !/INPUT|BUTTON|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '') && !opts.static) { e.preventDefault(); setPlaying(!playing); }
  });

  function stateSearch(extra = {}) {
    const q = new URLSearchParams();
    for (const id in defs) {
      const d = defs[id];
      if (d.url === false) continue;
      if (String(s[id]) !== String(d.value)) q.set(id, d.type === 'check' ? (s[id] ? '1' : '0') : s[id]);
    }
    for (const k in extra) q.set(k, extra[k]);
    const str = q.toString();
    return str ? `?${str}` : '';
  }
  let urlTimer = 0;
  function syncURL() {
    clearTimeout(urlTimer);
    urlTimer = setTimeout(() => {
      const extra = {}; if (EMBED) extra.embed = '1'; if (params.get('theme')) extra.theme = params.get('theme');
      try { history.replaceState(null, '', location.pathname + stateSearch(extra) + location.hash); } catch { /* file:// */ }
    }, 250);
  }

  function fmtVal(d, v) {
    if (d.format) return d.format(v);
    const step = d.step ?? 1;
    const digits = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step)));
    return `${Number(v).toFixed(digits)}${d.unit ? (d.unit === '°' ? '°' : ` ${d.unit}`) : ''}`;
  }

  function buildControl(d, parent) {
    if (d.type === 'button') {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = d.label; if (d.primary) b.className = 'primary';
      b.onclick = () => { d.onClick(); dirty = true; };
      let row = parent.lastElementChild; if (!row || !row.classList.contains('ctl-actions')) { row = document.createElement('div'); row.className = 'ctl-actions'; parent.append(row); }
      row.append(b); return;
    }
    defs[d.id] = d;
    let init = d.value;
    if (params.has(d.id) && d.url !== false) {
      const raw = params.get(d.id);
      if (d.type === 'range') { const n = parseFloat(raw); if (Number.isFinite(n)) init = clamp(n, d.min, d.max); }
      else if (d.type === 'check') init = raw === '1' || raw === 'true';
      else if (d.options.some((o) => String(o[0]) === raw)) init = typeof d.value === 'number' ? Number(raw) : raw;
    }
    s[d.id] = init;
    const el = document.createElement(d.type === 'check' ? 'label' : 'div');
    el.className = `ctl ${d.type}`;
    el.dataset.ctl = d.id;
    if (d.type === 'range') {
      el.innerHTML = `<div class="top"><label class="name" for="c-${d.id}">${d.label}</label><output></output></div>
        <input id="c-${d.id}" type="range" min="${d.min}" max="${d.max}" step="${d.step ?? 1}">`;
      const inp = el.querySelector('input'), out = el.querySelector('output');
      inp.oninput = () => app.set({ [d.id]: parseFloat(inp.value) });
      widgets[d.id] = () => { inp.value = s[d.id]; out.textContent = fmtVal(d, s[d.id]); };
    } else if (d.type === 'check') {
      el.innerHTML = `<input type="checkbox"><span class="name">${d.label}</span>`;
      const inp = el.querySelector('input');
      inp.onchange = () => app.set({ [d.id]: inp.checked });
      widgets[d.id] = () => { inp.checked = !!s[d.id]; };
    } else if (d.type === 'choice') {
      el.innerHTML = `${d.label ? `<div class="top"><span class="name">${d.label}</span></div>` : ''}<div class="seg" role="group" aria-label="${d.label ?? d.id}"></div>`;
      const seg = el.querySelector('.seg');
      for (const [val, label] of d.options) {
        const b = document.createElement('button'); b.type = 'button'; b.innerHTML = label; b.dataset.val = val;
        b.onclick = () => app.set({ [d.id]: val }); seg.append(b);
      }
      widgets[d.id] = () => { for (const b of seg.children) b.setAttribute('aria-pressed', String(b.dataset.val) === String(s[d.id])); };
    }
    parent.append(el);
    widgets[d.id]();
  }

  const app = {
    s, g, item, canvas,
    get t() { return t; },
    set t(v) { t = v; dirty = true; },
    get playing() { return playing; },
    play: setPlaying,
    // defs: flat list; { group: 'Title', color?, items: [...] } opens a titled column.
    controls(list) {
      let loose = null;
      for (const d of list) {
        if (d.group != null) {
          const grp = document.createElement('div'); grp.className = 'ctl-group';
          if (d.id) grp.dataset.group = d.id;
          if (d.group) grp.innerHTML = `<h3>${d.color ? `<i style="background:var(--c-${d.color})"></i>` : ''}${d.group}</h3>`;
          controlsEl.append(grp);
          for (const it of d.items) buildControl(it, grp);
          loose = null;
        } else {
          if (!loose) { loose = document.createElement('div'); loose.className = 'ctl-group'; controlsEl.append(loose); }
          buildControl(d, loose);
        }
      }
      applyVisibility();
      return s;
    },
    set(patch, quiet) {
      let changed = false;
      for (const id in patch) {
        if (!(id in defs)) continue;
        let v = patch[id];
        const d = defs[id];
        if (d.type === 'range') v = clamp(Number(v), d.min, d.max);
        if (s[id] !== v) { s[id] = v; changed = true; widgets[id]?.(); }
      }
      if (changed) {
        applyVisibility();
        if (!quiet) for (const fn of listeners) fn(s, patch);
        dirty = true; syncURL();
      }
    },
    onChange(fn) { listeners.push(fn); return app; },
    onReset(fn) { resetFns.push(fn); return app; },
    draw(fn) { drawFn = fn; dirty = true; return app; },
    redraw() { dirty = true; },
    readout(html) { if (html !== lastStr) { lastStr = html; readoutEl.innerHTML = html; } },
    speed(v) { speed = v; },
    // Pointer events in canvas coordinates. fn({type, x, y, dx, dy, e}); type: down | move | up | hover
    pointer(fn, { grab = true } = {}) {
      if (grab) canvas.classList.add('grab');
      let down = false, px = 0, py = 0;
      const pos = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / zoom, (e.clientY - r.top) / zoom]; };
      canvas.addEventListener('pointerdown', (e) => { const [x, y] = pos(e); down = true; px = x; py = y; canvas.setPointerCapture(e.pointerId); fn({ type: 'down', x, y, dx: 0, dy: 0, e }); dirty = true; });
      canvas.addEventListener('pointermove', (e) => { const [x, y] = pos(e); fn({ type: down ? 'move' : 'hover', x, y, dx: x - px, dy: y - py, e }); px = x; py = y; dirty = true; });
      const up = (e) => { if (!down) return; down = false; const [x, y] = pos(e); fn({ type: 'up', x, y, dx: 0, dy: 0, e }); dirty = true; };
      canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    },
  };

  // A control with `when: (s) => boolean` is hidden while the condition is false.
  function applyVisibility() {
    for (const id in defs) {
      const d = defs[id]; if (!d.when) continue;
      const el = controlsEl.querySelector(`[data-ctl="${id}"]`);
      if (el) el.style.display = d.when(s) ? '' : 'none';
    }
  }

  // The presets of the explanation also sit right under the picture, so they are at hand when the explanation is folded away.
  const presetsEl = host.querySelector('.presets'), chipsEl = presetsEl.querySelector('.chips'), noteEl = presetsEl.querySelector('.note');
  const origs = [...document.querySelectorAll('.prose button[data-set]')];
  origs.forEach((o, i) => { const c = document.createElement('button'); c.className = 'chip'; c.dataset.set = o.dataset.set; c.dataset.i = i; c.textContent = o.textContent; chipsEl.append(c); });
  presetsEl.hidden = origs.length === 0;
  // Preset buttons: <button data-set="angle=45&el=qwp">…</button>
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-set]'); if (!b) return;
    const i = b.classList.contains('chip') ? +b.dataset.i : origs.indexOf(b);
    if (i >= 0) {   // show what this preset is about, in the words of the explanation
      const li = origs[i].closest('li')?.cloneNode(true); li?.querySelector('button')?.remove();
      noteEl.innerHTML = li ? `<b>${origs[i].textContent}.</b> ${li.innerHTML}` : ''; noteEl.hidden = !li;
      chipsEl.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(+c.dataset.i === i)));
    }
    const patch = {};
    for (const [k, v] of new URLSearchParams(b.dataset.set)) {
      const d = defs[k]; if (!d) continue;
      patch[k] = d.type === 'range' ? parseFloat(v) : d.type === 'check' ? v === '1' : (typeof d.value === 'number' ? Number(v) : v);
    }
    app.set(patch);
    if (!playing && !opts.static) setPlaying(true);
    for (const fn of resetFns) fn('preset');
    const r = host.getBoundingClientRect();
    if (r.top < 0 || r.top > innerHeight * 0.6) host.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  head.querySelector('#copyLink').onclick = (e) => copyText(pageURL(item.slug), e.currentTarget, 'Link copied');
  head.querySelector('#copyState').onclick = (e) => copyText(pageURL(item.slug, stateSearch()), e.currentTarget, 'Link copied');
  head.querySelector('#embedBtn').onclick = () => {
    let dlg = document.querySelector('dialog.embed-dlg');
    if (!dlg) { dlg = document.createElement('dialog'); dlg.className = 'embed-dlg'; document.body.append(dlg); }
    const url = pageURL(item.slug, stateSearch({ embed: '1' }));
    const iframe = `<iframe src="${url}" title="${item.title}" width="100%" height="640" style="border:0" loading="lazy"></iframe>`;
    const md = `[${item.title}](${pageURL(item.slug, stateSearch())})`;
    const tex = `\\href{${pageURL(item.slug, stateSearch())}}{${item.title}}`;
    dlg.innerHTML = `<h2>Use this animation elsewhere</h2><p>All snippets keep the current slider settings.</p>
      <div class="row"><label>Embed (iframe)</label><input readonly><button>Copy</button></div>
      <div class="row"><label>Markdown link</label><input readonly><button>Copy</button></div>
      <div class="row"><label>LaTeX link</label><input readonly><button>Copy</button></div>
      <button class="close">Close</button>`;
    const vals = [iframe, md, tex];
    dlg.querySelectorAll('.row').forEach((row, i) => {
      row.querySelector('input').value = vals[i];
      row.querySelector('button').onclick = (ev) => copyText(vals[i], ev.currentTarget, 'Copied');
    });
    dlg.querySelector('.close').onclick = () => dlg.close();
    dlg.showModal();
  };

  if (!EMBED) renderMath(document.querySelector('main'));
  document.body.classList.add('ready');

  resize();
  let last = performance.now();
  function frame(now) {
    const dtReal = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    const dt = playing && !opts.static ? dtReal * speed : 0;
    if (drawFn && visible && !document.hidden && (dt > 0 || dirty)) {
      t += dt; dirty = false;
      g.clear();
      drawFn(g, t, dt);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // For screenshots and tests: lets a script freeze the animation at a given time.
  window.__app = app;
  return app;
}
