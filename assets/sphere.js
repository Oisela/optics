// A small orthographic 3D view for unit spheres (Poincaré / Bloch sphere pictures).
// Vectors are [x, y, z] with z drawn upward. Lines behind the sphere centre are drawn faint and dashed.

import { fade, TAU } from './kit.js';

export function makeView(az = -0.6, el = 0.32) {
  const v = { az, el };
  v.project = ([x, y, z]) => {
    const ca = Math.cos(v.az), sa = Math.sin(v.az), ce = Math.cos(v.el), se = Math.sin(v.el);
    const x1 = x * ca - y * sa, y1 = x * sa + y * ca; // x1 points to the viewer before the tilt
    return { x: y1, y: z * ce - x1 * se, d: x1 * ce + z * se };
  };
  v.drag = (dx, dy) => { v.az += dx * 0.01; v.el = Math.max(-1.3, Math.min(1.3, v.el + dy * 0.01)); };
  return v;
}

// Polyline in 3D. o.interior: no front/back styling (for lines inside the ball).
export function path3(g, V, cx, cy, R, pts, color, width = 2, o = {}) {
  if (pts.length < 2) return;
  const pr = pts.map((p) => V.project(p));
  let run = [], runFront = null;
  const flush = () => {
    if (run.length > 1) {
      if (runFront || o.interior) g.poly(run, color, width, { dash: o.dash });
      else g.poly(run, fade(color, o.backAlpha ?? 0.35), Math.max(1, width * 0.75), { dash: o.backDash ?? [3, 4] });
    }
  };
  for (let i = 0; i < pr.length; i++) {
    const front = pr[i].d >= 0;
    const pt = [cx + pr[i].x * R, cy - pr[i].y * R];
    if (runFront === null) runFront = front;
    if (front !== runFront && !o.interior) { run.push(pt); flush(); run = [pt]; runFront = front; } else run.push(pt);
  }
  flush();
}

export function dot3(g, V, cx, cy, R, p, color, r = 6, o = {}) {
  const q = V.project(p);
  const x = cx + q.x * R, y = cy - q.y * R;
  const back = q.d < -0.02 && !o.interior;
  if (o.glow && !back) g.glow(x, y, r * 3.2, color, 0.55);
  g.circle(x, y, back ? r * 0.8 : r, back ? fade(color, 0.45) : color, g.C.bg, 1.5);
  if (o.label) g.text(o.label, x + (o.lx ?? 10), y + (o.ly ?? -9), { size: 12, weight: 650, color, halo: true });
  return { x, y, d: q.d };
}

export function circle3(axis, n = 96) {
  // Great circle perpendicular to a coordinate axis: 0 -> x, 1 -> y, 2 -> z
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a);
    pts.push(axis === 0 ? [0, c, s] : axis === 1 ? [c, 0, s] : [c, s, 0]);
  }
  return pts;
}

// The ball with its three great circles, axes and pole labels.
// labels: { px, nx, py, ny, pz, nz }; o.strong: axis index (0, 1, 2) of the great circle to emphasise.
export function drawBall(g, V, cx, cy, R, labels = {}, o = {}) {
  const C = g.C, ctx = g.ctx;
  const gr = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
  gr.addColorStop(0, fade(C.dark ? '#ffffff' : '#ffffff', C.dark ? 0.1 : 0.9));
  gr.addColorStop(1, fade(C.dark ? '#8aa0b8' : '#9fb0c4', C.dark ? 0.1 : 0.2));
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
  g.circle(cx, cy, R, null, C.ruleStrong, 1.3);
  for (let a = 0; a < 3; a++) {
    const strong = o.strong === a;
    path3(g, V, cx, cy, R, circle3(a), strong ? C.muted : C.ruleStrong, strong ? 1.6 : 1, { backAlpha: strong ? 0.5 : 0.45 });
  }
  const ends = [[[1, 0, 0], labels.px], [[-1, 0, 0], labels.nx], [[0, 1, 0], labels.py], [[0, -1, 0], labels.ny], [[0, 0, 1], labels.pz], [[0, 0, -1], labels.nz]];
  for (let a = 0; a < 3; a++) {
    const p = ends[2 * a][0], n = ends[2 * a + 1][0];
    path3(g, V, cx, cy, R, [n, [0, 0, 0], p], C.ruleStrong, 1, { interior: true, dash: [2, 4] });
  }
  for (const [p, label] of ends) {
    if (!label) continue;
    const q = V.project(p);
    const x = cx + q.x * R, y = cy - q.y * R;
    g.circle(x, y, 2.6, q.d >= 0 ? C.muted : fade(C.muted, 0.5));
    const len = Math.hypot(q.x, q.y) || 1;
    const ox = (q.x / len) * 15, oy = (-q.y / len) * 15;
    g.text(label, x + (len < 0.25 ? 12 : ox), y + (len < 0.25 ? -10 : oy), { size: 14, weight: 650, align: 'center', base: 'middle', color: q.d >= 0 ? C.ink : C.muted, halo: true });
  }
}
