import { init, TAU, fade, rad, rng } from '../assets/kit.js';

const app = init({ slug: 'polarizers', aspect: 16 / 9, narrowAspect: 0.56 });

const s = app.controls([
  { group: 'Analyzer (last polarizer)', color: 'teal', items: [
    { id: 'an', type: 'range', label: 'Axis angle', min: 0, max: 180, step: 1, value: 60, unit: '°' },
  ] },
  { group: 'Polarizer in between', color: 'violet', items: [
    { id: 'mid', type: 'check', label: 'Insert it', value: false },
    { id: 'am', type: 'range', label: 'Axis angle', min: 0, max: 180, step: 1, value: 45, unit: '°', when: (st) => st.mid },
  ] },
]);

// Fixed random planes and phases for the unpolarized light before the first polarizer.
const rnd = rng(8), UNP = Array.from({ length: 7 }, () => [rnd() * Math.PI, rnd() * TAU, 0.7 + rnd() * 0.6]);
const c2 = (d) => Math.cos(rad(d)) ** 2;

app.draw((g, t) => {
  const C = g.C;
  // stages: [angle of the element, intensity after it]
  const I1 = 0.5, Im = s.mid ? I1 * c2(s.am) : I1, I3 = Im * c2(s.an - (s.mid ? s.am : 0));
  const els = [{ name: 'polarizer', ang: 0, I: I1, col: C.blue }];
  if (s.mid) els.push({ name: 'in between', ang: s.am, I: Im, col: C.violet });
  els.push({ name: 'analyzer', ang: s.an, I: I3, col: C.teal });

  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [top, bottom] = g.rows(full, g.narrow ? [0.5, 0.5] : [0.56, 0.44], 10);
  const [barsR, plotR] = g.split(bottom, [0.4, 0.6], 12, [0.45, 0.55]);

  // ---------- the bench, drawn obliquely: x up, y toward the lower left, z to the right ----------
  const p = g.panel(top, 'Light from left to right');
  const A = Math.min(p.h * 0.29, p.w * 0.09), cy = p.y + p.h * 0.5, zA = p.x + A * 0.8 + 4, zB = p.x + p.w - A * 0.5 - 40;
  const P = (z, x, y) => [z - y * A * 0.6, cy - x * A + y * A * 0.5];
  const n = els.length, zs = els.map((_, i) => zA + (zB - zA) * ((i + 0.75) / (n + 0.45)));
  const K = TAU / Math.max(46, (zB - zA) / (g.narrow ? 5 : 9)), wt = t * 2.4;
  const dir = (a) => [Math.cos(rad(a)), Math.sin(rad(a))]; // angle from x toward y
  const wave = (za, zb, ang, amp, col, width, ph = 0) => {
    if (amp < 0.01) return;
    const [dx, dy] = dir(ang), pts = [];
    for (let z = za; z <= zb; z += 2) { const e = amp * Math.cos(K * z - wt + ph); pts.push(P(z, e * dx, e * dy)); }
    g.poly(pts, col, width);
  };
  g.line(...P(zA - 6, 0, 0), ...P(zB + 30, 0, 0), C.rule, 1);
  // unpolarized light: many planes at once
  for (const [a, ph, am] of UNP) wave(zA, zs[0], (a * 180) / Math.PI + 25 * Math.sin(t * 0.7 + ph), 0.7 * am, fade(C.orange, 0.42), 1.3, ph);
  const light = C.orange;
  els.forEach((el, i) => {
    const z = zs[i], zn = i + 1 < n ? zs[i + 1] : zB + 22;
    wave(z, zn, el.ang, Math.sqrt(el.I / 0.5) * 0.95, light, 2.2);
  });
  els.forEach((el, i) => {
    const z = zs[i], ring = [];
    for (let k = 0; k <= 48; k++) { const a = (k / 48) * TAU; ring.push(P(z, 1.25 * Math.cos(a), 1.25 * Math.sin(a))); }
    g.poly(ring, el.col, 1.8, { close: true, fill: fade(el.col, 0.13) });
    const [dx, dy] = dir(el.ang);
    for (const o of [-0.6, -0.3, 0, 0.3, 0.6]) {
      const h = Math.sqrt(1.25 * 1.25 - o * o);
      g.line(...P(z, dx * h - dy * o, dy * h + dx * o), ...P(z, -dx * h - dy * o, -dy * h + dx * o), fade(el.col, o === 0 ? 1 : 0.4), o === 0 ? 2.2 : 1);
    }
    // field arrows on the disc: what arrives (thin), its part along the axis (thick), what is lost (dashed)
    const c0 = P(z, 0, 0), aOut = Math.sqrt(el.I / 0.5) * 0.95;
    if (i === 0) g.arrow(c0[0], c0[1], ...P(z, dx * aOut, dy * aOut), C.ink, 2.4, 7);
    else {
      const pr = els[i - 1], aIn = Math.sqrt(pr.I / 0.5) * 0.95, [ix, iy] = dir(pr.ang), dot = aIn * (ix * dx + iy * dy);
      if (aIn > 0.03) {
        const tin = P(z, ix * aIn, iy * aIn), tout = P(z, dx * dot, dy * dot);
        g.line(tin[0], tin[1], tout[0], tout[1], fade(C.ink, 0.6), 1.1, [3, 3]);
        g.arrow(c0[0], c0[1], tin[0], tin[1], fade(C.ink, 0.55), 1.3, 6);
        if (Math.abs(dot) > 0.04) g.arrow(c0[0], c0[1], tout[0], tout[1], C.ink, 2.4, 7);
        else g.circle(c0[0], c0[1], 2.6, C.ink);
      }
    }
    const lp = P(z, 1.25, 0);
    g.text(`${el.name}`, lp[0], Math.max(p.y + 10, lp[1] - 20), { size: 11.5, color: el.col, weight: 650, align: 'center' });
    g.text(`${Math.round(el.ang)}°`, lp[0], Math.max(p.y + 23, lp[1] - 7), { size: 11.5, color: el.col, align: 'center' });
  });
  g.text('unpolarized', P(zA, 0, 0)[0] - 4, p.y + p.h - 4, { size: 11, color: C.muted });
  g.text(g.narrow ? 'thin arrow: arrives · thick: passes' : 'On each disc: thin arrow = field that arrives, thick arrow = its part along the axis (this passes)', p.x + p.w - 2, p.y + p.h - 4, { size: 11, color: C.muted, align: 'right' });
  // a screen at the end
  const sc = P(zB + 30, 0, 0);
  g.glow(sc[0], sc[1], 26, light, Math.min(1, I3 * 2)); g.circle(sc[0], sc[1], 11, fade(light, Math.min(1, I3 * 2)), C.ruleStrong, 1.2);

  // ---------- intensities ----------
  const bp = g.panel(barsR, 'Intensity after each element');
  const rowsI = [['source', 1, C.muted], ...els.map((e) => [e.name, e.I, e.col])];
  const rh = Math.min(30, bp.h / rowsI.length), lw = g.narrow ? 74 : 84;
  rowsI.forEach(([name, I, col], i) => {
    const y = bp.y + i * rh + rh / 2;
    g.text(name, bp.x + 2, y + 4, { size: 11.5, color: col, weight: 600 });
    const bw = bp.w - lw - 46;
    g.rect(bp.x + lw, y - 6, bw, 12, { fill: fade(C.ruleStrong, 0.25), r: 3 });
    g.rect(bp.x + lw, y - 6, bw * I, 12, { fill: i === 0 ? fade(C.orange, 0.6) : C.orange, r: 3 });
    g.text(I.toFixed(3), bp.x + bp.w - 2, y + 4, { size: 11.5, mono: true, align: 'right' });
  });

  // ---------- Malus curve ----------
  const scanMid = s.mid;
  const dp = g.panel(plotR, scanMid ? 'Light at the end versus the angle of the middle polarizer' : 'Light at the end versus the analyzer angle (Malus’ law)');
  const ax = g.axes(dp, { x: [0, 180], y: [0, 0.55], xt: [0, 45, 90, 135, 180], yt: [0, 0.25, 0.5], xl: 'angle / °', padL: 34 });
  const f = scanMid ? (a) => 0.5 * c2(a) * c2(s.an - a) : (a) => 0.5 * c2(a);
  g.curve(ax, f, 0, 180, scanMid ? C.violet : C.teal, 2.4);
  if (scanMid) g.curve(ax, () => 0.5 * c2(s.an), 0, 180, fade(C.teal, 0.8), 1.4, { dash: [4, 4] });
  const xa = scanMid ? s.am : s.an;
  g.line(ax.X(xa), ax.p.y, ax.X(xa), ax.p.y + ax.p.h, fade(C.orange, 0.9), 1.3, [3, 3]);
  g.circle(ax.X(xa), ax.Y(I3), 5, C.orange, C.bg, 1.5);
  if (scanMid) g.legend(ax.p.x + 8, ax.p.y + 8, [[C.violet, 'with it'], [C.teal, 'without']], { size: 11.5 });

  app.readout(`<span><span class="k">After the first polarizer</span><b>${I1.toFixed(2)} I₀</b></span><span><span class="k">At the end</span><b>${I3.toFixed(3)} I₀</b></span><span><span class="k">Last step</span><b>cos² ${Math.round(Math.abs(s.an - (s.mid ? s.am : 0)))}° = ${c2(s.an - (s.mid ? s.am : 0)).toFixed(3)}</b></span>${s.mid && I3 > 0.5 * c2(s.an) + 0.004 ? '<span class="tag">more light with the extra polarizer than without</span>' : ''}`);
});
