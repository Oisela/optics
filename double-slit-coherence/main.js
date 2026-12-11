import { init, TAU, fade, clamp, mix, wavelengthRGB } from '../assets/kit.js';

const app = init({ slug: 'double-slit-coherence', aspect: 16 / 9, narrowAspect: 0.6 });

const s = app.controls([
  { group: 'Source', color: 'violet', items: [
    { id: 'kind', type: 'choice', label: 'Shape', options: [['ext', 'extended'], ['two', 'two points']], value: 'ext' },
    { id: 'D', type: 'range', label: 'Source size D', min: 0, max: 3, step: 0.05, value: 0.6, format: (v) => `${v.toFixed(2)} mm` },
  ] },
  { group: 'Double slit', color: 'blue', items: [
    { id: 'd', type: 'range', label: 'Slit separation d', min: 0.2, max: 1.5, step: 0.01, value: 0.5, format: (v) => `${v.toFixed(2)} mm` },
    { id: 'parts', type: 'check', label: 'Show the pattern of each source point', value: true },
  ] },
]);

// Fixed numbers of the setup: λ = 550 nm, source and screen each 1 m from the slits.
const LAM = 0.00055, DIST = 1000, SLIT = 0.08;       // all in mm
const fr = () => (LAM * DIST) / s.d;                 // fringe spacing on the screen in mm
const env = (x) => { const b = (Math.PI * SLIT * x) / (LAM * DIST); return Math.abs(b) < 1e-6 ? 1 : (Math.sin(b) / b) ** 2; };
const single = (x, ys) => env(x) * (1 + Math.cos((TAU * s.d * (x + ys)) / (LAM * DIST)));
const sinc = (u) => (Math.abs(u) < 1e-6 ? 1 : Math.sin(u) / u);
const g12 = (d, D) => (s.kind === 'ext' ? sinc((Math.PI * d * D) / (LAM * DIST)) : Math.cos((Math.PI * d * D) / (LAM * DIST)));
const total = (x) => env(x) * (1 + g12(s.d, s.D) * Math.cos((TAU * s.d * x) / (LAM * DIST)));

app.draw((g, t) => {
  const C = g.C;
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [geo, right] = g.split(full, [0.5, 0.5], 12, [0.42, 0.58]);
  const [plotR, visR] = g.rows(right, [0.6, 0.4], 10);
  const XW = 4;                                       // half width of the screen window in mm

  const pts = s.kind === 'two' ? [-s.D / 2, s.D / 2] : Array.from({ length: 9 }, (_, i) => -s.D / 2 + (s.D * i) / 8);
  const colOf = (ys) => (s.D < 1e-6 ? C.violet : mix(C.blue, C.red, clamp(ys / s.D + 0.5, 0, 1)));
  // one source point is highlighted and sweeps across the source
  const sweep = s.kind === 'two' ? (Math.floor(t / 1.6) % 2 ? s.D / 2 : -s.D / 2) : (s.D / 2) * Math.sin(t * 0.9);

  // ---------- geometry ----------
  const p = g.panel(geo, 'Setup (not to scale)');
  const cy = p.y + p.h / 2, sx = p.x + 26, mx = p.x + p.w * 0.46, scx = p.x + p.w - 30;
  const pxS = Math.min(40, (p.h * 0.4) / 1.5), pxD = Math.min(46, (p.h * 0.3) / 0.75), pxX = (p.h * 0.46) / XW;
  const yS = (ys) => cy - ys * pxS, yU = cy - (s.d / 2) * pxD, yL = cy + (s.d / 2) * pxD;
  // source
  g.rect(sx - 5, yS(s.D / 2) - 4, 10, s.D * pxS + 8, { fill: fade(C.violet, 0.18), stroke: fade(C.violet, 0.6), r: 5 });
  for (const ys of pts) g.circle(sx, yS(ys), 3, colOf(ys));
  // waves from the highlighted point to the slits, and from the slits to the screen
  const hc = colOf(sweep);
  const r1 = Math.hypot(mx - sx, yU - yS(sweep)), r2 = Math.hypot(mx - sx, yL - yS(sweep));
  g.clip({ x: sx, y: p.y, w: mx - sx - 3, h: p.h }, () => {
    for (let r = (t * 46) % 15; r < mx - sx + 60; r += 15) { g.ctx.beginPath(); g.ctx.arc(sx, yS(sweep), r, -0.6, 0.6); g.ctx.strokeStyle = fade(C.muted, 0.35); g.ctx.lineWidth = 1; g.ctx.stroke(); }
  });
  g.line(sx, yS(sweep), mx, yU, hc, 1.6); g.line(sx, yS(sweep), mx, yL, hc, 1.6);
  g.circle(sx, yS(sweep), 5.5, hc, C.bg, 1.5);
  g.clip({ x: mx + 3, y: p.y, w: scx - mx - 10, h: p.h }, () => {
    for (const [yy, r0] of [[yU, r1], [yL, r2]]) for (let r = ((t * 46 - r0) % 15 + 15) % 15; r < scx - mx + 80; r += 15) {
      g.ctx.beginPath(); g.ctx.arc(mx, yy, r, -1.1, 1.1); g.ctx.strokeStyle = fade(hc, 0.3); g.ctx.lineWidth = 1; g.ctx.stroke();
    }
  });
  // mask with two slits
  g.rect(mx - 3, p.y + 6, 6, yU - 3 - p.y - 6, { fill: C.ink }); g.rect(mx - 3, yU + 3, 6, yL - yU - 6, { fill: C.ink }); g.rect(mx - 3, yL + 3, 6, p.y + p.h - yL - 9, { fill: C.ink });
  // screen strip with the summed pattern
  const [cr, cg, cb] = wavelengthRGB(550), n = Math.round(p.h * 0.92 / 2);
  for (let i = 0; i < n; i++) {
    const x = XW * (1 - (2 * (i + 0.5)) / n), I = total(x) / 2;
    g.rect(scx, cy - XW * pxX + i * 2, 16, 2.2, { fill: `rgba(${cr},${cg},${cb},${clamp(Math.pow(I, 0.8), 0, 1)})` });
  }
  g.rect(scx, cy - XW * pxX, 16, 2 * XW * pxX, { stroke: C.ruleStrong, r: 2 });
  // where the highlighted point puts its central bright fringe
  g.line(scx - 8, cy + sweep * pxX, scx - 1, cy + sweep * pxX, hc, 3);
  g.text('source', sx - 12, p.y + p.h - 4, { size: 11, color: C.muted });
  g.text('double slit', mx, p.y + p.h - 4, { size: 11, color: C.muted, align: 'center' });
  g.text('screen', scx + 16, p.y + p.h - 4, { size: 11, color: C.muted, align: 'right' });
  if (s.D > 0.25) { g.line(sx - 14, yS(s.D / 2), sx - 14, yS(-s.D / 2), C.violet, 1.5); g.text('D', sx - 24, cy + 4, { size: 12, italic: true, color: C.violet, weight: 600 }); }
  g.text('d', mx + 9, cy + 4, { size: 12, italic: true, color: C.blue, weight: 600 });

  // ---------- intensity on the screen ----------
  const ip = g.panel(plotR, 'Intensity on the screen');
  const ax = g.axes(ip, { x: [-XW, XW], y: [0, 2.1], xt: [-4, -2, 0, 2, 4], yt: [0, 1, 2], xl: 'position on the screen / mm', padL: 22, padT: 26 });
  if (s.parts) {
    for (const ys of pts) g.curve(ax, (x) => single(x, ys), -XW, XW, fade(colOf(ys), 0.4), 1);
    g.curve(ax, (x) => single(x, sweep), -XW, XW, hc, 1.8);
  }
  g.curve(ax, total, -XW, XW, C.ink, 2.6, { n: Math.round(ax.p.w) });
  g.legend(ax.p.x + 6, ax.p.y - 13, s.parts ? [[C.ink, 'sum of all points'], [hc, 'one source point']] : [[C.ink, 'sum of all points']]);

  // ---------- visibility versus slit separation ----------
  const vp = g.panel(visR, 'Fringe visibility versus slit separation');
  const vx = g.axes(vp, { x: [0.2, 1.5], y: [0, 1.08], xt: [0.2, 0.5, 1, 1.5], yt: [0, 1], xl: 'd / mm', padL: 22 });
  g.curve(vx, (d) => Math.abs(g12(d, s.D)), 0.2, 1.5, C.orange, 2.2, { n: 200 });
  const V = Math.abs(g12(s.d, s.D));
  g.line(vx.X(s.d), vx.p.y, vx.X(s.d), vx.p.y + vx.p.h, fade(C.ink, 0.5), 1, [3, 3]);
  g.circle(vx.X(s.d), vx.Y(V), 5.5, C.orange, C.bg, 2);
  const dc = s.D > 1e-6 ? (LAM * DIST) / s.D / (s.kind === 'two' ? 2 : 1) : Infinity;
  if (dc > 0.2 && dc < 1.5) { g.line(vx.X(dc), vx.p.y + 12, vx.X(dc), vx.p.y + vx.p.h, C.violet, 1.2, [2, 3]); g.text(s.kind === 'two' ? 'λL/2D' : 'λL/D', vx.X(dc), vx.p.y + 9, { size: 11, color: C.violet, align: 'center', halo: C.panel }); }

  app.readout(`<span><span class="k">Visibility</span><b>${V.toFixed(2)}</b></span><span><span class="k">Fringe spacing λz/d</span><b>${fr().toFixed(2)} mm</b></span><span><span class="k">First zero of the visibility at d =</span><b>${Number.isFinite(dc) ? `${dc.toFixed(2)} mm` : '∞'}</b></span><span class="tag">${V > 0.8 ? 'coherent across the slits' : V > 0.2 ? 'partly coherent' : 'incoherent across the slits'}</span>`);
});
