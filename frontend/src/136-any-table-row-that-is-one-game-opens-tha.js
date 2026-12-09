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
// ════ Opposition crests (docs/crests). Names are matched loosely, so "Drax CC" and "Drax" both find drax.webp ════
var CRESTS = { beverleytown: 'beverley-town', brandesburton: 'brandesburton', carltontowers: 'carlton-towers', cherryburton: 'cherry-burton', cottingham: 'cottingham',
  daltonholme: 'dalton-holme', drax: 'drax', driffieldtown: 'driffield-town', driffield: 'driffield-town', eastrington: 'eastrington', gilberdyke: 'gilberdyke', gooletown: 'goole-town', goole: 'goole-town',
  hensall: 'hensall', hornsea: 'hornsea', hullstrikers: 'hull-strikers', hullzingari: 'hull-zingari', humbleton: 'humbleton', huttoncranswick: 'hutton-cranswick', kirkella: 'kirkella',
  londesboroughpark: 'londesborough-park', middletonnd: 'middleton-nd', middletonnorthdalton: 'middleton-nd', ncce: 'ncce', northcavecoalexporters: 'ncce', newport: 'newport', northferriby: 'north-ferriby',
  oldhymerians: 'old-hymerians', patrington: 'patrington', pelican: 'pelican', skirlaugh: 'skirlaugh', snainton: 'snainton', southcavebrantingham: 'south-cave', southcave: 'south-cave',
  southholderness: 'south-holderness', stamfordbridge: 'stamford-bridge', sutton: 'sutton', swanland: 'swanland', walkington: 'walkington', welton: 'welton', woodhousegrange: 'woodhouse-grange',
  yapham: 'yapham', ajax: 'ajax', barton: 'barton', travellingexiles: 'travelling-exiles' };
// crests drawn in dark ink get a thin light outline so they still read on the dark site
var CREST_HALO = { brandesburton: 1, humbleton: 1, kirkella: 1, 'londesborough-park': 1, 'north-ferriby': 1, snainton: 1, 'south-holderness': 1, walkington: 1, sutton: 1, 'beverley-town': 1, 'cherry-burton': 1, 'dalton-holme': 1, eastrington: 1, yapham: 1 };
var _crestBase = 'crests/';
function _crestKey(n) { return String(n || '').toLowerCase().replace(/\bcricket club\b|\bc\.?c\.?\b|,\s*yorks.*$|\bthe\b|\band\b/g, '').replace(/[^a-z]/g, ''); }
function crestFor(n) {
  var k = _crestKey(n); if (!k) return null;
  if (CRESTS[k]) return CRESTS[k];
  var best = null; Object.keys(CRESTS).forEach(function(c) { if (k.indexOf(c) === 0 && (!best || c.length > best.length)) best = c; });
  return best ? CRESTS[best] : null;
}
function crestHTML(n, cls) {
  var f = crestFor(n);
  if (!f) return '';
  return '<span class="crest ' + (cls || '') + (CREST_HALO[f] ? ' halo' : '') + '"><img src="' + _crestBase + f + '.webp" alt="' + _esc(n) + ' crest" loading="lazy" decoding="async"></span>';
}
