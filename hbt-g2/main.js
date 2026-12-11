import { init, fade, rng } from '../assets/kit.js';

const app = init({ slug: 'hbt-g2', aspect: 16 / 9, narrowAspect: 0.6 });

const s = app.controls([
  { group: 'Light source', color: 'orange', items: [
    { id: 'st', type: 'choice', label: 'State', options: [['fock', 'number state'], ['coh', 'coherent (laser)'], ['th', 'thermal']], value: 'th' },
    { id: 'nb', type: 'range', label: 'Mean photon number n̄ per time window', min: 0.2, max: 3, step: 0.1, value: 1, when: (v) => v.st !== 'fock' },
    { id: 'n', type: 'range', label: 'Photon number n', min: 1, max: 4, step: 1, value: 1, format: (v) => `${v}`, when: (v) => v.st === 'fock' },
  ] },
  { group: 'Experiment', color: 'blue', items: [
    { id: 'mode', type: 'choice', label: 'Speed', options: [['watch', 'watch each window'], ['fast', 'collect fast']], value: 'watch', url: false },
  ] },
]);

const rnd = rng(21);
function drawN() {
  if (s.st === 'fock') return s.n;
  if (s.st === 'coh') { const L = Math.exp(-s.nb); let k = 0, p = 1; do { k++; p *= rnd(); } while (p > L); return k - 1; }
  return Math.floor(Math.log(1 - rnd()) / Math.log(s.nb / (1 + s.nb)));
}
const theory = () => (s.st === 'fock' ? 1 - 1 / s.n : s.st === 'coh' ? 1 : 2);
const KEEP = 46;
let key = '', bins = 0, s1 = 0, s2 = 0, s12 = 0, both = 0, recent = [], cur = null, acc = 0;
function reset() { bins = 0; s1 = 0; s2 = 0; s12 = 0; both = 0; recent = []; cur = null; acc = 0; }
app.onReset(reset);
function window_(show) {
  const n = drawN(); let n1 = 0; const side = [];
  for (let i = 0; i < n; i++) { const a = rnd() < 0.5; side.push(a); if (a) n1++; }
  const n2 = n - n1; bins++; s1 += n1; s2 += n2; s12 += n1 * n2; if (n1 && n2) both++;
  if (show) { cur = { n, side, off: side.map(() => rnd()) }; recent.push([n1, n2]); if (recent.length > KEEP) recent.shift(); }
}

app.draw((g, t, dt) => {
  const C = g.C;
  const k = `${s.st}|${s.nb}|${s.n}`; if (k !== key) { key = k; reset(); }
  const dur = s.mode === 'fast' ? 0.12 : 0.7;
  acc += dt; if (!cur || acc >= dur) { acc = cur ? acc - dur : 0; if (acc > dur) acc = 0; window_(true); if (s.mode === 'fast') for (let i = 0; i < 300; i++) window_(false); }
  const f = acc / dur, g2 = s1 > 0 && s2 > 0 ? (s12 / bins) / ((s1 / bins) * (s2 / bins)) : null, th = theory();

  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [left, right] = g.split(full, [0.58, 0.42], 12, [0.6, 0.4]);
  const [setR, stripR] = g.rows(left, [0.62, 0.38], g.narrow ? 8 : 10);
  const [gaugeR, cntR] = g.narrow ? g.cols(right, [0.56, 0.44], 8) : g.rows(right, [0.52, 0.48], 10);

  // ---------- source, beam splitter, two detectors ----------
  const p = g.panel(setR, g.narrow ? 'Two detectors behind a beam splitter' : 'Light split onto two detectors, coincidences counted');
  const cx = p.x + p.w * 0.5, cy = p.y + p.h * 0.62, L = Math.min(p.w * 0.3, p.h * 0.5), x0 = p.x + 26, bs = Math.min(18, L * 0.28);
  g.line(x0, cy, cx + L, cy, fade(C.orange, 0.22), 9); g.line(cx, cy, cx, cy - L, fade(C.orange, 0.22), 9);
  g.rect(cx - bs, cy - bs, 2 * bs, 2 * bs, { fill: fade(C.blue, C.dark ? 0.16 : 0.1), stroke: fade(C.ruleStrong, 0.9), width: 1.2, r: 3 });
  g.line(cx - bs, cy + bs, cx + bs, cy - bs, C.dark ? '#dfe6ee' : '#5b6672', 2.2);
  g.rect(x0 - 22, cy - 15, 30, 30, { fill: fade(C.orange, 0.25), stroke: C.orange, width: 1.4, r: 6 });
  g.text('source', x0 - 22, cy + 30, { size: 11, color: C.muted });
  const n1 = cur ? cur.side.filter(Boolean).length : 0, n2 = cur ? cur.n - n1 : 0, lit = f > 0.9 || f < 0.12;
  const det = (x, y, horiz, n, label) => {
    const on = lit && n > 0;
    if (on) g.glow(x, y, 26, C.orange, 0.8);
    g.ctx.beginPath(); if (horiz) g.ctx.arc(x, y, 12, -Math.PI / 2, Math.PI / 2); else g.ctx.arc(x, y, 12, Math.PI, 0); g.ctx.closePath(); g.ctx.fillStyle = on ? C.orange : (C.dark ? '#c9d2dc' : '#4d5661'); g.ctx.fill();
    g.text(label, horiz ? x + 4 : x - 18, horiz ? y + 28 : y - 4, { size: 12, weight: 650, color: C.muted, align: horiz ? 'center' : 'right' });
  };
  det(cx + L, cy, true, n1, 'D₁'); det(cx, cy - L, false, n2, 'D₂');
  const ax = cx + L + Math.min(44, p.w * 0.1), ay = cy - L;
  g.poly([[cx + L + 12, cy], [ax, cy], [ax, ay + 13]], C.muted, 1.3); g.poly([[cx + 12, ay - 5], [ax - 13, ay - 5]], C.muted, 1.3);
  const coinc = lit && n1 > 0 && n2 > 0;
  g.circle(ax, ay - 3, 13, coinc ? C.teal : C.bg, coinc ? C.teal : C.muted, 1.4); g.text('&', ax, ay + 2, { size: 14, weight: 700, align: 'center', color: coinc ? C.bg : C.ink });
  if (!g.narrow) g.text('coincidence', ax, ay - 22, { size: 11, color: coinc ? C.teal : C.muted, align: 'center', weight: coinc ? 700 : 400 });
  // the photons of the current window
  if (cur && f < 0.9) {
    const d = f / 0.9, dist = cx - x0 + L;
    cur.side.forEach((toD1, i) => {
      const along = d * dist - (cur.off[i] - 0.5) * 26, lat = (i - (cur.n - 1) / 2) * 5;
      let x, y; if (along < cx - x0) { x = x0 + along; y = cy + lat; } else if (toD1) { x = cx + (along - (cx - x0)); y = cy + lat; } else { x = cx + lat; y = cy - (along - (cx - x0)); }
      if (along > -4) { g.glow(x, y, 8, C.orange, 0.9); g.circle(x, y, 2.2, C.orange); }
    });
  }

  // ---------- the last time windows ----------
  const sp = g.panel(stripR, g.narrow ? 'Clicks in the last windows' : 'Clicks in the last time windows (teal: both detectors at once)');
  const nb = g.narrow ? 26 : KEEP, bw = (sp.w - 26) / nb, yA = sp.y + sp.h * 0.3, yB = sp.y + sp.h * 0.78;
  g.text('D₁', sp.x, yA + 4, { size: 11.5, color: C.muted, weight: 650 }); g.text('D₂', sp.x, yB + 4, { size: 11.5, color: C.muted, weight: 650 });
  g.line(sp.x + 24, yA + 8, sp.x + sp.w, yA + 8, C.rule, 1); g.line(sp.x + 24, yB + 8, sp.x + sp.w, yB + 8, C.rule, 1);
  const list = recent.slice(-nb);
  list.forEach(([a, b], i) => {
    const x = sp.x + sp.w - (list.length - i - 0.5) * bw, co = a > 0 && b > 0;
    if (co) g.rect(x - bw * 0.42, sp.y + 2, bw * 0.84, sp.h - 4, { fill: fade(C.teal, 0.25), r: 3 });
    for (let q = 0; q < Math.min(a, 5); q++) g.circle(x, yA + 3 - q * 6, 2.3, C.orange);
    for (let q = 0; q < Math.min(b, 5); q++) g.circle(x, yB + 3 - q * 6, 2.3, C.orange);
  });

  // ---------- g2 ----------
  const gp = g.panel(gaugeR, g.narrow ? 'g⁽²⁾(0)' : 'Second-order coherence g⁽²⁾(0)');
  const gx0 = gp.x + 12, gx1 = gp.x + gp.w - 12, X = (v) => gx0 + (v / 2.5) * (gx1 - gx0), gy = gp.y + gp.h * 0.56;
  g.rect(X(0), gy - 9, X(1) - X(0), 18, { fill: fade(C.violet, 0.22), r: 3 }); g.rect(X(1), gy - 9, X(2.5) - X(1), 18, { fill: fade(C.muted, 0.16), r: 3 });
  g.text(g.narrow ? 'quantum' : 'only quantum light', (X(0) + X(1)) / 2, gy - 15, { size: 10.5, color: C.violet, align: 'center', weight: 600 });
  g.text(g.narrow ? 'classical' : 'possible for classical waves', (X(1) + X(2.5)) / 2, gy - 15, { size: 10.5, color: C.muted, align: 'center' });
  for (const [v, l] of [[0, '0'], [1, '1'], [2, '2']]) { g.line(X(v), gy - 9, X(v), gy + 13, C.ruleStrong, 1.2); g.text(l, X(v), gy + 26, { size: 11.5, color: C.muted, align: 'center' }); }
  if (!g.narrow) { g.text('one photon', X(0), gy + 40, { size: 10.5, color: C.muted }); g.text('laser', X(1), gy + 40, { size: 10.5, color: C.muted, align: 'center' }); g.text('thermal', X(2), gy + 40, { size: 10.5, color: C.muted, align: 'center' }); }
  g.line(X(th), gy - 12, X(th), gy + 12, C.ink, 2.4);
  if (g2 != null) { const xm = X(Math.min(2.5, g2)); g.poly([[xm, gy - 2], [xm - 6, gy - 13], [xm + 6, gy - 13]], C.teal, 0, { fill: C.teal, close: true }); }
  g.text(`measured ${g2 == null ? '–' : g2.toFixed(2)}`, gp.x + 2, gp.y + 12, { size: 13, weight: 700, color: C.teal });
  if (g.narrow) g.text(`predicted ${th.toFixed(2)}`, gp.x + 2, gp.y + 29, { size: 12, weight: 650 }); else g.text(`predicted ${th.toFixed(2)}`, gp.x + gp.w - 2, gp.y + 12, { size: 12, weight: 650, align: 'right' });

  // ---------- counts ----------
  const cp = g.panel(cntR, 'Counts'), exp = bins ? (s1 / bins) * (s2 / bins) * bins : 0;
  const rows = [['time windows', `${bins}`], ['photons at D₁', `${s1}`], ['photons at D₂', `${s2}`], ['pairs, one at each', `${s12}`], ['expected by chance', exp.toFixed(exp < 100 ? 1 : 0)]];
  const lh = Math.min(22, cp.h / rows.length);
  rows.forEach(([a, b], i) => { g.text(g.narrow ? a.replace('photons at ', '').replace('time ', '').replace(', one at each', '').replace('expected by chance', 'by chance') : a, cp.x + 2, cp.y + 12 + i * lh, { size: g.narrow ? 11 : 12, color: i >= 3 ? C.ink : C.muted }); g.text(b, cp.x + cp.w - 2, cp.y + 12 + i * lh, { size: g.narrow ? 11.5 : 12.5, weight: 650, align: 'right', color: i === 3 ? C.teal : C.ink }); });

  app.readout(`<span><span class="k">g⁽²⁾(0) = ⟨n(n−1)⟩ / ⟨n⟩²</span><b>${th.toFixed(2)}</b></span><span><span class="k">Measured</span><b>${g2 == null ? '–' : g2.toFixed(3)}</b></span><span><span class="k">Windows</span><b>${bins}</b></span><span class="tag">${th < 1 ? 'antibunching: fewer pairs than chance' : th > 1 ? 'bunching: photons arrive in groups' : 'independent photons: exactly chance'}</span>`);
});
