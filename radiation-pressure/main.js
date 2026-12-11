import { init, TAU, fade, clamp, rad, deg } from '../assets/kit.js';

const app = init({ slug: 'radiation-pressure', aspect: 16 / 9, narrowAspect: 0.62 });
const C0 = 299792458, HC = 6.62607015e-34 * C0, LAMBDA = 1064e-9, M_DROP = (4 / 3) * Math.PI * 1e-18 * 1000; // water droplet, r = 1 µm

const s = app.controls([
  { group: 'Light', color: 'orange', items: [
    { id: 'p', type: 'range', label: 'Power P of the beam', min: -3, max: 1, step: 0.1, value: 0, format: (v) => fmtP(10 ** v) },
  ] },
  { group: 'What the light hits', color: 'teal', items: [
    { id: 'obj', type: 'choice', label: 'Target', options: [['abs', 'absorber'], ['mir', 'mirror'], ['bead', 'glass bead']], value: 'mir' },
    { id: 'th', type: 'range', label: 'Tilt of the mirror', min: 0, max: 80, step: 1, value: 0, unit: '°', when: (v) => v.obj === 'mir' },
    { id: 'n', type: 'range', label: 'Index of the bead relative to its surroundings', min: 0.7, max: 1.6, step: 0.01, value: 1.2, when: (v) => v.obj === 'bead' },
    { id: 'off', type: 'range', label: 'Bead off the beam axis', min: -2, max: 2, step: 0.01, value: 0.9, format: (v) => `${v.toFixed(2)} radii`, when: (v) => v.obj === 'bead' },
    { id: 'free', type: 'check', label: 'Let the bead go', value: false, when: (v) => v.obj === 'bead' },
  ] },
]);

function fmtP(w) { return w < 0.9995 ? `${+(w * 1000).toPrecision(2)} mW` : `${+w.toPrecision(2)} W`; }
function fmtF(f) { const a = Math.abs(f); return a < 1e-15 ? '0 N' : a < 0.9995e-9 ? `${(f * 1e12).toPrecision(3)} pN` : a < 0.9995e-6 ? `${(f * 1e9).toPrecision(3)} nN` : `${(f * 1e6).toPrecision(3)} µN`; }
function sci(v) { if (v === 0) return '0'; const e = Math.floor(Math.log10(Math.abs(v))), m = v / 10 ** e; return `${m.toFixed(1)} × 10${`${e}`.replace(/-/g, '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d])}`; }

// A ray through a glass cylinder of radius 1 centred at the origin, coming in along +x at height h.
// Returns the corner points of its path and its final direction. Reflection at the surfaces is left out.
function throughBead(h, n) {
  const ci = Math.sqrt(1 - h * h), p1 = [-ci, h], st = h / n;
  if (Math.abs(st) >= 1) return { pts: [p1], out: [1 - 2 * ci * ci, 2 * ci * h] };  // total reflection (only for n < 1)
  const bend = Math.asin(h) - Math.asin(st), d1 = [Math.cos(bend), -Math.sin(bend)], chord = 2 * Math.sqrt(1 - st * st);
  return { pts: [p1, [p1[0] + chord * d1[0], p1[1] + chord * d1[1]]], out: [Math.cos(2 * bend), -Math.sin(2 * bend)] };
}
const WBEAM = 1.5;  // beam radius (1/e² of the intensity) in bead radii
// Net force on the bead in units of P/c: the sum over all rays of (momentum in − momentum out).
function beadForce(off, n) {
  let fx = 0, fy = 0, tot = 0; const N = 400;
  for (let i = 0; i < N; i++) {
    const y = -4 + (8 * (i + 0.5)) / N, w = Math.exp((-2 * y * y) / (WBEAM * WBEAM)), h = y - off; tot += w;
    if (Math.abs(h) < 1) { const r = throughBead(h, n); fx += w * (1 - r.out[0]); fy += w * (0 - r.out[1]); }
  }
  return [fx / tot, fy / tot];
}

let dragging = false;
app.pointer((ev) => {
  const sc = app.scene;
  if (s.obj !== 'bead' || !sc) return;
  if (ev.type === 'down') dragging = Math.hypot(ev.x - sc.tx, ev.y - (sc.cy - s.off * sc.a)) < sc.a * 1.6;
  if (ev.type === 'up') dragging = false;
  if (dragging && (ev.type === 'down' || ev.type === 'move')) app.set({ off: clamp(Math.round(((sc.cy - ev.y) / sc.a) * 100) / 100, -2, 2) });
});

app.draw((g, t, dt) => {
  const C = g.C, P = 10 ** s.p, th = rad(s.th);
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [sceneR, side] = g.split(full, [0.64, 0.36], 12, [0.56, 0.44]);
  const [momR, numR] = g.narrow ? g.cols(side, [0.46, 0.54], 8) : g.rows(side, [0.5, 0.5], 10);

  // force in units of P/c, x along the beam, y upward
  let f, pOut;
  if (s.obj === 'abs') { f = [1, 0]; pOut = null; }
  else if (s.obj === 'mir') { f = [1 + Math.cos(2 * th), -Math.sin(2 * th)]; pOut = [-Math.cos(2 * th), Math.sin(2 * th)]; }
  else { f = beadForce(s.off, s.n); pOut = null; }
  if (s.obj === 'bead' && s.free && !dragging && Math.abs(f[1]) > 1e-4) app.set({ off: clamp(s.off + f[1] * dt * 2.2, -2, 2) });   // overdamped drift, as in water

  // ---------- scene ----------
  const p = g.panel(sceneR, s.obj === 'bead' ? 'A glass bead in a laser beam (drag it)' : 'Photons arriving from the left');
  const cy = p.y + p.h * 0.5, tx = p.x + p.w * (s.obj === 'bead' ? 0.5 : 0.62), a = Math.min(p.h * 0.17, p.w * 0.11);
  app.scene = { tx, cy, a };
  const photon = (x, y, al = 1) => { g.glow(x, y, 7, C.orange, 0.9 * al); g.circle(x, y, 1.8, fade(C.orange, al)); };
  const flow = (t * 0.33) % 1;
  g.clip(p, () => {
    if (s.obj !== 'bead') {
      const hw = p.h * 0.2, nR = 7, mx = Math.sin(th), my = -Math.cos(th);   // direction along the mirror (screen)
      const e = hw + 8, tn = s.obj === 'mir' ? Math.tan(th) : 0, x0 = s.obj === 'mir' ? tx : tx - 9;
      g.poly([[p.x, cy - e], [x0 + e * tn, cy - e], [x0 - e * tn, cy + e], [p.x, cy + e]], C.orange, 0, { close: true, fill: fade(C.orange, 0.07) });
      for (let k = 0; k < nR; k++) {
        const y0 = hw * ((2 * (k + 0.5)) / nR - 1), xh = s.obj === 'mir' ? tx - y0 * Math.tan(th) : tx - 9;
        const L1 = xh - p.x, ox = -Math.cos(2 * th), oy = -Math.sin(2 * th), L2 = p.w * 1.2, tot = L1 + (s.obj === 'mir' ? L2 : 0);
        g.line(p.x, cy + y0, xh, cy + y0, fade(C.orange, 0.3), 1);
        if (s.obj === 'mir') g.line(xh, cy + y0, xh + ox * L2, cy + y0 + oy * L2, fade(C.orange, 0.3), 1);
        for (let j = 0; j < 6; j++) {
          const d = (((j + ((k * 0.37) % 1)) / 6 + flow) % 1) * tot;
          if (d < L1) photon(p.x + d, cy + y0); else photon(xh + ox * (d - L1), cy + y0 + oy * (d - L1), 0.9);
        }
      }
      if (s.obj === 'abs') g.rect(tx - 9, cy - hw - 26, 46, 2 * hw + 52, { fill: C.dark ? '#050607' : '#22262b', stroke: C.ruleStrong, r: 4 });
      else {
        const Lm = hw / Math.cos(th) + 26;
        const bx = Math.cos(th) * 5, by = Math.sin(th) * 5;   // backing, on the side away from the light
        g.line(tx + mx * Lm + bx, cy + my * Lm + by, tx - mx * Lm + bx, cy - my * Lm + by, fade(C.muted, 0.6), 9);
        g.line(tx + mx * Lm, cy + my * Lm, tx - mx * Lm, cy - my * Lm, C.dark ? '#dfe6ee' : '#5b6672', 3);
        g.line(tx, cy, tx - Math.cos(th) * 54, cy - Math.sin(th) * 54, fade(C.muted, 0.8), 1, [3, 4]);
      }
    } else {
      const by = cy - s.off * a, Y = (y) => cy - y * a, nR = 17;
      // beam profile as a soft band
      const gr = g.ctx.createLinearGradient(0, Y(2.4), 0, Y(-2.4));
      for (let i = 0; i <= 10; i++) { const y = -2.4 + 0.48 * i; gr.addColorStop(i / 10, fade(C.orange, 0.26 * Math.exp((-2 * y * y) / (WBEAM * WBEAM)))); }
      g.ctx.fillStyle = gr; g.ctx.fillRect(p.x, Y(2.4), p.w, 4.8 * a);
      g.line(p.x, cy, p.x + p.w, cy, fade(C.muted, 0.6), 1, [6, 5]);
      g.circle(tx, by, a, fade(C.blue, s.n >= 1 ? 0.1 + 0.25 * (s.n - 1) : 0.04), fade(C.blue, 0.9), 1.6);
      for (let k = 0; k < nR; k++) {
        const y = -2.2 + (4.4 * k) / (nR - 1), w = Math.exp((-2 * y * y) / (WBEAM * WBEAM)), h = y - s.off, col = fade(C.orange, 0.15 + 0.6 * w);
        let pts = [[p.x, Y(y)]];
        if (Math.abs(h) < 0.999) {
          const r = throughBead(h, s.n);
          for (const q of r.pts) pts.push([tx + q[0] * a, by - q[1] * a]);
          const e = pts[pts.length - 1]; pts.push([e[0] + r.out[0] * p.w, e[1] - r.out[1] * p.w]);
        } else pts.push([p.x + p.w, Y(y)]);
        g.poly(pts, col, 1 + 1.4 * w);
        // photons run along the bent path
        let len = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(L); len += L; }
        const span = p.w * 1.1;
        for (let j = 0; j < 3; j++) {
          let d = (((j + ((k * 0.41) % 1)) / 3 + flow) % 1) * span;
          for (let i = 0; i < seg.length; i++) { if (d <= seg[i]) { const u = d / seg[i]; photon(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u, 0.25 + 0.75 * w); break; } d -= seg[i]; }
        }
      }
      g.text('beam axis', p.x + 6, cy - 6, { size: 11, color: C.muted });
    }
    // force on the target
    const fl = Math.hypot(f[0], f[1]), sc = Math.min(p.w * 0.14, 90), ox = tx + (s.obj === 'abs' ? 14 : 0), oy = s.obj === 'bead' ? cy - s.off * a : cy;
    const k = s.obj === 'bead' ? sc * 6 : sc;
    if (fl > 0.004) {
      g.arrow(ox, oy, ox + f[0] * k, oy - f[1] * k, C.teal, 4.5, 13);
      g.text('force', ox + f[0] * k + 8, oy - f[1] * k + (f[1] > 0.05 ? -6 : 14), { size: 12.5, color: C.teal, weight: 700, halo: fade(C.panel, 0.85) });
    }
  });

  // ---------- momentum balance for one photon ----------
  const mp = g.panel(momR, g.narrow ? 'Momentum' : 'Momentum balance');
  const u = Math.min(mp.w * 0.38, mp.h * 0.36), ax0 = mp.x + mp.w * 0.5 - u * 0.5, ay0 = mp.y + mp.h * (s.obj === 'bead' ? 0.42 : 0.56);
  // for the bead the arrows are averages over the whole beam
  const out = s.obj === 'abs' ? [0, 0] : s.obj === 'mir' ? pOut : [1 - f[0], -f[1]];
  g.arrow(ax0, ay0, ax0 + u, ay0, C.orange, 3);
  g.text(s.obj === 'bead' ? 'in' : 'in: ħk', ax0 + u * 0.5, ay0 + 16, { size: 11.5, color: C.orange, align: 'center', weight: 600 });
  if (Math.hypot(out[0], out[1]) > 0.02) {
    g.arrow(ax0, ay0, ax0 + out[0] * u, ay0 - out[1] * u, fade(C.orange, 0.55), 3);
    g.text('out', ax0 + out[0] * u * 0.5 - 4, ay0 - out[1] * u * 0.5 - 7, { size: 11.5, color: C.orange, align: 'center', halo: fade(C.panel, 0.85) });
  }
  if (s.obj === 'bead') {
    // the difference is small against the two long arrows, so it is drawn again, enlarged
    const m = 5, bx0 = mp.x + mp.w * 0.5 - f[0] * u * m * 0.5, by0 = ay0 + Math.min(mp.h * 0.3, 44);
    if (Math.hypot(f[0], f[1]) > 0.004) g.arrow(bx0, by0 + f[1] * u * m * 0.5, bx0 + f[0] * u * m, by0 - f[1] * u * m * 0.5, C.teal, 3.5);
    g.text('in − out, 5× enlarged', mp.x + mp.w / 2, mp.y + mp.h - 2, { size: 10.5, color: C.muted, align: 'center' });
  } else if (Math.hypot(f[0], f[1]) > 0.004) g.arrow(ax0 + out[0] * u, ay0 - out[1] * u - (s.obj === 'abs' ? 9 : 0), ax0 + u, ay0 - (s.obj === 'abs' ? 9 : 0), C.teal, 3.5);
  g.text(s.obj === 'bead' ? 'in − out goes to the bead' : s.obj === 'abs' ? 'all of it goes to the target' : 'in − out goes to the mirror', mp.x + mp.w / 2, mp.y + 12, { size: 11.5, color: C.teal, align: 'center', weight: 600 });

  // ---------- numbers ----------
  const np = g.panel(numR, 'In numbers'), F0 = P / C0, F = Math.hypot(f[0], f[1]) * F0, rate = (P * LAMBDA) / HC, acc = F / M_DROP;
  const formula = s.obj === 'abs' ? 'F = P / c' : s.obj === 'mir' ? (s.th === 0 ? 'F = 2P / c' : 'F = 2P cos θ / c') : `F = ${Math.hypot(f[0], f[1]).toFixed(3)} P / c`;
  const rows = [[formula, fmtF(F), C.teal], [g.narrow ? 'photons / s' : 'photons per second (1064 nm)', sci(rate), C.ink], [g.narrow ? 'a 1 µm droplet' : 'a droplet of 1 µm radius', '', C.muted], [g.narrow ? 'gets' : 'would accelerate with', `${sci(acc)} m/s²`, C.ink]];
  if (s.obj === 'bead') { rows[2] = ['toward the axis', fmtF(-Math.sign(s.off || 1) * f[1] * F0), C.ink]; rows[3] = ['along the beam', fmtF(f[0] * F0), C.ink]; }
  const lh = Math.min(26, np.h / rows.length);
  rows.forEach(([kq, v, col], i) => {
    g.text(kq, np.x + 2, np.y + 14 + i * lh, { size: g.narrow ? 10.5 : 12, color: i === 0 ? col : C.muted, weight: i === 0 ? 700 : 400 });
    g.text(v, np.x + np.w - 2, np.y + 14 + i * lh, { size: g.narrow ? 11 : 12.5, color: col, weight: 650, align: 'right' });
  });

  const tag = s.obj === 'abs' ? 'every photon hands over ħk' : s.obj === 'mir' ? (s.th === 0 ? 'every photon hands over 2ħk' : `every photon hands over 2ħk cos ${s.th}°`) : Math.abs(s.off) < 0.03 ? 'on the axis: only a push along the beam' : (s.n > 1) === (f[1] * s.off < 0) ? 'pulled toward the bright centre' : s.n === 1 ? 'no bending, no force' : 'pushed out of the beam';
  app.readout(`<span><span class="k">P</span><b>${fmtP(P)}</b></span><span><span class="k">P / c</span><b>${fmtF(F0)}</b></span><span><span class="k">Force</span><b>${fmtF(F)}</b></span><span><span class="k">Force in units of P/c</span><b>${Math.hypot(f[0], f[1]).toFixed(3)}</b></span><span class="tag">${tag}</span>`);
});
