import { init, TAU, fade, rad, rng } from '../assets/kit.js';

const app = init({ slug: 'homodyne', aspect: 16 / 9, narrowAspect: 0.56 });

const s = app.controls([
  { group: 'Signal', color: 'orange', items: [
    { id: 'as', type: 'range', label: 'Amplitude |α_s|', min: 0, max: 4, step: 0.1, value: 2 },
    { id: 'ps', type: 'range', label: 'Phase φ_s', min: 0, max: 360, step: 1, value: 30, unit: '°' },
  ] },
  { group: 'Local oscillator', color: 'blue', items: [
    { id: 'lo', type: 'range', label: 'Phase φ_LO', min: 0, max: 360, step: 1, value: 0, unit: '°' },
    { id: 'scan', type: 'check', label: 'Scan the phase', value: true },
    { id: 'alo', type: 'range', label: 'Amplitude |α_LO|', min: 5, max: 50, step: 1, value: 20 },
  ] },
]);

const rnd = rng(5);
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(TAU * rnd());
// photon numbers at the two detectors for one shot; shot noise of a coherent state, √N for large N
function shot(loDeg) {
  const d = rad(s.ps - loDeg), a = s.as, L = s.alo;
  const m1 = 0.5 * (a * a + L * L + 2 * a * L * Math.cos(d)), m2 = 0.5 * (a * a + L * L - 2 * a * L * Math.cos(d));
  return [m1 + Math.sqrt(m1) * gauss(), m2 + Math.sqrt(m2) * gauss()];
}
const MAXS = 900, samples = [];
let key = '', last = [0, 0], lastQ = 0;
app.onReset(() => { samples.length = 0; });

app.draw((g, t, dt) => {
  const C = g.C;
  if (s.scan) app.set({ lo: (s.lo + dt * 40) % 360 });
  const k = `${s.as}|${s.ps}|${s.alo}`; if (k !== key) { key = k; samples.length = 0; }
  for (let i = 0; i < 3; i++) {
    last = shot(s.lo); lastQ = (last[0] - last[1]) / (2 * s.alo);
    samples.push([s.lo, lastQ]); if (samples.length > MAXS) samples.shift();
  }
  const mean = s.as * Math.cos(rad(s.ps - s.lo));
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [topR, botR] = g.rows(full, g.narrow ? [0.46, 0.54] : [0.56, 0.44], g.narrow ? 8 : 10);
  const [setR, phR] = g.cols(topR, g.narrow ? [0.54, 0.46] : [0.6, 0.4], g.narrow ? 8 : 12);

  // ---------- the detector ----------
  const p = g.panel(setR, g.narrow ? 'Homodyne detector' : 'Signal and local oscillator on a 50:50 beam splitter');
  const cx = p.x + p.w * 0.36, cy = p.y + p.h * 0.56, L = Math.min(p.w * 0.28, p.h * 0.42), bs = Math.min(20, L * 0.3);
  const lw = 3 + 5 * (s.alo / 50), sw = 1.2 + 0.9 * s.as;
  g.line(p.x + 4, cy, cx, cy, fade(C.orange, 0.9), sw); g.line(cx, p.y + p.h - 2, cx, cy, fade(C.blue, 0.75), lw);
  g.line(cx, cy, cx + L, cy, fade(C.violet, 0.75), lw * 0.75); g.line(cx, cy, cx, cy - L, fade(C.violet, 0.75), lw * 0.75);
  g.rect(cx - bs, cy - bs, 2 * bs, 2 * bs, { fill: fade(C.blue, C.dark ? 0.16 : 0.1), stroke: fade(C.ruleStrong, 0.9), width: 1.2, r: 3 });
  g.line(cx - bs, cy + bs, cx + bs, cy - bs, C.dark ? '#dfe6ee' : '#5b6672', 2.2);
  // phase shifter in the local oscillator
  const py = cy + (p.y + p.h - cy) * 0.55; g.rect(cx - 13, py - 5, 26, 10, { fill: fade(C.blue, 0.35), stroke: C.blue, width: 1.2, r: 2 });
  g.text(`φ_LO = ${Math.round(s.lo)}°`, cx + 19, py + 4, { size: 11.5, color: C.blue, weight: 650 });
  g.text('signal', p.x + 6, cy - 9, { size: 11.5, color: C.orange, weight: 650 });
  if (!g.narrow) g.text('local oscillator', cx + 19, p.y + p.h - 4, { size: 11.5, color: C.blue });
  // detectors, with their photon numbers as bars
  const det = (x, y, n, label, horiz) => {
    g.ctx.beginPath(); if (horiz) g.ctx.arc(x, y, 11, -Math.PI / 2, Math.PI / 2); else g.ctx.arc(x, y, 11, Math.PI, 0); g.ctx.closePath(); g.ctx.fillStyle = C.dark ? '#c9d2dc' : '#4d5661'; g.ctx.fill();
    g.text(label, horiz ? x + 2 : x - 16, horiz ? y + 26 : y - 3, { size: 11.5, weight: 650, color: C.muted, align: horiz ? 'center' : 'right' });
  };
  const d1x = cx + L, d2y = cy - L;
  det(d1x, cy, last[0], 'D₁', true); det(cx, d2y, last[1], 'D₂', false);
  // wires to the subtraction
  const sx = cx + L + Math.min(60, p.w * 0.16), sy = cy - L;
  g.poly([[d1x + 11, cy], [sx, cy], [sx, sy + 12]], C.muted, 1.3); g.poly([[cx + 11, d2y - 5], [sx - 12, sy - 5]], C.muted, 1.3);
  g.circle(sx, sy - 2, 12, C.bg, C.muted, 1.4); g.text('−', sx, sy + 3, { size: 16, weight: 700, align: 'center', color: C.ink });
  const nm = Math.max(1, 0.5 * (s.as + s.alo) ** 2 * 1.1), bx = Math.min(p.x + p.w - 8, sx + 22), bwid = Math.max(20, p.x + p.w - 6 - bx);
  const bar = (y, n, label) => { g.rect(bx, y, bwid, 8, { fill: fade(C.ruleStrong, 0.14), r: 2 }); g.rect(bx, y, bwid * Math.min(1, Math.max(0, n / nm)), 8, { fill: C.violet, r: 2 }); g.text(`${label} = ${Math.round(n)}`, bx, y - 4, { size: 11, color: C.muted }); };
  if (bwid > 44) { bar(cy - 4, last[0], 'N₁'); bar(cy + 26, last[1], 'N₂'); g.text(`N₁ − N₂ = ${Math.round(last[0] - last[1])}`, bx, sy + 2, { size: 12, weight: 700, color: C.teal }); }

  // ---------- phase space ----------
  const q = g.panel(phR, g.narrow ? 'Phase space' : 'The signal in phase space');
  const R = Math.min(q.w, q.h) * 0.48, ox = q.x + q.w / 2, oy = q.y + q.h / 2, u = R / 4.6;
  g.line(ox - R, oy, ox + R, oy, C.rule, 1.1); g.line(ox, oy - R, ox, oy + R, C.rule, 1.1);
  g.text('X', ox + R - 2, oy + 13, { size: 11, color: C.muted, align: 'right' }); g.text('Y', ox + 5, oy - R + 9, { size: 11, color: C.muted });
  const ax = s.as * Math.cos(rad(s.ps)), ay = s.as * Math.sin(rad(s.ps)), c = Math.cos(rad(s.lo)), sn = Math.sin(rad(s.lo));
  g.line(ox - c * R, oy + sn * R, ox + c * R, oy - sn * R, C.teal, 1.8);
  if (!g.narrow) g.text('measured axis', ox + c * R * 0.98, oy - sn * R * 0.98 + (sn > 0 ? 12 : -5), { size: 10.5, color: C.teal, align: c > 0 ? 'right' : 'left', halo: fade(C.panel, 0.85) });
  g.circle(ox + ax * u, oy - ay * u, u * 1.0, fade(C.orange, 0.12)); g.circle(ox + ax * u, oy - ay * u, u * 0.5, fade(C.orange, 0.45), C.orange, 1.4);
  if (s.as > 0.05) g.arrow(ox, oy, ox + ax * u, oy - ay * u, fade(C.orange, 0.9), 1.6, 7);
  // projection of the blob and the newest results on the measured axis
  g.line(ox + ax * u, oy - ay * u, ox + mean * c * u, oy - mean * sn * u, fade(C.ink, 0.5), 1, [3, 3]);
  for (let i = Math.max(0, samples.length - 40); i < samples.length; i++) { const v = samples[i][1]; g.circle(ox + v * c * u, oy - v * sn * u, 2, fade(C.teal, 0.25 + 0.75 * ((i - samples.length + 40) / 40))); }

  // ---------- result against the phase of the local oscillator ----------
  const tp = g.panel(botR, g.narrow ? 'Measured quadrature against φ_LO' : 'Difference signal (N₁ − N₂) / 2|α_LO| against the phase of the local oscillator');
  const a3 = g.axes(tp, { x: [0, 360], y: [-5, 5], xt: [0, 90, 180, 270, 360], yt: [-4, -2, 0, 2, 4], xl: 'φ_LO / °', padL: 30, xfmt: (v) => `${v}` });
  const band = []; for (let i = 0; i <= 120; i++) band.push([a3.X(i * 3), a3.Y(s.as * Math.cos(rad(s.ps - i * 3)) + 0.5)]);
  for (let i = 120; i >= 0; i--) band.push([a3.X(i * 3), a3.Y(s.as * Math.cos(rad(s.ps - i * 3)) - 0.5)]);
  g.poly(band, C.orange, 0, { fill: fade(C.orange, 0.16), close: true });
  g.curve(a3, (x) => s.as * Math.cos(rad(s.ps - x)), 0, 360, fade(C.orange, 0.9), 1.5, { n: 180 });
  for (let i = 0; i < samples.length; i++) g.circle(a3.X(samples[i][0]), a3.Y(samples[i][1]), 1.5, fade(C.teal, 0.2 + 0.7 * (i / samples.length)));
  g.line(a3.X(s.lo), a3.p.y, a3.X(s.lo), a3.p.y + a3.p.h, fade(C.blue, 0.9), 1.3, [3, 3]);
  g.circle(a3.X(s.lo), a3.Y(lastQ), 4, C.teal, C.bg, 1.5);
  for (const [x, l] of [[0, 'X'], [90, 'Y'], [180, '−X'], [270, '−Y'], [360, 'X']]) g.text(l, a3.X(x) + (x === 360 ? -4 : 4), a3.p.y + 11, { size: 11, color: C.teal, weight: 650, align: x === 360 ? 'right' : 'left' });

  const near = (a) => Math.abs(((s.lo - a + 540) % 360) - 180) < 3;
  app.readout(`<span><span class="k">⟨N₁ − N₂⟩ = 2|α_LO||α_s| cos(φ_s − φ_LO)</span><b>${(2 * s.alo * mean).toFixed(1)}</b></span><span><span class="k">⟨E(φ_LO)⟩</span><b>${mean.toFixed(2)}</b></span><span><span class="k">Noise ΔE</span><b>0.50</b></span><span class="tag">${s.as < 0.05 ? 'no signal: only vacuum noise' : near(0) ? 'this setting measures X' : near(90) ? 'this setting measures Y' : s.scan ? 'scanning through all quadratures' : 'a quadrature between X and Y'}</span>`);
});
