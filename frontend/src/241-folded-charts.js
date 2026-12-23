// ── Fewer charts up front: where a section also has tables or headline numbers,
// its charts fold behind a "Show charts" button. Sections that are only charts stay open.
var _CHARTS_KEY = 'hessle.chartsOpen';
function foldChartGrids() {
  var st = null; try { st = localStorage.getItem(_CHARTS_KEY); } catch (e) {}
  var keepOpen = st === '1' || (st === null && window.matchMedia && matchMedia('(min-width:1240px)').matches);
  document.querySelectorAll('.main .charts-grid').forEach(function(g) {
    // already folded away, unless the fold holds tabs (Batting and Bowling): a tab's own charts still fold above its table
    var m = g.closest('.tr-more'), tab = g.closest('.sub-page');
    if (g.closest('.chart-fold') || (m && !(tab && m.contains(tab)))) return;
    var box = g.closest('.sub-page') || g.closest('.page'); if (!box) return;
    var other = Array.prototype.some.call(box.querySelectorAll('.table-card, .kpi-row'), function(x) { return !g.contains(x); });
    if (!other) return;
    var n = g.querySelectorAll('canvas').length; if (!n) return;
    var d = document.createElement('details'); d.className = 'chart-fold'; if (keepOpen) d.open = true;
    var sm = document.createElement('summary'); sm.textContent = (keepOpen ? 'Charts' : 'Show charts') + ' (' + n + ')';
    d.appendChild(sm); g.parentNode.insertBefore(d, g); d.appendChild(g);
    if (g.parentNode && d.parentNode.querySelectorAll(':scope > .chart-fold').length === 1) d.parentNode.classList.add('rail-host'); else d.parentNode.classList.remove('rail-host');
  });
}
// one listener for them all, so it still works on a page that was cleared and drawn again (_pageForget)
document.addEventListener('toggle', function(e) {
  var d = e.target; if (!d.classList || !/chart-fold|tr-more/.test(d.className)) return;
  var cs = d.querySelectorAll('canvas');
  if (d.classList.contains('tr-more')) { if (d.open) { try { layoutChartGrids(); } catch (err) {} cs.forEach(function(c) { var ch = window.Chart && Chart.getChart(c); if (ch) ch.resize(); }); } return; }
  d.querySelector('summary').textContent = (d.open ? 'Charts' : 'Show charts') + ' (' + cs.length + ')';
  try { localStorage.setItem(_CHARTS_KEY, d.open ? '1' : '0'); } catch (err) {}
  if (d.open) { try { layoutChartGrids(); } catch (err) {} cs.forEach(function(c) { var ch = window.Chart && Chart.getChart(c); if (ch) ch.resize(); }); }
}, true);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', foldChartGrids); else foldChartGrids();
try { if (matchMedia('(max-width:768px)').matches) document.getElementById('hdrAsk').placeholder = 'Ask anything\u2026'; } catch (e) {}

