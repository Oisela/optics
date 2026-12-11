import { init, fade, rad, rng, TAU } from '../assets/kit.js';

const app = init({ slug: 'induced-coherence', aspect: 16 / 9, narrowAspect: 0.6 });

const s = app.controls([
  { group: 'Signal path', color: 'orange', items: [
    { id: 'dp', type: 'range', label: 'Phase difference Δφ of the signal paths', min: 0, max: 360, step: 2, value: 0, unit: '°' },
    { id: 'scan', type: 'check', label: 'Scan the phase slowly', value: false, url: false },
  ] },
  { group: 'Object in the idler beam', color: 'teal', items: [
    { id: 'T', type: 'range', label: 'Transmission T of the object', min: 0, max: 1, step: 0.01, value: 1, format: (v) => `${Math.round(v * 100)} %` },
    { id: 'og', type: 'range', label: 'Phase delay of the object', min: 0, max: 360, step: 2, value: 0, unit: '°' },
  ] },
  { group: 'Experiment', color: 'blue', items: [
    { id: 'mode', type: 'choice', label: 'Speed', options: [['watch', 'watch each pair'], ['fast', 'collect fast']], value: 'watch', url: false },
  ] },
]);

const NB = 36;
const vis = () => Math.sqrt(s.T);                                              // visibility = |t|, the amplitude transmission
const pClick = (dpDeg) => 0.5 * (1 + vis() * Math.cos(rad(dpDeg + s.og)));     // probability that the signal photon leaves towards the detector
const rnd = rng(5);
let key = '', ev = new Array(NB).fill(0), ck = new Array(NB).fill(0), tot = 0, clicks = 0, cur = null, acc = 0;
function reset() { ev = new Array(NB).fill(0); ck = new Array(NB).fill(0); tot = 0; clicks = 0; cur = null; acc = 0; }
app.onReset(reset);
function pair(show) {
  const b = Math.min(NB - 1, Math.floor(((s.dp % 360) + 360) % 360 / (360 / NB))), c = rnd() < pClick(s.dp);
  ev[b]++; tot++; if (c) { ck[b]++; clicks++; }
  if (show) cur = { c };
}
// point at fraction u along a polyline (by length)
function along(pts, u) {
  const L = []; let sum = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(d); sum += d; }
  let d = Math.max(0, Math.min(1, u)) * sum;
  for (let i = 0; i < L.length; i++) { if (d <= L[i] || i === L.length - 1) { const f = L[i] ? d / L[i] : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; } d -= L[i]; }
  return pts[pts.length - 1];
}

app.draw((g, t, dt) => {
  const C = g.C, V = vis(), p = pClick(s.dp);
  if (s.scan) app.set({ dp: (s.dp + dt * 24) % 360 });
  const k = `${s.T}|${s.og}`; if (k !== key) { key = k; reset(); }
  const dur = s.mode === 'fast' ? 0.2 : 1.6;
  acc += dt; if (!cur || acc >= dur) { acc = cur ? acc - dur : 0; if (acc > dur) acc = 0; pair(true); if (s.mode === 'fast') for (let i = 0; i < 40; i++) pair(false); }
  const f = acc / dur;
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [left, right] = g.split(full, [0.6, 0.4], 12, [0.56, 0.44]);
  const [plotR, infoR] = g.narrow ? g.cols(right, [0.6, 0.4], 8) : g.rows(right, [0.58, 0.42], 10);

  // ---------- the setup ----------
  const sp = g.panel(left, g.narrow ? 'Two crystals, one shared idler beam' : 'Two crystals, one pump laser. Their idler beams overlap exactly.');
  const P = (u, v) => [sp.x + sp.w * u, sp.y + sp.h * v];
  const pin = P(0.0, 0.66), bs0 = P(0.1, 0.66), m0 = P(0.1, 0.3), n1 = P(0.28, 0.3), n2 = P(0.52, 0.66), ms = P(0.44, 0.08), bs = P(0.78, 0.3), det = P(0.93, 0.4), port = P(0.9, 0.12), dump = P(0.68, 0.9);
  const obj = [(n1[0] + n2[0]) / 2, (n1[1] + n2[1]) / 2], ph = [(ms[0] + bs[0]) / 2, (ms[1] + bs[1]) / 2];
  const cP = C.violet, cS = C.orange, cI = C.teal;
  const seg = (a, b, col, al, w = 3) => g.line(a[0], a[1], b[0], b[1], fade(col, al), w);
  g.clip(sp, () => {
    // pump
    seg(pin, bs0, cP, 0.55); seg(bs0, m0, cP, 0.4); seg(m0, n1, cP, 0.4); seg(bs0, n2, cP, 0.4);
    // signal beams
    seg(n1, ms, cS, 0.5); seg(ms, bs, cS, 0.5); seg(n2, bs, cS, 0.5);
    seg(bs, det, cS, 0.15 + 0.7 * p); seg(bs, port, cS, 0.15 + 0.7 * (1 - p));
    // idler: crystal 1, through the object, through crystal 2, never detected
    seg(n1, obj, cI, 0.55); seg(obj, n2, cI, 0.12 + 0.43 * s.T); seg(n2, dump, cI, 0.3 + 0.25 * s.T);
  });
  // optics
  const plate = (c, a, len, col, w = 3) => g.line(c[0] - Math.cos(a) * len, c[1] - Math.sin(a) * len, c[0] + Math.cos(a) * len, c[1] + Math.sin(a) * len, col, w);
  plate(bs0, -Math.PI / 4, 11, C.ruleStrong, 2.5); plate(m0, -Math.PI / 4, 11, C.ink, 3.5);
  const aS0 = Math.atan2(ms[1] - n1[1], ms[0] - n1[0]), aS1 = Math.atan2(bs[1] - ms[1], bs[0] - ms[0]), aI = Math.atan2(n2[1] - n1[1], n2[0] - n1[0]), aS2 = Math.atan2(bs[1] - n2[1], bs[0] - n2[0]);
  plate(ms, Math.atan2(Math.sin(aS0) + Math.sin(aS1), Math.cos(aS0) + Math.cos(aS1)), 12, C.ink, 3.5);
  plate(bs, (aS1 + aS2) / 2, 13, C.ruleStrong, 2.5);
  for (const [c, name] of [[n1, 'crystal 1'], [n2, 'crystal 2']]) { g.rect(c[0] - 9, c[1] - 17, 18, 34, { fill: fade(C.violet, 0.25), stroke: C.violet, width: 1.4, r: 3 }); g.text(name, c === n1 ? c[0] - 12 : c[0], c[1] + (c === n1 ? -10 : 32), { size: 11, color: C.violet, weight: 700, align: c === n1 ? 'right' : 'center', halo: fade(C.panel, 0.85) }); }
  // phase plate in signal path 1
  g.ctx.save(); g.ctx.translate(ph[0], ph[1]); g.ctx.rotate(aS1); g.ctx.fillStyle = fade(C.orange, 0.3); g.ctx.strokeStyle = C.orange; g.ctx.lineWidth = 1.2; g.ctx.beginPath(); g.ctx.rect(-4, -11, 8, 22); g.ctx.fill(); g.ctx.stroke(); g.ctx.restore();
  g.text('Δφ', ph[0] + 6, ph[1] - 16, { size: 12, color: C.orange, weight: 700 });
  // object in the idler path
  g.ctx.save(); g.ctx.translate(obj[0], obj[1]); g.ctx.rotate(aI); g.ctx.fillStyle = fade(C.ink, 0.12 + 0.8 * (1 - s.T)); g.ctx.strokeStyle = C.ink; g.ctx.lineWidth = 1.3; g.ctx.beginPath(); g.ctx.rect(-4, -14, 8, 28); g.ctx.fill(); g.ctx.stroke(); g.ctx.restore();
  g.text(g.narrow ? 'object' : `object, T = ${Math.round(s.T * 100)} %`, obj[0] - 12, obj[1] + 14, { size: 11.5, color: C.teal, weight: 700, align: 'right', halo: fade(C.panel, 0.85) });
  // beam dump for the idler and the unused output
  g.rect(dump[0] - 4, dump[1] - 4, 16, 9, { fill: C.dark ? '#59626d' : '#4d5661', r: 2 });
  g.text(g.narrow ? 'idler: never detected' : 'idler: thrown away, never detected', dump[0] - 12, dump[1] + 4, { size: 11, color: C.teal, weight: 650, align: 'right', halo: fade(C.panel, 0.85) });
  // detector
  const lit = cur && cur.c && f > 0.88;
  if (lit) g.glow(det[0], det[1], 26, C.orange, 0.95);
  g.ctx.save(); g.ctx.translate(det[0], det[1]); g.ctx.rotate(Math.atan2(det[1] - bs[1], det[0] - bs[0])); g.ctx.beginPath(); g.ctx.arc(0, 0, 11, -Math.PI / 2, Math.PI / 2); g.ctx.closePath(); g.ctx.fillStyle = lit ? C.orange : (C.dark ? '#c9d2dc' : '#4d5661'); g.ctx.fill(); g.ctx.restore();
  g.text('detector', det[0] + 4, det[1] + 26, { size: 11, color: C.ink, weight: 700, align: 'right' });
  g.text('signal 1', (n1[0] + ms[0]) / 2 - 8, (n1[1] + ms[1]) / 2 - 2, { size: 11, color: C.orange, weight: 650, align: 'right', halo: fade(C.panel, 0.85) });
  g.text('signal 2', (n2[0] + bs[0]) / 2 + 10, (n2[1] + bs[1]) / 2 + 12, { size: 11, color: C.orange, weight: 650, halo: fade(C.panel, 0.85) });
  g.text('pump', pin[0] + 4, pin[1] - 8, { size: 11, color: C.violet, weight: 700 });

  // ---------- one pair: born in crystal 1 or in crystal 2 ----------
  const dot = (q, col, al, r = 3.6) => { g.ctx.globalAlpha = al * 0.4; g.ctx.fillStyle = col; g.ctx.beginPath(); g.ctx.arc(q[0], q[1], r * 2.5, 0, TAU); g.ctx.fill(); g.ctx.globalAlpha = al; g.ctx.beginPath(); g.ctx.arc(q[0], q[1], r, 0, TAU); g.ctx.fill(); g.ctx.globalAlpha = 1; };
  const u = (a, b) => (f - a) / (b - a);
  if (f < 0.2) dot(along([bs0, m0, n1], u(0, 0.2)), cP, 0.6);
  if (f < 0.45) dot(along([pin, bs0, n2], u(0, 0.45)), cP, f < 0.1 ? 0.9 : 0.6);
  if (f >= 0.2 && f < 0.85) dot(along([n1, ms, bs], u(0.2, 0.85)), cS, 0.55);
  if (f >= 0.45 && f < 0.85) dot(along([n2, bs], u(0.45, 0.85)), cS, 0.55);
  if (f >= 0.2 && f < 0.45) { const uu = u(0.2, 0.45); dot(along([n1, n2], uu), cI, uu < 0.5 ? 0.55 : 0.55 * V); }
  if (f >= 0.45 && f < 0.8) dot(along([n2, dump], u(0.45, 0.8)), cI, 0.5 + 0.5 * V * 0.6);
  if (f >= 0.85) dot(along([bs, cur.c ? det : port], u(0.85, 0.93)), cS, cur.c ? 1 : 0.7);
  if (!g.narrow) g.text('Pale dots: one pair, made in crystal 1 or in crystal 2.', sp.x + sp.w - 2, sp.y + sp.h - 2, { size: 10.5, color: C.muted, align: 'right' });

  // ---------- counts against the phase ----------
  const pp = g.panel(plotR, g.narrow ? 'Clicks against Δφ' : 'Share of signal photons that reach the detector');
  const ax = g.axes(pp, { x: [0, 360], y: [0, 1.05], xt: [0, 90, 180, 270, 360], yt: [0, 0.5, 1], xl: g.narrow ? '' : 'phase difference Δφ', padL: 30, padB: g.narrow ? 18 : 30, padT: 6, padR: 8, xfmt: (v) => `${v}°`, yfmt: (v) => v.toFixed(1) });
  g.curve(ax, (x) => pClick(x), 0, 360, C.orange, 2.2, { n: 120 });
  for (let b = 0; b < NB; b++) if (ev[b] >= 4) { const x = ax.X((b + 0.5) * 360 / NB), y = ax.Y(ck[b] / ev[b]); g.circle(x, y, Math.min(3.6, 1.6 + ev[b] / 40), fade(C.ink, 0.8)); }
  const mx = ax.X(s.dp % 360), my = ax.Y(p); g.line(mx, ax.Y(0), mx, my, fade(C.orange, 0.5), 1, [3, 3]); g.circle(mx, my, 5, C.orange, C.panel, 1.5);

  // ---------- what the idler could tell ----------
  const ip = g.panel(infoR, g.narrow ? 'Which crystal?' : 'Could the idler tell which crystal made the pair?');
  const D = Math.sqrt(1 - s.T), bw = ip.w - (g.narrow ? 0 : 150), bx = ip.x + (g.narrow ? 0 : 150), bh = g.narrow ? 9 : 11;
  const bar = (y, v, col, name) => {
    if (g.narrow) g.text(`${name} ${v.toFixed(2)}`, ip.x, y - 4, { size: 11, color: col, weight: 650 }); else { g.text(name, ip.x + 2, y + bh - 1, { size: 11.5, color: C.muted }); g.text(v.toFixed(2), bx - 8, y + bh - 1, { size: 12, weight: 650, align: 'right', color: col }); }
    g.rect(bx, y, bw, bh, { fill: fade(C.muted, 0.18), r: 3 }); if (v > 0.005) g.rect(bx, y, bw * v, bh, { fill: col, r: 3 });
  };
  const y1 = ip.y + (g.narrow ? 16 : 6), gap = g.narrow ? 34 : 24;
  bar(y1, V, C.orange, g.narrow ? 'fringe contrast' : 'fringe contrast V');
  bar(y1 + gap, D, C.teal, g.narrow ? 'which-crystal' : 'which-crystal info');
  const msg = s.T > 0.995 ? ['No. Both crystals feed the same idler beam,', 'so the two signal paths interfere fully.'] : s.T < 0.005 ? ['Yes. An idler photon behind crystal 2 can only', 'come from crystal 2. The fringes are gone.'] : ['Partly. The more the object blocks,', 'the weaker the fringes: V² + D² = 1.'];
  if (!g.narrow) msg.forEach((m, i) => g.text(m, ip.x + 2, y1 + gap * 2 + 12 + i * 15, { size: 11.5, color: C.ink }));
  else g.text(s.T > 0.995 ? 'no trace left' : s.T < 0.005 ? 'known for sure' : 'V² + D² = 1', ip.x, y1 + gap * 2 + 4, { size: 11, color: C.muted });

  app.readout(`<span><span class="k">Phase Δφ</span><b>${Math.round(s.dp % 360)}°</b></span><span><span class="k">Object</span><b>T = ${Math.round(s.T * 100)} %</b></span><span><span class="k">Fringe contrast V = √T</span><b>${V.toFixed(2)}</b></span><span><span class="k">To the detector</span><b>${(p * 100).toFixed(0)} %</b></span><span><span class="k">Counted</span><b>${clicks} of ${tot}</b></span><span class="tag">${s.T < 0.005 ? 'idler blocked: no interference, although no signal photon is touched' : s.og % 360 !== 0 ? 'the phase of the object shifts the signal fringes' : V > 0.995 ? 'full interference of the signal photons' : 'the object in the idler beam weakens the signal fringes'}</span>`);
});
