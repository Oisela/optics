import { init, TAU, fade, clamp } from '../assets/kit.js';

const app = init({ slug: 'slit-diffraction', aspect: 16 / 9, narrowAspect: 0.92 });

const s = app.controls([
  { group: 'Aperture', color: 'blue', items: [
    { id: 'n', type: 'choice', label: 'Number of slits', options: [[1, '1'], [2, '2'], [3, '3'], [5, '5']], value: 1 },
    { id: 'w', type: 'range', label: 'Slit width', min: 0.5, max: 12, step: 0.5, value: 4, unit: 'λ' },
    { id: 'd', type: 'range', label: 'Slit spacing (centre to centre)', min: 2, max: 16, step: 0.5, value: 8, unit: 'λ', when: (st) => st.n > 1 },
  ] },
  { group: 'Screen and view', color: 'orange', items: [
    { id: 'z', type: 'range', label: 'Screen distance z', min: 1, max: 60, step: 0.5, value: 30, unit: 'λ' },
    { id: 'view', type: 'choice', label: 'Show', options: [['wave', 'wave'], ['int', 'intensity']], value: 'wave' },
    { id: 'wl', type: 'check', label: 'Huygens wavelets', value: true },
    { id: 'ff', type: 'check', label: 'Fraunhofer prediction', value: true },
  ] },
]);

// Point sources across the open parts of the mask, all lengths in units of λ.
function sources() {
  const d = Math.max(s.d, s.w + 0.5), list = [];
  const total = s.n * s.w, sp = Math.max(0.4, total / 120);
  for (let j = 0; j < s.n; j++) {
    const c = (j - (s.n - 1) / 2) * d, m = Math.max(2, Math.ceil(s.w / sp)), dx = s.w / m;
    for (let i = 0; i < m; i++) list.push([c - s.w / 2 + (i + 0.5) * dx, dx]);
  }
  return { list, d };
}

// Huygens sum in two dimensions: cylindrical wavelets e^{ikr}/sqrt(r) with the obliquity factor.
function fieldAt(z, x, src) {
  let ur = 0, ui = 0;
  for (let q = 0; q < src.length; q++) {
    const dx = x - src[q][0], r = Math.sqrt(z * z + dx * dx);
    const amp = (src[q][1] / Math.sqrt(r)) * 0.5 * (1 + z / r), ph = TAU * r - Math.PI / 4;
    ur += amp * Math.cos(ph); ui += amp * Math.sin(ph);
  }
  return [ur, ui];
}

// The field is stored without its fast spherical phase: V = U · e^{−ikρ}, ρ = distance from the
// centre of the mask. V varies slowly, so it can be interpolated to every pixel without moiré.
let grid = null, off = null, offCtx = null, img = null, profile = null, fine = null;

function prepare(F, scale, maskPx, key) {
  if (grid && grid.key === key) return;
  const cell = Math.max(1.5, scale / 7);
  const nx = Math.ceil(F.w / cell) + 1, ny = Math.ceil(F.h / cell) + 1;
  grid = { key, cell, nx, ny, done: 0, Vr: new Float32Array(nx * ny), Vi: new Float32Array(nx * ny), src: sources(), scale, maskPx };
  const fw = Math.round(F.w), fh = Math.round(F.h);
  if (!fine || fine.fw !== fw || fine.fh !== fh || fine.scale !== scale) {
    fine = { fw, fh, scale, cr: new Float32Array(fw * fh), sr: new Float32Array(fw * fh) };
    for (let j = 0; j < fh; j++) {
      const x = (fh / 2 - (j + 0.5)) / scale;
      for (let i = 0; i < fw; i++) {
        const z = (i + 0.5 - maskPx) / scale, rho = z <= 0 ? z : Math.sqrt(z * z + x * x);
        fine.cr[j * fw + i] = Math.cos(TAU * rho); fine.sr[j * fw + i] = Math.sin(TAU * rho);
      }
    }
    off = document.createElement('canvas'); off.width = fw; off.height = fh; offCtx = off.getContext('2d'); img = offCtx.createImageData(fw, fh);
  }
  profile = null;
}

function computeSome(F, budget) {
  const t0 = performance.now(), { nx, ny, cell, Vr, Vi, src, scale, maskPx } = grid;
  while (grid.done < nx && performance.now() - t0 < budget) {
    const i = grid.done++, z = (i * cell - maskPx) / scale;
    for (let j = 0; j < ny; j++) {
      const x = (F.h / 2 - j * cell) / scale;
      if (z <= 0.02) { Vr[j * nx + i] = 1; Vi[j * nx + i] = 0; continue; }   // incident plane wave
      const u = fieldAt(z, x, src.list), rho = Math.sqrt(z * z + x * x), c = Math.cos(TAU * rho), sn = Math.sin(TAU * rho);
      Vr[j * nx + i] = u[0] * c + u[1] * sn; Vi[j * nx + i] = u[1] * c - u[0] * sn;
    }
  }
}

function hexRGB(hex) { const n = parseInt(hex.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

app.pointer((ev) => {
  if ((ev.type === 'down' || ev.type === 'move') && grid && app.fieldRect) {
    const F = app.fieldRect;
    if (ev.x > F.x + grid.maskPx && ev.x < F.x + F.w && ev.y > F.y && ev.y < F.y + F.h) app.set({ z: Math.round(((ev.x - F.x - grid.maskPx) / grid.scale) * 2) / 2 });
  }
});

app.draw((g, t) => {
  const C = g.C;
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [F, P] = g.cols(full, g.narrow ? [0.66, 0.34] : [0.74, 0.26], g.narrow ? 6 : 12);
  app.fieldRect = F;
  const scale = clamp(F.w / 62, 5.2, 13);             // pixels per wavelength
  const maskPx = Math.round(F.w * 0.07);
  const zMax = (F.w - maskPx) / scale;
  const zs = Math.min(s.z, zMax - 0.5);
  prepare(F, scale, maskPx, `${F.w}|${F.h}|${s.n}|${s.w}|${s.d}`);
  computeSome(F, 9);
  if (grid.done < grid.nx) app.redraw();

  // ---- field image ----
  const { nx, Vr, Vi, cell } = grid, data = img.data, { fw, fh, cr, sr } = fine;
  const bg = hexRGB(C.panel), pos = hexRGB(C.blue), neg = hexRGB(C.red), hot = hexRGB(C.dark ? '#ffe9b0' : '#b9500f');
  const ph = TAU * 0.55 * t, ct = Math.cos(ph), st = Math.sin(ph), wave = s.view === 'wave';
  const doneX = (grid.done - 1) * cell;
  for (let j = 0; j < fh; j++) {
    const gy = (j + 0.5) / cell, j0 = Math.floor(gy), fy = gy - j0, r0 = j0 * nx, r1 = r0 + nx;
    for (let i = 0; i < fw; i++) {
      const o = (j * fw + i) * 4;
      if (i > doneX) { data[o] = bg[0]; data[o + 1] = bg[1]; data[o + 2] = bg[2]; data[o + 3] = 255; continue; }
      const gx = (i + 0.5) / cell, i0 = Math.floor(gx), fx = gx - i0;
      const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
      const vr = Vr[r0 + i0] * w00 + Vr[r0 + i0 + 1] * w10 + Vr[r1 + i0] * w01 + Vr[r1 + i0 + 1] * w11;
      const vi = Vi[r0 + i0] * w00 + Vi[r0 + i0 + 1] * w10 + Vi[r1 + i0] * w01 + Vi[r1 + i0 + 1] * w11;
      let a, col;
      if (wave) {
        const q = j * fw + i, ur = vr * cr[q] - vi * sr[q], ui = vr * sr[q] + vi * cr[q];
        const v = ur * ct + ui * st; a = Math.min(1, Math.pow(Math.abs(v) * 0.85, 0.75)); col = v >= 0 ? pos : neg;
      } else { a = Math.min(1, Math.pow((vr * vr + vi * vi) * 0.55, 0.6)); col = hot; }
      data[o] = bg[0] + (col[0] - bg[0]) * a; data[o + 1] = bg[1] + (col[1] - bg[1]) * a; data[o + 2] = bg[2] + (col[2] - bg[2]) * a; data[o + 3] = 255;
    }
  }
  offCtx.putImageData(img, 0, 0);
  g.ctx.save();
  g.ctx.beginPath(); g.ctx.roundRect(F.x, F.y, F.w, F.h, 10); g.ctx.clip();
  g.ctx.imageSmoothingQuality = 'high';
  g.ctx.drawImage(off, F.x, F.y, F.w, F.h);

  const mx = F.x + maskPx, cy = F.y + F.h / 2, Y = (x) => cy - x * scale, d = grid.src.d;
  // Huygens wavelets from a few points of each slit
  if (s.wl) {
    const perSlit = clamp(Math.round(s.w), 1, s.n > 2 ? 3 : 5);
    for (let j = 0; j < s.n; j++) {
      const c = (j - (s.n - 1) / 2) * d;
      for (let i = 0; i < perSlit; i++) {
        const x = c - s.w / 2 + ((i + 0.5) * s.w) / perSlit;
        g.circle(mx, Y(x), 2.6, C.ink);
        for (let m = 0; m < 7; m++) {
          const r = (((0.55 * t) % 1) + m) * scale;
          g.ctx.beginPath(); g.ctx.arc(mx, Y(x), r, -Math.PI / 2, Math.PI / 2);
          g.ctx.strokeStyle = fade(C.ink, 0.3 * (1 - (r / scale) / 7.5)); g.ctx.lineWidth = 1; g.ctx.stroke();
        }
      }
    }
  }
  // the mask
  let y0 = F.y;
  for (let j = s.n - 1; j >= 0; j--) {
    const c = (j - (s.n - 1) / 2) * d, top = Y(c + s.w / 2), bot = Y(c - s.w / 2);
    g.rect(mx - 3, y0, 6, Math.max(0, top - y0), { fill: C.ink });
    y0 = bot;
  }
  g.rect(mx - 3, y0, 6, Math.max(0, F.y + F.h - y0), { fill: C.ink });
  // the screen
  const sx = mx + zs * scale;
  g.line(sx, F.y, sx, F.y + F.h, C.orange, 2.5);
  g.rect(sx - 5, cy - 16, 10, 32, { fill: C.orange, r: 4 });
  g.ctx.restore();
  if (!g.narrow) g.text('plane wave', F.x + maskPx + 10, F.y + 16, { size: 11, color: C.muted, halo: C.panel });
  g.text('screen: drag me', sx + 9, F.y + 16, { size: 11.5, color: C.orange, weight: 600, halo: C.panel, align: sx > F.x + F.w - 110 ? 'right' : 'left' });
  g.arrow(F.x + F.w - 62, F.y + F.h - 12, F.x + F.w - 12, F.y + F.h - 12, C.muted, 1.4, 6);
  g.text('z', F.x + F.w - 70, F.y + F.h - 8, { size: 12, italic: true, color: C.muted, align: 'right', halo: C.panel });
  // scale bar
  g.line(F.x + 10, F.y + F.h - 12, F.x + 10 + 5 * scale, F.y + F.h - 12, C.ink, 2);
  g.text('5 λ', F.x + 14 + 5 * scale, F.y + F.h - 8, { size: 11, color: C.ink, halo: C.panel });

  // ---- intensity on the screen (shares the vertical axis with the picture) ----
  const key = `${grid.key}|${zs}`;
  if (!profile || profile.key !== key) {
    const N = Math.max(60, Math.round(F.h / 1.5)), I = new Float32Array(N), IF = new Float32Array(N);
    let max = 0;
    for (let i = 0; i < N; i++) {
      const x = (F.h / 2 - ((i + 0.5) / N) * F.h) / scale;
      const u = fieldAt(zs, x, grid.src.list); I[i] = u[0] * u[0] + u[1] * u[1]; max = Math.max(max, I[i]);
      const r = Math.hypot(x, zs), sn = x / r, b = Math.PI * s.w * sn, gm = Math.PI * d * sn;
      const sinc = Math.abs(b) < 1e-6 ? 1 : Math.sin(b) / b;
      const arr = s.n === 1 ? 1 : (Math.abs(Math.sin(gm)) < 1e-6 ? s.n : Math.sin(s.n * gm) / Math.sin(gm));
      IF[i] = ((s.w * s.w) / r) * sinc * sinc * arr * arr * (0.5 * (1 + zs / r)) ** 2;
    }
    profile = { key, I, IF, N, max };
  }
  const pp = g.panel(P, g.narrow ? 'On the screen' : 'Intensity on the screen');
  const px0 = pp.x + 4, pw = pp.w - 10, top = F.y, lim = profile.max * 1.12;
  g.line(px0, P.y + 28, px0, top + F.h, C.rule, 1.2);
  const toPts = (arr) => { const pts = []; for (let i = 0; i < profile.N; i++) pts.push([px0 + Math.min(1.05, arr[i] / lim) * pw, top + ((i + 0.5) / profile.N) * F.h]); return pts; };
  g.clip({ x: P.x, y: P.y + 26, w: P.w, h: P.h - 30 }, () => {
    const pts = toPts(profile.I);
    g.poly([[px0, pts[0][1]], ...pts, [px0, pts[pts.length - 1][1]]], C.orange, 0, { fill: fade(C.orange, 0.22), close: true });
    g.poly(pts, C.orange, 2.2);
    if (s.ff) g.poly(toPts(profile.IF), C.ink, 1.4, { dash: [4, 3] });
  });
  if (s.ff) { g.line(pp.x + 6, P.y + P.h - 12, pp.x + 24, P.y + P.h - 12, C.ink, 1.4, [4, 3]); g.text('Fraunhofer', pp.x + 29, P.y + P.h - 8, { size: 11, color: C.muted, halo: true }); }

  const D = (s.n - 1) * d + s.w, NF = (D / 2) ** 2 / zs;
  const regime = NF > 1 ? 'near field (Fresnel)' : NF > 0.2 ? 'in between' : 'far field (Fraunhofer)';
  app.readout(`<span><span class="k">Fresnel number a²/(λz)</span><b>${NF < 10 ? NF.toFixed(2) : NF.toFixed(0)}</b></span><span class="tag">${regime}</span><span><span class="k">Aperture</span><b>${D.toFixed(1)} λ</b></span>${s.n === 1 ? `<span><span class="k">First minimum at sin θ = λ/w =</span><b>${s.w >= 1 ? (1 / s.w).toFixed(2) : 'none'}</b></span>` : `<span><span class="k">Fringe angle λ/d =</span><b>${(1 / d).toFixed(3)}</b></span>`}`);
});
