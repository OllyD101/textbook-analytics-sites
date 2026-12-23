// ── Pop-up panels (the phone menu, Notifications, the calendar, share cards, scorecards...): every one marked
// aria-modal="true". When one opens, keyboard focus moves into it and Tab stays inside; when it closes, focus goes
// back to whatever opened it. Native <dialog>s (the league sheet) do this themselves and are left alone.
(function() {
  var open = null, back = null;
  function shown(el) {
    if (el.tagName === 'DIALOG' || el.hidden) return false;
    var s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden') return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0;   // the menu slides in from below: off screen = closed
  }
  function focusables(el) {
    return [].slice.call(el.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'))
      .filter(function(x) { return x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden'; });
  }
  function check() {
    var all = [].slice.call(document.querySelectorAll('[aria-modal="true"]')).filter(shown), cur = all[all.length - 1] || null;
    if (cur === open) return;
    if (!cur) {
      var b = back; open = back = null;
      if (b && document.contains(b) && b.getClientRects().length) { try { b.focus({ preventScroll: true }); } catch (e) {} }
      return;
    }
    if (!open) back = document.activeElement;
    open = cur;
    if (cur.contains(document.activeElement)) return;
    var f = focusables(cur), t = cur.querySelector('[autofocus]') || f[0] || cur;
    if (t === cur && !cur.hasAttribute('tabindex')) cur.setAttribute('tabindex', '-1');
    try { t.focus({ preventScroll: true }); } catch (e) {}
  }
  var queued = false;
  function soon() { if (queued) return; queued = true; requestAnimationFrame(function() { queued = false; check(); }); }
  new MutationObserver(soon).observe(document.body, { attributes: true, attributeFilter: ['class', 'hidden', 'style'], subtree: true, childList: true });
  document.addEventListener('transitionend', soon, true);
  document.addEventListener('keydown', function(e) {
    if (e.key !== 'Tab' || !open) return;
    var f = focusables(open); if (!f.length) { e.preventDefault(); return; }
    var first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (!open.contains(a)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && a === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  }, true);
})();
