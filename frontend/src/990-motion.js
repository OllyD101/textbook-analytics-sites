// ============================================================
// MOTION (GSAP): small, optional touches. Everything here is skipped when GSAP has not loaded,
// when the visitor prefers reduced motion, and under automated tests (navigator.webdriver),
// so the page always works and the final numbers are always exactly the real ones.
// ============================================================
function _motionOK() {
  return typeof gsap !== 'undefined' && !(navigator.webdriver) &&
    !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
}
// Count plain numbers up from zero and fade the cards in. The text is always reset to the exact original at the end.
function _motionKpis(row, force) {
  if (!row || (!force && !_motionOK())) return;
  var cards = row.querySelectorAll('.kpi');
  if (!cards.length) return;
  gsap.fromTo(cards, { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, stagger: 0.05, ease: 'power2.out', clearProps: 'transform,opacity' });
  row.querySelectorAll('.kpi-val').forEach(function(el) {
    var txt = el.textContent.trim(), m = /^(-?\d[\d,]*(?:\.(\d+))?)(%?)$/.exec(txt);
    if (!m) return;
    var end = parseFloat(m[1].replace(/,/g, '')), dec = m[2] ? m[2].length : 0, big = m[1].indexOf(',') !== -1, pct = m[3];
    if (!isFinite(end)) return;
    var o = { v: 0 };
    gsap.to(o, { v: end, duration: 0.9, ease: 'power2.out',
      onUpdate: function() { var s = o.v.toFixed(dec); el.textContent = (big ? Number(s).toLocaleString('en-GB', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : s) + pct; },
      onComplete: function() { el.textContent = txt; } });
  });
}
// Animate the number cards the first time each page is opened (not on every return, which would get tiresome).
(function() {
  if (typeof showPage !== 'function') return;
  var _orig = showPage, seen = {};
  showPage = function(name) {
    var r = _orig.apply(this, arguments);
    if (!seen[name] && _motionOK()) {
      seen[name] = true;
      setTimeout(function() {
        var page = document.getElementById('page-' + name);
        if (!page) return;
        page.querySelectorAll('.kpi-row').forEach(function(row) { if (row.offsetParent !== null) _motionKpis(row); });
      }, 80);
    }
    return r;
  };
})();
