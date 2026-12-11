import { init, TAU, fade, wavelengthCSS } from '../assets/kit.js';

const app = init({ slug: 'planck-modes', aspect: 16 / 9, narrowAspect: 0.56 });
const H = 6.62607015e-34, KB = 1.380649e-23, NUMAX = 15;   // frequency axis in 10¹⁴ Hz

const s = app.controls([
  { group: 'Radiation in a box', color: 'red', items: [
    { id: 'T', type: 'range', label: 'Temperature T', min: 300, max: 10000, step: 50, value: 5800, format: (v) => `${v} K` },
    { id: 'cl', type: 'check', label: 'Also show the classical expectation', value: true },
  ] },
  { group: 'Look at one frequency', color: 'orange', items: [
    { id: 'nu', type: 'range', label: 'Frequency ν', min: 0.2, max: NUMAX, step: 0.1, value: 5.4, format: (v) => `${v.toFixed(1)} × 10¹⁴ Hz` },
  ] },
]);

const xOf = (nu) => (H * nu * 1e14) / (KB * s.T);                 // ħω / k_B T
const eMode = (nu) => { const x = xOf(nu); return x < 1e-6 ? 1 : x / Math.expm1(x); };   // mean energy of a mode in units of k_B T
const sup = (n) => `${n}`.replace(/-/g, '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
const sci = (v) => { if (v === 0) return '0'; const e = Math.floor(Math.log10(v)); return e > -3 && e < 4 ? `${+v.toPrecision(3)}` : `${(v / 10 ** e).toFixed(1)} × 10${sup(e)}`; };

app.pointer((ev) => {
  const P = app.plotX;
  if ((ev.type === 'down' || ev.type === 'move') && P && ev.x > P.x0 - 4 && ev.x < P.x1 + 4 && ev.y > P.y0 && ev.y < P.y1) app.set({ nu: Math.min(NUMAX, Math.max(0.2, Math.round((((ev.x - P.x0) / (P.x1 - P.x0)) * NUMAX) * 10) / 10)) });
});

app.draw((g) => {
  const C = g.C, x = xOf(s.nu), nbar = 1 / Math.expm1(x), U = Math.exp(-x);
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [left, right] = g.split(full, [0.36, 0.64], 12, [0.36, 0.64]);
  const [latR, occR] = g.narrow ? g.cols(left, [1, 1], 8) : g.rows(left, [0.56, 0.44], 10);
  const [r1, r2, r3] = g.rows(right, [0.25, 0.25, 0.5], g.narrow ? 6 : 8);
  const lam = 299792458 / (s.nu * 1e14) * 1e9, vis = lam >= 380 && lam <= 750, mark = vis ? wavelengthCSS(lam) : C.orange;

  // ---------- allowed wavevectors ----------
  const lp = g.panel(latR, g.narrow ? 'Modes in a box' : 'Modes in a box: allowed wavevectors');
  const sz = Math.min(lp.w - 10, lp.h - 34), ox = lp.x + (lp.w - sz) / 2, oy = lp.y + sz + 2, step = sz / 26, kr = (s.nu / NUMAX) * sz * 0.96, dk = step * 1.1;
  let inShell = 0;
  g.clip({ x: ox - 2, y: lp.y - 2, w: sz + 4, h: sz + 4 }, () => {
    g.ctx.beginPath(); g.ctx.arc(ox, oy, kr + dk / 2, -Math.PI / 2, 0); g.ctx.arc(ox, oy, Math.max(0, kr - dk / 2), 0, -Math.PI / 2, true); g.ctx.closePath(); g.ctx.fillStyle = fade(C.orange, 0.2); g.ctx.fill();
    for (let i = 0; i <= 26; i++) for (let j = 0; j <= 26; j++) {
      const px = ox + i * step, py = oy - j * step, r = Math.hypot(i, j) * step, hit = Math.abs(r - kr) <= dk / 2;
      if (hit) inShell++;
      g.circle(px, py, hit ? 2.6 : 1.4, hit ? C.orange : fade(C.muted, 0.55));
    }
  });
  g.line(ox, oy, ox + sz, oy, C.rule, 1.2); g.line(ox, oy, ox, oy - sz, C.rule, 1.2);
  g.text('k_x', ox + sz, oy + 13, { size: 11, color: C.muted, align: 'right' }); g.text('k_y', ox - 4, oy - sz + 10, { size: 11, color: C.muted, align: 'right' });
  g.text(g.narrow ? `${inShell} points in the shell` : `shell k … k + dk: ${inShell} points in this plane`, lp.x + lp.w / 2, lp.y + lp.h - 1, { size: g.narrow ? 10 : 11.5, color: C.orange, align: 'center', weight: 600 });

  // ---------- photons in the chosen mode ----------
  const op = g.panel(occR, g.narrow ? 'Photons in one mode' : 'Photons in one mode at this frequency');
  const ax0 = g.axes(op, { x: [-0.6, 8.6], y: [0, 1.05], xt: [0, 2, 4, 6, 8], yt: [0, 0.5, 1], xl: 'n', padL: 28 });
  for (let n = 0; n <= 8; n++) { const pn = (1 - U) * U ** n; g.rect(ax0.X(n - 0.36), ax0.Y(pn), ax0.X(n + 0.36) - ax0.X(n - 0.36), ax0.Y(0) - ax0.Y(pn), { fill: fade(C.orange, 0.85), r: 2 }); }
  g.text(`mean ⟨n⟩ = ${sci(nbar)}`, ax0.p.x + ax0.p.w - 2, ax0.p.y + 12, { size: g.narrow ? 11 : 12, weight: 650, align: 'right', color: C.orange });
  g.text('p(n) = (1 − U) Uⁿ', ax0.p.x + ax0.p.w - 2, ax0.p.y + 28, { size: 11, align: 'right', color: C.muted });

  // ---------- three plots over the same frequency axis ----------
  const padL = 12, padR = 8;
  const stripe = (ax) => {
    // visible light as a faint band
    for (let nu = 4.0; nu < 7.9; nu += 0.1) g.rect(ax.X(nu), ax.p.y, ax.X(nu + 0.1) - ax.X(nu) + 0.6, ax.p.h, { fill: wavelengthCSS(2997.92458 / (nu + 0.05), 0.13) });
    g.line(ax.X(s.nu), ax.p.y, ax.X(s.nu), ax.p.y + ax.p.h, fade(C.orange, 0.95), 1.4, [3, 3]);
  };
  const p1 = g.panel(r1), a1 = g.axes(p1, { x: [0, NUMAX], y: [0, 1.08], padL, padR, padB: 2, padT: 2 });
  stripe(a1); g.curve(a1, (nu) => (nu / NUMAX) ** 2, 0, NUMAX, C.violet, 2.2);
  g.circle(a1.X(s.nu), a1.Y((s.nu / NUMAX) ** 2), 4, mark, C.bg, 1.5);
  g.text('Number of modes per frequency interval, ∝ ω²', a1.p.x + 8, a1.p.y + 12, { size: 11.5, color: C.violet, weight: 600 });

  const p2 = g.panel(r2), a2 = g.axes(p2, { x: [0, NUMAX], y: [0, 1.5], padL, padR, padB: 2, padT: 2 });
  stripe(a2);
  if (s.cl) g.curve(a2, () => 1, 0, NUMAX, fade(C.muted, 0.95), 1.6, { dash: [5, 4] });
  g.curve(a2, eMode, 0.01, NUMAX, C.teal, 2.2);
  g.circle(a2.X(s.nu), a2.Y(eMode(s.nu)), 4, mark, C.bg, 1.5);
  g.text('× mean energy of one mode, ⟨n⟩ ħω', a2.p.x + a2.p.w - 4, a2.Y(0.42), { size: 11.5, color: C.teal, weight: 600, align: 'right', halo: fade(C.panel, 0.85) });
  if (s.cl) g.text('classical: k_B T for every mode', a2.p.x + a2.p.w - 4, a2.Y(1) - 5, { size: 11, color: C.muted, align: 'right' });

  const p3 = g.panel(r3), a3 = g.axes(p3, { x: [0, NUMAX], y: [0, 1.5], xt: [0, 3, 6, 9, 12, 15], xl: g.narrow ? 'ν / 10¹⁴ Hz' : 'frequency ν / 10¹⁴ Hz', padL, padR, padT: 2 });
  app.plotX = { x0: a1.p.x, x1: a1.p.x + a1.p.w, y0: r1.y, y1: r3.y + r3.h };
  const W = (nu) => nu * nu * eMode(nu);
  let peak = 0; for (let nu = 0.05; nu <= 40; nu += 0.05) peak = Math.max(peak, W(nu));
  const numax = (2.821 * KB * s.T) / H / 1e14;
  stripe(a3);
  const fill = [[a3.X(0), a3.Y(0)]]; for (let i = 0; i <= 200; i++) { const nu = (NUMAX * i) / 200; fill.push([a3.X(nu), a3.Y(W(nu) / peak)]); } fill.push([a3.X(NUMAX), a3.Y(0)]);
  g.poly(fill, C.red, 0, { fill: fade(C.red, 0.16) });
  if (s.cl) g.curve(a3, (nu) => (nu * nu) / peak, 0, NUMAX, fade(C.muted, 0.95), 1.6, { dash: [5, 4] });
  g.curve(a3, (nu) => W(nu) / peak, 0, NUMAX, C.red, 2.6, { n: 300 });
  g.circle(a3.X(s.nu), a3.Y(W(s.nu) / peak), 4.5, mark, C.bg, 1.5);
  g.text('= energy density of the radiation (Planck)', a3.p.x + 8, a3.p.y + 12, { size: 11.5, color: C.red, weight: 600 });
  if (s.cl && numax < NUMAX * 0.75) g.text('classical: grows without limit', a3.p.x + a3.p.w - 4, a3.p.y + (g.narrow ? 28 : 12), { size: 11, color: C.muted, align: 'right' });
  if (numax < NUMAX) { g.line(a3.X(numax), a3.Y(1) - 4, a3.X(numax), a3.Y(1) + 6, C.red, 1.4); g.text(g.narrow ? 'ħω ≈ 2.8 k_B T' : 'maximum at ħω ≈ 2.8 k_B T', a3.X(numax) + (numax > NUMAX * 0.6 ? -6 : 6), a3.Y(1.1), { size: 11, color: C.red, align: numax > NUMAX * 0.6 ? 'right' : 'left' }); }

  app.readout(`<span><span class="k">ħω / k_B T</span><b>${x.toFixed(2)}</b></span><span><span class="k">⟨n⟩</span><b>${sci(nbar)}</b></span><span><span class="k">Wavelength</span><b>${lam >= 1000 ? `${(lam / 1000).toFixed(2)} µm` : `${lam.toFixed(0)} nm`}</b></span><span><span class="k">Total energy ∝ T⁴</span><b>${sci((s.T / 5800) ** 4)} × Sun</b></span><span class="tag">${x < 0.3 ? 'many photons per mode: classical regime' : x > 3 ? 'the mode is almost always empty' : 'about one quantum of thermal energy'}</span>`);
});
