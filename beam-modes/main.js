import { init, TAU, fade, deg } from '../assets/kit.js';
import { raster, hexRGB } from '../assets/field.js';

const app = init({ slug: 'beam-modes', aspect: 16 / 9, narrowAspect: 0.6 });
const N = 168, HALF = 4;   // image size in pixels, half width of the window in units of w₀

const idx = (id, label, min, max, value, when) => ({ id, type: 'range', label, min, max, step: 1, value, format: (v) => `${v}`, when });
const s = app.controls([
  { group: 'Beam family', color: 'blue', items: [
    { id: 'fam', type: 'choice', label: 'Family', options: [['hg', 'Hermite-Gauss'], ['lg', 'Laguerre-Gauss'], ['bessel', 'Bessel']], value: 'hg' },
    idx('hm', 'Index m (nodes along x)', 0, 4, 2, (v) => v.fam === 'hg'),
    idx('hn', 'Index n (nodes along y)', 0, 4, 1, (v) => v.fam === 'hg'),
    idx('ll', 'Radial index l (dark rings)', 0, 3, 0, (v) => v.fam === 'lg'),
    idx('lm', 'Azimuthal index m (twist)', -4, 4, 1, (v) => v.fam === 'lg'),
    idx('bm', 'Order m (twist)', 0, 4, 0, (v) => v.fam === 'bessel'),
    { id: 'kr', type: 'range', label: 'Radial wave number k_r', min: 1, max: 6, step: 0.1, value: 3, format: (v) => `${v.toFixed(1)} / w₀`, when: (v) => v.fam === 'bessel' },
  ] },
  { group: 'Along the beam', color: 'orange', items: [
    { id: 'z', type: 'range', label: 'Position z', min: -2, max: 2, step: 0.02, value: 0, format: (v) => `${v.toFixed(2)} z₀` },
  ] },
]);

// Physicists' Hermite polynomial H_n and associated Laguerre polynomial L_l^a.
function hermite(n, x) { let h0 = 1, h1 = 2 * x; if (n === 0) return 1; for (let k = 1; k < n; k++) { const h2 = 2 * x * h1 - 2 * k * h0; h0 = h1; h1 = h2; } return h1; }
function laguerre(l, a, x) { let l0 = 1, l1 = 1 + a - x; if (l === 0) return 1; for (let k = 1; k < l; k++) { const l2 = ((2 * k + 1 + a - x) * l1 - (k + a) * l0) / (k + 1); l0 = l1; l1 = l2; } return l1; }
// Bessel function of integer order from its integral form, tabulated once per order.
const jTab = new Map();
function besselJ(m, x) {
  let tab = jTab.get(m);
  if (!tab) {
    tab = new Float32Array(2201);
    for (let i = 0; i <= 2200; i++) { const xi = i * 0.02; let sum = 0; for (let k = 0; k < 96; k++) { const tau = ((k + 0.5) * Math.PI) / 96; sum += Math.cos(m * tau - xi * Math.sin(tau)); } tab[i] = sum / 96; }
    jTab.set(m, tab);
  }
  const f = Math.min(2199.99, x / 0.02), i = Math.floor(f);
  return tab[i] + (tab[i + 1] - tab[i]) * (f - i);
}

const sub = (n) => `${n}`.replace(/-/g, '₋').replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[d]);
let pre = null;
function prepare() {
  const key = [s.fam, s.hm, s.hn, s.ll, s.lm, s.bm, s.kr, s.z].join('|');
  if (pre && pre.key === key) return pre;
  const u = s.z, w = Math.sqrt(1 + u * u), curv = u / (1 + u * u), zeta = Math.atan(u);
  const ur = new Float32Array(N * N), ui = new Float32Array(N * N);
  let max = 0, jc = N / 2;
  for (let j = 0; j < N; j++) {
    const y = (HALF * (N - 1 - 2 * j)) / N;
    for (let i = 0; i < N; i++) {
      const x = (HALF * (2 * i + 1 - N)) / N, r2 = x * x + y * y, phi = Math.atan2(y, x);
      let A, ph;
      if (s.fam === 'hg') {
        // (w₀/w) H_m(√2 x/w) H_n(√2 y/w) exp(−a²/w²) exp[i(k a²/2R − (m+n+1) ζ)]
        A = (1 / w) * hermite(s.hm, (Math.SQRT2 * x) / w) * hermite(s.hn, (Math.SQRT2 * y) / w) * Math.exp(-r2 / (w * w));
        ph = r2 * curv - (s.hm + s.hn + 1) * zeta;
      } else if (s.fam === 'lg') {
        // (w₀/w) (√2 a/w)^|m| L_l^|m|(2a²/w²) exp(−a²/w²) exp[i(mφ + k a²/2R − (2l+|m|+1) ζ)]
        const rho2 = r2 / (w * w), am = Math.abs(s.lm);
        A = (1 / w) * Math.pow(2 * rho2, am / 2) * laguerre(s.ll, am, 2 * rho2) * Math.exp(-rho2);
        ph = s.lm * phi + r2 * curv - (2 * s.ll + am + 1) * zeta;
      } else {
        // J_m(k_r a) exp(i m φ): the same in every plane
        A = besselJ(s.bm, s.kr * Math.sqrt(r2)); ph = s.bm * phi;
      }
      const q = j * N + i; ur[q] = A * Math.cos(ph); ui[q] = A * Math.sin(ph);
      if (Math.abs(A) > max) { max = Math.abs(A); jc = j; }
    }
  }
  // Brightness refers to the waist, so that the dimming of a spreading beam stays visible.
  const ref = s.fam === 'bessel' ? max : max * w;
  for (let q = 0; q < N * N; q++) { ur[q] /= ref; ui[q] /= ref; }
  if (s.fam !== 'hg') jc = N / 2;
  pre = { key, ur, ui, jc: Math.min(N - 1, Math.round(jc)), w, zeta };
  return pre;
}

const rasI = raster(), rasF = raster(), rasP = raster();
const LUT = Float32Array.from({ length: 257 }, (_, i) => Math.pow(i / 256, 0.62));

app.draw((g, t) => {
  const C = g.C, P = prepare(), { ur, ui } = P;
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  let rI, rF, rP, rCut, rInfo;
  if (g.narrow) {
    const [a, b, c] = g.rows(full, [0.39, 0.39, 0.22], 8);
    [rI, rF] = g.cols(a, [1, 1], 8); [rP, rCut] = g.cols(b, [1, 1], 8); rInfo = c;
  } else {
    const [a, b] = g.rows(full, [0.63, 0.37], 12);
    [rI, rF, rP] = g.cols(a, [1, 1, 1], 12); [rCut, rInfo] = g.cols(b, [0.6, 0.4], 12);
  }

  // ---------- the three images ----------
  const wt = TAU * 0.3 * t, ct = Math.cos(wt), st = Math.sin(wt);
  const bg = hexRGB(C.panel), pos = hexRGB(C.blue), neg = hexRGB(C.red), hot = hexRGB(C.dark ? '#ffe9b0' : '#b9500f');
  const dI = rasI.size(N, N), dF = rasF.size(N, N), dP = rasP.size(N, N);
  const c1 = Math.cos(2.0944), s1 = Math.sin(2.0944);
  for (let q = 0, o = 0; q < N * N; q++, o += 4) {
    const a2 = ur[q] * ur[q] + ui[q] * ui[q], amp = Math.sqrt(a2);
    const aI = LUT[Math.min(256, (a2 * 256) | 0)];
    dI[o] = bg[0] + (hot[0] - bg[0]) * aI; dI[o + 1] = bg[1] + (hot[1] - bg[1]) * aI; dI[o + 2] = bg[2] + (hot[2] - bg[2]) * aI; dI[o + 3] = 255;
    const v = ur[q] * ct + ui[q] * st, aF = LUT[Math.min(256, (Math.abs(v) * 256) | 0)], col = v >= 0 ? pos : neg;   // Re(u e^{−iωt})
    dF[o] = bg[0] + (col[0] - bg[0]) * aF; dF[o + 1] = bg[1] + (col[1] - bg[1]) * aF; dF[o + 2] = bg[2] + (col[2] - bg[2]) * aF; dF[o + 3] = 255;
    // phase arg(u) − ωt as a colour, shown only where there is light
    const aP = Math.min(1, amp * 3.2), cs = amp > 1e-6 ? v / amp : 1, sn = amp > 1e-6 ? (ui[q] * ct - ur[q] * st) / amp : 0;
    const pr = 40 + 200 * (0.5 + 0.5 * cs), pg = 40 + 200 * (0.5 + 0.5 * (cs * c1 + sn * s1)), pb = 40 + 200 * (0.5 + 0.5 * (cs * c1 - sn * s1));
    dP[o] = bg[0] + (pr - bg[0]) * aP; dP[o + 1] = bg[1] + (pg - bg[1]) * aP; dP[o + 2] = bg[2] + (pb - bg[2]) * aP; dP[o + 3] = 255;
  }
  const place = (r, title, ras) => {
    const p = g.panel(r, title), sz = Math.min(p.w, p.h), R = { x: p.x + (p.w - sz) / 2, y: p.y + (p.h - sz) / 2, w: sz, h: sz };
    ras.draw(g, R, 8); return R;
  };
  const RI = place(rI, g.narrow ? 'Intensity' : 'Intensity |u|²', rasI);
  place(rF, g.narrow ? 'Field now' : 'Field at this instant', rasF);
  const RP = place(rP, 'Phase', rasP);
  // beam radius w(z) and the line of the cut
  const pxPer = RI.w / (2 * HALF);
  if (s.fam !== 'bessel') { g.ctx.setLineDash([3, 4]); g.circle(RI.x + RI.w / 2, RI.y + RI.h / 2, P.w * pxPer, null, fade(C.ink, 0.55), 1); g.ctx.setLineDash([]); g.text('w(z)', RI.x + RI.w / 2 + P.w * pxPer * 0.72 + 3, RI.y + RI.h / 2 - P.w * pxPer * 0.72 - 3, { size: 10.5, color: C.muted }); }
  const yc = RI.y + ((P.jc + 0.5) / N) * RI.h;
  g.line(RI.x, yc, RI.x + RI.w, yc, fade(C.orange, 0.8), 1, [5, 4]);
  // colour wheel for the phase
  const wr = Math.max(9, RP.w * 0.055), wx = RP.x + RP.w - wr - 7, wy = RP.y + wr + 7;
  for (let k = 0; k < 36; k++) {
    const a0 = (k / 36) * TAU, cs = Math.cos(a0), sn = Math.sin(a0);
    g.ctx.beginPath(); g.ctx.moveTo(wx, wy); g.ctx.arc(wx, wy, wr, -a0 - 0.1, -a0 + 0.1); g.ctx.closePath();
    g.ctx.fillStyle = `rgb(${40 + 200 * (0.5 + 0.5 * cs)},${40 + 200 * (0.5 + 0.5 * (cs * c1 + sn * s1))},${40 + 200 * (0.5 + 0.5 * (cs * c1 - sn * s1))})`; g.ctx.fill();
  }
  g.circle(wx, wy, wr * 0.45, C.panel);
  g.text('0', wx + wr + 3, wy + 4, { size: 10, color: C.muted, halo: fade(C.panel, 0.7) }); g.text('π', wx - wr - 3, wy + 4, { size: 10, color: C.muted, align: 'right', halo: fade(C.panel, 0.7) });

  // ---------- cut through the beam ----------
  const cp = g.panel(rCut, g.narrow ? 'Cut along the line' : 'Cut along the dashed line: intensity and field');
  const ax = g.axes(cp, { x: [-HALF, HALF], y: [-1.08, 1.08], xt: [-4, -2, 0, 2, 4], yt: [-1, 0, 1], xl: 'x / w₀', padL: g.narrow ? 22 : 30 });
  const row = P.jc * N, pix = (x) => Math.min(N - 1, Math.max(0, Math.round(((x / HALF + 1) * N - 1) / 2)));
  const fill = [[ax.X(-HALF), ax.Y(0)]];
  for (let i = 0; i < N; i++) { const x = (HALF * (2 * i + 1 - N)) / N, q = row + i; fill.push([ax.X(x), ax.Y(ur[q] * ur[q] + ui[q] * ui[q])]); }
  fill.push([ax.X(HALF), ax.Y(0)]);
  g.poly(fill, C.orange, 1.6, { fill: fade(C.orange, 0.2) });
  g.curve(ax, (x) => { const q = row + pix(x); return ur[q] * ct + ui[q] * st; }, -HALF, HALF, C.blue, 2.2, { n: N - 1 });
  if (!g.narrow) g.legend(rCut.x + rCut.w - 138, rCut.y + 16, [[C.orange, 'intensity'], [C.blue, 'field']], { size: 11 });

  // ---------- what this mode is ----------
  const ip = g.panel(rInfo), gouyN = s.fam === 'hg' ? s.hm + s.hn + 1 : s.fam === 'lg' ? 2 * s.ll + Math.abs(s.lm) + 1 : 0;
  const name = s.fam === 'hg' ? `HG${sub(s.hm)}${sub(s.hn)}` : s.fam === 'lg' ? `LG  l = ${s.ll}, m = ${s.lm}` : `Bessel J${sub(s.bm)}`;
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const lines = s.fam === 'hg'
    ? [`${plural(s.hm, 'node line')} across x, ${s.hn} across y`, `Gouy phase (m+n+1) ζ = ${gouyN} × ${deg(P.zeta).toFixed(0)}°`, `Beam radius w = ${P.w.toFixed(2)} w₀`, s.hm + s.hn === 0 ? 'This is the Gaussian beam.' : 'Neighbouring lobes swing in opposite directions.']
    : s.fam === 'lg'
      ? [`${plural(s.ll, 'dark ring')}, phase winds ${Math.abs(s.lm)} × 2π`, `Gouy phase (2l+|m|+1) ζ = ${gouyN} × ${deg(P.zeta).toFixed(0)}°`, `Beam radius w = ${P.w.toFixed(2)} w₀`, s.lm === 0 ? 'No twist, no orbital angular momentum.' : `Orbital angular momentum ${s.lm === 1 ? '' : s.lm === -1 ? '−' : s.lm < 0 ? `−${-s.lm}` : s.lm}ħ per photon`]
      : ['The same picture in every plane:', 'this beam does not spread.', s.bm === 0 ? 'Bright centre, no twist.' : `Dark centre, ${s.bm === 1 ? '' : s.bm}ħ per photon`, 'Every ring carries about the same power.'];
  const fs = g.narrow ? 11.5 : 12.5, lh = Math.min(22, (ip.h - 30) / lines.length);
  g.text(name, ip.x + 4, ip.y + 18, { size: g.narrow ? 16 : 20, weight: 700, color: C.blue });
  lines.forEach((l, i) => g.text(l, ip.x + 4, ip.y + (g.narrow ? 36 : 42) + i * lh, { size: fs, color: i === 3 ? C.muted : C.ink }));

  app.readout(`<span><span class="k">Mode</span><b>${name.replace('  ', ' ')}</b></span><span><span class="k">z</span><b>${s.z.toFixed(2)} z₀</b></span>${s.fam === 'bessel' ? `<span><span class="k">k_r</span><b>${s.kr.toFixed(1)} / w₀</b></span>` : `<span><span class="k">w(z)</span><b>${P.w.toFixed(2)} w₀</b></span><span><span class="k">Gouy phase</span><b>${gouyN} × ${deg(P.zeta).toFixed(1)}° = ${(gouyN * deg(P.zeta)).toFixed(0)}°</b></span>`}<span class="tag">${s.fam === 'bessel' ? 'non-diffracting, but needs infinite power' : Math.abs(s.z) < 0.01 ? 'at the waist: flat phase' : 'same shape, only wider and with a curved phase'}</span>`);
});
