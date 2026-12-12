import { init, TAU, fade, rad, deg, rng } from '../assets/kit.js';

const app = init({ slug: 'field-quadratures', aspect: 16 / 9, narrowAspect: 0.52 });

const s = app.controls([
  { group: 'Mean field', color: 'orange', items: [
    { id: 'e0', type: 'range', label: 'Amplitude E₀', min: 0.2, max: 1.4, step: 0.05, value: 1 },
    { id: 'phi', type: 'range', label: 'Phase φ', min: -180, max: 180, step: 5, value: 35, unit: '°' },
  ] },
  { group: 'Slow changes', color: 'violet', items: [
    { id: 'mod', type: 'choice', label: 'Kind', options: [['none', 'none'], ['am', 'amplitude'], ['pm', 'phase'], ['noise', 'noise']], value: 'none' },
    { id: 'depth', type: 'range', label: 'Depth', min: 0.05, max: 0.5, step: 0.05, value: 0.25, when: (st) => st.mod !== 'none' },
  ] },
]);

// Slow complex amplitude α(τ). Noise is a smooth random walk built from a few fixed sines.
const rnd = rng(11), NS = 7;
const noise = Array.from({ length: NS }, () => [0.6 + rnd() * 3.4, rnd() * TAU, 0.6 + rnd() * 3.4, rnd() * TAU]);
function alpha(tau) {
  const ph = rad(s.phi);
  let e = s.e0, p = ph, dx = 0, dy = 0;
  if (s.mod === 'am') e *= 1 + s.depth * Math.sin(tau * 1.3);
  if (s.mod === 'pm') p += s.depth * Math.sin(tau * 1.3);
  if (s.mod === 'noise') for (const [f1, p1, f2, p2] of noise) { dx += Math.sin(f1 * tau + p1); dy += Math.sin(f2 * tau + p2); }
  const k = (s.depth * s.e0 * 0.45) / Math.sqrt(NS / 2);
  return [e * Math.cos(p) + k * dx, e * Math.sin(p) + k * dy];
}

app.draw((g, t) => {
  const C = g.C, [X, Y] = alpha(t);
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [left, right] = g.split(full, [0.42, 0.58], 12, [0.44, 0.56]);
  const [fastR, slowR] = g.rows(right, [0.5, 0.5], 10);

  // ---------- pointer diagram ----------
  const p = g.panel(left, 'The pointer α: its length is the amplitude, its angle the phase');
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2, R = Math.min(p.w, p.h) * 0.44, u = R / 1.75;
  g.line(cx - R, cy, cx + R, cy, C.rule, 1.2); g.line(cx, cy - R, cx, cy + R, C.rule, 1.2);
  for (const r of [0.5, 1, 1.5]) g.circle(cx, cy, r * u, null, fade(C.ruleStrong, 0.35), 1);
  g.text('X', cx + R - 2, cy - 7, { size: 13, weight: 650, color: C.blue, align: 'right' });
  g.text('Y', cx + 8, cy - R + 12, { size: 13, weight: 650, color: C.red });
  // recent positions of the tip
  if (s.mod !== 'none') for (let i = 1; i <= 90; i++) { const [a, b] = alpha(t - i * 0.07); g.circle(cx + a * u, cy - b * u, 2, fade(C.violet, 0.5 * (1 - i / 90))); }
  const tx = cx + X * u, ty = cy - Y * u;
  g.line(tx, ty, tx, cy, fade(C.blue, 0.8), 1.2, [3, 3]); g.line(tx, ty, cx, ty, fade(C.red, 0.8), 1.2, [3, 3]);
  g.line(cx, cy, tx, cy, C.blue, 4); g.line(cx, cy, cx, ty, C.red, 4);
  g.arrow(cx, cy, tx, ty, C.ink, 2.6, 10);
  g.circle(tx, ty, 4, C.orange, C.bg, 1.5);
  const a0 = Math.atan2(Y, X), ar = Math.min(26, Math.hypot(X, Y) * u * 0.5);
  if (ar > 8) { g.ctx.beginPath(); g.ctx.arc(cx, cy, ar, 0, -a0, a0 > 0); g.ctx.strokeStyle = C.muted; g.ctx.lineWidth = 1.2; g.ctx.stroke(); g.text('φ', cx + (ar + 9) * Math.cos(a0 / 2), cy - (ar + 9) * Math.sin(a0 / 2) + 4, { size: 12, color: C.muted, align: 'center' }); }
  g.text('α', tx + 9 * Math.sign(X || 1), ty - 8 * Math.sign(Y || 1) + 4, { size: 14, weight: 650, align: 'center', halo: true });

  // ---------- the fast oscillation ----------
  const fp = g.panel(fastR, 'The real, fast wave for a few periods');
  const ax = g.axes(fp, { x: [0, 3], y: [-1.6, 1.6], padL: 6, padB: 18, grid: false });
  const w = TAU, ph0 = t * 2.2;
  g.curve(ax, (x) => X * Math.cos(w * x + ph0), 0, 3, fade(C.blue, 0.9), 1.6);
  g.curve(ax, (x) => -Y * Math.sin(w * x + ph0), 0, 3, fade(C.red, 0.9), 1.6);
  g.curve(ax, (x) => X * Math.cos(w * x + ph0) - Y * Math.sin(w * x + ph0), 0, 3, C.ink, 2.6);
  g.legend(ax.p.x + 4, ax.p.y + ax.p.h + 11, g.narrow ? [[C.blue, 'X cos ωt'], [C.red, '−Y sin ωt'], [C.ink, 'E']] : [[C.blue, 'X cos ωt'], [C.red, '−Y sin ωt'], [C.ink, 'sum E(t)']], { size: 11.5 });

  // ---------- the slow quadratures ----------
  const sp = g.panel(slowR, 'X and Y over a long time (not waves: the two coordinates of α)');
  const T = 12, a2 = g.axes(sp, { x: [-T, 0], y: [-1.75, 1.75], yt: [-1, 0, 1], padL: 26, padB: 18 });
  g.curve(a2, (x) => alpha(t + x)[0], -T, 0, C.blue, 2.2, { n: 260 });
  g.curve(a2, (x) => alpha(t + x)[1], -T, 0, C.red, 2.2, { n: 260 });
  g.circle(a2.X(0), a2.Y(X), 4, C.blue, C.bg, 1.5); g.circle(a2.X(0), a2.Y(Y), 4, C.red, C.bg, 1.5);
  g.text('now', a2.p.x + a2.p.w, a2.p.y + a2.p.h + 13, { size: 11, color: C.muted, align: 'right' });
  g.legend(a2.p.x + 4, a2.p.y + a2.p.h + 11, [[C.blue, 'X(t)'], [C.red, 'Y(t)']], { size: 11.5 });

  app.readout(`<span><span class="k">X</span><b>${X.toFixed(2)}</b></span><span><span class="k">Y</span><b>${Y.toFixed(2)}</b></span><span><span class="k">E₀ = |α|</span><b>${Math.hypot(X, Y).toFixed(2)}</b></span><span><span class="k">φ</span><b>${Math.round(deg(Math.atan2(Y, X)))}°</b></span>`);
});
