import { init, TAU, fade, rad } from '../assets/kit.js';
import { raster, hexRGB } from '../assets/field.js';

const app = init({ slug: 'angular-momentum', aspect: 16 / 9, narrowAspect: 0.66 });
const N = 132, HALF = 3.1;

const s = app.controls([
  { group: 'Spin: polarization', color: 'orange', items: [
    { id: 'phi', type: 'range', label: 'Phase Φ between E_x and E_y', min: -180, max: 180, step: 1, value: 90, unit: '°' },
    { type: 'button', label: 'linear', onClick: () => app.set({ phi: 0 }) },
    { type: 'button', label: 'left circular', onClick: () => app.set({ phi: 90 }) },
    { type: 'button', label: 'right circular', onClick: () => app.set({ phi: -90 }) },
  ] },
  { group: 'Orbital: twisted wavefront', color: 'violet', items: [
    { id: 'm', type: 'range', label: 'Twist m of the phase  e^(imφ)', min: -4, max: 4, step: 1, value: 2, format: (v) => `${v}` },
  ] },
]);

// Angles of the two particles are integrated, so that changing a slider never makes them jump.
let spinAng = 0, orbAng = 0.6;
app.onReset(() => { spinAng = 0; orbAng = 0.6; });

const ras = raster();
let pre = null;
function prepare() {
  if (pre && pre.m === s.m) return pre;
  const am = Math.abs(s.m), A = new Float32Array(N * N), PH = new Float32Array(N * N); let max = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (HALF * (2 * i + 1 - N)) / N, y = (HALF * (N - 1 - 2 * j)) / N, r2 = x * x + y * y;
    const a = Math.pow(2 * r2, am / 2) * Math.exp(-r2); A[j * N + i] = a; PH[j * N + i] = s.m * Math.atan2(y, x); if (a > max) max = a;
  }
  for (let q = 0; q < N * N; q++) A[q] /= max;
  pre = { m: s.m, A, PH }; return pre;
}

function particle(g, x, y, r, ang) {
  const C = g.C;
  g.circle(x, y, r, C.dark ? '#c9d2dc' : '#4d5661', C.bg, 1.5);
  g.line(x - Math.cos(ang) * r * 0.75, y + Math.sin(ang) * r * 0.75, x + Math.cos(ang) * r * 0.75, y - Math.sin(ang) * r * 0.75, C.bg, 2);
  g.line(x + Math.sin(ang) * r * 0.75, y + Math.cos(ang) * r * 0.75, x - Math.sin(ang) * r * 0.75, y - Math.cos(ang) * r * 0.75, C.bg, 2);
}
// Curved arrow around (x, y); dir > 0 turns counter-clockwise on the screen.
function turnArrow(g, x, y, r, dir, color) {
  const a0 = dir > 0 ? 0.5 : Math.PI - 0.5, a1 = a0 + dir * 1.5;
  g.ctx.beginPath(); g.ctx.arc(x, y, r, -a0, -a1, dir > 0); g.ctx.strokeStyle = color; g.ctx.lineWidth = 2.2; g.ctx.stroke();
  const ex = x + r * Math.cos(a1), ey = y - r * Math.sin(a1), tx = -Math.sin(a1) * dir, ty = -Math.cos(a1) * dir;
  g.arrow(ex - tx * 2, ey - ty * 2, ex + tx * 7, ey + ty * 7, color, 2.2, 8);
}

app.draw((g, t, dt) => {
  const C = g.C, phi = rad(s.phi), sig = Math.sin(phi), P = prepare();
  spinAng += 1.7 * sig * dt; orbAng += 0.5 * Math.sign(s.m) * Math.sqrt(Math.abs(s.m)) * dt;
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  let rS, rO, rW, rG;
  if (g.narrow) { const [a, b, c] = g.rows(full, [0.36, 0.42, 0.22], 8); [rS, rO] = g.cols(a, [1, 1], 8); rW = b; rG = c; }
  else { const [a, c] = g.rows(full, [0.76, 0.24], 12); [rS, rO, rW] = g.cols(a, [1, 1, 1.15], 12); rG = c; }

  // ---------- spin: the field vector seen with the beam coming toward you ----------
  const sp = g.panel(rS, g.narrow ? 'Spin' : 'Spin: how the field vector turns');
  const cx = sp.x + sp.w / 2, cy = sp.y + sp.h / 2, R = Math.min(sp.w, sp.h) * 0.4, wt = TAU * 0.45 * t, amp = R / Math.SQRT2 * 1.25;
  g.line(cx - R * 1.1, cy, cx + R * 1.1, cy, fade(C.ruleStrong, 0.5), 1); g.line(cx, cy - R * 1.1, cx, cy + R * 1.1, fade(C.ruleStrong, 0.5), 1);
  g.text('x', cx + R * 1.1 - 4, cy + 14, { size: 11, color: C.muted, align: 'right' }); g.text('y', cx + 6, cy - R * 1.1 + 10, { size: 11, color: C.muted });
  // E = Re{(E_x, e^{iΦ} E_y) e^{−iωt}} = (cos ωt, cos(ωt − Φ))
  const E = (a) => [cx + amp * Math.cos(a), cy - amp * Math.cos(a - phi)];
  const ell = []; for (let i = 0; i <= 120; i++) ell.push(E((i / 120) * TAU));
  g.poly(ell, fade(C.orange, 0.55), 1.6);
  for (let i = 1; i <= 14; i++) { const q = E(wt - i * 0.09); g.circle(q[0], q[1], 2.6 * (1 - i / 15), fade(C.orange, 0.7 * (1 - i / 15))); }
  particle(g, cx, cy, Math.max(9, R * 0.17), spinAng);
  const tip = E(wt); g.arrow(cx, cy, tip[0], tip[1], C.orange, 3, 10);
  if (Math.abs(sig) > 0.02) turnArrow(g, cx, cy, Math.max(9, R * 0.17) + 7, Math.sign(sig), C.teal);
  g.text(Math.abs(sig) < 0.02 ? 'linear: no spin' : g.narrow ? `${sig > 0 ? 'left' : 'right'}-handed` : `${Math.abs(sig) > 0.995 ? 'circular' : 'elliptical'}, ${sig > 0 ? 'left' : 'right'}-handed`, cx, sp.y + sp.h - 2, { size: 11.5, color: C.muted, align: 'center' });

  // ---------- orbital: the field of a twisted beam ----------
  const op = g.panel(rO, g.narrow ? 'Orbital' : 'Orbital: a beam with a twisted phase');
  const sz = Math.min(op.w, op.h - 16), OR = { x: op.x + (op.w - sz) / 2, y: op.y, w: sz, h: sz };
  const data = ras.size(N, N), bg = hexRGB(C.panel), pos = hexRGB(C.blue), neg = hexRGB(C.red), wo = TAU * 0.3 * t;
  for (let q = 0, o = 0; q < N * N; q++, o += 4) {
    const v = P.A[q] * Math.cos(P.PH[q] - wo), a = Math.pow(Math.abs(v), 0.75), col = v >= 0 ? pos : neg;
    data[o] = bg[0] + (col[0] - bg[0]) * a; data[o + 1] = bg[1] + (col[1] - bg[1]) * a; data[o + 2] = bg[2] + (col[2] - bg[2]) * a; data[o + 3] = 255;
  }
  ras.draw(g, OR, 8);
  const ocx = OR.x + OR.w / 2, ocy = OR.y + OR.h / 2, ppx = OR.w / (2 * HALF), rr = Math.max(0.55, Math.sqrt(Math.abs(s.m) / 2)) * ppx;
  g.ctx.setLineDash([3, 4]); g.circle(ocx, ocy, rr, null, fade(C.ink, 0.35), 1); g.ctx.setLineDash([]);
  const pr = Math.max(7, OR.w * 0.04), pxp = ocx + rr * Math.cos(orbAng), pyp = ocy - rr * Math.sin(orbAng);
  if (s.m !== 0) {
    const d = Math.sign(s.m), a1 = orbAng + d * 0.75;
    g.ctx.beginPath(); g.ctx.arc(ocx, ocy, rr, -(orbAng + d * 0.2), -a1, d > 0); g.ctx.strokeStyle = C.teal; g.ctx.lineWidth = 2.2; g.ctx.stroke();
    const ex = ocx + rr * Math.cos(a1), ey = ocy - rr * Math.sin(a1); g.arrow(ex, ey, ex - Math.sin(a1) * d * 8, ey - Math.cos(a1) * d * 8, C.teal, 2.2, 8);
  }
  particle(g, pxp, pyp, pr, 0);
  g.text(g.narrow ? `m = ${s.m}` : s.m === 0 ? 'm = 0: flat phase, no orbit' : `m = ${s.m}: the particle circles the axis`, ocx, op.y + op.h - 2, { size: 11.5, color: C.muted, align: 'center' });

  // ---------- the wavefront in space ----------
  const wp = g.panel(rW, s.m === 0 ? 'Wavefronts: flat sheets' : `Wavefront: ${Math.abs(s.m) === 1 ? 'a spiral staircase' : `${Math.abs(s.m)} interleaved spirals`}`);
  const Lz = wp.w * 0.62, Rr = Math.min(wp.h * 0.36, wp.w * 0.22), x0 = wp.x + wp.w * 0.17, yc = wp.y + wp.h * 0.5, kz = TAU / 1;   // two wavelengths shown
  // oblique view: z to the right, the transverse plane seen at a slant
  const pr3 = (x, y, z) => [x0 + (z / 2) * Lz + x * Rr * 0.6, yc - y * Rr - x * Rr * 0.2];
  g.arrow(pr3(0, 0, -0.08)[0], pr3(0, 0, 0)[1], pr3(0, 0, 2.16)[0] + 4, pr3(0, 0, 0)[1], fade(C.muted, 0.9), 1.3, 8);
  g.text('z', pr3(0, 0, 2.16)[0] + 2, yc + 15, { size: 11.5, color: C.muted, align: 'right' });
  const ph = wo, sheets = ['blue', 'teal', 'violet', 'orange'];
  for (const z of [0, 2]) { const pts = []; for (let i = 0; i <= 48; i++) { const a = (i / 48) * TAU; pts.push(pr3(Math.cos(a), Math.sin(a), z)); } g.poly(pts, fade(C.muted, 0.55), 1, { close: true, dash: [3, 3] }); }
  if (s.m === 0) {
    for (let j = -1; j < 3; j++) {
      const z = j + ((ph / TAU) % 1); if (z < 0 || z > 2) continue;
      const pts = []; for (let i = 0; i <= 48; i++) { const a = (i / 48) * TAU; pts.push(pr3(Math.cos(a), Math.sin(a), z)); }
      g.poly(pts, C.blue, 1.6, { close: true, fill: fade(C.blue, 0.2) });
    }
  } else {
    const am = Math.abs(s.m), steps = 150;
    for (let j = 0; j < am; j++) {
      const col = C[sheets[j % 4]], edge = [];
      for (let i = 0; i <= steps; i++) {
        const z = (2 * i) / steps, a = (TAU * j - kz * z + ph) / s.m, e = pr3(Math.cos(a), Math.sin(a), z), c0 = pr3(0, 0, z);
        // the far half of each turn is drawn fainter
        g.line(c0[0], c0[1], e[0], e[1], fade(col, Math.cos(a) > 0 ? 0.16 : 0.42), 1.5);
        edge.push(e);
      }
      g.poly(edge, col, 1.8);
    }
  }
  g.text(s.m === 0 ? 'every point of a sheet has the same phase' : 'surfaces of equal phase, moving along z', wp.x + wp.w / 2, wp.y + wp.h - 2, { size: 11.5, color: C.muted, align: 'center' });

  // ---------- angular momentum per photon ----------
  const gp = g.panel(rG, g.narrow ? 'Angular momentum per photon / ħ' : 'Angular momentum per photon along the beam, in units of ħ');
  const gx0 = gp.x + 16, gx1 = gp.x + gp.w - 16, X = (v) => gx0 + ((v + 5) / 10) * (gx1 - gx0), gy = gp.y + gp.h - 24;
  g.line(gx0, gy, gx1, gy, C.rule, 1.4);
  for (let v = -5; v <= 5; v++) { g.line(X(v), gy - 4, X(v), gy + 4, C.rule, 1.2); g.text(`${v}`, X(v), gy + 18, { size: 11, color: C.muted, align: 'center' }); }
  const mark = (v, col, label, up) => {
    g.line(X(0), gy - up, X(v), gy - up, col, 4); g.circle(X(v), gy - up, 5, col, C.bg, 1.5);
    const left = v < 0 || (v === 0 && X(v) > gx1 - 80);
    g.text(label, X(v) + (left ? -10 : 10), gy - up, { size: 11.5, color: col, weight: 700, align: left ? 'right' : 'left', base: 'middle', halo: fade(C.panel, 0.9) });
  };
  const J = sig + s.m, st = Math.min(15, gp.h * 0.2);
  mark(s.m, C.violet, 'orbital', 3 * st); mark(sig, C.orange, 'spin', 2 * st); mark(J, C.teal, `total ${J.toFixed(2)}`, st);

  app.readout(`<span><span class="k">Spin = sin Φ</span><b>${sig.toFixed(2)} ħ</b></span><span><span class="k">Orbital = m</span><b>${s.m} ħ</b></span><span><span class="k">Total</span><b>${J.toFixed(2)} ħ</b></span><span class="tag">${Math.abs(sig) < 0.02 && s.m === 0 ? 'no angular momentum at all' : Math.abs(J) < 0.02 ? 'spin and orbital part cancel' : s.m === 0 ? 'the particle spins on the spot' : Math.abs(sig) < 0.02 ? 'the particle only orbits' : 'the particle spins and orbits'}</span>`);
});
