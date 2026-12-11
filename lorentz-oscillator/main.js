import { init, TAU, fade, deg } from '../assets/kit.js';

const app = init({ slug: 'lorentz-oscillator', aspect: 16 / 9, narrowAspect: 0.5 });

const s = app.controls([
  { group: 'Light', color: 'orange', items: [
    { id: 'w', type: 'range', label: 'Frequency ω / ω₀', min: 0.3, max: 2, step: 0.01, value: 0.7 },
  ] },
  { group: 'Medium', color: 'blue', items: [
    { id: 'gam', type: 'range', label: 'Damping γ / ω₀', min: 0.02, max: 0.5, step: 0.01, value: 0.12 },
    { id: 'wp', type: 'range', label: 'Plasma frequency ω_p / ω₀ (density)', min: 0.2, max: 1.5, step: 0.05, value: 0.7 },
  ] },
]);

// All frequencies in units of ω₀. Returns the response 1/(1 − w² − iγw) and the complex index.
function model(w, gam = s.gam, wp = s.wp) {
  const a = 1 - w * w, b = gam * w, m2 = a * a + b * b;
  const re = a / m2, im = b / m2;                 // 1/D
  const er = 1 + wp * wp * re, ei = wp * wp * im; // ε = 1 + χ
  const mod = Math.hypot(er, ei);
  return { amp: Math.sqrt(re * re + im * im), lag: Math.atan2(b, a), n: Math.sqrt((mod + er) / 2), k: Math.sqrt(Math.max(0, (mod - er) / 2)) };
}

app.draw((g, t) => {
  const C = g.C, m = model(s.w);
  const ph = t * 2.6 * Math.sqrt(s.w);            // visible drive phase ωt; faster for higher frequency
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [left, right] = g.split(full, [0.42, 0.58], 12, [0.4, 0.6]);
  const [plotR, waveR] = g.rows(right, [0.56, 0.44], 10);

  // ---------- the atom ----------
  const p = g.panel(left, 'One atom: an electron on a spring');
  const [atomR, traceR] = g.rows(p, [0.56, 0.44], 6);
  const cx = atomR.x + atomR.w / 2, cy = atomR.y + atomR.h * 0.56;
  const span = Math.min(atomR.w * 0.4, 150);
  const ampMax = model(1, s.gam).amp;             // response on resonance, for scaling
  const A = span * Math.min(1, 0.3 + 0.7 * Math.sqrt(m.amp / ampMax));
  const E = Math.cos(ph), pd = Math.cos(ph - m.lag); // field and dipole, both normalised
  const xe = cx - A * pd;                          // the electron sits opposite to the dipole direction
  // driving field
  const ey = atomR.y + 14;
  g.text('field E', cx - span - 4, ey + 4, { size: 11.5, color: C.orange, align: 'right', weight: 600 });
  g.line(cx - span, ey, cx + span, ey, C.rule, 1);
  g.arrow(cx, ey, cx + span * 0.9 * E, ey, C.orange, 3, 9);
  // spring from the nucleus to the electron
  const pts = [], nz = 14;
  for (let i = 0; i <= nz * 4; i++) { const u = i / (nz * 4); pts.push([cx + (xe - cx) * u, cy + (i % 4 === 1 ? -6 : i % 4 === 3 ? 6 : 0) * (u > 0.06 && u < 0.94 ? 1 : 0)]); }
  g.poly(pts, C.ruleStrong, 1.3);
  g.glow(cx, cy, 26, C.red, 0.5); g.circle(cx, cy, 9, C.red); g.text('+', cx, cy + 0.5, { size: 12, color: '#fff', align: 'center', base: 'middle', weight: 700 });
  g.glow(xe, cy, 20, C.blue, 0.5); g.circle(xe, cy, 7, C.blue); g.text('−', xe, cy, { size: 11, color: '#fff', align: 'center', base: 'middle', weight: 700 });
  // dipole moment
  const py = cy + 30;
  g.text('dipole p', cx - span - 4, py + 4, { size: 11.5, color: C.teal, align: 'right', weight: 600 });
  g.arrow(cx, py, cx + A * pd, py, C.teal, 3, 9);
  // pointer picture of the delay
  const R = Math.min(26, atomR.h * 0.16), qx = atomR.x + atomR.w - R - 6, qy = atomR.y + atomR.h - R - 4;
  if (atomR.w > 250) {
    g.circle(qx, qy, R, null, fade(C.ruleStrong, 0.6), 1);
    g.arrow(qx, qy, qx + R * Math.cos(ph), qy + R * Math.sin(ph), C.orange, 2, 6);
    g.arrow(qx, qy, qx + R * Math.cos(ph - m.lag), qy + R * Math.sin(ph - m.lag), C.teal, 2, 6);
    g.text(`lag ${Math.round(deg(m.lag))}°`, qx, qy - R - 6, { size: 11, color: C.muted, align: 'center' });
  }
  // traces of field and dipole
  const ax = g.axes(traceR, { x: [0, 2.5], y: [-1.15, 1.15], padL: 6, padB: 16, grid: false });
  g.curve(ax, (u) => Math.cos(ph - u * TAU), 0, 2.5, C.orange, 2);
  g.curve(ax, (u) => (A / span) * Math.cos(ph - m.lag - u * TAU), 0, 2.5, C.teal, 2);
  g.circle(ax.X(0), ax.Y(E), 3.5, C.orange); g.circle(ax.X(0), ax.Y((A / span) * pd), 3.5, C.teal);
  g.text('now', ax.p.x + 2, ax.p.y + ax.p.h + 12, { size: 11, color: C.muted });
  g.text('earlier →', ax.p.x + ax.p.w, ax.p.y + ax.p.h + 12, { size: 11, color: C.muted, align: 'right' });

  // ---------- n and κ ----------
  const dp = g.panel(plotR, 'Refractive index n and extinction κ');
  const peak = model(1), top = Math.max(1.6, Math.ceil(Math.max(peak.k, model(Math.sqrt(Math.max(0.1, 1 - s.gam))).n) * 5 + 0.5) / 5);
  const a2 = g.axes(dp, { x: [0.3, 2], y: [0, top], xt: [0.5, 1, 1.5, 2], yt: [0, 1, top], xl: 'ω / ω₀', padL: 30 });
  g.line(a2.p.x, a2.Y(1), a2.p.x + a2.p.w, a2.Y(1), fade(C.ruleStrong, 0.9), 1, [4, 4]);
  g.curve(a2, (w) => model(w).k, 0.3, 2, C.red, 2, { n: 240 });
  g.curve(a2, (w) => model(w).n, 0.3, 2, C.blue, 2.4, { n: 240 });
  g.line(a2.X(s.w), a2.p.y, a2.X(s.w), a2.p.y + a2.p.h, fade(C.orange, 0.9), 1.4, [3, 3]);
  g.circle(a2.X(s.w), a2.Y(m.n), 4.5, C.blue, C.bg, 1.5); g.circle(a2.X(s.w), a2.Y(m.k), 4.5, C.red, C.bg, 1.5);
  g.legend(a2.p.x + a2.p.w - (g.narrow ? 150 : 190), a2.p.y + 10, [[C.blue, 'n'], [C.red, g.narrow ? 'κ' : 'κ (absorption)']]);

  // ---------- the wave entering the medium ----------
  const wp = g.panel(waveR, 'A wave enters the medium');
  const zi = wp.x + wp.w * 0.3, my = wp.y + wp.h * 0.5, amp = Math.min(wp.h * 0.36, 36);
  g.rect(zi, wp.y, wp.x + wp.w - zi, wp.h, { fill: fade(C.blue, 0.1 + 0.12 * Math.min(1, s.wp)), r: 6 });
  g.text('vacuum', wp.x + 4, wp.y + wp.h - 4, { size: 11, color: C.muted });
  g.text('medium', zi + 6, wp.y + wp.h - 4, { size: 11, color: C.blue });
  const lam0 = Math.max(34, wp.w * 0.085) / Math.sqrt(s.w), k0 = TAU / lam0;
  const wave = [], env1 = [], env2 = [];
  for (let x = wp.x; x <= wp.x + wp.w; x += 1.5) {
    const z = x - zi, inside = z > 0;
    const a = inside ? Math.exp(-m.k * k0 * z) : 1;
    const phz = inside ? m.n * k0 * z : k0 * z;
    wave.push([x, my - amp * a * Math.cos(phz - ph)]);
    if (inside) { env1.push([x, my - amp * a]); env2.push([x, my + amp * a]); }
  }
  g.line(wp.x, my, wp.x + wp.w, my, C.rule, 1);
  g.poly(env1, fade(C.red, 0.7), 1.2, { dash: [3, 3] }); g.poly(env2, fade(C.red, 0.7), 1.2, { dash: [3, 3] });
  g.poly(wave, C.orange, 2.2);
  // wavelength markers
  const mark = (x0, len, col, label) => { if (len > wp.w * 0.6) return; g.line(x0, wp.y + 9, x0 + len, wp.y + 9, col, 1.5); g.line(x0, wp.y + 5, x0, wp.y + 13, col, 1.5); g.line(x0 + len, wp.y + 5, x0 + len, wp.y + 13, col, 1.5); g.text(label, x0 + len + 6, wp.y + 13, { size: 11, color: col }); };
  if (!g.narrow || wp.w > 300) { mark(wp.x + 6, lam0, C.muted, 'λ₀'); mark(zi + 8, lam0 / m.n, C.blue, 'λ₀ / n'); }

  const tag = s.w < 0.93 ? 'below resonance: dipole follows the field' : s.w > 1.07 ? (m.n < 1 ? 'above resonance: dipole opposes the field, n < 1' : 'above resonance: dipole opposes the field') : 'on resonance: 90° behind, strongest absorption';
  app.readout(`<span><span class="k">n</span><b>${m.n.toFixed(3)}</b></span><span><span class="k">κ</span><b>${m.k.toFixed(3)}</b></span><span><span class="k">Phase lag</span><b>${Math.round(deg(m.lag))}°</b></span><span><span class="k">Phase velocity</span><b>${(1 / m.n).toFixed(2)} c₀</b></span><span class="tag">${tag}</span>`);
});
