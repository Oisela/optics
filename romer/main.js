import { init, TAU, fade, rng } from '../assets/kit.js';

const app = init({ slug: 'romer', aspect: 16 / 9, narrowAspect: 0.56 });

const s = app.controls([
  { group: 'Your model', color: 'teal', items: [
    { id: 'c', type: 'range', label: 'Speed of light that you assume', min: 150, max: 600, step: 1, value: 300, format: (v) => `${Math.round(v)} 000 km/s` },
  ] },
  { group: 'Time', color: 'orange', items: [
    { id: 'speed', type: 'range', label: 'Days per second', min: 5, max: 150, step: 5, value: 40, url: false },
  ] },
]);

// Circular, coplanar orbits are enough for this effect. Distances in AU, times in days.
const AU_KM = 1.495979e8, C_TRUE = 299792.458, TE = 365.256, TJ = 4332.59, RJ = 5.203, TIO = 1.769138;
const SYN = 1 / (1 / TE - 1 / TJ);               // 398.9 days from one opposition to the next
const earth = (d) => [Math.cos(TAU * d / TE), Math.sin(TAU * d / TE)];
const jup = (d) => [RJ * Math.cos(TAU * d / TJ), RJ * Math.sin(TAU * d / TJ)];
const dist = (d) => { const e = earth(d), j = jup(d); return Math.hypot(e[0] - j[0], e[1] - j[1]); };
const delayMin = (d, c) => ((dist(d) - (RJ - 1)) * AU_KM) / c / 60;

// "Observed" eclipses: every fifth emergence of Io, with the scatter of a 17th-century clock.
const rnd = rng(3), SPAN = 2 * SYN, obs = [];
for (let d = 0; d < SPAN; d += TIO * 5) obs.push([d, delayMin(d, C_TRUE) + (rnd() + rnd() + rnd() - 1.5) * 0.9]);

let day = 20;
app.onReset(() => { day = 20; });

app.draw((g, t, dt) => {
  const C = g.C;
  day = (day + dt * s.speed) % SPAN;
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [left, right] = g.split(full, [0.5, 0.5], 12, [0.5, 0.5]);

  // ---------- orbits ----------
  const p = g.panel(left, 'Seen from above the solar system (sizes not to scale)');
  const e = earth(day), j = jup(day);
  const GH = g.narrow ? 34 : 46;   // room for the delay bar under the orbits
  const u = Math.min(p.w, p.h - GH) / 2 / (RJ + 0.75), cx = p.x + p.w / 2, cy = p.y + (p.h - GH) / 2;
  const P = ([x, y]) => [cx + x * u, cy - y * u];
  g.circle(cx, cy, u, null, fade(C.blue, 0.5), 1.2); g.circle(cx, cy, RJ * u, null, fade(C.ruleStrong, 0.7), 1.2);
  g.glow(cx, cy, 22, C.dark ? '#ffd66b' : '#f0a81c', 0.9); g.circle(cx, cy, 6, C.dark ? '#ffe9a8' : '#f2b21f');
  const [ex, ey] = P(e), [jx, jy] = P(j);
  // Jupiter's shadow, pointing away from the Sun
  const jl = Math.hypot(j[0], j[1]), sx = j[0] / jl, sy = -j[1] / jl, sh = u * 0.75;
  g.poly([[jx - sy * 7, jy + sx * 7], [jx + sx * sh - sy * 5, jy + sy * sh + sx * 5], [jx + sx * sh + sy * 5, jy + sy * sh - sx * 5], [jx + sy * 7, jy - sx * 7]], 'transparent', 0, { fill: fade(C.ink, 0.22), close: true });
  // the light path
  const near = dist(day) < RJ - 0.2, lightCol = C.dark ? '#ffd66b' : '#c98a00';
  // The first 4.2 AU are the shortest possible way. What comes on top makes the eclipse late.
  const fr = Math.min(1, (RJ - 1) / dist(day)), mx = jx + (ex - jx) * fr, my = jy + (ey - jy) * fr, late = delayMin(day, C_TRUE);
  g.line(jx, jy, mx, my, fade(lightCol, 0.75), 1.6, [6, 4]);
  if (late > 0.15) g.line(mx, my, ex, ey, C.red, 4.5);
  // Io on its (enlarged) orbit; it emerges from the shadow once per turn
  const io = TAU * ((day / TIO) % 1), ir = u * 0.42, ia = Math.atan2(sy, sx) + io;
  g.circle(jx, jy, ir, null, fade(C.ruleStrong, 0.5), 1);
  const ix = jx + ir * Math.cos(ia), iy = jy + ir * Math.sin(ia);
  const inShadow = Math.cos(io) > 0.96;
  g.circle(ix, iy, 3.2, inShadow ? fade(C.muted, 0.5) : C.red);
  g.circle(jx, jy, 8, C.orange, C.bg, 1.5); g.circle(ex, ey, 5.5, C.blue, C.bg, 1.5);
  g.text('Earth', ex - 9, ey + 17, { size: 12, color: C.blue, weight: 650, halo: true, align: 'right' });
  g.text('Jupiter', jx + 12, jy + 18, { size: 12, color: C.orange, weight: 650, halo: true });
  g.text('Io', ix + 6, iy - 6, { size: 11, color: C.red, halo: true });
  g.text('Sun', cx + 10, cy + 16, { size: 11, color: C.muted });
  const lt = (dist(day) * AU_KM) / C_TRUE / 60;
  // labels on opposite sides of the light path, so they never sit on each other
  let nx = -(ey - jy), ny = ex - jx; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl; if (ny < 0) { nx = -nx; ny = -ny; }
  g.text(`light needs ${lt.toFixed(1)} min`, (mx + jx) / 2 + nx * 16, (my + jy) / 2 + ny * 16 + 4, { size: 11.5, color: lightCol, align: 'center', halo: true, weight: 600 });
  if (late > 1.5) g.text(`extra way: +${late.toFixed(1)} min`, (mx + ex) / 2 - nx * 14, (my + ey) / 2 - ny * 14 + 2, { size: 12, color: C.red, align: 'center', halo: true, weight: 700 });
  // delay bar: what is observed, and what the assumed speed of light predicts
  const model = delayMin(day, s.c * 1000), bx = p.x + 6, bw = p.w - 12, by = p.y + p.h - 12, BM = 36, BX = (m) => bx + Math.min(1, Math.max(0, m) / BM) * bw;
  g.text(g.narrow ? `Seen ${late.toFixed(1)} min late` : `This eclipse is seen ${late.toFixed(1)} min late`, bx, by - 9, { size: 12, weight: 650, color: C.red });
  g.rect(bx, by, bw, 8, { fill: fade(C.muted, 0.2), r: 3 }); if (late > 0.05) g.rect(bx, by, BX(late) - bx, 8, { fill: C.red, r: 3 });
  g.line(BX(model), by - 4, BX(model), by + 12, C.teal, 2.5);
  if (Math.abs(model - late) > 0.8) g.text(g.narrow ? `your light: ${model.toFixed(1)} min` : `your speed of light predicts ${model.toFixed(1)} min`, bx + bw, by - 9, { size: 11.5, weight: 650, color: C.teal, align: 'right' });

  // ---------- delays ----------
  const dp = g.panel(right, g.narrow ? 'Minutes late, over two years' : 'How many minutes late each eclipse is seen, over two years');
  const ax = g.axes(dp, { x: [0, SPAN], y: [-2, 36], xt: [0, 200, 400, 600], yt: [0, 10, 20, 30], xl: 'days', padL: 30 });
  g.curve(ax, (d) => delayMin(d, s.c * 1000), 0, SPAN, C.teal, 2.4, { n: 200 });
  for (const [d, m] of obs) { const passed = d <= day; g.circle(ax.X(d), ax.Y(m), 2.6, passed ? C.ink : fade(C.muted, 0.35)); }
  g.line(ax.X(day), ax.p.y, ax.X(day), ax.p.y + ax.p.h, fade(C.orange, 0.9), 1.3, [3, 3]);
  g.circle(ax.X(day), ax.Y(delayMin(day, C_TRUE)), 5, C.red, C.bg, 1.5);
  g.legend(ax.p.x + 8, ax.p.y + 10, [[C.ink, 'observed'], [C.teal, 'predicted by your speed of light']]);
  // misfit of the model
  let rms = 0; for (const [d, m] of obs) rms += (m - delayMin(d, s.c * 1000)) ** 2;
  rms = Math.sqrt(rms / obs.length);
  const maxD = (2 * AU_KM) / (s.c * 1000) / 60;

  app.readout(`<span><span class="k">Day</span><b>${Math.floor(day)}</b></span><span><span class="k">Earth–Jupiter</span><b>${dist(day).toFixed(2)} AU</b></span><span><span class="k">Seen late by</span><b>${delayMin(day, C_TRUE).toFixed(1)} min</b></span><span><span class="k">Model: largest delay</span><b>${maxD.toFixed(1)} min</b></span><span class="tag">${rms < 0.75 ? 'the model fits the observations' : `model misses by ${rms.toFixed(1)} min on average`}${near ? ' · Earth is close to Jupiter' : ''}</span>`);
});
