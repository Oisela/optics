import { init, TAU, fade, rad, rng } from '../assets/kit.js';
import { raster, hexRGB } from '../assets/field.js';

const app = init({ slug: 'phase-space', aspect: 16 / 9, narrowAspect: 0.58 });
const N = 150, RPS = 4.2;   // image size, half width of the phase-space window

const s = app.controls([
  { group: 'State of the mode', color: 'orange', items: [
    { id: 'st', type: 'choice', label: 'State', options: [['vac', 'vacuum'], ['coh', 'coherent'], ['fock', 'number'], ['th', 'thermal']], value: 'coh' },
    { id: 'a', type: 'range', label: 'Amplitude |α|', min: 0, max: 3, step: 0.1, value: 2, when: (v) => v.st === 'coh' },
    { id: 'ph', type: 'range', label: 'Phase φ', min: 0, max: 360, step: 1, value: 40, unit: '°', when: (v) => v.st === 'coh' },
    { id: 'n', type: 'range', label: 'Photon number n', min: 1, max: 6, step: 1, value: 1, format: (v) => `${v}`, when: (v) => v.st === 'fock' },
    { id: 'nb', type: 'range', label: 'Mean photon number n̄', min: 0.1, max: 4, step: 0.1, value: 1, when: (v) => v.st === 'th' },
  ] },
  { group: 'Which quadrature', color: 'teal', items: [
    { id: 'chi', type: 'range', label: 'Phase angle χ', min: 0, max: 360, step: 1, value: 0, unit: '°' },
    { id: 'run', type: 'check', label: 'Let χ run (χ = ωt)', value: true, url: false },
  ] },
]);

const laguerre = (n, x) => { let l0 = 1, l1 = 1 - x; if (n === 0) return 1; for (let k = 1; k < n; k++) { const l2 = ((2 * k + 1 - x) * l1 - k * l0) / (k + 1); l0 = l1; l1 = l2; } return l1; };
const hermite = (n, x) => { let h0 = 1, h1 = 2 * x; if (n === 0) return 1; for (let k = 1; k < n; k++) { const h2 = 2 * x * h1 - 2 * k * h0; h0 = h1; h1 = h2; } return h1; };
const fact = (n) => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; };
// variance of every quadrature and the centre of the state (vacuum variance 1/4)
function state() {
  if (s.st === 'coh') return { v: 0.25, x0: s.a * Math.cos(rad(s.ph)), y0: s.a * Math.sin(rad(s.ph)), nbar: s.a * s.a, dn: s.a, g2: s.a > 0 ? '1' : '–' };
  if (s.st === 'fock') return { v: (2 * s.n + 1) / 4, x0: 0, y0: 0, nbar: s.n, dn: 0, g2: (1 - 1 / s.n).toFixed(2) };
  if (s.st === 'th') return { v: (2 * s.nb + 1) / 4, x0: 0, y0: 0, nbar: s.nb, dn: Math.sqrt(s.nb * (s.nb + 1)), g2: '2' };
  return { v: 0.25, x0: 0, y0: 0, nbar: 0, dn: 0, g2: '–' };
}
// probability density of one quadrature value x (the state is centred, the mean is added outside)
function marginal(x, S) {
  if (s.st !== 'fock') return Math.exp((-x * x) / (2 * S.v)) / Math.sqrt(TAU * S.v);
  const h = hermite(s.n, Math.SQRT2 * x); return (Math.sqrt(2 / Math.PI) * h * h * Math.exp(-2 * x * x)) / (2 ** s.n * fact(s.n));
}

const ras = raster();
let pre = null;
function prepare(S) {
  const key = [s.st, s.a, s.ph, s.n, s.nb].join('|');
  if (pre && pre.key === key) return pre;
  const W = new Float32Array(N * N); let max = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (RPS * (2 * i + 1 - N)) / N - S.x0, y = (RPS * (N - 1 - 2 * j)) / N - S.y0, r2 = x * x + y * y;
    // Wigner function; for a number state (2/π)(−1)ⁿ Lₙ(4r²) e^{−2r²}
    const w = s.st === 'fock' ? (2 / Math.PI) * (s.n % 2 ? -1 : 1) * laguerre(s.n, 4 * r2) * Math.exp(-2 * r2) : Math.exp(-r2 / (2 * S.v)) / (TAU * S.v);
    W[j * N + i] = w; if (Math.abs(w) > max) max = Math.abs(w);
  }
  // table of the cumulative distribution, to turn uniform random numbers into measured values
  const M = 600, cdf = new Float32Array(M + 1); let sum = 0;
  for (let i = 0; i <= M; i++) { cdf[i] = sum; sum += marginal(-6 + (12 * (i + 0.5)) / M, S); }
  for (let i = 0; i <= M; i++) cdf[i] /= sum;
  pre = { key, W, max, cdf, M }; return pre;
}
function invCdf(u, P) { let lo = 0, hi = P.M; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P.cdf[m] < u) lo = m; else hi = m; } return -6 + (12 * (lo + (u - P.cdf[lo]) / Math.max(1e-9, P.cdf[hi] - P.cdf[lo]))) / P.M; }
const rnd = rng(3), CLOUD = Array.from({ length: 700 }, () => [rnd() * 360, rnd()]);

app.draw((g, t, dt) => {
  const C = g.C, S = state(), P = prepare(S);
  if (s.run) app.set({ chi: (s.chi + dt * 36) % 360 });
  const c = Math.cos(rad(s.chi)), sn = Math.sin(rad(s.chi)), mean = S.x0 * c + S.y0 * sn, sd = Math.sqrt(S.v);
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  let psR, mR, fR;
  if (g.narrow) { const [a, b] = g.rows(full, [0.5, 0.5], 8); [psR, mR] = g.cols(a, [0.56, 0.44], 8); fR = b; }
  else { const [a, b] = g.cols(full, [0.4, 0.6], 12); psR = a; [mR, fR] = g.rows(b, [0.42, 0.58], 10); }

  // ---------- phase space ----------
  const pp = g.panel(psR, g.narrow ? 'Phase space' : 'Phase space of the two quadratures');
  const sz = Math.min(pp.w, pp.h), R = { x: pp.x + (pp.w - sz) / 2, y: pp.y + (pp.h - sz) / 2, w: sz, h: sz }, ox = R.x + sz / 2, oy = R.y + sz / 2, u = sz / (2 * RPS);
  const data = ras.size(N, N), bg = hexRGB(C.panel), pos = hexRGB(C.orange), neg = hexRGB(C.blue);
  for (let q = 0, o = 0; q < N * N; q++, o += 4) {
    const w = P.W[q] / P.max, a = Math.min(1, Math.pow(Math.abs(w), 0.7)) * 0.9, col = w >= 0 ? pos : neg;
    data[o] = bg[0] + (col[0] - bg[0]) * a; data[o + 1] = bg[1] + (col[1] - bg[1]) * a; data[o + 2] = bg[2] + (col[2] - bg[2]) * a; data[o + 3] = 255;
  }
  ras.draw(g, R, 8);
  g.line(R.x, oy, R.x + sz, oy, fade(C.ruleStrong, 0.6), 1); g.line(ox, R.y, ox, R.y + sz, fade(C.ruleStrong, 0.6), 1);
  g.text('X', R.x + sz - 4, oy + 13, { size: 11.5, color: C.muted, align: 'right' }); g.text('Y', ox + 5, R.y + 12, { size: 11.5, color: C.muted });
  // circle of one standard deviation
  g.ctx.setLineDash([4, 3]); g.circle(ox + S.x0 * u, oy - S.y0 * u, sd * u, null, fade(C.ink, 0.7), 1.2); g.ctx.setLineDash([]);
  if (s.st === 'coh' && s.a > 0.05) g.arrow(ox, oy, ox + S.x0 * u, oy - S.y0 * u, C.ink, 1.6, 7);
  g.clip(R, () => {
    g.line(ox - c * sz, oy + sn * sz, ox + c * sz, oy - sn * sz, C.teal, 1.8);
    g.line(ox + S.x0 * u, oy - S.y0 * u, ox + mean * c * u, oy - mean * sn * u, fade(C.ink, 0.5), 1, [3, 3]);
    g.line(ox + (mean - sd) * c * u, oy - (mean - sd) * sn * u, ox + (mean + sd) * c * u, oy - (mean + sd) * sn * u, C.teal, 5);
  });
  g.text('E(χ)', ox + c * sz * 0.44 - sn * 12, oy - sn * sz * 0.44 - c * 12 + 4, { size: 11.5, color: C.teal, weight: 700, align: 'center', halo: fade(C.panel, 0.8) });

  // ---------- distribution of the measured values ----------
  const mp = g.panel(mR, g.narrow ? 'Results for E(χ)' : 'Distribution of the results when E(χ) is measured');
  let pm = 0; for (let x = -5; x <= 5; x += 0.05) pm = Math.max(pm, marginal(x, S));
  const a1 = g.axes(mp, { x: [-4.5, 4.5], y: [0, pm * 1.15], xt: [-4, -2, 0, 2, 4], xl: g.narrow ? null : 'E', padL: 8, padB: g.narrow ? 18 : 24, grid: false });
  const fl = [[a1.X(-4.5), a1.Y(0)]]; for (let i = 0; i <= 180; i++) { const x = -4.5 + (9 * i) / 180; fl.push([a1.X(x), a1.Y(marginal(x - mean, S))]); } fl.push([a1.X(4.5), a1.Y(0)]);
  g.poly(fl, C.teal, 2, { fill: fade(C.teal, 0.22) });
  g.line(a1.X(mean), a1.p.y, a1.X(mean), a1.p.y + a1.p.h, fade(C.ink, 0.6), 1, [3, 3]);
  const yb = a1.Y(pm * 1.07); g.line(a1.X(mean - sd), yb, a1.X(mean + sd), yb, C.ink, 1.4); g.line(a1.X(mean - sd), yb - 3, a1.X(mean - sd), yb + 3, C.ink, 1.4); g.line(a1.X(mean + sd), yb - 3, a1.X(mean + sd), yb + 3, C.ink, 1.4);
  g.text(`ΔE = ${sd.toFixed(2)}`, a1.X(mean + sd) + 6 > a1.p.x + a1.p.w - 60 ? a1.X(mean - sd) - 6 : a1.X(mean + sd) + 6, yb + 4, { size: 11.5, weight: 650, align: a1.X(mean + sd) + 6 > a1.p.x + a1.p.w - 60 ? 'right' : 'left' });

  // ---------- the field over one period ----------
  const fp = g.panel(fR, g.narrow ? 'The field over one period' : 'The field over one period: mean value and single measurements');
  const a2 = g.axes(fp, { x: [0, 360], y: [-4.5, 4.5], xt: [0, 90, 180, 270, 360], yt: [-4, -2, 0, 2, 4], xl: 'χ / °', padL: 28, xfmt: (v) => `${v}` });
  const m = (x) => S.x0 * Math.cos(rad(x)) + S.y0 * Math.sin(rad(x));
  const band = []; for (let i = 0; i <= 120; i++) band.push([a2.X(i * 3), a2.Y(m(i * 3) + sd)]); for (let i = 120; i >= 0; i--) band.push([a2.X(i * 3), a2.Y(m(i * 3) - sd)]);
  g.poly(band, C.orange, 0, { fill: fade(C.orange, 0.15), close: true });
  g.clip(a2.p, () => { for (const [x, uu] of CLOUD) g.circle(a2.X(x), a2.Y(m(x) + invCdf(uu, P)), 1.5, fade(C.teal, 0.55)); });
  g.curve(a2, m, 0, 360, C.orange, 2, { n: 180 });
  g.line(a2.X(s.chi), a2.p.y, a2.X(s.chi), a2.p.y + a2.p.h, fade(C.teal, 0.95), 1.4, [3, 3]);
  g.line(a2.X(s.chi), a2.Y(mean - sd), a2.X(s.chi), a2.Y(mean + sd), C.teal, 5);

  const prod = S.v * S.v;
  app.readout(`<span><span class="k">⟨n⟩</span><b>${+S.nbar.toFixed(2)}</b></span><span><span class="k">Δn</span><b>${+S.dn.toFixed(2)}</b></span><span><span class="k">⟨X⟩, ⟨Y⟩</span><b>${S.x0.toFixed(2)}, ${S.y0.toFixed(2)}</b></span><span><span class="k">(ΔX)² = (ΔY)²</span><b>${S.v.toFixed(2)}</b></span><span><span class="k">(ΔX)²(ΔY)² ≥ 1/16</span><b>${prod.toFixed(3)}</b></span><span><span class="k">g⁽²⁾(0)</span><b>${S.g2}</b></span><span class="tag">${s.st === 'vac' ? 'no photons, but the field still fluctuates' : s.st === 'coh' ? 'a displaced vacuum: minimum uncertainty' : s.st === 'fock' ? 'no phase: the mean field is zero' : 'no phase, and more noise than the vacuum'}</span>`);
});
