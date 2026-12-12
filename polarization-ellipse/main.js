import { init, TAU, fade, rad, deg } from '../assets/kit.js';

const app = init({ slug: 'polarization-ellipse', aspect: 16 / 9, narrowAspect: 0.56 });

const s = app.controls([
  { group: 'Components', color: 'blue', items: [
    { id: 'mix', type: 'range', label: 'How much of the field is in y (0° = only x, 90° = only y)', min: 0, max: 90, step: 1, value: 45, unit: '°' },
    { id: 'phi', type: 'range', label: 'Phase φ: shift between the x part and the y part', min: -180, max: 180, step: 5, value: 60, unit: '°' },
  ] },
  { group: 'View', color: 'orange', items: [
    { id: 'comp', type: 'check', label: 'Show the x part and the y part', value: true },
  ] },
]);

app.draw((g, t) => {
  const C = g.C, a = Math.cos(rad(s.mix)), b = Math.sin(rad(s.mix)), phi = rad(s.phi), wt = t * 1.7;
  // Field at phase u = kz − ωt: (a cos u, b cos(u + φ)); the convention of the lecture notes.
  const Ex = (u) => a * Math.cos(u), Ey = (u) => b * Math.cos(u + phi);
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [left, right] = g.split(full, [0.6, 0.4], 12, [0.5, 0.5]);

  // ---------- the wave in space (oblique view) ----------
  const p = g.panel(left, g.narrow ? 'The electric field: two parts and their sum' : 'The electric field in space: first its two parts, then their sum');
  const A = Math.min(p.h * 0.33, p.w * 0.165), z0 = p.x + A * 0.9 + 8, z1 = p.x + p.w - A * 0.75 - 6, cy = p.y + p.h * 0.52;
  const turns = g.narrow ? 2 : 2.6, K = (turns * TAU) / (z1 - z0);
  // x points up, y points out of the page toward the lower left, z to the right.
  const yx = -0.62, yy = 0.5;
  const P = (z, x, y) => [z + y * A * yx, cy - x * A + y * A * yy];
  g.arrow(...P(z0 - 4, 0, 0), ...P(z1 + A * 0.55, 0, 0), C.ruleStrong, 1.3, 8);
  g.text('z', P(z1 + A * 0.55, 0, 0)[0] + 2, cy - 7, { size: 12, color: C.muted });
  const N = 220, cx = [], cyv = [], sum = [];
  for (let i = 0; i <= N; i++) {
    const z = z0 + ((z1 - z0) * i) / N, u = K * (z - z0) - wt;
    cx.push(P(z, Ex(u), 0)); cyv.push(P(z, 0, Ey(u))); sum.push(P(z, Ex(u), Ey(u)));
  }
  // thin field arrows from the axis to the sum curve
  // With the parts shown, the picture reads from left to right: two parts go in, their sum comes out.
  const iS = s.comp ? Math.round(N * 0.4) : 0;
  for (let i = iS; i <= N; i += 5) g.line(...P(z0 + ((z1 - z0) * i) / N, 0, 0), ...sum[i], fade(C.ink, 0.22), 1);
  if (s.comp) {
    g.poly(cyv.slice(0, iS + 1), C.red, 2.2); g.poly(cx.slice(0, iS + 1), C.blue, 2.2);
    g.poly(cyv.slice(iS), fade(C.red, 0.55), 1.2, { dash: [4, 4] }); g.poly(cx.slice(iS), fade(C.blue, 0.55), 1.2, { dash: [4, 4] });
    const zs = z0 + (z1 - z0) * 0.4;
    g.line(zs, cy - A * 1.5, zs, cy + A * 1.25, fade(C.muted, 0.5), 1, [2, 5]);
    g.text('x part', z0, cy - A * 1.5 + 4, { size: 12, color: C.blue, weight: 700 });
    g.text('y part', z0 + 52, cy - A * 1.5 + 4, { size: 12, color: C.red, weight: 700 });
    g.text('the two added: the field E', zs + 8, cy - A * 1.5 + 4, { size: 12, color: C.ink, weight: 700 });
  }
  g.poly(sum.slice(iS), C.ink, 2.6);
  if (!g.narrow) g.text('Both parts belong to the electric field. The magnetic field is not drawn.', p.x + 2, p.y + p.h - 2, { size: 11, color: C.muted });
  // the observation plane at the right end, where the ellipse is drawn
  const u1 = K * (z1 - z0) - wt, ell = [];
  for (let i = 0; i <= 80; i++) { const u = (i / 80) * TAU; ell.push(P(z1, Ex(u), Ey(u))); }
  g.poly([P(z1, 1.15, -1.15), P(z1, 1.15, 1.15), P(z1, -1.15, 1.15), P(z1, -1.15, -1.15)], fade(C.ruleStrong, 0.8), 1, { close: true, fill: fade(C.panel, 0.5) });
  g.line(...P(z1, -1.15, 0), ...P(z1, 1.15, 0), fade(C.blue, 0.6), 1); g.line(...P(z1, 0, -1.15), ...P(z1, 0, 1.15), fade(C.red, 0.6), 1);
  g.text('x', P(z1, 1.15, 0)[0] + 5, P(z1, 1.15, 0)[1] + 4, { size: 12, color: C.blue, weight: 650 });
  g.text('y', P(z1, 0, 1.15)[0] - 12, P(z1, 0, 1.15)[1] + 10, { size: 12, color: C.red, weight: 650 });
  g.poly(ell, fade(C.orange, 0.9), 1.6);
  // on the plane: x part, then y part, tip to tail, and the field they make together
  g.arrow(...P(z1, 0, 0), ...P(z1, Ex(u1), 0), C.blue, 3, 7); g.arrow(...P(z1, Ex(u1), 0), ...P(z1, Ex(u1), Ey(u1)), C.red, 3, 7);
  g.arrow(...P(z1, 0, 0), ...P(z1, Ex(u1), Ey(u1)), C.ink, 3.4, 10);

  // ---------- looking into the beam ----------
  const q = g.panel(right, 'Looking into the beam (light comes toward you)');
  const R = Math.min(q.w, q.h - 34) * 0.42, ox = q.x + q.w / 2, oy = q.y + (q.h - 30) / 2;
  g.line(ox - R * 1.12, oy, ox + R * 1.12, oy, fade(C.blue, 0.6), 1.2); g.line(ox, oy - R * 1.12, ox, oy + R * 1.12, fade(C.red, 0.6), 1.2);
  g.circle(ox, oy, R, null, fade(C.ruleStrong, 0.4), 1);
  g.text('x', ox + R * 1.12 - 2, oy - 6, { size: 12, color: C.blue, weight: 650, align: 'right' }); g.text('y', ox + 7, oy - R * 1.12 + 10, { size: 12, color: C.red, weight: 650 });
  g.rect(ox - a * R, oy - b * R, 2 * a * R, 2 * b * R, { stroke: fade(C.ruleStrong, 0.7), dash: [3, 4] });
  const el2 = []; for (let i = 0; i <= 120; i++) { const u = (i / 120) * TAU; el2.push([ox + Ex(u) * R, oy - Ey(u) * R]); }
  g.poly(el2, C.orange, 2.4);
  // The field at a fixed place runs through u = −ωt.
  const u = -wt, tx = ox + Ex(u) * R, ty = oy - Ey(u) * R;
  for (let i = 1; i < 40; i++) { const v = u + i * 0.05; g.circle(ox + Ex(v) * R, oy - Ey(v) * R, 2.2, fade(C.ink, 0.5 * (1 - i / 40))); }
  g.line(tx, ty, ox, ty, fade(C.red, 0.7), 1, [3, 3]);
  g.arrow(ox, oy, tx, oy, C.blue, 3, 8); g.arrow(tx, oy, tx, ty, C.red, 3, 8);
  g.arrow(ox, oy, tx, ty, C.ink, 2.6, 10);
  const s3 = 2 * a * b * Math.sin(phi);
  const psi = 0.5 * Math.atan2(2 * a * b * Math.cos(phi), a * a - b * b), chi = 0.5 * Math.asin(Math.max(-1, Math.min(1, s3)));
  const kind = Math.abs(s3) < 0.02 ? 'linear' : Math.abs(Math.abs(s3) - 1) < 0.02 ? (s3 > 0 ? 'left circular (LCP)' : 'right circular (RCP)') : (s3 > 0 ? 'elliptical, left-handed' : 'elliptical, right-handed');
  g.text(kind, ox, q.y + q.h - 6, { size: 13, weight: 650, align: 'center', color: C.orange });
  if (Math.abs(s3) > 0.02) g.text(s3 > 0 ? '↺ counter-clockwise' : '↻ clockwise', ox, q.y + q.h - 24, { size: 11.5, align: 'center', color: C.muted });

  app.readout(`<span><span class="k">a, b</span><b>${a.toFixed(2)}, ${b.toFixed(2)}</b></span><span><span class="k">φ</span><b>${Math.round(s.phi)}°</b></span><span><span class="k">Tilt ψ</span><b>${Math.round(deg(psi))}°</b></span><span><span class="k">Ellipticity χ</span><b>${Math.round(deg(chi))}°</b></span><span><span class="k">2ab sin φ</span><b>${(Math.abs(s3) < 0.005 ? 0 : s3).toFixed(2)}</b></span><span class="tag">${kind}</span>`);
});
