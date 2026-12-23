// ════ Home-screen app: swipe in from the left edge to go back ════
// Installed to the home screen the site opens with no browser around it, so there's no back button and, on iPhone, no reliable
// back swipe. This adds one, only there (in a browser its own swipe already does this). It starts only within 24px of the left
// edge, so tables and chip rows that scroll sideways are never caught, and goes back only past 80px of a mostly sideways swipe.
(function() {
  var standalone = window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  if (!standalone) return;
  var EDGE = 24, GO = 80, sx = 0, sy = 0, on = false, el = null;
  function arrow() {
    if (!el) { el = document.createElement('div'); el.id = 'edgeBack'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>'; document.body.appendChild(el); }
    return el;
  }
  function canGoBack() { var st = history.state; return !!(st && st.depth > 0); }
  document.addEventListener('touchstart', function(e) {
    var t = e.touches[0]; on = e.touches.length === 1 && t.clientX <= EDGE && canGoBack() && !document.querySelector('dialog[open]') && !(e.target.closest && e.target.closest('#tabbar'));   // a drag along the bar isn't a back swipe
    if (on) { sx = t.clientX; sy = t.clientY; }
  }, { passive: true });
  document.addEventListener('touchmove', function(e) {
    if (!on) return;
    var t = e.touches[0], dx = t.clientX - sx, dy = Math.abs(t.clientY - sy);
    if (dy > 40 && dy > dx) { on = false; arrow().style.opacity = 0; return; }   // scrolling up or down, not swiping back
    var a = arrow(), d = Math.max(0, Math.min(dx, GO * 1.4));
    a.style.transform = 'translateX(' + (d * 0.6 - 48) + 'px)'; a.style.opacity = Math.min(1, d / GO);   // follows the finger
    a.classList.toggle('go', dx >= GO);
  }, { passive: true });
  document.addEventListener('touchend', function(e) {
    if (!on) return; on = false;
    var t = e.changedTouches[0], dx = t.clientX - sx, a = arrow();
    a.style.opacity = 0; a.style.transform = 'translateX(-48px)'; a.classList.remove('go');
    if (dx >= GO && Math.abs(t.clientY - sy) < dx) history.back();
  }, { passive: true });
})();
