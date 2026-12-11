import { init, TAU, fade, rad, deg } from '../assets/kit.js';

const app = init({ slug: 'beam-splitter', aspect: 16 / 9, narrowAspect: 0.6 });

const s = app.controls([
  { group: 'Input 1 (from the left)', color: 'blue', items: [
    { id: 'a1', type: 'range', label: 'Amplitude |E₁|', min: 0, max: 1, step: 0.01, value: 1 },
  ] },
  { group: 'Input 2 (from below)', color: 'red', items: [
    { id: 'a2', type: 'range', label: 'Amplitude |E₂|', min: 0, max: 1, step: 0.01, value: 1 },
    { id: 'ph', type: 'range', label: 'Phase of E₂ relative to E₁', min: 0, max: 360, step: 1, value: 0, unit: '°' },
  ] },
  { group: 'Beam splitter', color: 'teal', items: [
    { id: 'R', type: 'range', label: 'Reflected share |r|²', min: 0, max: 1, step: 0.01, value: 0.5, format: (v) => `${Math.round(v * 100)} %` },
    { id: 'conv', type: 'choice', label: 'Phases of r and t', options: [['real', 'one reflection −1'], ['sym', 'both reflections i'], ['none', 'no phase at all']], value: 'real' },
  ] },
]);

// complex numbers as [re, im]
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], abs2 = (a) => a[0] * a[0] + a[1] * a[1];
// E₃ = r₁₃ E₁ + t₂₃ E₂,  E₄ = t₁₄ E₁ + r₂₄ E₂
function matrix() {
  const r = Math.sqrt(s.R), t = Math.sqrt(1 - s.R);
  if (s.conv === 'real') return { r13: [r, 0], t23: [t, 0], t14: [t, 0], r24: [-r, 0] };
  if (s.conv === 'sym') return { r13: [0, r], t23: [t, 0], t14: [t, 0], r24: [0, r] };
  return { r13: [r, 0], t23: [t, 0], t14: [t, 0], r24: [r, 0] };   // violates energy conservation
}
function outputs(phDeg) {
  const M = matrix(), E1 = [s.a1, 0], E2 = [s.a2 * Math.cos(rad(phDeg)), s.a2 * Math.sin(rad(phDeg))];
  const p3 = [mul(M.r13, E1), mul(M.t23, E2)], p4 = [mul(M.t14, E1), mul(M.r24, E2)];
  return { E1, E2, p3, p4, E3: add(...p3), E4: add(...p4) };
}

app.draw((g, t) => {
  const C = g.C, O = outputs(s.ph), I3 = abs2(O.E3), I4 = abs2(O.E4), Iin = s.a1 * s.a1 + s.a2 * s.a2, Iout = I3 + I4;
  const col = { 1: C.blue, 2: C.red, 3: C.teal, 4: C.violet };
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [sceneR, side] = g.split(full, [0.5, 0.5], 12, [0.5, 0.5]);
  const [phasR, plotR] = g.rows(side, [0.46, 0.54], g.narrow ? 8 : 10);

  // ---------- the beam splitter with its four beams ----------
  const p = g.panel(sceneR, 'Two beams in, two beams out');
  const barsH = 46, cx = p.x + p.w * 0.47, cy = p.y + (p.h - barsH) * 0.52, L = Math.min(p.w * 0.42, (p.h - barsH) * 0.44), bs = Math.min(34, L * 0.3);
  const wt = TAU * 0.7 * t, kk = TAU / 34;
  // a wave train along a straight path; s is the distance from the splitter (negative before it)
  const wave = (dx, dy, s0, s1, E, color) => {
    const A = Math.sqrt(abs2(E)), arg = Math.atan2(E[1], E[0]), nx = -dy, ny = dx;
    g.line(cx + dx * s0, cy + dy * s0, cx + dx * s1, cy + dy * s1, fade(color, 0.08 + 0.22 * Math.min(1, A * A)), 16);
    if (A < 0.004) return;
    const pts = []; for (let q = s0; q <= s1 + 0.01; q += 1.5) { const v = A * 11 * Math.cos(kk * q - wt + arg); pts.push([cx + dx * q + nx * v, cy + dy * q + ny * v]); }
    g.poly(pts, color, 2);
  };
  g.clip(p, () => {
    wave(1, 0, -L, -bs * 0.1, O.E1, col[1]); wave(0, -1, -L, -bs * 0.1, O.E2, col[2]);
    wave(0, -1, bs * 0.1, L, O.E3, col[3]); wave(1, 0, bs * 0.1, L, O.E4, col[4]);
    g.rect(cx - bs, cy - bs, 2 * bs, 2 * bs, { fill: fade(C.blue, C.dark ? 0.16 : 0.1), stroke: fade(C.ruleStrong, 0.9), width: 1.2, r: 3 });
    g.line(cx - bs, cy + bs, cx + bs, cy - bs, C.dark ? '#dfe6ee' : '#5b6672', 2.4);
  });
  const lab = (n, x, y, al) => g.text(`E${'₁₂₃₄'[n - 1]}`, x, y, { size: 14, weight: 700, color: col[n], align: al ?? 'left', halo: fade(C.panel, 0.9) });
  lab(1, cx - L, cy - 20); lab(2, cx + 16, cy + L - 2); lab(3, cx + 16, cy - L + 12); lab(4, cx + L, cy - 20, 'right');
  // power in and out
  const bx = p.x + 62, bw = p.w - 62 - 58, by = p.y + p.h - barsH + 6, sc = bw / (s.conv === 'none' ? 4.1 : 2.05);
  const bar = (y, label, parts, total) => {
    g.text(label, p.x + 2, y + 10, { size: 11.5, color: C.muted });
    g.rect(bx, y, bw, 12, { fill: fade(C.ruleStrong, 0.12), r: 3 });
    let x = bx; for (const [v, c] of parts) { if (v > 0.0005) g.rect(x, y, Math.min(v * sc, bx + bw - x), 12, { fill: c, r: 2 }); x += v * sc; }
    g.text(total.toFixed(2), p.x + p.w - 2, y + 10, { size: 12, weight: 650, align: 'right' });
  };
  bar(by, 'power in', [[s.a1 * s.a1, col[1]], [s.a2 * s.a2, col[2]]], Iin);
  bar(by + 20, 'power out', [[I3, col[3]], [I4, col[4]]], Iout);
  const ok = Math.abs(Iin - Iout) < 0.005;
  if (!ok) g.text('energy is not conserved', sceneR.x + sceneR.w - 12, sceneR.y + 20, { size: 12, weight: 700, color: C.red, align: 'right' });

  // ---------- phasor sums ----------
  const [d3, d4] = g.cols(phasR, [1, 1], g.narrow ? 6 : 10);
  const phasor = (r, n, parts, E, title) => {
    const q = g.panel(r, title), R0 = Math.min(q.w * 0.46, q.h * 0.46), ox = q.x + q.w / 2, oy = q.y + q.h / 2, u = R0 / 1.45;
    g.circle(ox, oy, u * Math.SQRT2, null, fade(C.ruleStrong, 0.3), 1); g.line(ox - R0, oy, ox + R0, oy, fade(C.ruleStrong, 0.35), 1); g.line(ox, oy - R0, ox, oy + R0, fade(C.ruleStrong, 0.35), 1);
    const m = [ox + parts[0][0] * u, oy - parts[0][1] * u];
    g.arrow(ox, oy, m[0], m[1], col[1], 2.4, 8); g.arrow(m[0], m[1], m[0] + parts[1][0] * u, m[1] - parts[1][1] * u, col[2], 2.4, 8);
    if (abs2(E) > 0.0004) g.arrow(ox, oy, ox + E[0] * u, oy - E[1] * u, col[n], 3.6, 10);
    else g.circle(ox, oy, 4, col[n]);
    g.text(`|E${'₁₂₃₄'[n - 1]}|² = ${abs2(E).toFixed(2)}`, q.x + q.w / 2, q.y + q.h - 1, { size: 11.5, color: col[n], weight: 650, align: 'center', halo: fade(C.panel, 0.9) });
  };
  const sign = s.conv === 'real' ? '−' : '+', rr = s.conv === 'sym' ? 'i r' : 'r';
  phasor(d3, 3, O.p3, O.E3, g.narrow ? 'E₃' : `E₃ = ${rr} E₁ + t E₂`); phasor(d4, 4, O.p4, O.E4, g.narrow ? 'E₄' : `E₄ = t E₁ ${sign} ${rr} E₂`);

  // ---------- both outputs against the phase ----------
  const pp = g.panel(plotR, g.narrow ? 'Output powers against the phase' : 'Output powers against the phase between the inputs');
  const ax = g.axes(pp, { x: [0, 360], y: [0, s.conv === 'none' ? 4.9 : 2.55], xt: [0, 90, 180, 270, 360], yt: s.conv === 'none' ? [0, 2, 4] : [0, 1, 2], xl: 'phase / °', padL: 26, xfmt: (v) => `${v}` });
  g.curve(ax, (x) => { const o = outputs(x); return abs2(o.E3) + abs2(o.E4); }, 0, 360, fade(C.muted, 0.9), 1.3, { dash: [4, 4], n: 180 });
  g.curve(ax, (x) => abs2(outputs(x).E3), 0, 360, col[3], 2.4, { n: 180 }); g.curve(ax, (x) => abs2(outputs(x).E4), 0, 360, col[4], 2.4, { n: 180 });
  g.line(ax.X(s.ph), ax.p.y, ax.X(s.ph), ax.p.y + ax.p.h, fade(C.orange, 0.9), 1.3, [3, 3]);
  g.circle(ax.X(s.ph), ax.Y(I3), 4.5, col[3], C.bg, 1.5); g.circle(ax.X(s.ph), ax.Y(I4), 4.5, col[4], C.bg, 1.5);
  g.legend(ax.p.x + 8, ax.p.y + 8, [[col[3], 'port 3'], [col[4], 'port 4'], [fade(C.muted, 0.9), 'sum']], { size: 11 });

  const vis = s.a1 > 0 && s.a2 > 0;
  app.readout(`<span><span class="k">|r|², |t|²</span><b>${s.R.toFixed(2)}, ${(1 - s.R).toFixed(2)}</b></span><span><span class="k">|E₃|²</span><b>${I3.toFixed(3)}</b></span><span><span class="k">|E₄|²</span><b>${I4.toFixed(3)}</b></span><span><span class="k">in, out</span><b>${Iin.toFixed(2)}, ${Iout.toFixed(2)}</b></span><span class="tag">${!ok ? 'impossible: this matrix is not unitary' : !vis ? 'one input: the light is simply divided' : I4 < 0.004 ? 'everything leaves through port 3' : I3 < 0.004 ? 'everything leaves through port 4' : 'the two outputs share the light'}</span>`);
});
