// ════ Any table row that is one game opens that game's Match Centre ════
// Rows are recognised by a date cell (2026-09-12 or 12 Sep 2026) plus, when several games share the date, the XI or opponent in the row.
var _MON = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
var _byDate = { src: null, ix: {} };
function _rowGame(tr) {
  if (!tr || tr.closest('#page-match,.mc-modal,thead,#tblOpponents')) return null;
  var txt = tr.textContent || '', iso = null, m;
  if ((m = txt.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) iso = m[0];
  else if ((m = txt.match(/\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{4})\b/i))) iso = m[3] + '-' + _MON[m[2].slice(0, 3).toLowerCase()] + '-' + ('0' + m[1]).slice(-2);
  if (!iso) return null;
  if (_byDate.src !== CRICKET_DATA.matches) { _byDate = { src: CRICKET_DATA.matches, ix: {} }; CRICKET_DATA.matches.forEach(function(x) { (_byDate.ix[x.Date] = _byDate.ix[x.Date] || []).push(x); }); }
  var c = (_byDate.ix[iso] || []).slice();
  if (c.length > 1) { var o = c.filter(function(x) { return txt.indexOf(x.Opponent) >= 0; }); if (o.length) c = o; }
  if (c.length > 1) { var t = c.filter(function(x) { return new RegExp('\\b' + x.Team + '\\b').test(txt); }); if (t.length) c = t; }
  return c.length === 1 ? c[0] : null;
}
function _tagGameRows(root) {
  if (!CRICKET_DATA || !CRICKET_DATA.matches) return;
  (root || document).querySelectorAll('.main table tbody tr:not([data-gr])').forEach(function(tr) {
    tr.setAttribute('data-gr', '');
    if (tr.getAttribute('onclick') || tr.classList.contains('show-more-row')) return;
    var g = _rowGame(tr); if (!g) return;
    tr.classList.add('mc-gamerow'); tr.tabIndex = 0; tr.title = 'Open the Match Centre';
  });
}
document.addEventListener('click', function(e) {
  var tr = e.target.closest && e.target.closest('tr.mc-gamerow'); if (!tr || e.target.closest('a,button,input,select,label')) return;
  var g = _rowGame(tr); if (g) openMatchCentre(g.Date, g.Team, g.Opponent);
});
document.addEventListener('keydown', function(e) {
  if (e.key !== 'Enter') return; var tr = e.target.closest && e.target.closest('tr.mc-gamerow'); if (!tr) return;
  var g = _rowGame(tr); if (g) openMatchCentre(g.Date, g.Team, g.Opponent);
});
(function() {
  var t = null, run = function() { t = null; try { _tagGameRows(); } catch (e) {} };
  var start = function() { var main = document.querySelector('.main') || document.body; run(); new MutationObserver(function() { if (!t) t = setTimeout(run, 120); }).observe(main, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
