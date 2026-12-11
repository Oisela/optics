import { init, TAU, fade, clamp, deg } from '../assets/kit.js';
import { raster, hexRGB } from '../assets/field.js';

const app = init({ slug: 'gaussian-beam', aspect: 16 / 9, narrowAspect: 0.58 });
const ZMAX = 30; // half length of the picture in wavelengths

const z0of = () => Math.PI * s.w0 * s.w0;           // Rayleigh range in wavelengths
const s = app.controls([
  { group: 'Beam', color: 'blue', items: [
    { id: 'w0', type: 'range', label: 'Waist radius w₀', min: 1, max: 4, step: 0.1, value: 1.5, format: (v) => `${v.toFixed(1)} λ` },
    { id: 'view', type: 'choice', label: 'Show', options: [['wave', 'wave'], ['int', 'intensity']], value: 'wave' },
  ] },
  { group: 'Look at one plane', color: 'orange', items: [
    { id: 'z', type: 'range', label: 'Position z', min: -ZMAX, max: ZMAX, step: 0.1, value: 7.1, format: (v) => `${v.toFixed(1)} λ` },
    { type: 'button', label: '−z₀', onClick: () => app.set({ z: -Math.min(ZMAX, +z0of().toFixed(1)) }) },
    { type: 'button', label: 'waist', onClick: () => app.set({ z: 0 }) },
    { type: 'button', label: '+z₀', onClick: () => app.set({ z: Math.min(ZMAX, +z0of().toFixed(1)) }) },
  ] },
]);

// Beam parameters at z, all lengths in wavelengths (notation of the lecture notes).
function beam(z) {
  const z0 = z0of(), u = z / z0;
  return { z0, w: s.w0 * Math.sqrt(1 + u * u), invR: z / (z * z + z0 * z0), zeta: Math.atan(u) };
}

const ras = raster();
let pre = null;
const LUT = Float32Array.from({ length: 257 }, (_, i) => Math.pow(i / 256, 0.8));
function prepare(fw, fh) {
  const key = `${fw}|${fh}|${s.w0}`;
  if (pre && pre.key === key) return;
  pre = { key, cr: new Float32Array(fw * fh), sr: new Float32Array(fw * fh), A2: new Float32Array(fw * fh) };
  const scale = fw / (2 * ZMAX);
  for (let i = 0; i < fw; i++) {
    const z = (i + 0.5) / scale - ZMAX, b = beam(z);
    for (let j = 0; j < fh; j++) {
      const a = (fh / 2 - (j + 0.5)) / scale, A = (s.w0 / b.w) * Math.exp(-(a * a) / (b.w * b.w));
      // E = E0 (w0/w) exp(−a²/w²) exp[i(kz + k a²/2R − ζ)]
      const ph = TAU * z + Math.PI * a * a * b.invR - b.zeta, q = j * fw + i;
      pre.cr[q] = A * Math.cos(ph); pre.sr[q] = A * Math.sin(ph); pre.A2[q] = A * A;
    }
  }
}

app.pointer((ev) => {
  const F = app.fieldRect;
  if ((ev.type === 'down' || ev.type === 'move') && F && ev.x > F.x - 6 && ev.x < F.x + F.w + 6 && ev.y > F.y && ev.y < F.y + F.h) {
    app.set({ z: clamp(Math.round((((ev.x - F.x) / F.w) * 2 - 1) * ZMAX * 10) / 10, -ZMAX, ZMAX) });
  }
});

app.draw((g, t) => {
  const C = g.C, b = beam(s.z), z0 = b.z0, theta = 1 / (Math.PI * s.w0);
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [L, Rcol] = g.narrow ? g.rows(full, [0.7, 0.3], 8) : g.cols(full, [0.74, 0.26], 12);
  const [fieldR, curvR, gouyR] = g.rows(L, g.narrow ? [0.46, 0.24, 0.3] : [0.56, 0.2, 0.24], g.narrow ? 6 : 8);
  const [profR, phasR] = g.narrow ? g.cols(Rcol, [0.56, 0.44], 8) : g.rows(Rcol, [0.5, 0.5], 10);
  const padL = 34, padR = 6;

  // ---------- side view ----------
  const p = g.panel(fieldR, g.narrow ? 'Side view (lengths in wavelengths)' : 'Side view of the beam (all lengths in wavelengths λ)');
  const F = { x: p.x + padL, y: p.y, w: p.w - padL - padR, h: p.h };
  app.fieldRect = F;
  const os = F.w * F.h < 180000 ? 2 : 1;   // finer raster while the picture is small
  const fw = Math.round(F.w * os), fh = Math.round(F.h * os), scale = F.w / (2 * ZMAX), cy = F.y + F.h / 2;
  const X = (z) => F.x + ((z + ZMAX) / (2 * ZMAX)) * F.w, Y = (a) => cy - a * scale, aMax = F.h / 2 / scale;
  prepare(fw, fh);
  const data = ras.size(fw, fh), bg = hexRGB(C.panel), pos = hexRGB(C.blue), neg = hexRGB(C.red), hot = hexRGB(C.dark ? '#ffe9b0' : '#b9500f');
  const wt = TAU * 0.6 * t, ct = Math.cos(wt), st = Math.sin(wt), wave = s.view === 'wave', { cr, sr, A2 } = pre;
  for (let q = 0, o = 0; q < fw * fh; q++, o += 4) {
    let a, col;
    if (wave) { const v = cr[q] * ct + sr[q] * st; a = LUT[Math.min(256, (Math.abs(v) * 256) | 0)]; col = v >= 0 ? pos : neg; }
    else { a = LUT[Math.min(256, (A2[q] * 256) | 0)]; col = hot; }
    data[o] = bg[0] + (col[0] - bg[0]) * a; data[o + 1] = bg[1] + (col[1] - bg[1]) * a; data[o + 2] = bg[2] + (col[2] - bg[2]) * a; data[o + 3] = 255;
  }
  ras.draw(g, F);
  for (const a of [-10, 0, 10]) if (Math.abs(a) < aMax) g.text(`${a}`, F.x - 6, Y(a), { size: 11, color: C.muted, align: 'right', base: 'middle' });
  g.text('a / λ', p.x, F.y + F.h - 3, { size: 11, color: C.muted });

  g.clip(F, () => {
    // far-field cone and beam radius
    for (const sg of [1, -1]) {
      g.line(X(-ZMAX), Y(sg * theta * -ZMAX), X(ZMAX), Y(sg * theta * ZMAX), fade(C.muted, 0.8), 1, [5, 4]);
      const pts = []; for (let i = 0; i <= 160; i++) { const z = -ZMAX + (2 * ZMAX * i) / 160; pts.push([X(z), Y(sg * beam(z).w)]); }
      g.poly(pts, C.ink, 1.6);
    }
    // Rayleigh range
    for (const sg of [-1, 1]) if (z0 < ZMAX) {
      g.line(X(sg * z0), F.y, X(sg * z0), F.y + F.h, fade(C.teal, 0.9), 1.2, [3, 4]);
      g.text(sg < 0 ? '−z₀' : '+z₀', X(sg * z0) + 4, F.y + F.h - 7, { size: 11.5, color: C.teal, weight: 600, halo: fade(C.panel, 0.8) });
    }
    // waist
    g.line(X(0), Y(-s.w0), X(0), Y(s.w0), C.ink, 1.4);
    g.line(X(0) - 4, Y(s.w0), X(0) + 4, Y(s.w0), C.ink, 1.4); g.line(X(0) - 4, Y(-s.w0), X(0) + 4, Y(-s.w0), C.ink, 1.4);
    g.text('2w₀', X(0) + 6, Y(0) + 4, { size: 11.5, weight: 600, halo: fade(C.panel, 0.8) });
    // the chosen plane: wavefront through (z, 0) and its centre of curvature
    const xz = X(s.z), ext = Math.min(aMax * 0.96, 1.7 * b.w);
    g.line(xz, F.y, xz, F.y + F.h, fade(C.orange, 0.55), 1, [2, 4]);
    const front = []; for (let i = -40; i <= 40; i++) { const a = (ext * i) / 40; front.push([X(s.z - 0.5 * a * a * b.invR), Y(a)]); }
    g.poly(front, C.orange, 2.6);
    if (Math.abs(b.invR) > 1e-4) {
      const zc = s.z - 1 / b.invR;
      if (Math.abs(zc) < ZMAX) {
        const e = front[front.length - 1];
        g.line(X(zc), Y(0), e[0], e[1], fade(C.orange, 0.8), 1, [4, 3]);
        g.circle(X(zc), Y(0), 3.5, C.orange, C.bg, 1.2);
        g.text('R', (X(zc) + e[0]) / 2, (Y(0) + e[1]) / 2 - 6, { size: 12, color: C.orange, weight: 700, align: 'center', halo: fade(C.panel, 0.8) });
      }
    }
    g.circle(xz, Y(b.w), 3.5, C.orange, C.bg, 1.2); g.circle(xz, Y(-b.w), 3.5, C.orange, C.bg, 1.2);
  });
  g.text('w(z)', X(ZMAX * 0.82), Y(beam(ZMAX * 0.82).w) - 7, { size: 11.5, weight: 600, align: 'center', halo: fade(C.panel, 0.8) });
  if (theta * ZMAX * 0.6 < aMax * 0.9) g.text('angle θ', X(-ZMAX * 0.93), Y(-theta * ZMAX * 0.93) + 14, { size: 11, color: C.muted, halo: fade(C.panel, 0.8) });

  // ---------- curvature and Gouy phase along z ----------
  const zMarks = (ax) => {
    for (const sg of [-1, 1]) if (z0 < ZMAX) g.line(ax.X(sg * z0), ax.p.y, ax.X(sg * z0), ax.p.y + ax.p.h, fade(C.teal, 0.8), 1.2, [3, 4]);
    g.line(ax.X(s.z), ax.p.y, ax.X(s.z), ax.p.y + ax.p.h, fade(C.orange, 0.9), 1.3, [3, 3]);
  };
  const cp = g.panel(curvR), cm = 0.5 / z0;
  const ax1 = g.axes(cp, { x: [-ZMAX, ZMAX], y: [-cm * 1.25, cm * 1.25], yt: [0], padL, padR, padB: 2, padT: 2 });
  zMarks(ax1);
  g.curve(ax1, (z) => beam(z).invR, -ZMAX, ZMAX, C.violet, 2.2, { n: 320 });
  g.circle(ax1.X(s.z), ax1.Y(b.invR), 4.5, C.orange, C.bg, 1.5);
  g.text('Wavefront curvature 1/R(z)', ax1.p.x + 8, ax1.p.y + 12, { size: 11.5, color: C.violet, weight: 600 });
  if (z0 < ZMAX) g.text('strongest at ±z₀', ax1.p.x + ax1.p.w - 6, ax1.p.y + ax1.p.h - 5, { size: 11, color: C.muted, align: 'right' });

  const gp = g.panel(gouyR);
  const ax2 = g.axes(gp, { x: [-ZMAX, ZMAX], y: [-100, 100], xt: [-30, -20, -10, 0, 10, 20, 30], yt: [-90, 0, 90], yfmt: (v) => `${v}°`, xl: g.narrow ? null : 'z / λ', padL, padR, padB: g.narrow ? 18 : 24, padT: 2 });
  zMarks(ax2);
  g.curve(ax2, (z) => deg(beam(z).zeta), -ZMAX, ZMAX, C.blue, 2.2, { n: 320 });
  g.circle(ax2.X(s.z), ax2.Y(deg(b.zeta)), 4.5, C.orange, C.bg, 1.5);
  g.text('Gouy phase ζ(z)', ax2.p.x + 8, ax2.p.y + 12, { size: 11.5, color: C.blue, weight: 600 });

  // ---------- profile in the chosen plane ----------
  const pp = g.panel(profR, g.narrow ? 'Profile at z' : 'Intensity across the beam at z');
  const aR = Math.max(6, Math.min(16, 2.6 * b.w)), axP = g.axes(pp, { x: [-aR, aR], y: [0, 1.08], xt: [-Math.round(aR * 0.75), 0, Math.round(aR * 0.75)], yt: [0, 0.5, 1], xl: 'a / λ', padL: 30 });
  const peak = (s.w0 / b.w) ** 2, I = (a) => peak * Math.exp((-2 * a * a) / (b.w * b.w));
  g.curve(axP, (a) => Math.exp((-2 * a * a) / (s.w0 * s.w0)), -aR, aR, fade(C.muted, 0.9), 1.3, { dash: [4, 4], n: 200 });
  const fill = [[axP.X(-aR), axP.Y(0)]]; for (let i = 0; i <= 120; i++) { const a = -aR + (2 * aR * i) / 120; fill.push([axP.X(a), axP.Y(I(a))]); } fill.push([axP.X(aR), axP.Y(0)]);
  g.poly(fill, C.orange, 0, { fill: fade(C.orange, 0.18) });
  g.curve(axP, I, -aR, aR, C.orange, 2.4, { n: 200 });
  const yw = axP.Y(peak * Math.exp(-2));
  if (b.w < aR) {
    g.line(axP.X(-b.w), yw, axP.X(b.w), yw, C.ink, 1.3); g.line(axP.X(-b.w), yw - 4, axP.X(-b.w), yw + 4, C.ink, 1.3); g.line(axP.X(b.w), yw - 4, axP.X(b.w), yw + 4, C.ink, 1.3);
    g.text('2w', axP.X(0), yw - 5, { size: 11.5, weight: 600, align: 'center' });
  }
  if (!g.narrow) g.legend(axP.p.x + 6, axP.p.y + 6, [[fade(C.muted, 0.9), 'at the waist']], { size: 11 });

  // ---------- phase on the axis against a plane wave ----------
  const hp = g.panel(phasR, 'Phase on the axis');
  const pr = Math.min(hp.w * 0.4, hp.h * 0.42), px = hp.x + hp.w / 2, py = hp.y + hp.h * 0.52;
  g.circle(px, py, pr, null, C.rule, 1.2);
  g.line(px - pr, py, px + pr, py, fade(C.ruleStrong, 0.4), 1); g.line(px, py - pr, px, py + pr, fade(C.ruleStrong, 0.4), 1);
  g.arrow(px, py, px + pr, py, fade(C.muted, 0.95), 2);
  // relative phase −ζ: before the waist the pointer is turned forward, behind it backward
  const ang = -b.zeta, len = pr * Math.max(0.16, s.w0 / b.w);
  if (Math.abs(ang) > 0.03) { g.ctx.beginPath(); g.ctx.arc(px, py, pr * 0.3, 0, -ang, ang > 0); g.ctx.strokeStyle = C.blue; g.ctx.lineWidth = 1.5; g.ctx.stroke(); }
  g.arrow(px, py, px + len * Math.cos(ang), py - len * Math.sin(ang), C.blue, 2.6);
  g.text('plane wave', px + pr, py + (ang < 0 ? -7 : 15), { size: 11, color: C.muted, align: 'right' });
  g.text(`ζ = ${deg(b.zeta).toFixed(0)}°`, px, hp.y + hp.h - 2, { size: 12, color: C.blue, weight: 650, align: 'center' });

  const Rz = Math.abs(b.invR) < 1e-4 ? '∞' : `${(1 / b.invR).toFixed(1)} λ`;
  app.readout(`<span><span class="k">z₀ = πw₀²/λ</span><b>${z0.toFixed(1)} λ</b></span><span><span class="k">θ = λ/πw₀</span><b>${deg(theta).toFixed(1)}°</b></span><span><span class="k">w(z)</span><b>${b.w.toFixed(2)} λ</b></span><span><span class="k">R(z)</span><b>${Rz}</b></span><span><span class="k">ζ(z)</span><b>${deg(b.zeta).toFixed(1)}°</b></span><span><span class="k">Intensity on the axis</span><b>${(peak * 100).toFixed(0)} %</b></span><span class="tag">${Math.abs(s.z) < 0.05 ? 'at the waist: flat wavefront' : Math.abs(Math.abs(s.z) - z0) < 0.35 ? 'one Rayleigh range from the waist' : Math.abs(s.z) > 3 * z0 ? 'far field: spherical wave from the waist' : Math.abs(s.z) < z0 ? 'inside the Rayleigh range' : 'beyond the Rayleigh range'}</span>`);
});
