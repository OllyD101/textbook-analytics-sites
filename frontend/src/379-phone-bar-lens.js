// ── Phone bar: a red glass lens slides to the section you're on (stretching as it travels, then settling), follows
// your finger if you drag along the bar, and lets go on the nearest tab. Every movement answers a touch; none with
// reduced motion. The bar shrinking while you scroll is in 103-search-and-phone-menu.js.
(function() {
  var bar = document.getElementById('tabbar'); if (!bar) return;
  var lens = bar.querySelector('.tb-lens'); if (!lens) return;
  var btns = [].slice.call(bar.querySelectorAll('button'));
  var still = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var pos = null;   // where the lens sits, in tabs (0 to 4); null while it's hidden

  function place(p, s) { lens.style.transform = 'translateX(' + (p * 100) + '%) scale(' + (s || 1) + ')'; }
  function slideTo(to) {
    var from = pos; pos = to;
    if (from === null || from === to || still.matches || !lens.animate) { place(to); return; }
    var d = Math.abs(to - from);
    lens.getAnimations().forEach(function(a) { a.cancel(); });
    lens.style.transition = 'opacity .2s';
    lens.animate([
      { transform: 'translateX(' + from * 100 + '%) scale(1)' },
      { transform: 'translateX(' + (from + (to - from) * 0.55) * 100 + '%) scale(' + (1 + 0.12 * Math.min(d, 3)) + ',.92)', offset: 0.45 },
      { transform: 'translateX(' + (to + (to - from) * 0.08) * 100 + '%) scale(.98,1.02)', offset: 0.78 },
      { transform: 'translateX(' + to * 100 + '%) scale(1)' }
    ], { duration: 360 + 40 * d, easing: 'cubic-bezier(.25,.8,.3,1)' }).finished.then(function() { lens.style.transition = ''; }, function() {});
    place(to);
  }
  // follow the lit tab (syncTabbar in 129 lights it whenever the page changes)
  function follow() {
    var i = -1; btns.forEach(function(b, j) { if (b.classList.contains('active')) i = j; });
    if (i < 0) { lens.classList.add('off'); pos = null; return; }
    lens.classList.remove('off'); slideTo(i);
  }
  var sync = syncTabbar;
  syncTabbar = function(name) { sync(name); follow(); };
  follow();

  // touch: a press squeezes the icon; a drag along the bar moves the lens with your finger
  var drag = null, eat = 0;
  function tabAt(x) { var r = bar.getBoundingClientRect(), w = (r.width - 12) / 5; return Math.max(0, Math.min(4, (x - r.left - 6) / w - 0.5)); }
  function unpress() { btns.forEach(function(b) { b.classList.remove('tb-press'); }); }
  bar.addEventListener('pointerdown', function(e) {
    if (e.pointerType === 'mouse' && e.button) return;
    var b = e.target.closest('button'); if (b) b.classList.add('tb-press');
    drag = { x: e.clientX, id: e.pointerId, moved: false };
  });
  bar.addEventListener('pointermove', function(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.abs(e.clientX - drag.x) < 10) return;
      drag.moved = true; unpress();
      try { bar.setPointerCapture(e.pointerId); } catch (err) {}
      lens.getAnimations().forEach(function(a) { a.cancel(); });
      lens.classList.remove('off'); lens.classList.add('held'); lens.style.transition = 'opacity .2s,box-shadow .2s';
    }
    pos = tabAt(e.clientX); place(pos, 1.05);
  });
  bar.addEventListener('pointerup', function(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag; drag = null; unpress();
    if (!d.moved) return;   // a plain tap: the button's own click does the rest
    lens.classList.remove('held'); lens.style.transition = '';
    var i = Math.round(tabAt(e.clientX));
    pos = Math.max(0, Math.min(4, pos));
    eat = Date.now();
    if (navigator.vibrate) { try { navigator.vibrate(8); } catch (err) {} }
    btns[i].click();
    follow();   // Menu opens the menu without changing page: the lens goes back to the page you're on
  });
  bar.addEventListener('pointercancel', function() { drag = null; unpress(); lens.classList.remove('held'); lens.style.transition = ''; pos = null; follow(); });
  bar.addEventListener('click', function(e) { if (e.isTrusted && Date.now() - eat < 450) { e.stopPropagation(); e.preventDefault(); } }, true);   // the tap that ends a drag
})();
