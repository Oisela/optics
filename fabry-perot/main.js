import { init, TAU, fade } from '../assets/kit.js';

const app = init({ slug: 'fabry-perot', aspect: 16 / 9, narrowAspect: 0.6 });

const pct = (v) => `${(v * 100).toFixed(0)} %`;
const s = app.controls([
  { group: 'Mirrors', color: 'blue', items: [
    { id: 'R1', type: 'range', label: 'Reflectivity of mirror 1, R₁ = r₁²', min: 0.02, max: 0.98, step: 0.01, value: 0.8, format: pct },
    { id: 'R2', type: 'range', label: 'Reflectivity of mirror 2, R₂ = r₂²', min: 0.02, max: 0.98, step: 0.01, value: 0.8, format: pct },
  ] },
  { group: 'Mirror spacing', color: 'orange', items: [
    { id: 'dp', type: 'range', label: 'Round-trip phase ΔΦ = 2kL', min: -0.5, max: 1.5, step: 0.002, value: 0, format: (v) => `${v.toFixed(3)} × 2π` },
    { id: 'scan', type: 'check', label: 'Scan the spacing slowly', value: false, url: false },
  ] },
]);

// All fields relative to the incident field E₀, as functions of the round-trip phase (in units of 2π).
function cavity(dp) {
  const r1 = Math.sqrt(s.R1), r2 = Math.sqrt(s.R2), t1 = Math.sqrt(1 - s.R1), t2 = Math.sqrt(1 - s.R2), a = TAU * dp, g = r1 * r2;
  const dr = 1 - g * Math.cos(a), di = -g * Math.sin(a), d2 = dr * dr + di * di;        // 1 − r₁r₂ e^{iΔΦ}
  const inv = [dr / d2, -di / d2];                                                     // 1 / (1 − r₁r₂ e^{iΔΦ})
  const Ef = [t1 * inv[0], t1 * inv[1]];                                               // wave inside, leaving mirror 1
  const ea = [Math.cos(a), Math.sin(a)], leak = t1 * r2;                               // light that returns to mirror 1 and leaks out
  const Er = [-r1 + leak * (Ef[0] * ea[0] - Ef[1] * ea[1]), leak * (Ef[0] * ea[1] + Ef[1] * ea[0])];
  return { r1, r2, t1, t2, g, a, Ef, Er, T: (t1 * t1 * t2 * t2) / d2, R: Er[0] * Er[0] + Er[1] * Er[1], enh: (t1 * t1) / d2 };
}

app.draw((g, t, dt) => {
  if (s.scan) app.set({ dp: s.dp + dt * 0.07 > 1.5 ? -0.5 : s.dp + dt * 0.07 });
  const C = g.C, K = cavity(s.dp), fin = (Math.PI * Math.sqrt(K.g)) / (1 - K.g);
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [L, side] = g.split(full, [0.62, 0.38], 12, [0.62, 0.38]);
  const [sceneR, plotR] = g.rows(L, [0.46, 0.54], g.narrow ? 8 : 10);
  const [tR, rR] = g.narrow ? g.cols(side, [1, 1], 8) : g.rows(side, [0.5, 0.5], 10);

  // ---------- the two mirrors and the waves ----------
  const p = g.panel(sceneR, g.narrow ? 'Two mirrors facing each other' : 'Two mirrors facing each other (upper lane runs right, lower lane runs left)');
  const lam = p.w * 0.092, x1 = p.x + p.w * 0.3, Lc = ((6 + s.dp) * lam) / 2, x2 = x1 + Lc, k = TAU / lam, wt = TAU * 0.6 * t;
  const yU = p.y + p.h * 0.3, yD = p.y + p.h * 0.72, px = (A) => (p.h * 0.085 * A) / (1 + 0.2 * A);   // large amplitudes are drawn compressed
  const lane = (xa, xb, y, E, dir, ref, color) => {
    // dir = +1: travels right, phase counted from x = ref; dir = −1: travels left
    const A = Math.hypot(E[0], E[1]), arg = Math.atan2(E[1], E[0]);
    g.line(xa, y, xb, y, fade(color, 0.06 + 0.3 * Math.min(1, (A * A) / 6)), p.h * 0.2);
    if (A < 0.004) return;
    const pts = []; for (let x = xa; x <= xb + 0.01; x += 1.5) pts.push([x, y - px(A) * Math.cos(dir * k * (x - ref) - wt + arg)]);
    g.poly(pts, color, 2);
    const ax = (xa + xb) / 2; g.arrow(ax - dir * 9, y + p.h * 0.13, ax + dir * 9, y + p.h * 0.13, fade(color, 0.9), 1.6, 7);
  };
  const cm = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], ph = (x) => [Math.cos(x), Math.sin(x)];
  const EatM2 = cm(K.Ef, ph(K.a / 2)), Et = [K.t2 * EatM2[0], K.t2 * EatM2[1]], Eb = [K.r2 * EatM2[0], K.r2 * EatM2[1]];
  g.clip(p, () => {
    lane(p.x, x1 - 4, yU, [1, 0], 1, x1, C.blue);
    lane(p.x, x1 - 4, yD, K.Er, -1, x1, C.red);
    lane(x1 + 4, x2 - 4, yU, K.Ef, 1, x1, C.orange);
    lane(x1 + 4, x2 - 4, yD, Eb, -1, x2, C.orange);
    lane(x2 + 4, p.x + p.w, yU, Et, 1, x2, C.teal);
    for (const [x, R] of [[x1, s.R1], [x2, s.R2]]) g.rect(x - 3.5, p.y + 2, 7, p.h - 4, { fill: fade(C.dark ? '#dfe6ee' : '#5b6672', 0.3 + 0.7 * R), r: 2 });
  });
  const tl = (txt, x, y, color, al) => g.text(txt, x, y, { size: 11.5, color, weight: 650, align: al ?? 'left', halo: fade(C.panel, 0.9) });
  tl('in', p.x + 2, p.y + 11, C.blue); tl(`reflected ${pct(K.R)}`, p.x + 2, p.y + p.h - 2, C.red);
  tl(`through ${pct(K.T)}`, p.x + p.w - 2, p.y + 11, C.teal, 'right');
  tl(`inside ${K.enh >= 10 ? K.enh.toFixed(0) : K.enh.toFixed(1)} ×`, (x1 + x2) / 2, (yU + yD) / 2 + 4, C.orange, 'center');

  // ---------- Airy curve ----------
  const pp = g.panel(plotR, g.narrow ? 'Transmission against ΔΦ' : 'Transmission and reflection against the round-trip phase');
  const ax = g.axes(pp, { x: [-0.5, 1.5], y: [0, 1.12], xt: [-0.5, 0, 0.5, 1, 1.5], yt: [0, 0.5, 1], xl: 'ΔΦ / 2π', padL: 30 });
  g.curve(ax, (x) => cavity(x).R, -0.5, 1.5, fade(C.red, 0.85), 1.5, { n: 500, dash: [5, 4] });
  g.curve(ax, (x) => cavity(x).T, -0.5, 1.5, C.teal, 2.4, { n: 500 });
  g.line(ax.X(s.dp), ax.p.y, ax.X(s.dp), ax.p.y + ax.p.h, fade(C.orange, 0.9), 1.3, [3, 3]);
  g.circle(ax.X(s.dp), ax.Y(K.T), 4.5, C.teal, C.bg, 1.5); g.circle(ax.X(s.dp), ax.Y(K.R), 3.5, C.red, C.bg, 1.5);
  // free spectral range and linewidth
  const yA = ax.Y(1.07); g.line(ax.X(0), yA, ax.X(1), yA, C.muted, 1.1); g.line(ax.X(0), yA - 3, ax.X(0), yA + 3, C.muted, 1.1); g.line(ax.X(1), yA - 3, ax.X(1), yA + 3, C.muted, 1.1);
  g.text(g.narrow ? 'FSR' : 'free spectral range', ax.X(0.5), yA + 13, { size: 11, color: C.muted, align: 'center', halo: fade(C.panel, 0.9) });
  g.legend(ax.p.x + 8, ax.p.y + ax.p.h * 0.5, [[C.teal, 'T'], [fade(C.red, 0.85), 'R']], { size: 11 });

  // ---------- phasor sums ----------
  const spiral = (r, title, first, startAt, step0, color, note) => {
    const q = g.panel(r, title), u = Math.min(q.w * 0.42, (q.h - 14) * 0.46), ox = q.x + q.w / 2, oy = q.y + (q.h - 14) / 2;
    g.circle(ox, oy, u, null, fade(C.ruleStrong, 0.4), 1); g.line(ox - u * 1.1, oy, ox + u * 1.1, oy, fade(C.ruleStrong, 0.3), 1); g.line(ox, oy - u * 1.1, ox, oy + u * 1.1, fade(C.ruleStrong, 0.3), 1);
    let x = first ? first[0] : 0, y = first ? first[1] : 0, amp = step0, ang = startAt; const segs = [];
    for (let n = 0; n < 1500 && amp > 5e-5; n++) { const nx = x + amp * Math.cos(ang), ny = y + amp * Math.sin(ang); segs.push([x, y, nx, ny, amp]); x = nx; y = ny; amp *= K.g; ang += K.a; }
    // the sum lies underneath, so that the chain of round trips stays visible on top of it
    if (Math.hypot(x, y) > 0.012) g.arrow(ox, oy, ox + x * u, oy - y * u, fade(C.ink, 0.85), 5, 12); else g.circle(ox, oy, 4.5, C.ink);
    if (first) g.arrow(ox, oy - 3, ox + first[0] * u, oy - first[1] * u - 3, C.red, 2.4, 8);   // lifted a little, the chain runs back along it
    for (const [xa, ya, xb, yb, am] of segs) { if (am * u > 9) g.arrow(ox + xa * u, oy - ya * u, ox + xb * u, oy - yb * u, color, 1.8, 6); else g.line(ox + xa * u, oy - ya * u, ox + xb * u, oy - yb * u, color, 1.5); }
    g.text(note(Math.hypot(x, y)), q.x + q.w / 2, q.y + q.h - 1, { size: 11.5, color: C.muted, align: 'center' });
  };
  // transmitted: t₁t₂ (r₁r₂)ⁿ e^{inΔΦ};  reflected: −r₁ + t₁² r₂ (r₁r₂)ⁿ e^{i(n+1)ΔΦ}
  spiral(tR, g.narrow ? 'Transmitted' : 'Transmitted: all round trips added', null, 0, K.t1 * K.t2, C.teal, () => `|sum|² = T = ${K.T.toFixed(3)}`);
  spiral(rR, g.narrow ? 'Reflected' : 'Reflected: mirror 1 plus the light leaking back', [-K.r1, 0], K.a, K.t1 * K.t1 * K.r2, C.orange, () => `|sum|² = R = ${K.R.toFixed(3)}`);

  const near = Math.abs(s.dp - Math.round(s.dp)) < 0.004;
  app.readout(`<span><span class="k">T</span><b>${K.T.toFixed(3)}</b></span><span><span class="k">R</span><b>${K.R.toFixed(3)}</b></span><span><span class="k">Power inside</span><b>${K.enh.toFixed(1)} ×</b></span><span><span class="k">Finesse</span><b>${fin.toFixed(1)}</b></span><span><span class="k">Linewidth</span><b>FSR / ${fin.toFixed(1)}</b></span><span class="tag">${near ? (Math.abs(s.R1 - s.R2) < 0.005 ? 'resonance: everything passes' : s.R1 > s.R2 ? 'resonance, but mirror 1 lets too little in' : 'resonance, but mirror 2 lets too little out') : K.T < 0.05 ? 'off resonance: the round trips cancel' : 'on the slope of a resonance'}</span>`);
});
