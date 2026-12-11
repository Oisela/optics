import { init, TAU, fade, clamp, rng } from '../assets/kit.js';

const app = init({ slug: 'michelson-coherence', aspect: 16 / 9, narrowAspect: 0.58 });

const s = app.controls([
  { group: 'Light source', color: 'violet', items: [
    { id: 'src', type: 'choice', label: 'Spectrum', options: [['laser', 'one sharp line'], ['gauss', 'broad line'], ['double', 'two lines']], value: 'gauss' },
    { id: 'tc', type: 'range', label: 'Coherence time τ_c', min: 2, max: 30, step: 0.5, value: 8, format: (v) => `${v} periods`, when: (st) => st.src !== 'laser' },
  ] },
  { group: 'Interferometer', color: 'orange', items: [
    { id: 'dx', type: 'range', label: 'Mirror shift δx', min: 0, max: 10, step: 0.01, value: 1, format: (v) => `${v.toFixed(2)} λ` },
    { id: 'scan', type: 'check', label: 'Scan the mirror slowly', value: false, url: false },
  ] },
]);

// The field envelope α(t) is a sum of modes with slightly different frequencies.
// Time is counted in optical periods; Ω is the detuning from the carrier in rad per period.
let modes = [], modeKey = '';
function buildModes() {
  const key = `${s.src}|${s.tc}`;
  if (key === modeKey) return;
  modeKey = key; modes = [];
  const rnd = rng(7), sigma = Math.sqrt(Math.PI) / s.tc;       // g1 = exp(−π Δν² τ² / 2) with Δν = 1/τ_c
  if (s.src === 'laser') modes.push({ om: 0, a: 1, th: 0 });
  else {
    const centres = s.src === 'double' ? [-TAU / 12, TAU / 12] : [0];   // two lines: beat period of 6 optical periods
    const M = 20;
    for (const c of centres) for (let m = -M; m <= M; m++) {
      const d = (3 * sigma * m) / M;
      modes.push({ om: c + d, a: Math.exp(-(d * d) / (4 * sigma * sigma)), th: rnd() * TAU });
    }
    const norm = Math.sqrt(modes.reduce((q, m) => q + m.a * m.a, 0));
    for (const m of modes) m.a /= norm;
  }
}
function alpha(tp) {
  let re = 0, im = 0;
  for (let i = 0; i < modes.length; i++) { const m = modes[i], p = m.om * tp + m.th; re += m.a * Math.cos(p); im -= m.a * Math.sin(p); }
  return [re, im];
}
function g1(tau) {
  let re = 0, im = 0;
  for (const m of modes) { re += m.a * m.a * Math.cos(m.om * tau); im += m.a * m.a * Math.sin(m.om * tau); }
  return [re, im];
}

const RATE = 5;                 // optical periods per second of animation

const hue = (C, a, amp2) => {
  const h = ((Math.atan2(a[1], a[0]) / TAU) * 360 + 360) % 360;
  return `hsla(${h.toFixed(0)},${C.dark ? 75 : 70}%,${C.dark ? 62 : 46}%,${clamp(0.18 + 0.75 * amp2, 0, 1).toFixed(3)})`;
};

app.draw((g, t, dt) => {
  const C = g.C;
  buildModes();
  if (s.scan && dt > 0) app.set({ dx: s.dx + dt * 0.35 > 10 ? 0 : Math.round((s.dx + dt * 0.35) * 1000) / 1000 });
  const tp = t * RATE, tau = 2 * s.dx, phi = TAU * tau;        // delay in periods, fringe phase ωτ
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [left, right] = g.split(full, [0.44, 0.56], 12, [0.4, 0.6]);
  const [detR, lowR] = g.rows(right, [0.4, 0.6], 10);

  // ---------- interferometer ----------
  const p = g.panel(left, 'Michelson interferometer');
  const arm = Math.min(p.w * 0.36, p.h * 0.36);
  const bx = p.x + p.w * 0.37, by = p.y + p.h * 0.5;
  const lam = clamp((p.x + p.w - bx - arm - 14) / 10, 3, 9);    // pixels per wavelength in the drawing
  const srcX = p.x + 14, m1y = by - arm, m2x = bx + arm + s.dx * lam, detY = Math.min(p.y + p.h - 26, by + arm * 0.95);
  const Ls = (bx - srcX) / lam, La = arm / lam, Ld = (detY - by) / lam;   // lengths in wavelengths = delays in periods
  const off = 4;
  const beam = (x1, y1, x2, y2, s0, ox, oy, scale = 1) => {
    const len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(2, Math.round(len / 3));
    for (let i = 0; i < n; i++) {
      const f0 = i / n, f1 = (i + 1) / n, a = alpha(tp - s0 - ((f0 + f1) / 2) * len / lam);
      g.line(x1 + (x2 - x1) * f0 + ox, y1 + (y2 - y1) * f0 + oy, x1 + (x2 - x1) * f1 + ox, y1 + (y2 - y1) * f1 + oy, hue(C, a, (a[0] * a[0] + a[1] * a[1]) * scale), 6);
    }
  };
  beam(srcX + 16, by, bx, by, 0, 0, 0, 0.9);
  beam(bx, by, bx, m1y, Ls, -off, 0, 0.5); beam(bx, m1y, bx, by, Ls + La, off, 0, 0.5);                 // arm 1
  beam(bx, by, m2x, by, Ls, 0, -off, 0.5); beam(m2x, by, bx, by, Ls + La + s.dx, 0, off, 0.5);           // arm 2
  beam(bx, by, bx, detY - 12, Ls + 2 * La, -off, 0, 0.5); beam(bx, by, bx, detY - 12, Ls + 2 * La + tau, off, 0, 0.5);
  // components
  g.rect(srcX, by - 13, 18, 26, { fill: C.violet, r: 4 });
  g.text('source', srcX, by - 20, { size: 11, color: C.muted });
  g.ctx.save(); g.ctx.translate(bx, by); g.ctx.rotate(-Math.PI / 4);
  g.rect(-3, -22, 6, 44, { fill: fade(C.blue, 0.35), stroke: C.blue, width: 1.5, r: 2 }); g.ctx.restore();
  g.text('beam splitter', bx + 16, by + 30, { size: 11, color: C.muted });
  g.rect(bx - 22, m1y - 7, 44, 7, { fill: C.ink, r: 2 });
  g.text('fixed mirror', bx + 28, m1y - 1, { size: 11, color: C.muted });
  g.rect(m2x, by - 22, 7, 44, { fill: C.orange, r: 2 });
  const m0 = bx + arm;
  g.line(m0, by + 30, m0, by + 40, C.muted, 1); g.line(m2x + 3, by + 30, m2x + 3, by + 40, C.orange, 1.5);
  if (s.dx > 0.3) g.arrow(m0, by + 35, m2x + 3, by + 35, C.orange, 1.5, 6);
  g.text('δx', (m0 + m2x) / 2 + 2, by + 54, { size: 12, color: C.orange, align: 'center', italic: true, weight: 600 });
  if (!g.narrow) g.text('movable mirror', m0 - 6, by - 30, { size: 11, color: C.orange });
  // detector: brightness follows the momentary intensity
  const a1 = alpha(tp - Ls - 2 * La - Ld), a2 = alpha(tp - Ls - 2 * La - Ld - tau);
  const sr = a1[0] + a2[0] * Math.cos(phi) - a2[1] * Math.sin(phi), si = a1[1] + a2[0] * Math.sin(phi) + a2[1] * Math.cos(phi);
  const Inow = 0.5 * (sr * sr + si * si);
  g.glow(bx, detY, 30, C.dark ? '#ffe9b0' : '#e5a11a', clamp(Inow / 2, 0, 1));
  g.rect(bx - 20, detY - 8, 40, 16, { fill: C.ink, r: 5 });
  g.text('detector', bx + 28, detY + 4, { size: 11, color: C.muted });
  if (!g.narrow) g.text('colour = phase of the wave train', p.x + 2, p.y + p.h - 2, { size: 11, color: C.muted });

  // ---------- the two copies at the detector ----------
  const dp = g.panel(detR, g.narrow ? 'At the detector' : 'At the detector: the same wave train, once direct and once delayed');
  const span = g.narrow ? 26 : 44;                              // periods shown
  const stripH = Math.max(10, Math.min(18, dp.h * 0.14)), sx = dp.x + 52, sw = dp.w - 56;
  const tNow = tp - Ls - 2 * La - Ld;
  const n = Math.round(sw / 3), Ivals = [], Iplain = [];
  for (let i = 0; i < n; i++) {
    const tt = tNow - span * (1 - (i + 0.5) / n);
    const b1 = alpha(tt), b2 = alpha(tt - tau);
    const i1 = b1[0] ** 2 + b1[1] ** 2, i2 = b2[0] ** 2 + b2[1] ** 2;
    g.rect(sx + (i * sw) / n, dp.y + 2, sw / n + 0.6, stripH, { fill: hue(C, b1, 0.6 * i1) });
    g.rect(sx + (i * sw) / n, dp.y + 6 + stripH, sw / n + 0.6, stripH, { fill: hue(C, b2, 0.6 * i2) });
    const r = b1[0] + b2[0] * Math.cos(phi) - b2[1] * Math.sin(phi), im = b1[1] + b2[0] * Math.sin(phi) + b2[1] * Math.cos(phi);
    Ivals.push(0.5 * (r * r + im * im)); Iplain.push(0.5 * (i1 + i2));
  }
  g.text('arm 1', dp.x, dp.y + 2 + stripH * 0.78, { size: 11.5, color: C.muted });
  g.text('arm 2', dp.x, dp.y + 6 + stripH * 1.78, { size: 11.5, color: C.muted });
  // shift marker: where the delayed copy has moved to
  const shiftPx = (tau / span) * sw;
  if (shiftPx > 6 && shiftPx < sw) {
    const yy = dp.y + 6 + 2 * stripH + 9;
    g.arrow(sx + sw - shiftPx, yy, sx + sw, yy, C.orange, 1.5, 6);
    if (sw - shiftPx > 170) g.text(`delay τ = 2δx/c = ${tau.toFixed(1)} periods`, sx + sw - shiftPx - 6, yy + 4, { size: 11, color: C.orange, align: 'right' });
  }
  const ir = { x: sx, y: dp.y + 2 * stripH + 26, w: sw, h: dp.h - 2 * stripH - 30 };
  const top = Math.max(3, ...Ivals) * 1.05;
  const IY = (v) => ir.y + ir.h - (clamp(v, 0, top) / top) * ir.h;
  g.line(ir.x, IY(0), ir.x + ir.w, IY(0), C.rule, 1.2);
  const pts = Ivals.map((v, i) => [sx + ((i + 0.5) * sw) / n, IY(v)]);
  g.poly([[sx, IY(0)], ...pts, [sx + sw, IY(0)]], C.ink, 0, { fill: fade(C.orange, 0.3), close: true });
  g.poly(pts, C.orange, 1.8);
  // what the two beams would give without interference
  g.poly(Iplain.map((v, i) => [sx + ((i + 0.5) * sw) / n, IY(v)]), C.muted, 1.4, { dash: [2, 3] });
  g.text('sum', dp.x, ir.y + 10, { size: 11.5, color: C.orange, weight: 600 });
  g.text('no inter-', dp.x, ir.y + 26, { size: 10.5, color: C.muted });
  g.text('ference', dp.x, ir.y + 38, { size: 10.5, color: C.muted });
  g.text('time →', sx + sw, ir.y + ir.h + 12, { size: 11, color: C.muted, align: 'right' });

  // ---------- interferogram and spectrum ----------
  const [igR, spR] = g.narrow ? [lowR, null] : g.cols(lowR, [0.68, 0.32], 10);
  const ip = g.panel(igR, 'Mean intensity while the mirror moves');
  const ax = g.axes(ip, { x: [0, 10], y: [0, 2.15], xt: [0, 2, 4, 6, 8, 10], yt: [0, 1, 2], xl: 'mirror shift δx / λ', padL: 22 });
  const vis = (d) => { const q = g1(2 * d); return Math.hypot(q[0], q[1]); };
  const mean = (d) => { const q = g1(2 * d), ph = TAU * 2 * d; return 1 + q[0] * Math.cos(ph) - q[1] * Math.sin(ph); };
  g.curve(ax, mean, 0, 10, fade(C.orange, 0.9), 1.5, { n: Math.round(ax.p.w * 1.5) });
  g.curve(ax, (d) => 1 + vis(d), 0, 10, C.ink, 1.6, { dash: [5, 4] });
  g.curve(ax, (d) => 1 - vis(d), 0, 10, C.ink, 1.6, { dash: [5, 4] });
  g.line(ax.X(s.dx), ax.p.y, ax.X(s.dx), ax.p.y + ax.p.h, fade(C.ink, 0.5), 1, [3, 3]);
  g.circle(ax.X(s.dx), ax.Y(mean(s.dx)), 5.5, C.orange, C.bg, 2);
  g.text('envelope 1 ± |g⁽¹⁾|', ax.p.x + ax.p.w - 4, ax.p.y + 12, { size: 11, color: C.muted, align: 'right', halo: C.panel });

  if (spR) {
    const sp = g.panel(spR, 'Spectrum');
    const base = sp.y + sp.h - 22, wmax = Math.max(...modes.map((m) => Math.abs(m.om)), 0.15) * 1.25, amax = Math.max(...modes.map((m) => m.a * m.a));
    g.line(sp.x, base, sp.x + sp.w, base, C.rule, 1.2);
    for (const m of modes) {
      const x = sp.x + sp.w / 2 + (m.om / wmax) * (sp.w / 2 - 4);
      g.line(x, base, x, base - ((m.a * m.a) / amax) * (sp.h - 40), C.violet, modes.length > 1 ? 2 : 3);
    }
    g.text('ν₀', sp.x + sp.w / 2, base + 14, { size: 11, color: C.muted, align: 'center' });
    g.text('frequency →', sp.x + sp.w, base + 14, { size: 11, color: C.muted, align: 'right' });
  }

  const V = vis(s.dx);
  app.readout(`<span><span class="k">Delay</span><b>${tau.toFixed(2)} periods</b></span><span><span class="k">Visibility |g⁽¹⁾(τ)|</span><b>${V.toFixed(2)}</b></span><span><span class="k">Mean intensity</span><b>${mean(s.dx).toFixed(2)}</b></span><span class="tag">${V > 0.8 ? 'coherent' : V > 0.2 ? 'partly coherent' : 'incoherent'}</span>`);
});
