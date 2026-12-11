import { init, fade, rad, rng, TAU } from '../assets/kit.js';

const app = init({ slug: 'bell-test', aspect: 16 / 9, narrowAspect: 0.54 });

const s = app.controls([
  { group: 'Source', color: 'violet', items: [
    { id: 'src', type: 'choice', label: 'Photon pairs', options: [['ent', 'entangled'], ['mix', 'classical mixture']], value: 'ent' },
    { id: 'phi', type: 'range', label: 'Phase φ between |HH⟩ and |VV⟩', min: 0, max: 360, step: 5, value: 0, unit: '°', when: (v) => v.src === 'ent' },
  ] },
  { group: 'Polarizers', color: 'blue', items: [
    { id: 'al', type: 'range', label: 'Angle α on the left', min: 0, max: 180, step: 2.5, value: 0, format: (v) => `${+v.toFixed(1)}°` },
    { id: 'be', type: 'range', label: 'Angle β on the right', min: 0, max: 180, step: 2.5, value: 0, format: (v) => `${+v.toFixed(1)}°` },
  ] },
  { group: 'Experiment', color: 'orange', items: [
    { id: 'bell', type: 'check', label: 'Bell test: four settings in turn', value: false, url: false },
    { id: 'mode', type: 'choice', label: 'Speed', options: [['watch', 'watch each pair'], ['fast', 'collect fast']], value: 'watch', url: false },
  ] },
]);

// correlation E(α, β) = P(same) − P(different)
const Eent = (a, b, phi) => Math.cos(2 * rad(a)) * Math.cos(2 * rad(b)) + Math.cos(rad(phi)) * Math.sin(2 * rad(a)) * Math.sin(2 * rad(b));
const Emix = (a, b) => Math.cos(2 * rad(a)) * Math.cos(2 * rad(b));
const E = (a, b) => (s.src === 'ent' ? Eent(a, b, s.phi) : Emix(a, b));
// the four settings of the Bell test, and the sign each correlation gets in S
const SET = [[0, 22.5, 1], [0, 67.5, -1], [45, 22.5, 1], [45, 67.5, 1]];
const Sth = () => SET.reduce((q, [a, b, sg]) => q + sg * E(a, b), 0);

const rnd = rng(8);
let key = '', stats = new Map(), cur = null, acc = 0, dwell = 0, step = 0;
function reset() { stats = new Map(); cur = null; acc = 0; dwell = 0; }
app.onReset(reset);
const kOf = (a, b) => `${a}|${b}`;
function pair(show) {
  let a, b, pol = null;
  if (s.src === 'mix') { pol = rnd() < 0.5 ? 0 : 90; a = rnd() < Math.cos(rad(s.al - pol)) ** 2 ? 1 : -1; b = rnd() < Math.cos(rad(s.be - pol)) ** 2 ? 1 : -1; }
  else { a = rnd() < 0.5 ? 1 : -1; b = rnd() < (1 + E(s.al, s.be)) / 2 ? a : -a; }
  const k = kOf(s.al, s.be); let st = stats.get(k); if (!st) { st = [0, 0, 0, 0]; stats.set(k, st); }
  st[(a > 0 ? 0 : 2) + (b > 0 ? 0 : 1)]++;
  if (show) cur = { a, b, pol };
}
const tot = (st) => st[0] + st[1] + st[2] + st[3];
const Em = (st) => (st && tot(st) ? (st[0] + st[3] - st[1] - st[2]) / tot(st) : null);

app.draw((g, t, dt) => {
  const C = g.C;
  const k = `${s.src}|${s.phi}`; if (k !== key) { key = k; reset(); }
  const dur = s.mode === 'fast' ? 0.16 : 1.15;
  if (s.bell) {   // walk through the four settings
    const [a0, b0] = SET[step % 4]; if (s.al !== a0 || s.be !== b0) app.set({ al: a0, be: b0 });
    dwell += dt; if (dwell > (s.mode === 'fast' ? 1.3 : dur * 5)) { dwell = 0; step++; }
  }
  acc += dt; if (!cur || acc >= dur) { acc = cur ? acc - dur : 0; if (acc > dur) acc = 0; pair(true); if (s.mode === 'fast') for (let i = 0; i < 60; i++) pair(false); }
  const f = acc / dur, st = stats.get(kOf(s.al, s.be)) || [0, 0, 0, 0], N = tot(st), eTh = E(s.al, s.be), eM = Em(st);
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [left, right] = g.split(full, [0.58, 0.42], 12, [0.52, 0.48]);
  const [sceneR, cntR] = g.rows(left, g.narrow ? [0.62, 0.38] : [0.6, 0.4], g.narrow ? 8 : 10);
  const [plotR, bellR] = g.narrow ? g.cols(right, [0.5, 0.5], 8) : g.rows(right, [0.52, 0.48], 10);

  // ---------- source, two polarizers, four detectors ----------
  const sp = g.panel(sceneR, s.src === 'ent' ? (g.narrow ? 'Entangled pairs' : 'Entangled pairs: neither photon has a polarization of its own') : (g.narrow ? 'Mixture: HH or VV' : 'Classical mixture: every pair is HH or VV, half and half'));
  const cy = sp.y + sp.h * 0.62, cx = sp.x + sp.w / 2, R = Math.min(22, sp.h * 0.16);
  const side = (dir, ang, res, name, sym) => {
    const ax = cx + dir * sp.w * 0.3, dx = cx + dir * (sp.w * 0.5 - 14), dyTop = cy - R - Math.min(46, sp.h * 0.3);
    g.line(cx, cy, ax, cy, fade(C.violet, 0.3), 3); g.line(ax, cy, dx, cy, fade(C.violet, 0.16), 3); g.line(ax, cy, ax, dyTop, fade(C.violet, 0.16), 3);
    // dial: the line is the direction that passes
    g.circle(ax, cy, R, fade(C.blue, 0.14), C.blue, 1.5);
    const c = Math.cos(rad(ang)), sn = Math.sin(rad(ang));
    g.line(ax - c * (R - 3), cy + sn * (R - 3), ax + c * (R - 3), cy - sn * (R - 3), C.blue, 3);
    g.text(`${sym} = ${+ang.toFixed(1)}°`, ax, cy + R + 16, { size: 12, color: C.blue, weight: 700, align: 'center' });
    if (!g.narrow) g.text(name, ax, cy + R + 31, { size: 11, color: C.muted, align: 'center' });
    const lit = f > 0.62;
    const det = (x, y, rot, on, lab, lx, ly) => { if (on) g.glow(x, y, 22, C.orange, 0.95); g.ctx.save(); g.ctx.translate(x, y); g.ctx.rotate(rot); g.ctx.beginPath(); g.ctx.arc(0, 0, 10, -Math.PI / 2, Math.PI / 2); g.ctx.closePath(); g.ctx.fillStyle = on ? C.orange : (C.dark ? '#c9d2dc' : '#4d5661'); g.ctx.fill(); g.ctx.restore(); g.text(lab, lx, ly, { size: 13, weight: 750, color: on ? C.orange : C.muted, align: 'center' }); };
    det(dx - dir * 2, cy, dir > 0 ? 0 : Math.PI, lit && res > 0, '+', dx - dir * 2, cy - 15);
    det(ax, dyTop, -Math.PI / 2, lit && res < 0, '−', ax + 18, dyTop + 4);
    // photon on its way
    if (f <= 0.62) {
      const x = cx + (ax - cx) * Math.min(1, f / 0.6);
      g.ctx.globalAlpha = 0.35; g.ctx.fillStyle = C.violet; g.ctx.beginPath(); g.ctx.arc(x, cy, 9, 0, TAU); g.ctx.fill(); g.ctx.globalAlpha = 1;
      if (cur.pol == null) { g.circle(x, cy, 6, null, C.violet, 1.6); g.text('?', x, cy + 3.5, { size: 9.5, weight: 750, color: C.violet, align: 'center' }); }
      else { const h = cur.pol === 0; g.circle(x, cy, 3, C.violet); g.line(x - (h ? 9 : 0), cy - (h ? 0 : 9), x + (h ? 9 : 0), cy + (h ? 0 : 9), C.violet, 2.4); }
    }
  };
  g.clip(sp, () => { side(-1, s.al, cur.a, 'left', 'α'); side(1, s.be, cur.b, 'right', 'β'); });
  g.rect(cx - 18, cy - 14, 36, 28, { fill: fade(C.violet, 0.22), stroke: C.violet, width: 1.4, r: 5 });
  g.text('source', cx, cy + 30, { size: 11, color: C.violet, weight: 700, align: 'center' });
  if (f > 0.62) { const same = cur.a === cur.b; g.text(same ? 'same result' : 'different results', cx, sp.y + sp.h * 0.2, { size: g.narrow ? 12.5 : 14, weight: 750, color: same ? C.green : C.red, align: 'center' }); }
  else if (cur.pol != null) g.text(cur.pol === 0 ? 'this pair: H and H' : 'this pair: V and V', cx, sp.y + sp.h * 0.2, { size: g.narrow ? 11.5 : 12.5, color: C.muted, align: 'center' });

  // ---------- counts at this setting ----------
  const cp = g.panel(cntR, g.narrow ? `Counts at α = ${+s.al.toFixed(1)}°, β = ${+s.be.toFixed(1)}°` : `Coincidences at α = ${+s.al.toFixed(1)}°, β = ${+s.be.toFixed(1)}°`);
  const tw = Math.min(cp.w * 0.5, 230), cw = tw / 3, ch = Math.min(26, cp.h / 3.1);
  const cell = (i, j, txt, o = {}) => g.text(txt, cp.x + cw * (i + 0.5), cp.y + ch * (j + 0.72), { size: 12, align: 'center', color: C.muted, ...o });
  cell(1, 0, 'right +'); cell(2, 0, 'right −'); cell(0, 1, 'left +'); cell(0, 2, 'left −');
  [[1, 1, 0], [2, 1, 1], [1, 2, 2], [2, 2, 3]].forEach(([i, j, q]) => { const same = q === 0 || q === 3; g.rect(cp.x + cw * i + 2, cp.y + ch * j + 2, cw - 4, ch - 4, { fill: fade(same ? C.green : C.red, 0.13), r: 4 }); cell(i, j, `${st[q]}`, { color: C.ink, weight: 700, size: 13 }); });
  const rx = cp.x + tw + (g.narrow ? 8 : 22), lines = [
    ['same result', N ? `${((st[0] + st[3]) / N * 100).toFixed(0)} %` : '–', C.green],
    [g.narrow ? 'E measured' : 'correlation E, measured', eM == null ? '–' : eM.toFixed(2), C.ink],
    [g.narrow ? 'E predicted' : 'correlation E, predicted', eTh.toFixed(2), C.blue],
    [g.narrow ? 'left alone: +' : 'left photon alone gives +', N ? `${((st[0] + st[1]) / N * 100).toFixed(0)} %` : '–', C.muted],
  ], lh = Math.min(20, cp.h / 4);
  lines.forEach(([a, b, col], i) => { g.text(a, rx, cp.y + 12 + i * lh, { size: g.narrow ? 11 : 12, color: C.muted }); g.text(b, cp.x + cp.w - 2, cp.y + 12 + i * lh, { size: g.narrow ? 11.5 : 12.5, weight: 650, align: 'right', color: col }); });

  // ---------- correlation against β ----------
  const pp = g.panel(plotR, g.narrow ? `E against β` : `Correlation E against β, with α = ${+s.al.toFixed(1)}°`);
  const ax = g.axes(pp, { x: [0, 180], y: [-1.1, 1.1], xt: [0, 45, 90, 135, 180], yt: [-1, 0, 1], padL: 26, padB: 20, padT: g.narrow ? 4 : 18, padR: 8, xfmt: (v) => `${v}°` });
  const other = s.src === 'ent' ? (b) => Emix(s.al, b) : (b) => Eent(s.al, b, 0);
  g.curve(ax, other, 0, 180, fade(C.muted, 0.8), 1.4, { n: 90, dash: [5, 4] });
  g.curve(ax, (b) => E(s.al, b), 0, 180, C.blue, 2.3, { n: 90 });
  for (const [kk, v] of stats) { const [a, b] = kk.split('|').map(Number); if (a === s.al && tot(v) >= 20) g.circle(ax.X(b), ax.Y(Em(v)), 3, fade(C.ink, 0.85)); }
  g.line(ax.X(s.be), ax.Y(-1.1), ax.X(s.be), ax.Y(eTh), fade(C.blue, 0.5), 1, [3, 3]); g.circle(ax.X(s.be), ax.Y(eTh), 5, C.blue, C.panel, 1.5);
  if (!g.narrow) g.legend(ax.p.x + 6, ax.p.y - 12, [[C.blue, s.src === 'ent' ? 'entangled' : 'mixture'], [fade(C.muted, 0.9), s.src === 'ent' ? 'mixture' : 'entangled, φ = 0']], { size: 11 });

  // ---------- Bell test ----------
  const bp = g.panel(bellR, g.narrow ? 'Bell test' : 'Bell test: S = E(a,b) − E(a,b′) + E(a′,b) + E(a′,b′)');
  let Sm = 0, have = 0;
  const gw = bp.w / 2, gh = g.narrow ? 30 : 22;
  SET.forEach(([a, b, sg], i) => {
    const v = stats.get(kOf(a, b)), e = v && tot(v) >= 20 ? Em(v) : null, x = bp.x + (g.narrow ? 0 : (i % 2) * gw), y = bp.y + (g.narrow ? i * 19 : Math.floor(i / 2) * gh), on = s.al === a && s.be === b;
    if (e != null) { Sm += sg * e; have++; }
    if (on) g.rect(x - 2, y - 1, (g.narrow ? bp.w : gw) - 2, 18, { fill: fade(C.blue, 0.15), r: 4 });
    g.text(`${sg < 0 ? '−' : '+'} E(${a}°, ${b}°)`, x + 2, y + 12, { size: 11, color: C.muted });
    g.text(e == null ? '–' : e.toFixed(2), x + (g.narrow ? bp.w : gw) - 8, y + 12, { size: 12, weight: 650, align: 'right', color: C.ink });
  });
  const by = bp.y + (g.narrow ? 4 * 19 + 20 : 2 * gh + 26), bx0 = bp.x + 4, bw = bp.w - 8, SX = (v) => bx0 + Math.max(0, Math.min(3, v)) / 3 * bw;
  g.rect(bx0, by, bw, 9, { fill: fade(C.muted, 0.18), r: 3 }); g.rect(SX(2), by, bw - (SX(2) - bx0), 9, { fill: fade(C.violet, 0.28), r: 3 });
  g.line(SX(2), by - 5, SX(2), by + 14, C.ink, 1.5); g.line(SX(2 * Math.SQRT2), by - 5, SX(2 * Math.SQRT2), by + 14, C.violet, 1.5);
  g.text(g.narrow ? '2' : 'local models: S ≤ 2', SX(2) - 5, by - 8, { size: 10.5, color: C.ink, align: 'right' });
  g.text('2√2', SX(2 * Math.SQRT2), by - 8, { size: 10.5, color: C.violet, align: 'center', weight: 700 });
  const sT = Sth();
  g.poly([[SX(sT), by + 10], [SX(sT) - 5, by + 19], [SX(sT) + 5, by + 19]], C.blue, 1, { fill: C.blue, close: true });
  if (have === 4) g.circle(SX(Sm), by + 4.5, 5.5, C.orange, C.panel, 1.5);
  g.text(`predicted S = ${sT.toFixed(2)}`, bx0, by + 34, { size: 11.5, color: C.blue, weight: 650 });
  g.text(have === 4 ? `measured S = ${Sm.toFixed(2)}` : g.narrow ? `${have} of 4` : `measured: ${have} of 4 settings`, g.narrow ? bx0 : bp.x + bp.w - 4, by + (g.narrow ? 50 : 34), { size: 11.5, color: have === 4 ? C.orange : C.muted, weight: 650, align: g.narrow ? 'left' : 'right' });

  app.readout(`<span><span class="k">Source</span><b>${s.src === 'ent' ? `entangled, φ = ${s.phi}°` : 'classical mixture'}</b></span><span><span class="k">α, β</span><b>${+s.al.toFixed(1)}°, ${+s.be.toFixed(1)}°</b></span><span><span class="k">E predicted</span><b>${eTh.toFixed(2)}</b></span><span><span class="k">E measured</span><b>${eM == null ? '–' : eM.toFixed(2)}${N ? ` (${N} pairs)` : ''}</b></span><span><span class="k">S predicted</span><b>${sT.toFixed(2)}</b></span><span class="tag">${sT > 2.005 ? 'S above 2: no local model can do this' : s.src === 'mix' ? 'correlated in the H/V basis only, S stays below 2' : 'entangled, but these four settings do not show it'}</span>`);
});
