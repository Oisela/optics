// Small helpers for animations that paint a field pixel by pixel.

export function hexRGB(hex) { const n = parseInt(hex.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

// An offscreen image that is stretched into a rectangle of the stage.
export function raster() {
  let off, ctx, img;
  return {
    size(w, h) {
      if (!off || off.width !== w || off.height !== h) { off = document.createElement('canvas'); off.width = w; off.height = h; ctx = off.getContext('2d'); img = ctx.createImageData(w, h); }
      return img.data;
    },
    draw(g, r, radius = 8) {
      ctx.putImageData(img, 0, 0);
      g.ctx.save(); g.ctx.beginPath(); g.ctx.roundRect(r.x, r.y, r.w, r.h, radius); g.ctx.clip();
      g.ctx.imageSmoothingQuality = 'high'; g.ctx.drawImage(off, r.x, r.y, r.w, r.h); g.ctx.restore();
    },
  };
}

// Cyclic colour for a phase angle, evenly bright so that no phase value stands out.
export function phaseRGB(phi) {
  const a = phi, r = 0.5 + 0.5 * Math.cos(a), g = 0.5 + 0.5 * Math.cos(a - 2.0944), b = 0.5 + 0.5 * Math.cos(a + 2.0944);
  return [40 + 200 * r, 40 + 200 * g, 40 + 200 * b];
}
