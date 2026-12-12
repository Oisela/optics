import { init, TAU, fade, clamp, ease, rad } from '../assets/kit.js';
import { makeView, drawBall, path3, dot3 } from '../assets/sphere.js';

const app = init({ slug: 'poincare-sphere', aspect: 1.62, narrowAspect: 0.56 });

const TYPES = [['none', 'none'], ['hwp', 'λ/2'], ['qwp', 'λ/4'], ['ret', 'retarder (any δ)'], ['pol', 'polarizer']];
const elementItems = (n, type, angle) => [
  { id: `e${n}`, type: 'choice', label: 'Type', options: TYPES, value: type },
  { id: `a${n}`, type: 'range', label: 'Fast axis angle ξ (polarizer: its axis)', min: 0, max: 180, step: 0.5, format: (v) => `${+v.toFixed(1)}°`, value: angle, unit: '°', when: (s) => s[`e${n}`] !== 'none' },
  { id: `d${n}`, type: 'range', label: 'Delay δ between fast and slow axis', min: 0, max: 360, step: 5, value: 90, unit: '°', when: (s) => s[`e${n}`] === 'ret' },
  ...[0, 22.5, 45, 90].map((a) => ({ type: 'button', label: `${a}°`, onClick: () => app.set({ [`a${n}`]: a }) })),
];

const s = app.controls([
  { group: 'State coming in', color: 'blue', items: [
    { id: 'theta', type: 'range', label: 'θ on the sphere (0° = H, 180° = V)', min: 0, max: 180, step: 1, value: 90, unit: '°' },
    { id: 'phi', type: 'range', label: 'φ (phase between H and V)', min: 0, max: 360, step: 1, value: 0, unit: '°' },
    ...[['H', 0, 0], ['V', 180, 0], ['+', 90, 0], ['−', 90, 180], ['L', 90, 90], ['R', 90, 270]].map(([label, theta, phi]) => (
      { type: 'button', label, onClick: () => app.set({ theta, phi }) })),
  ] },
  { group: 'Element 1', color: 'teal', items: elementItems(1, 'qwp', 0) },
  { group: 'Element 2', color: 'violet', items: elementItems(2, 'none', 22) },
]);

// ---- Jones calculus; a state is [[re, im], [re, im]] for (H, V) ----
const input = () => {
  const th = rad(s.theta), ph = rad(s.phi);
  return [[Math.cos(th / 2), 0], [Math.sin(th / 2) * Math.cos(ph), Math.sin(th / 2) * Math.sin(ph)]];
};
// J(ξ) = R(−ξ) · diag(1, e^{iδ}) · R(ξ), the convention of the lecture notes.
function retarder(v, xi, delta) {
  const c = Math.cos(xi), sn = Math.sin(xi), cd = Math.cos(delta), sd = Math.sin(delta);
  const u = [c * v[0][0] + sn * v[1][0], c * v[0][1] + sn * v[1][1]];
  const w0 = [-sn * v[0][0] + c * v[1][0], -sn * v[0][1] + c * v[1][1]];
  const w = [w0[0] * cd - w0[1] * sd, w0[0] * sd + w0[1] * cd];
  return [[c * u[0] - sn * w[0], c * u[1] - sn * w[1]], [sn * u[0] + c * w[0], sn * u[1] + c * w[1]]];
}
function polarizer(v, xi) {
  const c = Math.cos(xi), sn = Math.sin(xi);
  const a = [c * v[0][0] + sn * v[1][0], c * v[0][1] + sn * v[1][1]];
  return [[a[0] * c, a[1] * c], [a[0] * sn, a[1] * sn]];
}
function stokes(v) {
  const I = v[0][0] ** 2 + v[0][1] ** 2 + v[1][0] ** 2 + v[1][1] ** 2;
  if (I < 1e-9) return { I: 0, p: [0, 0, 0] };
  const s1 = 2 * (v[0][0] * v[1][0] + v[0][1] * v[1][1]);
  const s2 = 2 * (v[0][0] * v[1][1] - v[0][1] * v[1][0]);
  const s3 = v[0][0] ** 2 + v[0][1] ** 2 - v[1][0] ** 2 - v[1][1] ** 2;
  return { I, p: [s1 / I, s2 / I, s3 / I] };
}
const axisPoint = (xi) => [Math.sin(2 * xi), 0, Math.cos(2 * xi)];
const deltaOf = (n) => (s[`e${n}`] === 'hwp' ? Math.PI : s[`e${n}`] === 'qwp' ? Math.PI / 2 : rad(s[`d${n}`]));

function through(v, n) {
  const type = s[`e${n}`], xi = rad(s[`a${n}`]);
  if (type === 'none') return { out: v, path: null };
  if (type === 'pol') {
    const out = polarizer(v, xi);
    return { out, path: [stokes(v).p, stokes(out).I > 1e-9 ? axisPoint(xi) : stokes(v).p], jump: true };
  }
  const d = deltaOf(n), path = [];
  const N = Math.max(8, Math.round((d / TAU) * 96));
  for (let i = 0; i <= N; i++) path.push(stokes(retarder(v, xi, (d * i) / N)).p);
  return { out: retarder(v, xi, d), path };
}

function describe(st) {
  if (st.I < 1e-6) return 'no light';
  const [s1, s2, s3] = st.p;
  if (s2 > 0.985) return 'left circular';
  if (s2 < -0.985) return 'right circular';
  if (Math.abs(s2) < 0.03) {
    const a = ((Math.atan2(s1, s3) / 2) * 180 / Math.PI + 180) % 180;
    const r = Math.round(a) % 180;
    return r === 0 ? 'linear, horizontal' : r === 90 ? 'linear, vertical' : `linear at ${r}°`;
  }
  return `elliptical, ${s2 > 0 ? 'left' : 'right'}-handed`;
}

// A wave plate changes nothing if the light swings along its fast or its slow axis:
// on the sphere the state then sits on the rotation axis itself.
function idle(n, stIn) {
  const type = s[`e${n}`];
  if (type === 'none' || type === 'pol' || stIn.I < 1e-6) return false;
  const d = deltaOf(n) % TAU; if (d < 1e-6) return false;
  const ax = axisPoint(rad(s[`a${n}`]));
  return Math.abs(ax[0] * stIn.p[0] + ax[1] * stIn.p[1] + ax[2] * stIn.p[2]) > 0.9995;
}

const V = makeView(-0.62, 0.3);
let ball = { cx: 0, cy: 0, R: 1 };
app.pointer((ev) => {
  if (ev.type === 'move' && Math.hypot(ev.x - ball.cx, ev.y - ball.cy) < ball.R * 1.4) V.drag(ev.dx, ev.dy);
});
app.onReset(() => { V.az = -0.62; V.el = 0.3; });

// The field vector as seen looking into the beam (x to the right, y up).
function screen(g, cx, cy, r, v, color, label, sub, t) {
  const C = g.C;
  g.circle(cx, cy, r, C.bg, C.ruleStrong, 1.2);
  g.line(cx - r, cy, cx + r, cy, fade(C.ruleStrong, 0.45), 1);
  g.line(cx, cy - r, cx, cy + r, fade(C.ruleStrong, 0.45), 1);
  const st = stokes(v);
  const k = r * 0.86;
  const at = (ph) => [cx + k * (v[0][0] * Math.cos(ph) + v[0][1] * Math.sin(ph)), cy - k * (v[1][0] * Math.cos(ph) + v[1][1] * Math.sin(ph))];
  if (st.I > 1e-6) {
    const pts = []; for (let i = 0; i <= 72; i++) pts.push(at((i / 72) * TAU));
    g.poly(pts, fade(color, 0.55), 2);
    const tip = at(t * 2.4);
    g.arrow(cx, cy, tip[0], tip[1], color, 2.4, 8);
    // a short trail shows the sense of rotation
    const trail = []; for (let i = 0; i <= 14; i++) trail.push(at(t * 2.4 - i * 0.06));
    g.poly(trail, color, 3.2, { alpha: 0.5 });
  } else {
    g.text('dark', cx, cy + 4, { size: 12, color: C.muted, align: 'center' });
  }
  g.text(label, cx, cy - r - 9, { size: 12.5, weight: 650, color, align: 'center' });
  if (!g.narrow) g.text(sub, cx, cy + r + 16, { size: 11.5, color: C.muted, align: 'center' });
}

function elementGlyph(g, cx, cy, r, n, color) {
  const C = g.C, type = s[`e${n}`], xi = rad(s[`a${n}`]);
  if (type === 'none') {
    g.circle(cx, cy, r * 0.5, null, fade(C.ruleStrong, 0.7), 1.2);
    g.ctx.save(); g.ctx.setLineDash([3, 4]); g.circle(cx, cy, r * 0.5, null, C.bg, 1.5); g.ctx.restore();
    g.text(g.narrow ? `${n}: none` : `element ${n}: none`, cx, cy + r + 16, { size: 11.5, color: C.muted, align: 'center' });
    return;
  }
  g.circle(cx, cy, r, fade(color, type === 'pol' ? 0.1 : 0.16), color, 2);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; g.line(cx + Math.cos(a) * r, cy - Math.sin(a) * r, cx + Math.cos(a) * (r - (i % 6 ? 3 : 6)), cy - Math.sin(a) * (r - (i % 6 ? 3 : 6)), fade(color, 0.7), 1); }
  const dx = Math.cos(xi), dy = -Math.sin(xi);
  if (type === 'pol') {
    g.ctx.save(); g.ctx.beginPath(); g.ctx.arc(cx, cy, r - 7, 0, TAU); g.ctx.clip();
    for (let o = -r; o <= r; o += 6) g.line(cx - dy * o - dx * r, cy + dx * o - dy * r, cx - dy * o + dx * r, cy + dx * o + dy * r, fade(color, 0.55), 1);
    g.ctx.restore();
  }
  g.line(cx - dx * (r - 7), cy - dy * (r - 7), cx + dx * (r - 7), cy + dy * (r - 7), color, 3);
  const name = type === 'hwp' ? 'λ/2 plate' : type === 'qwp' ? 'λ/4 plate' : type === 'ret' ? `retarder ${s[`d${n}`]}°` : 'polarizer';
  const short = type === 'hwp' ? 'λ/2' : type === 'qwp' ? 'λ/4' : type === 'ret' ? `δ ${s[`d${n}`]}°` : 'pol.';
  g.text(g.narrow ? short : `element ${n}: ${name}`, cx, cy - r - 9, { size: 12.5, weight: 650, color, align: 'center' });
  g.text(g.narrow ? `${s[`a${n}`]}°` : `${type === 'pol' ? 'axis' : 'fast axis'} at ${s[`a${n}`]}°`, cx, cy + r + 16, { size: 11.5, color: C.muted, align: 'center' });
}

app.draw((g, t) => {
  const C = g.C;
  const v0 = input();
  const r1 = through(v0, 1), r2 = through(r1.out, 2);
  const st = [stokes(v0), stokes(r1.out), stokes(r2.out)];
  const stateCol = [C.blue, C.orange, C.red];
  const elCol = [C.teal, C.violet];

  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 8 : 14);
  const [bench, lower] = g.rows(full, g.narrow ? [0.27, 0.73] : [0.34, 0.66], 10);
  const [ballR, infoR] = g.split(lower, [0.6, 0.4], 10, [0.66, 0.34]);

  // ---------- optical bench ----------
  const b = g.panel(bench, g.narrow ? '' : 'The beam, seen looking into it');
  const r = Math.min(b.h * 0.3, b.w * 0.075);
  const y = b.y + b.h * 0.52;
  const xs = [0.1, 0.3, 0.5, 0.7, 0.9].map((f) => b.x + b.w * f);
  const inten = [st[0].I, st[1].I, st[2].I];
  for (let i = 0; i < 4; i++) {
    const I = inten[Math.floor((i + 1) / 2)];
    const x1 = xs[i], x2 = xs[i + 1];
    if (I > 1e-6) {
      g.line(x1, y, x2, y, fade(C.orange, 0.12 + 0.5 * I), 2 + 7 * Math.sqrt(I));
      // travelling dashes show the direction of the beam
      const off = (t * 40) % 26;
      g.ctx.save(); g.ctx.setLineDash([8, 18]); g.ctx.lineDashOffset = -off;
      g.line(x1, y, x2, y, fade(C.bg, 0.75), 1.6); g.ctx.restore();
    }
  }
  screen(g, xs[0], y, r, v0, stateCol[0], g.narrow ? 'in' : 'comes in', describe(st[0]), t);
  elementGlyph(g, xs[1], y, r * 0.9, 1, elCol[0]);
  screen(g, xs[2], y, r, r1.out, stateCol[1], g.narrow ? 'between' : 'after element 1', describe(st[1]), t);
  elementGlyph(g, xs[3], y, r * 0.9, 2, elCol[1]);
  screen(g, xs[4], y, r, r2.out, stateCol[2], g.narrow ? 'out' : 'goes out', describe(st[2]), t);

  // ---------- sphere ----------
  const bp = g.panel(ballR, '');
  const R = Math.min(bp.w, bp.h) * 0.41;
  const cx = bp.x + bp.w / 2, cy = bp.y + bp.h / 2;
  ball = { cx, cy, R };
  drawBall(g, V, cx, cy, R, { px: '+', nx: '−', py: 'L', ny: 'R', pz: 'H', nz: 'V' }, { strong: 1 });
  g.text('drag to turn', bp.x + 4, bp.y + bp.h - 2, { size: 11, color: C.muted });
  g.text('linear states: circle through H, +, V, −', bp.x + bp.w - 4, bp.y + bp.h - 2, { size: 11, color: C.muted, align: 'right' });

  // rotation axes of the two elements
  [r1, r2].forEach((res, i) => {
    const n = i + 1, type = s[`e${n}`]; if (type === 'none') return;
    const ax = axisPoint(rad(s[`a${n}`]));
    if (type === 'pol') {
      dot3(g, V, cx, cy, R, ax, elCol[i], 5);
    } else {
      path3(g, V, cx, cy, R, [ax.map((q) => -q * 1.12), ax.map((q) => q * 1.12)], elCol[i], 1.8, { interior: true, dash: [6, 4] });
      const q = V.project(ax.map((k) => k * 1.12));
      g.circle(cx + q.x * R, cy - q.y * R, 3.5, elCol[i]);
    }
  });

  // paths and the travelling state
  const segs = [];
  [r1, r2].forEach((res, i) => { if (res.path && res.path.length > 1) segs.push({ pts: res.path, col: elCol[i], jump: res.jump, blocked: st[i + 1].I < 1e-6 }); });
  const cycle = 4.2, u = (t % cycle) / cycle;
  const prog = ease(clamp(u / 0.78, 0, 1)) * segs.length;
  segs.forEach((sg, i) => {
    path3(g, V, cx, cy, R, sg.pts, fade(sg.col, 0.45), 2, { interior: sg.jump, dash: sg.jump ? [4, 5] : undefined, backAlpha: 0.3 });
    const f = clamp(prog - i, 0, 1);
    if (f > 0 && !sg.blocked) {
      let part;
      if (sg.jump) { const a = sg.pts[0], c = sg.pts[1]; part = [a, a.map((q, k) => q + (c[k] - q) * f)]; }
      else { const m = Math.max(1, Math.floor(f * (sg.pts.length - 1))); part = sg.pts.slice(0, m + 1); }
      path3(g, V, cx, cy, R, part, sg.col, 3.6, { interior: sg.jump, backAlpha: 0.55 });
      if (f < 1) dot3(g, V, cx, cy, R, part[part.length - 1], sg.col, 5, { glow: true, interior: sg.jump });
    }
  });

  const names = ['in', 'between', 'out'];
  const show = [true, s.e1 !== 'none' && s.e2 !== 'none', s.e1 !== 'none' || s.e2 !== 'none'];
  // states that fall on the same point share one label, so no name hides another
  const same = (a, b) => a.I > 1e-6 && b.I > 1e-6 && Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]) < 0.06;
  st.forEach((x, i) => {
    if (!show[i] || x.I < 1e-6) return;
    if (st.some((o, j) => j > i && show[j] && same(x, o))) return;
    const label = names.filter((_, j) => j <= i && show[j] && same(x, st[j])).join(' = ');
    dot3(g, V, cx, cy, R, x.p, stateCol[i], 6.5, { label, glow: i === 2 });
  });
  const idleN = [1, 2].filter((n) => idle(n, st[n - 1]));
  idleN.forEach((n, k) => g.text(g.narrow ? `Element ${n} changes nothing: state is on its axis` : `Element ${n} changes nothing: the state sits on its rotation axis`, bp.x + 4, bp.y + 12 + k * 16, { size: 11.5, weight: 650, color: elCol[n - 1] }));

  // ---------- numbers ----------
  const ip = g.panel(infoR, 'Stokes vector (S₁, S₂, S₃) and intensity');
  const lh = Math.min(58, ip.h / 3.2);
  st.forEach((x, i) => {
    const yy = ip.y + 10 + i * lh;
    if (!show[i]) return;
    g.circle(ip.x + 7, yy + 3, 5.5, stateCol[i]);
    g.text(names[i], ip.x + 20, yy + 7, { size: 13, weight: 650, color: stateCol[i] });
    g.text(describe(x), ip.x + 82, yy + 7, { size: 13, color: C.ink });
    const f = (q) => (q > -0.005 ? ' ' : '−') + Math.abs(q).toFixed(2);
    g.text(x.I > 1e-6 ? `(${f(x.p[0])}, ${f(x.p[1])}, ${f(x.p[2])} )` : '—', ip.x + 20, yy + 26, { size: 12.5, color: C.muted, mono: true });
    g.text(`I = ${x.I.toFixed(2)}`, ip.x + ip.w - 2, yy + 26, { size: 12.5, color: C.muted, mono: true, align: 'right' });
  });
  if (!g.narrow) {
    const yy = ip.y + ip.h - 30;
    g.text('S₁ = I(+) − I(−)     S₂ = I(L) − I(R)     S₃ = I(H) − I(V)', ip.x + 2, yy, { size: 11.5, color: C.muted });
    g.text('A wave plate turns the state about its fast axis by δ.', ip.x + 2, yy + 17, { size: 11.5, color: C.muted });
  }

  const hint = idleN.length ? `<span class="tag">Element ${idleN.join(' and ')} changes nothing here: the light swings along the fast or the slow axis of the plate. Turn the plate, for example to 45°.</span>` : '';
  app.readout(`<span><span class="k">In:</span><b>${describe(st[0])}</b></span><span><span class="k">Out:</span><b>${describe(st[2])}</b></span><span><span class="k">Transmitted intensity</span><b>${(st[2].I * 100).toFixed(0)} %</b></span>${hint}`);
});
