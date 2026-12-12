import { init, fade } from '../assets/kit.js';

const app = init({ slug: 'abcd-4f', aspect: 16 / 9, narrowAspect: 0.62 });

const s = app.controls([
  { group: 'Lenses', color: 'blue', items: [
    { id: 'f1', type: 'range', label: 'Focal length f₁', min: 20, max: 120, step: 1, value: 60, unit: 'mm' },
    { id: 'two', type: 'check', label: 'Second lens', value: true },
    { id: 'f2', type: 'range', label: 'Focal length f₂', min: 20, max: 120, step: 1, value: 60, unit: 'mm', when: (st) => st.two },
  ] },
  { group: 'Distances', color: 'teal', items: [
    { id: 'd1', type: 'range', label: 'Object to lens 1', min: 10, max: 200, step: 1, value: 60, unit: 'mm' },
    { id: 'd2', type: 'range', label: 'Lens 1 to lens 2 (or to the screen)', min: 10, max: 240, step: 1, value: 120, unit: 'mm' },
    { id: 'd3', type: 'range', label: 'Lens 2 to screen', min: 10, max: 200, step: 1, value: 60, unit: 'mm', when: (st) => st.two },
  ] },
  { group: 'Rays', color: 'orange', items: [
    { id: 'col', type: 'choice', label: 'Colour by', options: [['point', 'object point'], ['angle', 'starting angle']], value: 'point' },
  ] },
]);

const mul = (m, n) => [[m[0][0] * n[0][0] + m[0][1] * n[1][0], m[0][0] * n[0][1] + m[0][1] * n[1][1]], [m[1][0] * n[0][0] + m[1][1] * n[1][0], m[1][0] * n[0][1] + m[1][1] * n[1][1]]];
const free = (d) => [[1, d], [0, 1]], lens = (f) => [[1, 0], [-1 / f, 1]];
const H = 8, ANG = [-0.1, -0.05, 0, 0.05, 0.1];

let prev = null; const flash = [0, 0, 0, 0];

app.draw((g, t, dt) => {
  const C = g.C;
  // elements in the order of traversal: ['free', d] or ['lens', f]
  const els = [['free', s.d1], ['lens', s.f1], ['free', s.d2]];
  if (s.two) els.push(['lens', s.f2], ['free', s.d3]);
  let M = [[1, 0], [0, 1]];
  for (const [kind, v] of els) M = mul(kind === 'free' ? free(v) : lens(v), M);
  const [[A, B], [Cc, D]] = M, total = els.reduce((a, [k, v]) => a + (k === 'free' ? v : 0), 0);
  const imaging = Math.abs(B) < 1.2;

  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [top, bottom] = g.rows(full, g.narrow ? [0.52, 0.48] : [0.62, 0.38], 10);

  // ---------- the bench ----------
  const p = g.panel(top, 'Rays from two points of the object');
  const z0 = p.x + 16, zs = (p.w - 40) / total, cy = p.y + p.h / 2;
  // trace everything first to find a vertical scale that fits
  const rays = [];
  for (const y0 of [H, 0]) for (const a0 of ANG) {
    let y = y0, a = a0, z = 0; const pts = [[0, y]];
    for (const [kind, v] of els) { if (kind === 'free') { y += a * v; z += v; pts.push([z, y]); } else a -= y / v; }
    rays.push({ y0, a0, pts });
  }
  let ymax = H * 1.3; for (const r of rays) for (const [, y] of r.pts) ymax = Math.max(ymax, Math.abs(y));
  const ys = (p.h / 2 - 16) / ymax, Z = (z) => z0 + z * zs, Y = (y) => cy - y * ys;
  g.line(p.x, cy, p.x + p.w, cy, C.rule, 1.2);
  const angCol = [C.violet, C.blue, C.green, C.orange, C.red];
  g.clip(p, () => { for (const r of rays) { const col = s.col === 'point' ? (r.y0 ? C.blue : C.orange) : angCol[ANG.indexOf(r.a0)]; g.poly(r.pts.map(([z, y]) => [Z(z), Y(y)]), fade(col, 0.85), 1.5); } });
  // elements
  let z = 0, li = 0;
  for (const [kind, v] of els) {
    if (kind === 'free') { z += v; continue; }
    li++;
    const x = Z(z), h = Math.min(p.h / 2 - 8, ymax * ys + 4);
    g.arrow(x, cy, x, cy - h, C.ink, 2, 8); g.arrow(x, cy, x, cy + h, C.ink, 2, 8);
    g.text(`f${li === 1 ? '₁' : '₂'} = ${v}`, x, p.y + 8, { size: 11.5, weight: 650, align: 'center', halo: true });
    for (const sgn of [-1, 1]) { const fx = Z(z + sgn * v); if (fx > p.x + 4 && fx < p.x + p.w - 4) { g.circle(fx, cy, 2.6, C.ink); } }
    // the back focal plane of lens 1 sorts rays by angle
    if (li === 1 && z + v < total - 2) { const fx = Z(z + v); g.line(fx, cy - h, fx, cy + h, fade(C.violet, 0.6), 1, [2, 4]); const rightSide = fx > p.x + p.w - 110; g.text('angle → position', fx + (rightSide ? -4 : 4), cy + h - 2, { size: 10.5, color: C.violet, align: rightSide ? 'right' : 'left' }); }
  }
  // object and screen
  g.arrow(Z(0), cy, Z(0), Y(H), C.blue, 3.5, 10); g.circle(Z(0), cy, 3.5, C.orange);
  g.text('object', Z(0) - 4, p.y + p.h - 2, { size: 11, color: C.muted });
  const xs = Z(total);
  g.line(xs, p.y + 4, xs, p.y + p.h - 4, C.ruleStrong, 2.5);
  g.text('screen', xs + 4, p.y + p.h - 2, { size: 11, color: C.muted, align: 'right' });
  if (imaging) { g.arrow(xs, cy, xs, Y(A * H), C.blue, 3.5, 10); g.circle(xs, cy, 3.5, C.orange); }

  // ---------- the matrix ----------
  const q = g.panel(bottom, g.narrow ? 'Matrix from object to screen' : 'Matrix from object to screen. Move a slider: the entries that change light up.');
  const mw = Math.min(q.w * (g.narrow ? 1 : 0.36), 290), mx = q.x + 8, my = q.y + 6, mh = Math.min(q.h - 8, 104);
  const vals = [A, B, Cc * 1000, D];
  // an entry that just changed is framed for a moment, so one sees which slider acts on which entry
  vals.forEach((v, k) => { if (prev && Math.abs(v - prev[k]) > 1e-6 * (1 + Math.abs(v))) flash[k] = 1.4; else flash[k] = Math.max(0, flash[k] - dt); });
  prev = vals;
  const cw = (mw - 70) / 2;
  const cell = (r, c, name, v, col) => {
    const x = mx + 44 + c * cw + cw / 2, y = my + mh * (0.38 + 0.44 * r), k = r * 2 + c;
    if (flash[k] > 0) g.rect(x - cw / 2 + 4, y - 30, cw - 8, 40, { fill: fade(C.orange, 0.3 * Math.min(1, flash[k])), r: 6 });
    g.text(name, x - cw / 2 + 10, y - 16, { size: 11.5, weight: 700, color: C.muted });
    g.text(`${v >= 0 ? ' ' : '−'}${Math.abs(v).toFixed(Math.abs(v) < 10 ? 3 : 1)}`, x + 4, y, { size: 17, mono: true, align: 'center', weight: 650, color: col });
  };
  g.text('M =', mx, my + mh * 0.6, { size: 15, weight: 650 });
  g.ctx.strokeStyle = C.ink; g.ctx.lineWidth = 1.8;
  for (const [x, dir] of [[mx + 42, 1], [mx + mw - 22, -1]]) { g.ctx.beginPath(); g.ctx.moveTo(x + 7 * dir, my + 4); g.ctx.lineTo(x, my + 4); g.ctx.lineTo(x, my + mh - 4); g.ctx.lineTo(x + 7 * dir, my + mh - 4); g.ctx.stroke(); }
  cell(0, 0, 'A', A, C.ink); cell(0, 1, 'B', B, imaging ? C.green : C.red); cell(1, 0, 'C', Cc * 1000, C.ink); cell(1, 1, 'D', D, C.ink);
  g.text('(C in 1/m, B in mm)', mx + 44, my + mh + 12, { size: 10.5, color: C.muted });
  // what each entry means, always in the same order
  const sys = Math.abs(Cc) < 2e-4;
  const notes = g.narrow ? [
    [C.ink, `A  height → height${imaging ? `: magnification ${A.toFixed(2)}` : ''}`],
    [imaging ? C.green : C.red, imaging ? 'B  angle → height: 0, the image is sharp' : `B  angle → height: not 0, blurred by ${Math.abs(B * 0.2).toFixed(1)} mm`],
    [C.ink, sys ? 'C  height → angle: 0, parallel stays parallel' : `C  height → angle: −1/f, f = ${(-1 / Cc).toFixed(0)} mm`],
    [C.ink, `D  angle → angle${Math.abs(D) < 0.02 ? ': 0, parallel bundles leave' : ''}`],
  ] : [
    [C.ink, `A   height in → height out.  ${imaging ? `The image is sharp, so A is the magnification: ${A.toFixed(2)}${A < 0 ? ' (upside down)' : ''}` : Math.abs(A) < 0.02 ? 'A = 0: the height on the screen depends only on the angle.' : 'With a sharp image this is the magnification.'}`],
    [imaging ? C.green : C.red, `B   angle in → height out.  ${imaging ? 'B = 0: imaging condition. All rays from one point meet again, the image is sharp.' : `B ≠ 0: no sharp image. A point is smeared over ${Math.abs(B * 0.2).toFixed(1)} mm.`}`],
    [C.ink, `C   height in → angle out.  ${sys ? 'C = 0: no focusing power. Parallel rays stay parallel (a telescope).' : `Focusing power, C = −1/f. The system acts like one lens with f = ${(-1 / Cc).toFixed(0)} mm.`}`],
    [C.ink, `D   angle in → angle out.  ${Math.abs(D) < 0.02 ? 'D = 0: each object point leaves as a parallel bundle.' : `Angular magnification: ${D.toFixed(2)}`}`],
  ];
  const nx = g.narrow ? q.x + 8 : mx + mw + 14, ny = g.narrow ? my + mh + 32 : q.y + 18;
  const step = g.narrow ? 18 : Math.min(26, (q.h - 20) / 4);
  notes.forEach(([col, txt], i) => g.text(txt, nx, ny + i * step, { size: g.narrow ? 11.5 : 12.5, color: col, weight: i === 1 ? 650 : 400 }));

  app.readout(`<span><span class="k">A</span><b>${A.toFixed(3)}</b></span><span><span class="k">B</span><b>${B.toFixed(1)} mm</b></span><span><span class="k">C</span><b>${(Cc * 1000).toFixed(2)} /m</b></span><span><span class="k">D</span><b>${D.toFixed(3)}</b></span><span><span class="k">det M</span><b>${(A * D - B * Cc).toFixed(3)}</b></span><span class="tag">${imaging ? (A < 0 ? 'imaging, image inverted' : 'imaging, image upright') : 'not imaging'}</span>`);
});
