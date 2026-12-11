import { init, fade, clamp, mix, rng } from '../assets/kit.js';

const app = init({ slug: 'hong-ou-mandel', aspect: 16 / 9, narrowAspect: 0.56 });

const s = app.controls([
  { group: 'The two particles', color: 'orange', items: [
    { id: 'tau', type: 'range', label: 'Delay τ between them', min: -3, max: 3, step: 0.1, value: 0, format: (v) => `${v.toFixed(1)} τ_c` },
    { id: 'pol', type: 'range', label: 'Angle between their polarizations', min: 0, max: 90, step: 5, value: 0, unit: '°' },
    { id: 'kind', type: 'choice', label: 'Statistics', options: [['boson', 'photons (bosons)'], ['fermion', 'fermions']], value: 'boson' },
  ] },
  { group: 'Experiment', color: 'blue', items: [
    { id: 'R', type: 'range', label: 'Reflectivity R of the beam splitter', min: 0.1, max: 0.9, step: 0.05, value: 0.5 },
    { id: 'mode', type: 'choice', label: 'Speed', options: [['watch', 'watch each pair'], ['fast', 'collect fast']], value: 'watch', url: false },
    { id: 'scan', type: 'check', label: 'Scan the delay', value: false, url: false },
  ] },
]);

const overlap = (tau = s.tau) => Math.cos((s.pol * Math.PI) / 180) ** 2 * Math.exp(-tau * tau);
const pCoinc = (tau = s.tau) => { const R = s.R, T = 1 - R, O = overlap(tau), sg = s.kind === 'boson' ? -1 : 1; return R * R + T * T + sg * 2 * R * T * O; };

// measured data: one bin per 0.2 τ_c
const NB = 31, shots = new Float64Array(NB), hits = new Float64Array(NB);
const bin = (tau) => clamp(Math.round((tau + 3) / 0.2), 0, NB - 1);
let dataKey = '', rnd = rng(11), shotT = 0, outcome = 'same1', flash = [0, 0, 0], total = 0, totalC = 0, scanDir = 1;
function resetData() { shots.fill(0); hits.fill(0); total = 0; totalC = 0; }
app.onReset(resetData);

function sample(n) {
  const p = pCoinc(), b = bin(s.tau);
  let last = 'same1';
  for (let i = 0; i < n; i++) {
    const c = rnd() < p; shots[b]++; total++;
    if (c) { hits[b]++; totalC++; last = 'coinc'; } else last = rnd() < 0.5 ? 'same1' : 'same2';
  }
  return last;
}

// Input 1 comes from the upper left, input 2 from the lower left; the plate lies horizontally between them.
function miniBS(g, x, y, sz, mode, c1, c2) {
  const C = g.C;
  g.line(x - sz * 0.9, y, x + sz * 0.9, y, C.blue, 2.5);
  if (mode === 'tt') { g.arrow(x - sz, y - sz, x + sz, y + sz, c1, 2, 6); g.arrow(x - sz, y + sz, x + sz, y - sz, c2, 2, 6); }
  else { g.poly([[x - sz, y - sz], [x, y - 3]], c1, 2); g.arrow(x, y - 3, x + sz, y - sz, c1, 2, 6); g.poly([[x - sz, y + sz], [x, y + 3]], c2, 2); g.arrow(x, y + 3, x + sz, y + sz, c2, 2, 6); }
}

app.draw((g, t, dt) => {
  const C = g.C;
  const key = `${s.pol}|${s.kind}|${s.R}`;
  if (key !== dataKey) { dataKey = key; resetData(); }
  if (s.scan && dt > 0) {
    let v = s.tau + scanDir * dt * (s.mode === 'fast' ? 0.5 : 0.12);
    if (v > 3) { v = 3; scanDir = -1; } if (v < -3) { v = -3; scanDir = 1; }
    app.set({ tau: Math.round(v * 100) / 100 });
  }
  // one animated pair per cycle
  const cycle = s.mode === 'fast' ? 0.5 : 1.9;
  shotT += dt / cycle;
  if (shotT >= 1) {
    shotT = 0; outcome = sample(s.mode === 'fast' ? 40 : 1);
  }
  const u = shotT;
  for (let i = 0; i < 3; i++) flash[i] = Math.max(0, flash[i] - dt * 3.5);

  const O = overlap(), sq = Math.sin((s.pol * Math.PI) / 180) ** 2;
  const c1 = mix(C.orange, C.red, sq), c2 = mix(C.orange, C.green, sq);
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [left, right] = g.split(full, [0.44, 0.56], 12, [0.4, 0.6]);
  const [waysR, plotR] = g.rows(right, g.narrow ? [0.36, 0.64] : [0.42, 0.58], 10);

  // ---------- the experiment ----------
  const p = g.panel(left, 'Two particles meet on a beam splitter');
  const cx = p.x + p.w * 0.48, cy = p.y + p.h * 0.5, a = Math.min(p.w * 0.36, p.h * 0.36);
  const A1 = [cx - a, cy - a], A2 = [cx - a, cy + a], B1 = [cx + a, cy - a], B2 = [cx + a, cy + a];
  for (const [P, Q] of [[A1, [cx, cy]], [A2, [cx, cy]], [[cx, cy], B1], [[cx, cy], B2]]) g.line(P[0], P[1], Q[0], Q[1], fade(C.ruleStrong, 0.7), 1.2, [4, 5]);
  g.rect(cx - a * 0.42, cy - 3, a * 0.84, 6, { fill: fade(C.blue, 0.35), stroke: C.blue, width: 1.5, r: 2 });
  g.text(`R = ${s.R.toFixed(2)}`, cx - a * 0.42 - 6, cy + 4, { size: 11, color: C.blue, align: 'right' });
  // sources
  g.circle(A1[0], A1[1], 9, fade(c1, 0.25), c1, 1.5); g.circle(A2[0], A2[1], 9, fade(c2, 0.25), c2, 1.5);
  g.text('1', A1[0] - 16, A1[1] + 4, { size: 12, weight: 650, color: c1, align: 'right' });
  g.text('2', A2[0] - 16, A2[1] + 4, { size: 12, weight: 650, color: c2, align: 'right' });
  // detectors and coincidence logic
  const det = (P, i, name) => {
    if (flash[i] > 0) g.glow(P[0] + 6, P[1], 34, C.dark ? '#ffe9b0' : '#e5a11a', flash[i]);
    g.ctx.save(); g.ctx.translate(P[0], P[1]); g.ctx.rotate(i === 0 ? -Math.PI / 4 : Math.PI / 4);
    g.rect(-2, -13, 20, 26, { fill: C.ink, r: 6 }); g.ctx.restore();
    g.text(name, P[0] + 14, P[1] + (i === 0 ? -20 : 28), { size: 12, weight: 600, color: C.muted, align: 'center' });
  };
  det(B1, 0, 'D1'); det(B2, 1, 'D2');
  const lx = cx + a + (g.narrow ? 6 : 26), ccOn = flash[2] > 0;
  g.line(B1[0] + 12, B1[1] + 14, lx, cy - 13, C.rule, 1.2); g.line(B2[0] + 12, B2[1] - 14, lx, cy + 13, C.rule, 1.2);
  g.rect(lx - 15, cy - 15, 30, 30, { fill: ccOn ? fade(C.green, 0.3 + 0.7 * flash[2]) : C.bg, stroke: ccOn ? C.green : C.ruleStrong, r: 7, width: 1.5 });
  g.text('&', lx, cy + 5, { size: 15, weight: 700, color: ccOn ? C.ink : C.muted, align: 'center' });
  // the two wave packets
  const sep = Math.min(26, a * 0.18);                    // pixels per coherence time along the path
  const L = a * Math.SQRT2, travel = 2 * L + 30;
  const along = (from, to, d) => { const f = clamp(d / L, 0, 1); return [from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f]; };
  const packet = (pos, col, alpha = 1) => { if (alpha <= 0) return; g.glow(pos[0], pos[1], 17, col, alpha); g.circle(pos[0], pos[1], 3.2, fade(col, alpha)); };
  const d1 = u * 1.12 * travel - 20, d2 = d1 - s.tau * sep;
  const out = (d, target, col, shift = 0) => { if (d > L && d < 2 * L - 6) packet(along([cx, cy], target, d - L + shift), col); };
  if (d1 <= L && d1 > 0) packet(along(A1, [cx, cy], d1), c1);
  if (d2 <= L && d2 > 0) packet(along(A2, [cx, cy], d2), c2);
  if (outcome === 'coinc') { out(d1, B1, c1); out(d2, B2, c2); }
  else { const T = outcome === 'same1' ? B1 : B2; out(d1, T, c1); out(d2, T, c2, Math.abs(s.tau) < 0.25 ? -9 : 0); }
  const arrive = Math.max(d1, d2) >= 2 * L - 6 && Math.min(d1, d2) >= 2 * L - 6 - Math.abs(s.tau) * sep;
  if (arrive && !app.fired) {
    app.fired = true;
    if (outcome === 'coinc') { flash[0] = flash[1] = flash[2] = 1; } else flash[outcome === 'same1' ? 0 : 1] = 1;
  }
  if (u < 0.1) app.fired = false;
  g.text(`pairs: ${total}`, p.x + 2, p.y + p.h - 18, { size: 12, color: C.muted });
  g.text(`coincidences: ${totalC}`, p.x + 2, p.y + p.h - 2, { size: 12, color: C.ink, weight: 600 });

  // ---------- the two ways to get one click in each detector ----------
  const wp = g.panel(waysR, g.narrow ? 'Two ways to one click in each detector' : 'Two ways to get one click in each detector, and their amplitudes');
  const R = s.R, T = 1 - R, sg = s.kind === 'boson' ? -1 : 1;
  const cols = g.cols(wp, g.narrow ? [1, 1, 1.15] : [1, 1, 1.5], 8);
  const mz = Math.min(22, cols[0].h * 0.2, cols[0].w * 0.2), scl = Math.min(cols[0].w * 0.42, 70);
  const way = (r, mode, label, amp) => {
    const mxx = r.x + r.w / 2, my = r.y + mz + 4;
    miniBS(g, mxx, my, mz, mode, c1, c2);
    g.text(label, mxx, my + mz + 17, { size: 11.5, color: C.muted, align: 'center' });
    const ay = r.y + r.h - 22;
    g.line(mxx - scl, ay, mxx + scl, ay, C.rule, 1); g.line(mxx, ay - 5, mxx, ay + 5, C.ruleStrong, 1.2);
    g.arrow(mxx, ay, mxx + amp * scl, ay, C.violet, 3.5, 9);
    g.text(`${amp >= 0 ? '+' : '−'}${Math.abs(amp).toFixed(2)}`, mxx, ay + 20, { size: 12, color: C.violet, align: 'center', weight: 600, mono: true });
  };
  way(cols[0], 'rr', 'both reflected', R);
  way(cols[1], 'tt', 'both transmitted', sg * T);
  // overlap of the wave packets and the resulting probability
  const o = cols[2], gx = (x) => o.x + o.w / 2 + x * (o.w / 9), base = o.y + Math.min(o.h * 0.42, 60), gh = base - o.y - 4;
  const gauss = (x, x0) => Math.exp(-((x - x0) ** 2));
  const pk = (x0, col) => { const pts = []; for (let x = -4.4; x <= 4.4; x += 0.1) pts.push([gx(x), base - gauss(x, x0) * gh]); g.poly([[gx(-4.4), base], ...pts, [gx(4.4), base]], col, 1.8, { fill: fade(col, 0.22) }); };
  pk(-s.tau / 2, c1); pk(s.tau / 2, c2);
  g.line(o.x, base, o.x + o.w, base, C.rule, 1);
  g.text(g.narrow ? `overlap O = ${O.toFixed(2)}` : `indistinguishable share O = ${O.toFixed(2)}`, o.x + o.w / 2, base + 16, { size: 11.5, color: C.ink, align: 'center' });
  if (!g.narrow) {
    g.text('share O: amplitudes add', o.x + o.w / 2, base + 36, { size: 11, color: C.violet, align: 'center' });
    g.text('share 1 − O: probabilities add', o.x + o.w / 2, base + 51, { size: 11, color: C.muted, align: 'center' });
  }
  g.text(g.narrow ? `P(coinc.) = ${pCoinc().toFixed(2)}` : `P(coincidence) = ${pCoinc().toFixed(2)}`, o.x + o.w / 2, o.y + o.h - 4, { size: g.narrow ? 12 : 13.5, weight: 650, color: C.green, align: 'center' });

  // ---------- coincidences versus delay ----------
  const dp = g.panel(plotR, 'Coincidence probability versus delay');
  const ax = g.axes(dp, { x: [-3, 3], y: [0, 1.05], xt: [-3, -2, -1, 0, 1, 2, 3], yt: [0, 0.5, 1], xl: 'delay τ / τ_c', padL: 30 });
  g.line(ax.p.x, ax.Y(R * R + T * T), ax.p.x + ax.p.w, ax.Y(R * R + T * T), C.muted, 1.2, [5, 4]);
  g.text('distinguishable particles: R² + T²', ax.p.x + ax.p.w - 4, ax.Y(R * R + T * T) - 6, { size: 11, color: C.muted, align: 'right', halo: C.panel });
  g.curve(ax, pCoinc, -3, 3, C.ink, 2);
  for (let b = 0; b < NB; b++) {
    if (shots[b] < 8) continue;
    const pr = hits[b] / shots[b], er = Math.sqrt(Math.max(pr * (1 - pr), 0.002) / shots[b]), x = ax.X(-3 + b * 0.2);
    g.line(x, ax.Y(clamp(pr + er, 0, 1.05)), x, ax.Y(clamp(pr - er, 0, 1.05)), C.green, 1.4);
    g.circle(x, ax.Y(pr), 3.6, C.green, C.bg, 1);
  }
  g.line(ax.X(s.tau), ax.p.y, ax.X(s.tau), ax.p.y + ax.p.h, fade(C.orange, 0.8), 1.2, [3, 3]);
  g.circle(ax.X(s.tau), ax.Y(pCoinc()), 5.5, C.orange, C.bg, 2);
  g.legend(ax.p.x + 8, ax.p.y + 10, [[C.ink, 'theory'], [C.green, 'counted']]);

  app.readout(`<span><span class="k">P(one in each detector)</span><b>${pCoinc().toFixed(3)}</b></span><span><span class="k">P(both in the same)</span><b>${(1 - pCoinc()).toFixed(3)}</b></span><span><span class="k">Counted</span><b>${totalC} of ${total}</b></span><span class="tag">${s.kind === 'boson' ? (pCoinc() < 0.1 ? 'they always leave together' : O < 0.05 ? 'independent particles' : 'partial bunching') : (pCoinc() > 0.9 ? 'they never leave together' : O < 0.05 ? 'independent particles' : 'partial antibunching')}</span>`);
});
