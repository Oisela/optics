import { init, fade, rad, deg } from '../assets/kit.js';

const app = init({ slug: 'fresnel-coefficients', aspect: 16 / 9, narrowAspect: 0.54 });

const s = app.controls([
  { group: 'Beam', color: 'orange', items: [
    { id: 'th', type: 'range', label: 'Angle of incidence θ₁', min: 0, max: 89, step: 0.1, value: 40, format: (v) => `${v.toFixed(1)}°` },
    { id: 'pol', type: 'choice', label: 'Polarization', options: [['s', 's'], ['p', 'p'], ['both', 'both']], value: 'both' },
  ] },
  { group: 'Media', color: 'blue', items: [
    { id: 'n1', type: 'range', label: 'Index on the incoming side, n₁', min: 1, max: 2.5, step: 0.05, value: 1 },
    { id: 'n2', type: 'range', label: 'Index on the far side, n₂', min: 1, max: 2.5, step: 0.05, value: 1.5 },
  ] },
]);

// Fresnel coefficients as written in the lecture notes. Beyond the critical angle cos θ₂ is imaginary and |r| = 1.
function fresnel(thDeg) {
  const { n1, n2 } = s, c1 = Math.cos(rad(thDeg)), s2 = (n1 / n2) * Math.sin(rad(thDeg));
  if (s2 >= 1) {
    const q = Math.sqrt(s2 * s2 - 1); // cos θ₂ = i q
    return { tir: true, rs: 1, rp: 1, Rs: 1, Rp: 1, phs: -2 * Math.atan2(n2 * q, n1 * c1), php: -2 * Math.atan2(n1 * q, n2 * c1), q };
  }
  const c2 = Math.sqrt(1 - s2 * s2);
  const rs = (n1 * c1 - n2 * c2) / (n1 * c1 + n2 * c2), rp = (n2 * c1 - n1 * c2) / (n2 * c1 + n1 * c2);
  return { tir: false, rs, rp, Rs: rs * rs, Rp: rp * rp, th2: Math.asin(s2) };
}

app.draw((g, t) => {
  const C = g.C, F = fresnel(s.th), th = rad(s.th);
  const brew = deg(Math.atan(s.n2 / s.n1)), crit = s.n1 > s.n2 ? deg(Math.asin(s.n2 / s.n1)) : null;
  const R = s.pol === 's' ? F.Rs : s.pol === 'p' ? F.Rp : (F.Rs + F.Rp) / 2;
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [left, right] = g.split(full, [0.46, 0.54], 12, [0.44, 0.56]);
  const [powR, ampR] = g.rows(right, [0.5, 0.5], 10);

  // ---------- beams at the interface ----------
  const p = g.panel(left, 'Reflection and refraction');
  const cx = p.x + p.w / 2, iy = p.y + p.h * 0.5, Lr = Math.min(p.w * 0.47, p.h * 0.46);
  const shade = (n) => fade(C.blue, 0.05 + 0.13 * (n - 1));
  g.rect(p.x, p.y, p.w, iy - p.y, { fill: shade(s.n1), r: 6 }); g.rect(p.x, iy, p.w, p.y + p.h - iy, { fill: shade(s.n2), r: 6 });
  g.line(p.x, iy, p.x + p.w, iy, C.ruleStrong, 1.5); g.line(cx, iy - Lr, cx, iy + Lr, fade(C.muted, 0.7), 1, [3, 4]);
  g.text(`n₁ = ${s.n1.toFixed(2)}`, p.x + 6, p.y + 16, { size: 12, color: C.blue, weight: 600 });
  g.text(`n₂ = ${s.n2.toFixed(2)}`, p.x + 6, p.y + p.h - 8, { size: 12, color: C.blue, weight: 600 });
  const beam = (ang, up, power, incoming) => {
    // ang measured from the normal; the beam leaves (or reaches) the point of incidence
    const dx = Math.sin(ang) * (incoming ? -1 : 1), dy = Math.cos(ang) * (up ? -1 : 1);
    const x2 = cx + dx * Lr, y2 = iy + dy * Lr;
    if (power < 0.002) { g.line(cx, iy, x2, y2, fade(C.orange, 0.25), 1, [2, 5]); return; }
    g.line(cx, iy, x2, y2, fade(C.orange, 0.12 + 0.88 * Math.sqrt(power)), 2 + 7 * Math.sqrt(power));
    // polarization marks moving along the beam
    const nMarks = 5, flow = ((t * 0.35) % 1) / nMarks;
    for (let i = 0; i < nMarks; i++) {
      let f = (i + 0.5) / nMarks + (incoming ? -flow : flow); f = 0.1 + 0.85 * ((f + 1) % 1);
      const x = cx + dx * Lr * f, y = iy + dy * Lr * f, a = 0.35 + 0.65 * Math.sqrt(power);
      if (s.pol !== 'p') g.circle(x + (s.pol === 'both' ? dx * 7 : 0), y + (s.pol === 'both' ? dy * 7 : 0), 3, fade(C.ink, a), C.bg, 1);
      if (s.pol !== 's') { const ox = x - (s.pol === 'both' ? dx * 7 : 0), oy = y - (s.pol === 'both' ? dy * 7 : 0); g.line(ox - dy * 8, oy + dx * 8, ox + dy * 8, oy - dx * 8, fade(C.ink, a), 1.8); }
    }
  };
  beam(th, true, 1, true); beam(th, true, R, false);
  if (!F.tir) beam(F.th2, false, 1 - R, false);
  else {
    // evanescent field: decays with exp(−k₀ n₂ q z)
    const depth = Math.min(64, 20 / Math.max(0.2, F.q));
    const gr = g.ctx.createLinearGradient(0, iy, 0, iy + depth);
    gr.addColorStop(0, fade(C.orange, 0.5)); gr.addColorStop(1, fade(C.orange, 0));
    g.ctx.fillStyle = gr; g.ctx.fillRect(cx - 50, iy, 130, depth);
    g.text('evanescent field', cx + 15, iy + depth + 14, { size: 11, color: C.orange, align: 'center' });
  }
  // total internal reflection: say when it can happen and mark the critical angle in the picture
  if (crit != null) {
    const cr = rad(crit), x2 = cx - Math.sin(cr) * Lr, y2 = iy - Math.cos(cr) * Lr;
    g.line(cx, iy, x2, y2, fade(C.red, 0.85), 1.3, [5, 4]);
    g.text(`θc = ${crit.toFixed(1)}°`, x2 + (s.th < crit ? -6 : 6), y2 + 10, { size: 11.5, color: C.red, weight: 650, halo: true, align: s.th < crit ? 'right' : 'left' });
  }
  g.text(crit == null ? (g.narrow ? 'No total reflection: needs n₁ > n₂' : 'No total reflection here. It needs n₁ > n₂.')
    : F.tir ? (g.narrow ? `Total reflection: θ₁ > θc` : `Total reflection: n₁ > n₂ and θ₁ is beyond θc = ${crit.toFixed(1)}°`)
      : (g.narrow ? `n₁ > n₂: total reflection beyond θc` : `n₁ > n₂: total reflection starts at the red line, θc = ${crit.toFixed(1)}°`),
  p.x + 6, p.y + 34, { size: 11.5, color: crit == null ? C.muted : C.red, weight: F.tir ? 700 : 500 });
  const arc = (a0, a1, r, label, lx, ly) => { g.ctx.beginPath(); g.ctx.arc(cx, iy, r, a0, a1, a1 < a0); g.ctx.strokeStyle = C.muted; g.ctx.lineWidth = 1.2; g.ctx.stroke(); g.text(label, lx, ly, { size: 11.5, color: C.muted, align: 'center', halo: true }); };
  if (s.th > 4) arc(-Math.PI / 2, -Math.PI / 2 - th, 34, 'θ₁', cx - 48 * Math.sin(th / 2), iy - 48 * Math.cos(th / 2) + 4);
  if (!F.tir && F.th2 > 0.07) arc(Math.PI / 2, Math.PI / 2 - F.th2, 34, 'θ₂', cx + 48 * Math.sin(F.th2 / 2), iy + 48 * Math.cos(F.th2 / 2) + 4);
  g.text(`reflected ${(R * 100).toFixed(1)} %`, p.x + p.w - 6, p.y + 16, { size: 12, weight: 650, align: 'right', color: C.orange });
  g.text(F.tir ? 'transmitted 0 %' : `transmitted ${((1 - R) * 100).toFixed(1)} %`, p.x + p.w - 6, p.y + p.h - 8, { size: 12, weight: 650, align: 'right', color: C.orange });

  // ---------- reflectance ----------
  const marks = (ax) => {
    g.line(ax.X(brew), ax.p.y, ax.X(brew), ax.p.y + ax.p.h, fade(C.teal, 0.8), 1.2, [2, 3]);
    if (crit != null) { g.rect(ax.X(crit), ax.p.y, ax.p.x + ax.p.w - ax.X(crit), ax.p.h, { fill: fade(C.red, 0.07) }); g.line(ax.X(crit), ax.p.y, ax.X(crit), ax.p.y + ax.p.h, fade(C.red, 0.7), 1.2, [2, 3]); }
    g.line(ax.X(s.th), ax.p.y, ax.X(s.th), ax.p.y + ax.p.h, fade(C.orange, 0.9), 1.4, [3, 3]);
  };
  const pp = g.panel(powR, 'Reflected share of the power, R = |r|²');
  const a1 = g.axes(pp, { x: [0, 90], y: [0, 1.04], xt: [0, 30, 60, 90], yt: [0, 0.5, 1], xl: 'θ₁ / °', padL: 30 });
  marks(a1);
  g.curve(a1, (x) => fresnel(x).Rs, 0, 90, C.blue, s.pol === 'p' ? 1.2 : 2.4, { n: 300 });
  g.curve(a1, (x) => fresnel(x).Rp, 0, 90, C.red, s.pol === 's' ? 1.2 : 2.4, { n: 300 });
  if (s.pol !== 'p') g.circle(a1.X(s.th), a1.Y(F.Rs), 4.5, C.blue, C.bg, 1.5);
  if (s.pol !== 's') g.circle(a1.X(s.th), a1.Y(F.Rp), 4.5, C.red, C.bg, 1.5);
  g.legend(a1.p.x + 8, a1.p.y + 9, [[C.blue, 's'], [C.red, 'p']]);
  g.text('Brewster', a1.X(brew) + 4, a1.p.y + 26, { size: 11, color: C.teal });
  if (crit != null) g.text('total reflection', Math.min(a1.X(crit) + 4, a1.p.x + a1.p.w - 84), a1.p.y + 40, { size: 11, color: C.red });

  // ---------- amplitude coefficients ----------
  const ap = g.panel(ampR, 'Amplitude coefficients r_s and r_p');
  const a2 = g.axes(ap, { x: [0, 90], y: [-1.08, 1.08], xt: [0, 30, 60, 90], yt: [-1, 0, 1], xl: 'θ₁ / °', padL: 30 });
  marks(a2);
  const lim = crit ?? 90;
  g.curve(a2, (x) => fresnel(x).rs, 0, lim, C.blue, 2.2, { n: 240 }); g.curve(a2, (x) => fresnel(x).rp, 0, lim, C.red, 2.2, { n: 240 });
  if (!F.tir) { g.circle(a2.X(s.th), a2.Y(F.rs), 4.5, C.blue, C.bg, 1.5); g.circle(a2.X(s.th), a2.Y(F.rp), 4.5, C.red, C.bg, 1.5); }
  else g.text('|r| = 1, with a phase shift', Math.min(a2.X(crit) + 6, a2.p.x + a2.p.w - 140), a2.Y(0.55), { size: 11.5, color: C.red });

  const num = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(3)}`;
  app.readout(`<span><span class="k">θ₂</span><b>${F.tir ? '–' : `${deg(F.th2).toFixed(1)}°`}</b></span><span><span class="k">r_s</span><b>${F.tir ? `e^(${Math.round(deg(F.phs))}° i)` : num(F.rs)}</b></span><span><span class="k">r_p</span><b>${F.tir ? `e^(${Math.round(deg(F.php))}° i)` : num(F.rp)}</b></span><span><span class="k">R_s, R_p</span><b>${F.Rs.toFixed(3)}, ${F.Rp.toFixed(3)}</b></span><span><span class="k">Brewster</span><b>${brew.toFixed(1)}°</b></span>${crit != null ? `<span><span class="k">Critical angle θc</span><b>${crit.toFixed(1)}°</b></span>` : ''}<span class="tag">${F.tir ? 'total internal reflection' : Math.abs(s.th - brew) < 0.6 ? 'Brewster’s angle: no p-reflection' : s.n1 === s.n2 ? 'no boundary: nothing is reflected' : s.n1 < s.n2 ? 'toward the denser medium' : 'toward the thinner medium'}</span>`);
});
