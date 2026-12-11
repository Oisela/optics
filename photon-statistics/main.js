import { init, fade, rng } from '../assets/kit.js';

const app = init({ slug: 'photon-statistics', aspect: 16 / 9, narrowAspect: 0.74 });

const s = app.controls([
  { group: 'Light', color: 'orange', items: [
    { id: 'n', type: 'range', label: 'Mean photon number n̄ per measurement', min: 1, max: 12, step: 1, value: 4, format: (v) => `${v}` },
  ] },
  { group: 'Experiment', color: 'blue', items: [
    { id: 'mode', type: 'choice', label: 'Speed', options: [['watch', 'watch each measurement'], ['fast', 'collect fast']], value: 'watch', url: false },
  ] },
]);

const NH = 64, KEEP = 60;
const rnd = rng(7);
const fact = (n) => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; };
const STATES = [
  { key: 'fock', color: 'teal', title: 'Fock state |n⟩: exactly n photons, every time', short: 'Fock state |n⟩',
    P: (n) => (n === s.n ? 1 : 0), draw: () => s.n, variance: () => 0 },
  { key: 'coh', color: 'blue', title: 'Coherent state |α⟩ (ideal laser): Poisson distribution', short: 'Coherent state |α⟩',
    P: (n) => (Math.exp(-s.n) * s.n ** n) / fact(n), variance: () => s.n,
    draw: () => { const L = Math.exp(-s.n); let k = 0, p = 1; do { k++; p *= rnd(); } while (p > L); return k - 1; } },
  { key: 'th', color: 'red', title: 'Thermal state (one mode of a hot body): Bose–Einstein distribution', short: 'Thermal state',
    P: (n) => s.n ** n / (1 + s.n) ** (n + 1), variance: () => s.n * (s.n + 1),
    draw: () => Math.floor(Math.log(1 - rnd()) / Math.log(s.n / (1 + s.n))) },
];
for (const st of STATES) { st.hist = new Float64Array(NH); st.recent = []; st.count = 0; st.sum = 0; st.sq = 0; }
let key = '', acc = 0, shift = 0;
function reset() { for (const st of STATES) { st.hist.fill(0); st.recent = []; st.count = 0; st.sum = 0; st.sq = 0; } acc = 0; }
app.onReset(reset);
function measure(show) {
  for (const st of STATES) {
    const n = st.draw(); st.hist[Math.min(NH - 1, n)]++; st.count++; st.sum += n; st.sq += n * n;
    if (show) { st.recent.push(n); if (st.recent.length > KEEP) st.recent.shift(); }
  }
}

app.draw((g, t, dt) => {
  const C = g.C;
  if (key !== `${s.n}`) { key = `${s.n}`; reset(); }
  const every = s.mode === 'fast' ? 0.04 : 0.16;
  acc += dt;
  while (acc >= every) { acc -= every; measure(true); if (s.mode === 'fast') for (let i = 0; i < 40; i++) measure(false); }
  shift = acc / every;

  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const rows = g.rows(full, [1, 1, 1], g.narrow ? 8 : 10);
  const nMax = Math.min(NH - 2, Math.round(3.2 * s.n + 7));
  STATES.forEach((st, r) => {
    const col = C[st.color], p = g.panel(rows[r], g.narrow ? st.short : st.title);
    const [strip, histR] = g.cols(p, g.narrow ? [0.5, 0.5] : [0.58, 0.42], g.narrow ? 6 : 14);

    // ---------- the last measurements, newest on the right ----------
    const nb = g.narrow ? 22 : 44, bw = strip.w / nb, top = Math.max(10, Math.min(nMax, 2.2 * s.n + 5)), pitch = Math.min(7, (strip.h - 6) / top), rad = Math.max(1.3, Math.min(2.6, pitch * 0.42));
    g.line(strip.x, strip.y + strip.h - 1, strip.x + strip.w, strip.y + strip.h - 1, C.rule, 1.2);
    g.clip(strip, () => {
      const list = st.recent;
      for (let i = 0; i < Math.min(list.length, nb + 1); i++) {
        const n = list[list.length - 1 - i], x = strip.x + strip.w - (i + 0.5 - (1 - shift)) * bw - bw * 0.0;
        for (let k = 0; k < n; k++) { const y = strip.y + strip.h - 5 - k * pitch; if (y < strip.y) break; g.circle(x, y, rad, fade(col, i === 0 ? 1 : 0.8)); }
        if (n === 0) g.line(x - 2, strip.y + strip.h - 5, x + 2, strip.y + strip.h - 5, fade(C.muted, 0.5), 1);
      }
    });
    // the mean as a line across the strip
    const ym = strip.y + strip.h - 5 - (s.n - 0.5) * pitch;
    g.line(strip.x, ym, strip.x + strip.w, ym, fade(C.ink, 0.35), 1, [4, 4]);
    if (r === 0 && !g.narrow) g.text('each column: the photons counted in one measurement, the newest on the right', strip.x, strip.y + 10, { size: 11, color: C.muted });

    // ---------- histogram against the prediction ----------
    let pm = 0; for (let n = 0; n <= nMax; n++) pm = Math.max(pm, st.P(n));
    const ax = g.axes(histR, { x: [-0.7, nMax + 0.7], y: [0, pm * 1.18], xt: [0, Math.round(nMax / 4), Math.round(nMax / 2), Math.round((3 * nMax) / 4), nMax], xl: g.narrow ? null : 'n', padL: 8, padB: 18, padT: 2, grid: false, xfmt: (v) => `${v}` });
    const w = (ax.X(1) - ax.X(0)) * 0.78;
    for (let n = 0; n <= nMax; n++) {
      const f = st.count ? st.hist[n] / st.count : 0;
      if (f > 0) g.rect(ax.X(n) - w / 2, ax.Y(Math.min(f, pm * 1.18)), w, ax.Y(0) - ax.Y(Math.min(f, pm * 1.18)), { fill: fade(col, 0.75), r: 1.5 });
      const y = ax.Y(st.P(n)); g.line(ax.X(n) - w / 2 - 1, y, ax.X(n) + w / 2 + 1, y, C.ink, 1.6);
    }
    const mean = st.count ? st.sum / st.count : 0, vr = st.count ? st.sq / st.count - mean * mean : 0;
    {
      const tx = ax.p.x + ax.p.w - 2, ty = ax.p.y + 10;
      g.text(`(Δn)² = ${vr.toFixed(vr < 10 ? 2 : 1)}`, tx, ty, { size: g.narrow ? 11 : 12, weight: 650, color: col, align: 'right', halo: fade(C.panel, 0.85) });
      g.text(`theory ${st.variance()}`, tx, ty + 15, { size: 11, color: C.muted, align: 'right', halo: fade(C.panel, 0.85) });
    }
  });

  const th = STATES[2], co = STATES[1];
  app.readout(`<span><span class="k">Measurements</span><b>${co.count}</b></span><span><span class="k">n̄</span><b>${s.n}</b></span><span><span class="k">Δn Fock</span><b>0</b></span><span><span class="k">Δn coherent = √n̄</span><b>${Math.sqrt(s.n).toFixed(2)}</b></span><span><span class="k">Δn thermal = √(n̄(n̄+1))</span><b>${Math.sqrt(s.n * (s.n + 1)).toFixed(2)}</b></span><span class="tag">bars: measured, black lines: predicted</span>`);
});
