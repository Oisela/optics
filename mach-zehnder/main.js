import { init, TAU, fade, clamp, mix, rng, rad } from '../assets/kit.js';

const app = init({ slug: 'mach-zehnder', aspect: 16 / 9, narrowAspect: 0.56 });

const s = app.controls([
  { group: 'Interferometer', color: 'teal', items: [
    { id: 'phi', type: 'range', label: 'Phase φ in the upper arm', min: 0, max: 360, step: 5, value: 60, unit: '°' },
    { id: 'block', type: 'choice', label: 'Block an arm', options: [['none', 'none'], ['up', 'upper'], ['low', 'lower']], value: 'none' },
    { id: 'mark', type: 'range', label: 'Path marker: turn the polarization in the lower arm', min: 0, max: 90, step: 5, value: 0, unit: '°' },
  ] },
  { group: 'Experiment', color: 'orange', items: [
    { id: 'mode', type: 'choice', label: 'Speed', options: [['watch', 'watch each photon'], ['fast', 'collect fast']], value: 'watch', url: false },
    { id: 'scan', type: 'check', label: 'Scan the phase', value: false, url: false },
  ] },
]);

const vis = () => (s.block === 'none' ? Math.cos(rad(s.mark)) : 0);
const p1 = (phiDeg = s.phi) => (s.block === 'none' ? 0.5 * (1 + vis() * Math.cos(rad(phiDeg))) : 0.25);
const p2 = (phiDeg = s.phi) => (s.block === 'none' ? 0.5 * (1 - vis() * Math.cos(rad(phiDeg))) : 0.25);

const NB = 37, n1 = new Float64Array(NB), nAll = new Float64Array(NB);
let dataKey = '', rnd = rng(5), shotT = 0, outcome = 'd1', counts = [0, 0, 0], flash = [0, 0], fired = false;
function resetData() { n1.fill(0); nAll.fill(0); counts = [0, 0, 0]; }
app.onReset(resetData);
function sample(n) {
  const b = Math.round(s.phi / 10), P1 = p1(), P2 = p2();
  let last = 'd1';
  for (let i = 0; i < n; i++) {
    const r = rnd();
    last = r < P1 ? 'd1' : r < P1 + P2 ? 'd2' : 'lost';
    counts[last === 'd1' ? 0 : last === 'd2' ? 1 : 2]++;
    if (last !== 'lost') { nAll[b]++; if (last === 'd1') n1[b]++; }
  }
  return last;
}

app.draw((g, t, dt) => {
  const C = g.C;
  const key = `${s.block}|${s.mark}`;
  if (key !== dataKey) { dataKey = key; resetData(); }
  if (s.scan && dt > 0) app.set({ phi: (s.phi + dt * (s.mode === 'fast' ? 40 : 8)) % 360 });
  const cycle = s.mode === 'fast' ? 0.45 : 2.3;
  shotT += dt / cycle;
  if (shotT >= 1) { shotT = 0; fired = false; outcome = sample(s.mode === 'fast' ? 40 : 1); }
  flash = flash.map((f) => Math.max(0, f - dt * 3.5));
  const phi = rad(Math.round(s.phi)), V = vis();

  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [left, right] = g.split(full, [0.54, 0.46], 12, [0.44, 0.56]);
  const [ampR, plotR] = g.rows(right, [0.42, 0.58], 10);

  // ---------- interferometer ----------
  const p = g.panel(left, 'One photon at a time');
  const x1 = p.x + p.w * 0.24, x2 = p.x + p.w * 0.72, y1 = p.y + p.h * 0.24, y2 = p.y + p.h * 0.7;
  const xs = p.x + 14, xd = Math.min(p.x + p.w - 22, x2 + p.w * 0.2), yd = Math.min(p.y + p.h - 20, y2 + p.h * 0.2);
  const cPhoton = C.orange, cMarked = mix(C.orange, C.violet, Math.sin(rad(s.mark)) ** 2);
  const pathLine = (pts) => g.poly(pts, fade(C.ruleStrong, 0.8), 1.2, { dash: [4, 5] });
  pathLine([[xs, y1], [x1, y1], [x2, y1], [x2, y2], [xd, y2]]);
  pathLine([[x1, y1], [x1, y2], [x2, y2], [x2, yd]]);
  const bs = (x, y, name) => { g.ctx.save(); g.ctx.translate(x, y); g.ctx.rotate(Math.PI / 4); g.rect(-3, -22, 6, 44, { fill: fade(C.blue, 0.35), stroke: C.blue, width: 1.5, r: 2 }); g.ctx.restore(); g.text(name, x - 16, y - 20, { size: 11, color: C.blue, align: 'right' }); };
  const mirror = (x, y) => { g.ctx.save(); g.ctx.translate(x, y); g.ctx.rotate(Math.PI / 4); g.rect(-3.5, -20, 7, 40, { fill: C.ink, r: 2 }); g.ctx.restore(); };
  bs(x1, y1, 'BS 1'); bs(x2, y2, 'BS 2'); mirror(x2 + 3, y1 - 3); mirror(x1 - 3, y2 + 3);
  // phase plate in the upper arm
  const px = x1 + (x2 - x1) * 0.5;
  g.rect(px - 5, y1 - 17, 10, 34, { fill: fade(C.teal, 0.35), stroke: C.teal, width: 1.5, r: 3 });
  g.text(`phase φ = ${Math.round(s.phi)}°`, px, y1 - 24, { size: 11.5, color: C.teal, align: 'center', weight: 600 });
  // path marker in the lower arm
  const mxm = x1 + (x2 - x1) * 0.5;
  if (s.mark > 0) { g.circle(mxm, y2, 12, fade(C.violet, 0.25), C.violet, 1.5); const a = rad(s.mark); g.line(mxm - 9 * Math.cos(a), y2 + 9 * Math.sin(a), mxm + 9 * Math.cos(a), y2 - 9 * Math.sin(a), C.violet, 2); g.text('marker', mxm, y2 + 28, { size: 11, color: C.violet, align: 'center' }); }
  if (s.block !== 'none') { const bx = s.block === 'up' ? x2 : x1, byy = (y1 + y2) / 2; g.rect(bx - 16, byy - 5, 32, 10, { fill: C.red, r: 3 }); g.text('block', bx + (s.block === 'up' ? 22 : -22), byy + 4, { size: 11, color: C.red, align: s.block === 'up' ? 'left' : 'right' }); }
  g.rect(xs - 6, y1 - 11, 14, 22, { fill: C.orange, r: 4 });
  g.text('source', xs - 6, y1 + 26, { size: 11, color: C.muted });
  const det = (x, y, i, name, vertical) => {
    if (flash[i] > 0) g.glow(x, y, 34, C.dark ? '#ffe9b0' : '#e5a11a', flash[i]);
    g.rect(vertical ? x - 13 : x - 4, vertical ? y - 4 : y - 13, vertical ? 26 : 18, vertical ? 18 : 26, { fill: C.ink, r: 6 });
    g.text(`${name}: ${counts[i]}`, vertical ? x + 20 : x + 4, vertical ? y + 10 : y - 20, { size: 12, weight: 650, color: i === 0 ? C.blue : C.red, align: vertical ? 'left' : 'center' });
  };
  det(xd, y2, 0, 'D1', false); det(x2, yd, 1, 'D2', true);

  // the photon: one blob before BS 1, an amplitude in each arm afterwards
  const Lin = x1 - xs, La = (x2 - x1) + (y2 - y1), Lout = Math.min(xd - x2, yd - y2), Ltot = Lin + La + Lout;
  const d = shotT * 1.12 * Ltot;
  const blob = (x, y, col, a, ph) => {
    if (a <= 0.02) return;
    g.glow(x, y, 17, col, a); g.circle(x, y, 3, fade(col, Math.min(1, a + 0.2)));
    if (ph != null) g.arrow(x, y, x + 15 * Math.cos(ph), y - 15 * Math.sin(ph), fade(C.ink, 0.85), 1.6, 5);
  };
  if (d < Lin) blob(xs + d, y1, cPhoton, 1, 0);
  else if (d < Lin + La) {
    const q = d - Lin, w = x2 - x1, h = y2 - y1;
    // upper arm: right, then down
    const upBlocked = s.block === 'up' && q > w + h / 2, lowBlocked = s.block === 'low' && q > h / 2;
    if (!upBlocked) { const pos = q < w ? [x1 + q, y1] : [x2, y1 + (q - w)]; blob(pos[0], pos[1], cPhoton, 0.55, q > w / 2 ? phi : 0); }
    if (!lowBlocked) { const pos = q < h ? [x1, y1 + q] : [x1 + (q - h), y2]; blob(pos[0], pos[1], q > h + w / 2 ? cMarked : cPhoton, 0.55, 0); }
  } else if (d < Ltot) {
    const q = d - Lin - La;
    blob(x2 + q, y2, cPhoton, p1() * 0.9 + (outcome === 'd1' ? 0.1 : 0));
    blob(x2, y2 + q, cPhoton, p2() * 0.9 + (outcome === 'd2' ? 0.1 : 0));
  } else if (!fired) { fired = true; if (outcome === 'd1') flash[0] = 1; if (outcome === 'd2') flash[1] = 1; }
  if (!g.narrow) g.text('small arrows: phase of the amplitude in each arm', p.x + 2, p.y + p.h - 2, { size: 11, color: C.muted });

  // ---------- amplitudes at the two outputs ----------
  const ap = g.panel(ampR, 'Adding the two paths at each detector');
  const cols = g.cols(ap, [1, 1], 10);
  const sc = Math.max(12, Math.min(cols[0].w * 0.24, (cols[0].h - 46) / 2));
  const addAt = (r, name, col, extra, P) => {
    const ox = r.x + r.w / 2 - sc, oy = r.y + 18 + (r.h - 34) / 2;
    g.line(ox - 8, oy, ox + sc * 2.1, oy, C.rule, 1);
    if (s.block === 'none') g.circle(ox + sc, oy, sc, null, fade(C.ruleStrong, 0.4), 1);
    if (s.block === 'none') {
      const a = [ox + sc, oy], th = phi + extra, b = [a[0] + sc * Math.cos(th), a[1] - sc * Math.sin(th)];
      g.arrow(ox, oy, a[0], a[1], cMarked, 2.4, 8); g.arrow(a[0], a[1], b[0], b[1], C.teal, 2.4, 8);
      if (V > 0.02) g.arrow(ox, oy, b[0], b[1], fade(C.ink, 0.25 + 0.75 * V), 3, 9);
    } else {
      g.arrow(ox, oy, ox + sc, oy, s.block === 'up' ? cMarked : C.teal, 2.4, 8);
    }
    g.text(name, r.x + 2, r.y + 12, { size: 13, weight: 650, color: col });
    g.text(`P = ${P.toFixed(2)}`, r.x + r.w - 2, r.y + 12, { size: 13, weight: 650, color: col, align: 'right', mono: true });
    const bw = r.w - 4, by = r.y + r.h - 9;
    g.rect(r.x + 2, by, bw, 7, { fill: fade(C.ruleStrong, 0.3), r: 3 }); g.rect(r.x + 2, by, bw * P, 7, { fill: col, r: 3 });
  };
  addAt(cols[0], 'D1', C.blue, 0, p1()); addAt(cols[1], 'D2', C.red, Math.PI, p2());



  // ---------- click statistics versus phase ----------
  const dp = g.panel(plotR, 'Share of the clicks versus phase');
  const ax = g.axes(dp, { x: [0, 360], y: [0, 1.05], xt: [0, 90, 180, 270, 360], yt: [0, 0.5, 1], xl: 'phase φ / °', padL: 30, xfmt: (v) => `${v}` });
  const norm = (f) => (ph) => { const a = p1(ph), b = p2(ph); return f(a, b) / (a + b); };
  g.curve(ax, norm((a) => a), 0, 360, C.blue, 2); g.curve(ax, norm((a, b) => b), 0, 360, C.red, 2);
  for (let b = 0; b < NB; b++) {
    if (nAll[b] < 8) continue;
    const pr = n1[b] / nAll[b], x = ax.X(b * 10);
    g.circle(x, ax.Y(pr), 3.6, C.blue, C.bg, 1); g.circle(x, ax.Y(1 - pr), 3.6, C.red, C.bg, 1);
  }
  g.line(ax.X(s.phi), ax.p.y, ax.X(s.phi), ax.p.y + ax.p.h, fade(C.teal, 0.9), 1.2, [3, 3]);
  g.legend(ax.p.x + 8, ax.p.y + 10, [[C.blue, 'D1'], [C.red, 'D2']]);

  const tot = counts[0] + counts[1] + counts[2];
  app.readout(`<span><span class="k">P(D1)</span><b>${p1().toFixed(3)}</b></span><span><span class="k">P(D2)</span><b>${p2().toFixed(3)}</b></span><span><span class="k">Clicks</span><b>${counts[0]} : ${counts[1]}</b>${counts[2] ? ` <span class="k">&nbsp;absorbed</span><b>${counts[2]}</b>` : ''}</span><span><span class="k">Photons sent</span><b>${tot}</b></span><span class="tag">${s.block !== 'none' ? 'one path only: no interference' : V > 0.98 ? 'paths indistinguishable' : V < 0.02 ? 'path known: no interference' : `path partly known: visibility ${V.toFixed(2)}`}</span>`);
});
