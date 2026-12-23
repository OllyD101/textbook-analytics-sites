// Tables that scroll sideways or down need to be reachable by keyboard (Tab, then the arrow keys), and named for
// screen readers: give each scrolling table area a tab stop and the name of its card's heading.
// Only boxes can scroll (never a table cell or a run of text), so only boxes outside tables and charts are checked:
// checking every element of the Batting page (about 120,000) took about ten seconds on a phone. All the checks run
// before any change, so the browser works out the styles once rather than after every change.
function _focusableScrollers() {
  var found = [];
  document.querySelectorAll('.page.active div, .page.active section, .page.active details, .page.active nav, .page.active ul, .page.active ol').forEach(function(w) {
    if (w.hasAttribute('tabindex') || w.closest('table, svg')) return;
    var cs = getComputedStyle(w);
    if (!/auto|scroll/.test(cs.overflowX + cs.overflowY)) return;
    if (w.scrollWidth <= w.clientWidth + 1 && w.scrollHeight <= w.clientHeight + 1) return;
    found.push(w);
  });
  found.forEach(function(w) {
    var card = w.closest('.table-card, section, .card'), h = card && card.querySelector('.table-title, h2, h3');
    w.setAttribute('tabindex', '0'); w.setAttribute('role', 'region');
    w.setAttribute('aria-label', h ? h.textContent.trim().slice(0, 80) : 'Table');
  });
}
(function() { var _spF = showPage; showPage = function() { var r = _spF.apply(this, arguments); setTimeout(_focusableScrollers, 60); setTimeout(_focusableScrollers, 600); return r; }; })();
