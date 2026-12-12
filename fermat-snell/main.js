import { init, TAU, fade, clamp, deg } from '../assets/kit.js';

const app = init({ slug: 'fermat-snell', aspect: 16 / 9, narrowAspect: 0.54 });

const s = app.controls([
  { group: 'Media', color: 'blue', items: [
    { id: 'n1', type: 'range', label: 'Index above, n₁', min: 1, max: 2.5, step: 0.05, value: 1 },
    { id: 'n2', type: 'range', label: 'Index below, n₂', min: 1, max: 2.5, step: 0.05, value: 1.5 },
  ] },
  { group: 'Trial path', color: 'orange', items: [
    { id: 'y', type: 'range', label: 'Crossing point y₁', min: -0.2, max: 2.2, step: 0.01, value: 0.7 },
    { type: 'button', label: 'Go to the fastest path', primary: true, onClick: () => { target = best(); } },
  ] },
]);

// Geometry as in the lecture notes: A is x₁ above the interface, B is x₂ below it and y_tot to the right.
const X1 = 1, X2 = 1, YT = 2, LAM = 0.11, NP = 21, SPAN = 0.5;
const opl = (y) => s.n1 * Math.hypot(X1, y) + s.n2 * Math.hypot(X2, YT - y);
function best() {
  let a = -0.2, b = 2.2;
  for (let i = 0; i < 60; i++) { const m1 = a + (b - a) / 3, m2 = b - (b - a) / 3; if (opl(m1) < opl(m2)) b = m2; else a = m1; }
  return (a + b) / 2;
}
let target = null, scene = null;
app.pointer((ev) => {
  if (!scene || ev.type === 'hover' || ev.type === 'up') return;
  if (Math.abs(ev.y - scene.iy) < 60 && ev.x > scene.x && ev.x < scene.x + scene.w) { target = null; app.set({ y: clamp(Math.round(((ev.x - scene.ox) / scene.u) * 100) / 100, -0.2, 2.2) }); }
});

app.draw((g, t, dt) => {
  const C = g.C;
  if (target != null) { const d = target - s.y; if (Math.abs(d) < 0.006) { app.set({ y: Math.round(target * 100) / 100 }); target = null; } else app.set({ y: s.y + d * Math.min(1, dt * 5) }); }
  const yb = best(), L = opl(s.y), Lb = opl(yb);
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [left, right] = g.split(full, [0.5, 0.5], 12, [0.46, 0.54]);
  const [oplR, phR] = g.rows(right, [0.5, 0.5], 10);

  // ---------- the two media ----------
  const p = g.panel(left, 'Which way from A to B?');
  const u = Math.min(p.w / 2.9, p.h / 2.5), ox = p.x + (p.w - 2 * u) / 2, iy = p.y + p.h / 2;
  scene = { x: p.x, w: p.w, ox, u, iy };
  const shade = (n) => fade(C.blue, 0.05 + 0.13 * (n - 1));
  g.rect(p.x, p.y, p.w, iy - p.y, { fill: shade(s.n1), r: 6 }); g.rect(p.x, iy, p.w, p.y + p.h - iy, { fill: shade(s.n2), r: 6 });
  g.line(p.x, iy, p.x + p.w, iy, C.ruleStrong, 1.5);
  g.text(`n₁ = ${s.n1.toFixed(2)}`, p.x + p.w - 6, p.y + 16, { size: 12, color: C.blue, align: 'right', weight: 600 });
  g.text(`n₂ = ${s.n2.toFixed(2)}`, p.x + p.w - 6, p.y + p.h - 8, { size: 12, color: C.blue, align: 'right', weight: 600 });
  const A = [ox, iy - X1 * u], B = [ox + YT * u, iy + X2 * u], T = [ox + s.y * u, iy], Bt = [ox + yb * u, iy];
  g.line(T[0], iy - 46, T[0], iy + 46, fade(C.muted, 0.7), 1, [3, 3]);
  // the neighbouring paths whose arrows are added in the lower right panel
  for (let i = 0; i < NP; i++) { const yy = s.y + ((i - (NP - 1) / 2) / (NP - 1)) * SPAN; g.poly([A, [ox + yy * u, iy], B], fade(C.violet, 0.3), 1); }
  g.poly([A, Bt, B], C.green, 2.4); g.poly([A, T, B], C.orange, 2.4);
  // racing pulses: both leave A together, speed c/n in each medium
  const period = Math.max(L, Lb) * 1.25, d = (t * 1.1) % period;
  const pulse = (X, col) => {
    const l1 = s.n1 * Math.hypot(X1, (X[0] - ox) / u), tot = l1 + s.n2 * Math.hypot(X2, YT - (X[0] - ox) / u);
    const q = Math.min(d, tot), f = q < l1 ? q / l1 : 1, f2 = q < l1 ? 0 : (q - l1) / (tot - l1);
    const x = q < l1 ? A[0] + (X[0] - A[0]) * f : X[0] + (B[0] - X[0]) * f2, y = q < l1 ? A[1] + (X[1] - A[1]) * f : X[1] + (B[1] - X[1]) * f2;
    g.glow(x, y, 13, col, 0.9); g.circle(x, y, 3.4, col);
  };
  pulse(Bt, C.green); pulse(T, C.orange);
  for (const [P, name] of [[A, 'A'], [B, 'B']]) { g.circle(P[0], P[1], 5, C.ink); g.text(name, P[0] - 12, P[1] + (name === 'A' ? -8 : 16), { size: 14, weight: 700 }); }
  g.circle(T[0], iy, 6, C.orange, C.bg, 2);
  // angles to the normal at the trial point
  const th1 = Math.atan2(s.y, X1), th2 = Math.atan2(YT - s.y, X2);
  g.text(`θ₁ = ${Math.round(deg(th1))}°`, T[0] + (s.y > 0 ? -8 : 8), iy - 30, { size: 11.5, color: C.orange, align: s.y > 0 ? 'right' : 'left', halo: true });
  g.text(`θ₂ = ${Math.round(deg(th2))}°`, T[0] + (YT - s.y > 0 ? 8 : -8), iy + 38, { size: 11.5, color: C.orange, align: YT - s.y > 0 ? 'left' : 'right', halo: true });
  if (!g.narrow) g.text('drag the crossing point', p.x + 4, iy - 6, { size: 11, color: C.muted });
  g.text(g.narrow ? 'violet: paths next to yours' : 'thin violet lines: the paths next to yours', p.x + 4, p.y + p.h - 8, { size: 11, color: C.violet });

  // ---------- optical path length ----------
  const op = g.panel(oplR, 'Optical path length for every crossing point');
  const lo = Lb, hi = Math.max(opl(-0.2), opl(2.2));
  const ax = g.axes(op, { x: [-0.2, 2.2], y: [lo - (hi - lo) * 0.12, hi], xt: [0, 0.5, 1, 1.5, 2], xl: 'y₁', padL: 12 });
  g.curve(ax, opl, -0.2, 2.2, C.ink, 2.2);
  g.line(ax.X(yb), ax.p.y, ax.X(yb), ax.p.y + ax.p.h, fade(C.green, 0.9), 1.3, [3, 3]);
  g.circle(ax.X(yb), ax.Y(Lb), 5, C.green, C.bg, 1.5); g.circle(ax.X(s.y), ax.Y(L), 5.5, C.orange, C.bg, 1.5);
  g.text('minimum', ax.X(yb) + 8, ax.Y(Lb) - 8, { size: 11.5, color: C.green, weight: 600 });

  // ---------- neighbouring paths as pointers ----------
  const pp = g.panel(phR, g.narrow ? 'One arrow per violet path, added tip to tail' : 'One arrow per violet path. Its direction is the phase (travel time) of that path.');
  const span = SPAN, chain = [[0, 0]];
  for (let i = 0; i < NP; i++) {
    const yy = s.y + ((i - (NP - 1) / 2) / (NP - 1)) * span, ph = (TAU * (opl(yy) - L)) / LAM;
    const last = chain[chain.length - 1]; chain.push([last[0] + Math.cos(ph), last[1] + Math.sin(ph)]);
  }
  const end = chain[NP], len = Math.hypot(end[0], end[1]);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of chain) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const barW = 14, area = { x: pp.x + 4, y: pp.y + 4, w: pp.w - barW - 60, h: pp.h - 8 };
  const sc = Math.min(area.w / NP, area.h / Math.max(6, y1 - y0 + 1));
  const cx = area.x + area.w / 2 - ((x0 + x1) / 2) * sc, cy = area.y + area.h / 2 + ((y0 + y1) / 2) * sc;
  const Q = ([x, y]) => [cx + x * sc, cy - y * sc];
  for (let i = 0; i < NP; i++) g.arrow(...Q(chain[i]), ...Q(chain[i + 1]), fade(C.violet, 0.85), 1.5, Math.min(6, sc * 0.5));
  g.arrow(...Q(chain[0]), ...Q(end), C.ink, 2.6, 9);
  // strength of the sum
  const bx = pp.x + pp.w - barW - 4, frac = len / NP;
  g.rect(bx, pp.y + 4, barW, pp.h - 22, { fill: fade(C.ruleStrong, 0.25), r: 4 });
  g.rect(bx, pp.y + 4 + (pp.h - 22) * (1 - frac), barW, (pp.h - 22) * frac, { fill: C.violet, r: 4 });
  g.text('sum', bx + barW / 2, pp.y + pp.h - 4, { size: 11, color: C.muted, align: 'center' });
  const lined = frac > 0.8, curled = frac < 0.35;
  g.text(lined ? 'Almost the same travel time: the arrows line up. Long sum, light goes here.' : curled ? 'Travel time changes from path to path: the arrows curl up and cancel.' : 'The arrows begin to turn against each other.', pp.x + 2, pp.y + pp.h - 4, { size: g.narrow ? 10.5 : 11.5, color: lined ? C.green : C.muted, weight: lined ? 650 : 400 });
  if (!g.narrow) g.text('black arrow = all arrows added', pp.x + 2, pp.y + 10, { size: 11, color: C.muted });

  const a = s.n1 * Math.sin(th1), b = s.n2 * Math.sin(th2);
  app.readout(`<span><span class="k">OPL trial</span><b>${L.toFixed(3)}</b></span><span><span class="k">OPL minimum</span><b>${Lb.toFixed(3)}</b></span><span><span class="k">n₁ sin θ₁</span><b>${a.toFixed(3)}</b></span><span><span class="k">n₂ sin θ₂</span><b>${b.toFixed(3)}</b></span><span class="tag">${Math.abs(s.y - yb) < 0.015 ? 'Snell’s law holds: this is the real ray' : `trial is ${(((L - Lb) / Lb) * 100).toFixed(1)} % slower`}</span>`);
});
