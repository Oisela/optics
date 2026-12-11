import { init, fade, deg, rng, wavelengthCSS } from '../assets/kit.js';

const app = init({ slug: 'spdc', aspect: 16 / 9, narrowAspect: 0.6 });
const LP = 405;   // pump wavelength in nm

const s = app.controls([
  { group: 'Crystal', color: 'violet', items: [
    { id: 'ls', type: 'range', label: 'Wavelength of the signal photon', min: 620, max: 1160, step: 5, value: 810, format: (v) => `${v} nm` },
    { id: 'tilt', type: 'range', label: 'Phase matching: |k_p| / (|k_s| + |k_i|)', min: 0.965, max: 1, step: 0.001, value: 0.985, format: (v) => v.toFixed(3) },
  ] },
  { group: 'Pump', color: 'blue', items: [
    { id: 'pw', type: 'range', label: 'Pump power', min: 1, max: 10, step: 0.5, value: 2, format: (v) => `${v.toFixed(1)}` },
    { id: 'mode', type: 'choice', label: 'Speed', options: [['watch', 'watch each pulse'], ['fast', 'collect fast']], value: 'watch', url: false },
  ] },
]);

// colour for a photon; beyond the visible range a dark red stands for the infrared
const tint = (nm, a = 1) => (nm <= 700 ? wavelengthCSS(nm, a) : `rgba(${Math.round(190 - Math.min(60, (nm - 700) / 8))}, 40, 50, ${a})`);
const eV = (nm) => 1239.84 / nm;
function geometry() {
  const li = 1 / (1 / LP - 1 / s.ls), ks = 1 / s.ls, ki = 1 / li, kp = s.tilt * (ks + ki);
  // triangle k_p = k_s + k_i
  const ths = Math.acos(Math.min(1, (kp * kp + ks * ks - ki * ki) / (2 * kp * ks))), thi = Math.acos(Math.min(1, (kp * kp + ki * ki - ks * ks) / (2 * kp * ki)));
  return { li, ks, ki, kp, ths, thi };
}
const pPair = () => 0.03 * s.pw;   // |ε|², grows with the pump power

const rnd = rng(17);
let key = '', pulses = 0, heralds = 0, single = 0, multi = 0, cur = null, acc = 0;
function reset() { pulses = 0; heralds = 0; single = 0; multi = 0; cur = null; acc = 0; }
app.onReset(reset);
function pulse(show) {
  const p = pPair(); let n = 0; while (rnd() < p && n < 6) n++;   // P(n pairs) = (1 − p) pⁿ
  pulses++; if (n >= 1) heralds++; if (n === 1) single++; if (n >= 2) multi++;
  if (show) cur = { n };
}

app.draw((g, t, dt) => {
  const C = g.C, G = geometry(), p = pPair();
  const k = `${s.pw}`; if (k !== key) { key = k; reset(); }
  const dur = s.mode === 'fast' ? 0.25 : 1.5;
  acc += dt; if (!cur || acc >= dur) { acc = cur ? acc - dur : 0; if (acc > dur) acc = 0; pulse(true); if (s.mode === 'fast') for (let i = 0; i < 150; i++) pulse(false); }
  const f = acc / dur;
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [left, right] = g.split(full, [0.6, 0.4], 12, [0.6, 0.4]);
  const [sceneR, cntR] = g.rows(left, [0.66, 0.34], g.narrow ? 8 : 10);
  const [enR, kR] = g.narrow ? g.cols(right, [0.46, 0.54], 8) : g.rows(right, [0.52, 0.48], 10);

  // ---------- crystal and photon pair ----------
  const sp = g.panel(sceneR, g.narrow ? 'A pump photon splits in two' : 'Pump pulses in a nonlinear crystal: sometimes a photon splits in two');
  const cx = sp.x + sp.w * 0.32, cy = sp.y + sp.h * 0.5, D = sp.w * 0.56, M = 2;   // angles are drawn enlarged by M
  const as = Math.min(1.1, G.ths * M), ai = Math.min(1.1, G.thi * M);
  const sEnd = [cx + D * Math.cos(as), cy - D * Math.sin(as)], iEnd = [cx + D * Math.cos(ai), cy + D * Math.sin(ai)];
  g.clip(sp, () => {
    g.line(sp.x, cy, sp.x + sp.w, cy, fade('#7a3fe0', 0.22), 7);
    g.line(cx, cy, sEnd[0], sEnd[1], fade(C.muted, 0.35), 1, [4, 4]); g.line(cx, cy, iEnd[0], iEnd[1], fade(C.muted, 0.35), 1, [4, 4]);
    g.rect(cx - 16, cy - 30, 32, 60, { fill: fade(C.violet, 0.2), stroke: C.violet, width: 1.4, r: 4 });
    g.text('χ⁽²⁾', cx, cy - 36, { size: 12, color: C.violet, weight: 700, align: 'center' });
    // pump pulse
    const px = sp.x + (sp.w + 60) * Math.min(1, f / 0.75) - 30;
    g.glow(px, cy, 20, '#7a3fe0', px > cx && cur.n ? 0.55 : 0.95);
    // photon pairs leave the crystal
    const tc = (cx - (sp.x - 30)) / (sp.w + 60) * 0.75;
    if (cur.n && f > tc) {
      const d = Math.min(1, (f - tc) / (0.95 - tc));
      for (let q = 0; q < Math.min(cur.n, 3); q++) {
        const dd = Math.max(0, d - q * 0.07), col1 = tint(s.ls), col2 = tint(G.li);
        const dot = (e, col) => { const x = cx + (e[0] - cx) * dd, y = cy + (e[1] - cy) * dd; g.ctx.fillStyle = col; g.ctx.globalAlpha = 0.35; g.ctx.beginPath(); g.ctx.arc(x, y, 9, 0, 7); g.ctx.fill(); g.ctx.globalAlpha = 1; g.circle(x, y, 3.4, col, C.bg, 1); };
        if (dd < 1) { dot(sEnd, col1); dot(iEnd, col2); }
      }
    }
    const lit = cur.n && f > 0.93;
    const det = (e, a, on, col) => { if (on) g.glow(e[0], e[1], 24, C.orange, 0.9); g.ctx.save(); g.ctx.translate(e[0], e[1]); g.ctx.rotate(a); g.ctx.beginPath(); g.ctx.arc(0, 0, 11, -Math.PI / 2, Math.PI / 2); g.ctx.closePath(); g.ctx.fillStyle = on ? C.orange : (C.dark ? '#c9d2dc' : '#4d5661'); g.ctx.fill(); g.ctx.restore(); };
    det(sEnd, -as, lit); det(iEnd, ai, lit);
  });
  g.text('signal', sEnd[0] - 6, sEnd[1] - 14, { size: 11.5, color: tint(s.ls), weight: 700, align: 'right', halo: fade(C.panel, 0.85) });
  g.text(cur.n && f > 0.93 ? (cur.n > 1 ? `${cur.n} photons!` : 'one photon') : '', sEnd[0] - 6, sEnd[1] + 24, { size: 11, color: C.orange, weight: 700, align: 'right' });
  g.text('idler: the herald', iEnd[0] - 6, iEnd[1] + 22, { size: 11.5, color: tint(G.li), weight: 700, align: 'right', halo: fade(C.panel, 0.85) });
  g.text('pump', sp.x + 4, cy - 26, { size: 11.5, color: '#7a3fe0', weight: 700 });
  if (!g.narrow) g.text(`angles drawn ${M}× enlarged`, sp.x + 2, sp.y + sp.h - 2, { size: 10.5, color: C.muted });

  // ---------- counters ----------
  const cp = g.panel(cntR, g.narrow ? 'Heralded photons' : 'What a click of the idler detector announces');
  const frac = heralds ? multi / heralds : 0;
  const rows = [['pump pulses', `${pulses}`, C.ink], ['idler clicks (heralds)', `${heralds}`, C.ink], ['… with exactly one signal photon', `${single}`, C.teal], ['… with two or more', `${multi}  (${(frac * 100).toFixed(1)} %, expected ${(p * 100).toFixed(0)} %)`, C.red]];
  const lh = Math.min(21, cp.h / rows.length);
  rows.forEach(([a, b, col], i) => { g.text(g.narrow ? a.replace('… with exactly one signal photon', '… one photon').replace('idler clicks (heralds)', 'heralds') : a, cp.x + 2, cp.y + 12 + i * lh, { size: g.narrow ? 11 : 12, color: C.muted }); g.text(g.narrow && i === 3 ? `${multi} (${(frac * 100).toFixed(0)} %)` : b, cp.x + cp.w - 2, cp.y + 12 + i * lh, { size: g.narrow ? 11.5 : 12.5, weight: 650, align: 'right', color: col }); });

  // ---------- energy ----------
  const ep = g.panel(enR, g.narrow ? 'Energy' : 'Energy: ω_p = ω_s + ω_i');
  const y0 = ep.y + ep.h - 8, hh = ep.h - 24, yTop = y0 - hh, Es = eV(s.ls), Ep = eV(LP), yMid = y0 - hh * (1 - Es / Ep), xa = ep.x + ep.w * 0.3, xb = ep.x + ep.w * 0.66;
  g.line(ep.x + 4, y0, ep.x + ep.w - 4, y0, C.ruleStrong, 1.4); g.line(ep.x + 4, yTop, ep.x + ep.w - 4, yTop, C.ruleStrong, 1.2, [5, 4]);
  g.line(xb - 26, yMid, xb + 26, yMid, C.ruleStrong, 1.2, [5, 4]);
  g.arrow(xa, y0, xa, yTop + 2, '#7a3fe0', 3, 9); g.arrow(xb, yTop, xb, yMid + 2, tint(s.ls), 3, 9); g.arrow(xb, yMid, xb, y0 - 1, tint(G.li), 3, 9);
  g.text(g.narrow ? `${LP} nm` : `pump ${LP} nm`, xa - 7, (y0 + yTop) / 2, { size: 11, color: '#7a3fe0', weight: 650, align: 'right' });
  if (!g.narrow) g.text(`${Ep.toFixed(2)} eV`, xa - 7, (y0 + yTop) / 2 + 14, { size: 10.5, color: C.muted, align: 'right' });
  g.text(`${s.ls} nm`, xb + 8, (yTop + yMid) / 2 + 4, { size: 11, color: tint(s.ls), weight: 650 });
  g.text(`${G.li.toFixed(0)} nm`, xb + 8, (yMid + y0) / 2 + 4, { size: 11, color: tint(G.li), weight: 650 });

  // ---------- momentum ----------
  const kp = g.panel(kR, g.narrow ? 'Momentum' : 'Momentum: k_p = k_s + k_i');
  const sc = (kp.w - 30) / G.kp, ax = kp.x + 12, ay = kp.y + kp.h * 0.58, hmax = kp.h * 0.4;
  const vs = Math.min(1, hmax / Math.max(1e-9, G.ks * sc * Math.sin(G.ths) * 2.5));    // the triangle is drawn 2.5× taller so that small angles stay visible; the numbers below are the true angles
  const tipS = [ax + G.ks * sc * Math.cos(G.ths), ay - G.ks * sc * Math.sin(G.ths) * 2.5 * vs], tipP = [ax + G.kp * sc, ay];
  g.arrow(ax, ay, tipP[0], tipP[1], '#7a3fe0', 3, 9); g.arrow(ax, ay, tipS[0], tipS[1], tint(s.ls), 3, 9); g.arrow(tipS[0], tipS[1], tipP[0], tipP[1], tint(G.li), 3, 9);
  g.text('k_p', (ax + tipP[0]) / 2, ay + 16, { size: 11.5, color: '#7a3fe0', weight: 700, align: 'center' });
  g.text('k_s', (ax + tipS[0]) / 2 - 6, (ay + tipS[1]) / 2 - 7, { size: 11.5, color: tint(s.ls), weight: 700, align: 'center' });
  g.text('k_i', (tipS[0] + tipP[0]) / 2 + 8, (tipS[1] + ay) / 2 - 7, { size: 11.5, color: tint(G.li), weight: 700, align: 'center' });
  g.text(`signal ${deg(G.ths).toFixed(1)}°, idler ${deg(G.thi).toFixed(1)}° from the pump`, kp.x + kp.w / 2, kp.y + kp.h - 1, { size: g.narrow ? 10 : 11, color: C.muted, align: 'center' });

  app.readout(`<span><span class="k">Signal + idler</span><b>${s.ls} nm + ${G.li.toFixed(0)} nm</b></span><span><span class="k">Angles</span><b>${deg(G.ths).toFixed(1)}°, ${deg(G.thi).toFixed(1)}°</b></span><span><span class="k">Pair per pulse |ε|²</span><b>${(p * 100).toFixed(0)} %</b></span><span><span class="k">Heralds with more than one photon</span><b>${(p * 100).toFixed(0)} %</b></span><span class="tag">${Math.abs(s.ls - 2 * LP) < 3 ? 'degenerate: two photons of the same colour' : G.ths < 0.01 ? 'collinear: all three beams on one line' : s.ls < 2 * LP ? 'the signal photon gets more energy and the smaller angle' : 'the idler photon gets more energy and the smaller angle'}</span>`);
});
