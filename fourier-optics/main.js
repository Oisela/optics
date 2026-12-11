import { init, fade } from '../assets/kit.js';

const app = init({ slug: 'fourier-optics', aspect: 16 / 9, narrowAspect: 0.85, static: true });

const s = app.controls([
  { group: 'Object', color: 'blue', items: [
    { id: 'obj', type: 'choice', label: 'Pattern', options: [['target', 'three gratings'], ['grid', 'mesh'], ['letter', 'letter'], ['dots', 'point pairs']], value: 'target' },
  ] },
  { group: 'Aperture in the Fourier plane', color: 'violet', items: [
    { id: 'filt', type: 'choice', label: 'Shape', options: [['low', 'hole'], ['high', 'central stop'], ['sv', 'slit ⟷'], ['sh', 'slit ↕']], value: 'low' },
    { id: 'r', type: 'range', label: 'Radius or half width', min: 1, max: 64, step: 1, value: 40, format: (v) => `${v} of 64` },
  ] },
]);

const N = 128;
// In-place radix-2 FFT of one row or column given by start and stride.
function fft1(re, im, start, stride, inverse) {
  for (let i = 1, j = 0; i < N; i++) {
    let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { const a = start + i * stride, b = start + j * stride; let tmp = re[a]; re[a] = re[b]; re[b] = tmp; tmp = im[a]; im[a] = im[b]; im[b] = tmp; }
  }
  for (let len = 2; len <= N; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < N; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = start + (i + k) * stride, b = start + (i + k + len / 2) * stride;
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
function fft2(re, im, inverse) {
  for (let y = 0; y < N; y++) fft1(re, im, y * N, 1, inverse);
  for (let x = 0; x < N; x++) fft1(re, im, x, N, inverse);
  if (inverse) for (let i = 0; i < N * N; i++) { re[i] /= N * N; im[i] /= N * N; }
}

const mk = () => { const c = document.createElement('canvas'); c.width = N; c.height = N; return c; };
const cObj = mk(), cF = mk(), cImg = mk();
function drawObject(kind) {
  const x = cObj.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.fillStyle = '#fff';
  if (kind === 'target') {
    [[16, 14], [8, 50], [4, 86]].forEach(([per, y0]) => { for (let i = 16; i < N - 16; i += per) x.fillRect(i, y0, per / 2, 28); });
  } else if (kind === 'grid') {
    for (let i = 20; i < N - 16; i += 8) { x.fillRect(i, 20, 2, N - 38); x.fillRect(20, i, N - 38, 2); }
  } else if (kind === 'letter') {
    x.font = '800 92px Georgia, "Times New Roman", serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('R', N / 2 + 2, N / 2 + 6);
  } else {
    [[12, 24], [8, 50], [5, 76], [3, 100]].forEach(([sep, y]) => { for (const cx of [36, 92]) { x.beginPath(); x.arc(cx - sep / 2, y, 1.3, 0, 7); x.arc(cx + sep / 2, y, 1.3, 0, 7); x.fill(); } });
  }
  const d = x.getImageData(0, 0, N, N).data, re = new Float64Array(N * N);
  for (let i = 0; i < N * N; i++) re[i] = d[i * 4] / 255;
  return re;
}
const pass = (kx, ky) => (s.filt === 'low' ? kx * kx + ky * ky <= s.r * s.r : s.filt === 'high' ? kx * kx + ky * ky > s.r * s.r : s.filt === 'sv' ? Math.abs(ky) <= s.r : Math.abs(kx) <= s.r);

let key = '';
function compute() {
  const re = drawObject(s.obj), im = new Float64Array(N * N);
  fft2(re, im, false);
  // Fourier plane picture (log scale, zero frequency in the centre) and the mask
  const fx = cF.getContext('2d'), fi = fx.createImageData(N, N);
  let mx = 0; for (let i = 0; i < N * N; i++) mx = Math.max(mx, Math.hypot(re[i], im[i]));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const kx = x < N / 2 ? x : x - N, ky = y < N / 2 ? y : y - N, i = y * N + x, ok = pass(kx, ky);
    const v = Math.log(1 + (300 * Math.hypot(re[i], im[i])) / mx) / Math.log(301);
    const px = ((x + N / 2) % N), py = ((y + N / 2) % N), o = (py * N + px) * 4;
    fi.data[o] = ok ? 255 * v : 70 + 60 * v; fi.data[o + 1] = ok ? 235 * v : 30 * v; fi.data[o + 2] = ok ? 160 * v : 90 + 40 * v; fi.data[o + 3] = 255;
    if (!ok) { re[i] = 0; im[i] = 0; }
  }
  fx.putImageData(fi, 0, 0);
  fft2(re, im, true);
  // the second lens transforms forward again, which flips the picture
  const ix = cImg.getContext('2d'), ii = ix.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, v = Math.min(1, re[i] * re[i] + im[i] * im[i]), o = ((N - 1 - y) * N + (N - 1 - x)) * 4;
    const b = 255 * Math.pow(v, 0.8); ii.data[o] = b; ii.data[o + 1] = b; ii.data[o + 2] = b; ii.data[o + 3] = 255;
  }
  ix.putImageData(ii, 0, 0);
}

app.draw((g) => {
  const C = g.C, k = `${s.obj}|${s.filt}|${s.r}`;
  if (k !== key) { key = k; compute(); }
  const full = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 6 : 14);
  const [top, bottom] = g.rows(full, g.narrow ? [0.5, 0.5] : [0.4, 0.6], 10);

  // ---------- 4f bench ----------
  const p = g.panel(top, '4f system, seen from the side');
  const cy = p.y + p.h / 2 + 2, x0 = p.x + 26, x4 = p.x + p.w - 26, f = (x4 - x0) / 4, h = p.h / 2 - 12;
  const xL1 = x0 + f, xF = x0 + 2 * f, xL2 = x0 + 3 * f;
  g.line(p.x, cy, p.x + p.w, cy, C.rule, 1);
  // bundles of parallel rays: one per diffraction direction; each meets in one point of the Fourier plane
  const hole = s.filt === 'sh' ? 1 : s.r / 64, dirs = [-0.8, -0.4, 0, 0.4, 0.8], cols = [C.red, C.orange, C.green, C.orange, C.red];
  dirs.forEach((u, i) => {
    const yF = cy - u * h * 0.92, okDir = s.filt === 'high' ? Math.abs(u) > hole : Math.abs(u) <= hole + 1e-9;
    for (const o of [-0.26, 0, 0.26]) {
      const yo = cy - o * h, yl = yo - u * h * 0.92;           // height at lens 1: object height plus angle times f
      g.poly([[x0, yo], [xL1, yl], [xF, yF]], fade(cols[i], 0.75), 1.2);
      if (okDir) g.poly([[xF, yF], [xL2, yF - (yl - yF)], [x4, cy + o * h]], fade(cols[i], 0.75), 1.2);
    }
    if (!okDir) g.circle(xF, yF, 3, C.ink);
  });
  for (const [x, name] of g.narrow ? [[xL1, 'L1'], [xL2, 'L2']] : [[xL1, 'lens 1'], [xL2, 'lens 2']]) { g.arrow(x, cy, x, cy - h, C.ink, 2, 8); g.arrow(x, cy, x, cy + h, C.ink, 2, 8); g.text(name, x + 6, p.y + p.h - 2, { size: 11, color: C.muted }); }
  // the aperture
  const gap = h * 0.92 * Math.min(1, hole) + 4;
  if (s.filt === 'high') g.line(xF, cy - gap + 4, xF, cy + gap - 4, C.violet, 5);
  else if (hole < 1) { g.line(xF, cy - h, xF, cy - gap, C.violet, 5); g.line(xF, cy + gap, xF, cy + h, C.violet, 5); }
  g.text('Fourier plane', xF, p.y + p.h - 2, { size: 11, color: C.violet, align: 'center', weight: 600 });
  g.line(x0, cy - h * 0.5, x0, cy + h * 0.5, C.blue, 4); g.line(x4, cy - h * 0.5, x4, cy + h * 0.5, C.ink, 4);
  g.text('object', x0 - 20, p.y + p.h - 2, { size: 11, color: C.blue }); g.text('image', x4 + 20, p.y + p.h - 2, { size: 11, color: C.muted, align: 'right' });
  if (!g.narrow) for (let i = 0; i < 4; i++) g.text('f', x0 + f * (i + 0.5), cy - 5, { size: 11, color: C.muted, align: 'center', italic: true });

  // ---------- the three planes ----------
  const cols3 = g.cols(bottom, [1, 1, 1], g.narrow ? 6 : 12);
  const pics = [[cObj, 'Object', true], [cF, 'Fourier plane (log scale)', false], [cImg, 'Image', true]];
  pics.forEach(([cv, title, smooth], i) => {
    const q = g.panel(cols3[i], g.narrow ? title.replace(' (log scale)', '') : title);
    const size = Math.min(q.w, q.h), x = q.x + (q.w - size) / 2, y = q.y + (q.h - size) / 2;
    g.ctx.imageSmoothingEnabled = smooth; g.ctx.drawImage(cv, x, y, size, size); g.ctx.imageSmoothingEnabled = true;
    g.rect(x, y, size, size, { stroke: C.ruleStrong, width: 1 });
    if (i === 1) {
      const u = size / N; g.ctx.save(); g.ctx.beginPath(); g.ctx.rect(x, y, size, size); g.ctx.clip();
      g.ctx.strokeStyle = fade('#ffffff', 0.85); g.ctx.lineWidth = 1.2; g.ctx.setLineDash([4, 3]); g.ctx.beginPath();
      if (s.filt === 'low' || s.filt === 'high') g.ctx.arc(x + size / 2, y + size / 2, (s.r + 0.5) * u, 0, 7);
      else if (s.filt === 'sv') g.ctx.rect(x - 2, y + size / 2 - (s.r + 0.5) * u, size + 4, (2 * s.r + 1) * u);
      else g.ctx.rect(x + size / 2 - (s.r + 0.5) * u, y - 2, (2 * s.r + 1) * u, size + 4);
      g.ctx.stroke(); g.ctx.restore();
    }
  });

  const per = N / s.r;
  app.readout(`<span><span class="k">Passes</span><b>${s.filt === 'low' ? 'low frequencies' : s.filt === 'high' ? 'high frequencies' : 'one direction'}</b></span><span><span class="k">Cut-off</span><b>${s.r} of 64</b></span><span><span class="k">Finest period that passes</span><b>${s.filt === 'high' ? '–' : `${per.toFixed(1)} px`}</b></span><span class="tag">${s.obj === 'target' && s.filt === 'low' ? `gratings resolved: ${[8, 16, 32].filter((fq) => fq <= s.r).length} of 3` : 'the image is upside down'}</span>`);
});
