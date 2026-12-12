import { init, TAU, fade } from '../assets/kit.js';

const app = init({ slug: 'wave-superposition', aspect: 16 / 9, narrowAspect: 0.7 });

const s = app.controls([
  { group: 'Wave 2', color: 'red', items: [
    { id: 'amp2', type: 'range', label: 'Amplitude A₂ / A₁', min: 0, max: 1, step: 0.05, value: 1 },
    { id: 'phase', type: 'range', label: 'Phase shift φ of wave 2', min: 0, max: 360, step: 5, value: 0, unit: '°' },
    { id: 'ratio', type: 'range', label: 'Wavelength λ₂ / λ₁', min: 0.8, max: 1.25, step: 0.01, value: 1.1 },
  ] },
  { group: 'Medium', items: [
    { id: 'vg', type: 'range', label: 'Speed of the envelope ÷ speed of the crests (v_g / v_ph)', min: -1, max: 2, step: 0.05, value: 1 },
    { id: 'env', type: 'check', label: 'Show envelope and markers', value: true },
  ] },
]);

const VP = 0.55;          // phase velocity of wave 1, in wavelengths per second
const K1 = TAU;           // λ₁ = 1

app.draw((g, t) => {
  const C = g.C;
  const L = g.narrow ? 8 : 14;          // visible length in units of λ₁
  const x0 = g.narrow ? 1.5 : 2;        // probe position for the phasors
  const k2 = K1 / s.ratio, w1 = VP * K1, w2 = w1 + s.vg * VP * (k2 - K1);
  const dk = k2 - K1, dw = w2 - w1, phi = (s.phase * Math.PI) / 180, A2 = s.amp2;
  const kb = (K1 + k2) / 2, wb = (w1 + w2) / 2;

  const E1 = (x) => Math.cos(K1 * x - w1 * t);
  const E2 = (x) => A2 * Math.cos(k2 * x - w2 * t + phi);
  const env = (x) => Math.sqrt(Math.max(0, 1 + A2 * A2 + 2 * A2 * Math.cos(dk * x - dw * t + phi)));

  const area = g.inset({ x: 0, y: 0, w: g.W, h: g.H }, g.narrow ? 8 : 14);
  const [left, right] = g.split(area, [0.72, 0.28], 12, [0.64, 0.36]);
  const rows = g.rows(left, [1, 1, 1.7], 8);
  const names = ['Wave 1', 'Wave 2', 'Sum'];
  const cols = [C.blue, C.red, C.ink];
  const fns = [E1, E2, (x) => E1(x) + E2(x)];
  const X = (x) => left.x + (x / L) * left.w;

  rows.forEach((r, i) => {
    g.rect(r.x, r.y, r.w, r.h, { fill: fade(C.panel, C.dark ? 0.55 : 0.6), r: 10 });
    const mid = r.y + r.h / 2, amp = i < 2 ? r.h * 0.36 : r.h * 0.21;
    g.line(r.x, mid, r.x + r.w, mid, fade(C.ruleStrong, 0.5), 1);
    g.clip(r, () => {
      if (i === 2 && s.env && A2 > 0) {
        const up = [], dn = [];
        for (let px = 0; px <= r.w; px += 3) { const e = env((px / r.w) * L); up.push([r.x + px, mid - e * amp]); dn.push([r.x + px, mid + e * amp]); }
        g.poly(up, C.muted, 1.3, { dash: [5, 4] }); g.poly(dn, C.muted, 1.3, { dash: [5, 4] });
      }
      const pts = [];
      for (let px = 0; px <= r.w; px += 1.5) pts.push([r.x + px, mid - fns[i]((px / r.w) * L) * amp]);
      g.poly(pts, cols[i], i === 2 ? 2.4 : 2);
      // probe line and the value there
      g.line(X(x0), r.y, X(x0), r.y + r.h, fade(C.muted, 0.6), 1, [3, 3]);
      g.circle(X(x0), mid - fns[i](x0) * amp, 4.5, cols[i], C.bg, 1.5);

      if (i === 2 && s.env) {
        // crest marker: follow the carrier, then snap to the nearest real maximum
        const lb = TAU / kb, period = Math.floor(L / lb) * lb;
        let xp = (((wb * t - phi / 2) / kb) % period + period) % period;
        let best = xp, bv = -9;
        for (let j = -12; j <= 12; j++) { const xx = xp + (j / 24) * lb; const v = fns[2](xx); if (v > bv) { bv = v; best = xx; } }
        xp = best;
        if (bv > 0.25) {
          g.circle(X(xp), mid - bv * amp, 6, C.green, C.bg, 2);
          g.text('crest', X(xp), mid - bv * amp - 11, { size: 11, color: C.green, align: 'center', weight: 600, halo: true });
        }
        // envelope maxima
        if (Math.abs(dk) > 0.02 * K1 && A2 > 0.05) {
          const P = TAU / Math.abs(dk);
          const base = (((dw * t - phi) / dk) % P + P) % P;
          for (let xg = base - P; xg < L + P; xg += P) {
            const yy = mid - (1 + A2) * amp - 6;
            g.line(X(xg), yy + 4, X(xg), mid + (1 + A2) * amp, fade(C.orange, 0.45), 1.2, [2, 4]);
            g.poly([[X(xg) - 7, yy - 9], [X(xg) + 7, yy - 9], [X(xg), yy + 2]], C.orange, 0, { fill: C.orange, close: true });
          }
        }
      }
    });
    g.text(names[i], r.x + 12, r.y + 19, { size: 12, weight: 600, color: i === 2 ? C.muted : cols[i], halo: true });
  });
  g.text('x₀', X(x0) + 5, rows[0].y + 14, { size: 11, color: C.muted, italic: true });
  g.arrow(left.x + left.w - 70, rows[0].y + 14, left.x + left.w - 14, rows[0].y + 14, C.muted, 1.5, 7);
  g.text('x', left.x + left.w - 78, rows[0].y + 18, { size: 12, color: C.muted, italic: true, align: 'right' });

  // ---- phasors at x₀ ----
  const [rTop, rBot] = g.rows(right, g.narrow ? [1, 0.0001] : [0.56, 0.44], g.narrow ? 0 : 8);
  const p = g.panel(rTop, 'Pointers at x₀');
  const R = Math.min((p.w - 34) / 4.5, p.h / 4.9);
  const cx = p.x + p.w / 2 + 14, cy = p.y + p.h * 0.47;
  g.circle(cx, cy, R, null, fade(C.ruleStrong, 0.5), 1);
  g.circle(cx, cy, 2 * R, null, fade(C.ruleStrong, 0.3), 1);
  g.line(cx - 2.2 * R, cy, cx + 2.2 * R, cy, fade(C.ruleStrong, 0.5), 1);
  g.line(cx, cy - 2.2 * R, cx, cy + 2.2 * R, fade(C.ruleStrong, 0.5), 1);
  // The real part is drawn upward, so pointer height = wave height.
  const th1 = K1 * x0 - w1 * t, th2 = k2 * x0 - w2 * t + phi;
  const a = [cx + R * Math.sin(th1), cy - R * Math.cos(th1)];
  const b = [a[0] + A2 * R * Math.sin(th2), a[1] - A2 * R * Math.cos(th2)];
  g.arrow(cx, cy, a[0], a[1], C.blue, 2.5, 9);
  g.arrow(a[0], a[1], b[0], b[1], C.red, 2.5, 9);
  g.arrow(cx, cy, b[0], b[1], C.ink, 3, 10);
  const fx = p.x + 8;
  g.line(fx, cy - 2.2 * R, fx, cy + 2.2 * R, C.rule, 1.5);
  g.line(b[0], b[1], fx, b[1], fade(C.ink, 0.5), 1, [3, 3]);
  g.circle(fx, b[1], 4.5, C.ink, C.bg, 1.5);
  g.text('height of the white pointer = the sum at x₀', p.x + p.w / 2, p.y + p.h - 2, { size: 11, color: C.muted, align: 'center' });

  // ---- dispersion relation ω(k): slopes are the two velocities ----
  if (!g.narrow) {
    const q = g.panel(rBot, 'Each wave as a dot: ω against k (dispersion)');
    const ax = g.axes(q, { x: [0, 1.45], y: [0, 1.75], xl: 'k = 2π / wavelength', yl: '', padL: 14, padB: 16, grid: false });
    const om = (k) => 1 + s.vg * (k - 1);            // in units of ω₁, k in units of k₁
    const kk2 = 1 / s.ratio, o2 = om(kk2);
    g.text('ω = 2π / period', ax.p.x + 5, ax.p.y + 10, { size: 12, color: C.muted });
    g.curve(ax, (k) => k, 0, 1.45, fade(C.muted, 0.6), 1, { dash: [3, 4] });            // vacuum line
    g.curve(ax, om, 0.55, 1.45, C.ink, 1.6);
    const km = (1 + kk2) / 2, omid = (1 + o2) / 2;
    g.line(ax.X(0), ax.Y(0), ax.X(km), ax.Y(omid), C.green, 2);                         // slope = phase velocity
    if (Math.abs(kk2 - 1) > 0.004) {
      const e = 0.3, sl = (o2 - 1) / (kk2 - 1);
      g.clip(ax.p, () => g.line(ax.X(km - e), ax.Y(omid - sl * e), ax.X(km + e), ax.Y(omid + sl * e), C.orange, 2.6));
    }
    g.circle(ax.X(1), ax.Y(1), 4.5, C.blue, C.bg, 1.5);
    g.circle(ax.X(kk2), ax.Y(o2), 4.5, C.red, C.bg, 1.5);
    g.text('green: speed of the crests', ax.p.x + 5, ax.p.y + 28, { size: 11, color: C.green, weight: 600 });
    g.text('orange: speed of the envelope', ax.p.x + 5, ax.p.y + 43, { size: 11, color: C.orange, weight: 600 });
  }

  const same = Math.abs(dk) < 0.004 * K1;
  const I = 1 + A2 * A2 + 2 * A2 * Math.cos(phi);
  app.readout(same
    ? `<span><span class="k">Same wavelength.</span>Amplitude of the sum <b>${Math.sqrt(Math.max(0, I)).toFixed(2)} A₁</b></span><span><span class="k">Intensity</span><b>${I.toFixed(2)} I₁</b></span><span class="tag">${I > 3.6 ? 'constructive' : I < 0.15 ? 'destructive' : 'partial'}</span>`
    : `<span><span class="k">Phase velocity</span><b>${(wb / kb / VP).toFixed(2)} v</b></span><span><span class="k">Group velocity</span><b>${(dw / dk / VP).toFixed(2)} v</b></span><span><span class="k">Beat length 2π/Δk</span><b>${(TAU / Math.abs(dk)).toFixed(1)} λ₁</b></span>`);
});
