// Runs in the <head> before the first paint, so that a page never flashes in the wrong theme or layout.
(function () {
  var d = document.documentElement, q = new URLSearchParams(location.search);
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  d.dataset.theme = q.get('theme') || get('optics-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  if (q.has('embed')) return;
  if ((q.get('wide') || get('optics-wide')) === '1') d.dataset.wide = 'on';
  // The explanation starts folded away, so that the animation has the room. A visitor's own choice is remembered.
  if ((q.get('side') || get('optics-side')) !== '1') d.dataset.side = 'off';
  var w = get('optics-side-w'); if (w) d.style.setProperty('--side-w', w + 'px');
})();
