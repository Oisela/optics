import { init, fade, rad, rng } from '../assets/kit.js';
import { makeView, drawBall, path3, dot3 } from '../assets/sphere.js';

const app = init({ slug: 'mixed-polarization', aspect: 16 / 9, narrowAspect: 0.54 });

const s = app.controls([
  { group: 'True state', color: 'blue', items: [
    { id: 'theta', type: 'range', label: 'θ on the sphere (0° = H, 180° = V)', min: 0, max: 180, step: 1, value: 60, unit: '°' },
    { id: 'phi', type: 'range', label: 'φ (phase between H and V)', min: 0, max: 360, step: 1, value: 40, unit: '°' },
    { id: 'p', type: 'range', label: 'Degree of polarization p (1 = fully, 0 = unpolarized)', min: 0, max: 1, step: 0.05, value: 1 },
  ] },
  { group: 'Measurement', color: 'orange', items: [
    { id: 'n', type: 'choice', label: 'Photons per measurement', options: [[10, '10'], [100, '100'], [1000, '1000'], [10000, '10 000']], value: 100 },
    { type: 'button', label: 'Measure again', primary: true, onClick: () => measure() },
  ] },
]);

const truth = () => { const th = rad(s.theta), ph = rad(s.phi); return [s.p * Math.sin(th) * Math.cos(ph), s.p * Math.sin(th) * Math.sin(ph), s.p * Math.cos(th)]; };
const rnd = rng(21);
function binom(n, pr) {
  if (n <= 200) { let k = 0; for (let i = 0; i < n; i++) if (rnd() < pr) k++; return k; }
  // normal approximation is fine for large n
  const u = Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  return Math.max(0, Math.min(n, Math.round(n * pr + Math.sqrt(n * pr * (1 - pr)) * u)));
}
let counts = [[0, 0], [0, 0], [0, 0]], est = [0, 0, 0], cloud = [], key = '', since = 0;
function measure() {
  const r = truth();
  counts = r.map((c) => { const k = binom(s.n, (1 + c) / 2); return [k, s.n - k]; });
  est = counts.map(([a, b]) => (a - b) / s.n);
  cloud.push(est); if (cloud.length > 40) cloud.shift();
  since = 0;
}
app.onReset(() => { cloud = []; measure(); });

const V = makeView(-0.62, 0.3);
let ball = { cx: 0, cy: 0, R: 1 };
app.pointer((ev) => { if (ev.type === 'move' && Math.hypot(ev.x - ball.cx, ev.y - ball.cy) < ball.R * 1.4) V.drag(ev.dx, ev.dy); });

app.draw((g, t, dt) => {
  const C = g.C, r = truth();
  const k = `${s.theta}|${s.phi}|${s.p}|${s.n}`;
  if (k !== key) { key = k; cloud = []; measure(); }
  since += dt; if (since > 1.6) measure();

  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [left, right] = g.split(full, [0.5, 0.5], 12, [0.52, 0.48]);

  // ---------- sphere ----------
  const p = g.panel(left, g.narrow ? 'The state as a point in the Poincaré sphere' : 'What goes in: the state of the beam, a point in the Poincaré sphere');
  const R = Math.min(p.w, p.h) * 0.4, cx = p.x + p.w / 2, cy = p.y + p.h / 2;
  ball = { cx, cy, R };
  drawBall(g, V, cx, cy, R, { px: '+', nx: '−', py: 'L', ny: 'R', pz: 'H', nz: 'V' });
  for (let i = 0; i < cloud.length - 1; i++) dot3(g, V, cx, cy, R, cloud[i], fade(C.orange, 0.35 + 0.45 * (i / cloud.length)), 3.2, { interior: true });
  path3(g, V, cx, cy, R, [[0, 0, 0], r], C.blue, 2.6, { interior: true });
  // drop lines to show the three coordinates
  path3(g, V, cx, cy, R, [[r[0], r[1], 0], r], fade(C.blue, 0.6), 1, { interior: true, dash: [3, 3] });
  path3(g, V, cx, cy, R, [[0, 0, 0], [r[0], r[1], 0]], fade(C.blue, 0.6), 1, { interior: true, dash: [3, 3] });
  dot3(g, V, cx, cy, R, r, C.blue, 6.5, { interior: true, label: 'true', lx: -34, ly: -8 });
  dot3(g, V, cx, cy, R, est, C.orange, 5.5, { interior: true, label: 'measured', lx: 10, ly: 14, glow: true });
  g.text('drag to turn', p.x + 2, p.y + p.h - 2, { size: 11, color: C.muted });
  if (!g.narrow) g.text('S₁: from − to +     S₂: from R to L     S₃: from V to H', p.x + p.w - 2, p.y + p.h - 2, { size: 11, color: C.muted, align: 'right' });
  g.legend(p.x + 2, p.y + 6, [[C.blue, g.narrow ? 'true state' : 'true state (you set it)'], [C.orange, g.narrow ? 'measured' : 'measured (calculated from the counts)']], { size: 11.5 });

  // ---------- the three measurements ----------
  const q = g.panel(right, g.narrow ? `Three measurements, ${s.n} photons each` : `What comes out: three measurements, ${s.n} photons each`);
  const rowsR = g.rows(q, [1, 1, 1], 8);
  const defs = [['S₁', '+', '−', 'diagonal against anti-diagonal', C.teal], ['S₂', 'L', 'R', 'left against right circular', C.violet], ['S₃', 'H', 'V', 'horizontal against vertical', C.red]];
  defs.forEach(([name, a, b, what, col], i) => {
    const rr = rowsR[i], [na, nb] = counts[i], y0 = rr.y + 16;
    g.text(g.narrow ? `${i + 1}: sort into ${a} and ${b}` : `Measurement ${i + 1}: sort the photons into ${a} and ${b}`, rr.x + 2, y0 - 4, { size: 12.5, weight: 650, color: col });
    if (!g.narrow) g.text(what, rr.x + rr.w - 2, y0 - 4, { size: 11, color: C.muted, align: 'right' });
    const bw = rr.w - 72, bh = Math.min(18, (rr.h - 48) / 2 - 3);
    [[a, na], [b, nb]].forEach(([lab, cnt], j) => {
      const y = y0 + 6 + j * (bh + 5);
      g.text(lab, rr.x + 12, y + bh - 2, { size: 12, weight: 650, align: 'center' });
      g.rect(rr.x + 26, y, bw, bh, { fill: fade(C.ruleStrong, 0.25), r: 3 });
      g.rect(rr.x + 26, y, bw * (cnt / s.n), bh, { fill: fade(col, j === 0 ? 1 : 0.55), r: 3 });
      // expected share
      const ex = rr.x + 26 + bw * ((1 + (j === 0 ? 1 : -1) * r[i]) / 2);
      g.line(ex, y - 2, ex, y + bh + 2, C.ink, 1.5);
      g.text(String(cnt), rr.x + 26 + bw + 6, y + bh - 2, { size: 11.5, mono: true });
    });
    g.text(`${name} = (${na} − ${nb}) / ${s.n} = ${est[i] >= 0 ? '+' : '−'}${Math.abs(est[i]).toFixed(2)}`, rr.x + 26, y0 + 6 + 2 * (bh + 5) + 13, { size: 13, weight: 650, color: col });
  });

  if (!g.narrow) g.text('white line on a bar: the share expected from the true state', q.x + q.w - 2, q.y + q.h - 2, { size: 11, color: C.muted, align: 'right' });
  const pm = Math.hypot(...est);
  app.readout(`<span><span class="k">True (S₁, S₂, S₃)</span><b>${r.map((v) => v.toFixed(2)).join(', ')}</b></span><span><span class="k">Measured</span><b>${est.map((v) => v.toFixed(2)).join(', ')}</b></span><span><span class="k">Measured p</span><b>${pm.toFixed(2)}</b></span><span class="tag">${s.p > 0.975 ? 'pure state: on the surface' : s.p < 0.025 ? 'unpolarized: at the centre' : 'mixed state: inside the sphere'}${pm > 1.005 ? ' · estimate outside the sphere' : ''}</span>`);
});
