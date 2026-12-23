// ── Table readability: number columns right-aligned with even-width digits,
// "Show more" for tables marked data-limit, and on phones the player-name
// column stays in place while scrolling sideways. Runs after any re-render.
var NUM_CELL = /^[+\-\u2212]?[\d,]*\.?\d+[*%]?$|^\d+\/\d+$|^[\-\u2013\u2014]$/;
// ── Chart grids: choose the number of columns that leaves no empty slots
// (4 charts -> 2 x 2, 9 -> 3 x 3, 10 -> 5 rows of 2). If nothing divides evenly,
// the last chart stretches to fill its row. Phones keep their single column.
function layoutChartGrids() {
  document.querySelectorAll('.charts-grid, .pf-charts').forEach(function(g) {
    if (g.offsetParent === null) return;
    var kids = Array.prototype.filter.call(g.children, function(k) { return k.offsetParent !== null || getComputedStyle(k).display !== 'none'; })
      .filter(function(k) { return getComputedStyle(k).display !== 'none'; });
    kids.forEach(function(k) { k.style.removeProperty('grid-column'); });
    var n = kids.length;
    var minW = g.classList.contains('pf-charts') ? 360 : 380, gap = parseFloat(getComputedStyle(g).columnGap) || 16;
    g.style.removeProperty('grid-template-columns');
    var maxCols = Math.max(1, Math.floor((g.clientWidth + gap) / (minW + gap)));
    if (maxCols <= 1 || n <= 1) return;
    maxCols = Math.min(maxCols, n);
    var best = maxCols, bestEmpty = 99;
    for (var c = maxCols; c >= 2; c--) {
      var empty = (c - n % c) % c;
      if (empty < bestEmpty) { best = c; bestEmpty = empty; }
      if (empty === 0) break;
    }
    g.style.setProperty('grid-template-columns', 'repeat(' + best + ', minmax(0, 1fr))', 'important');
    if (bestEmpty) {
      // stretch the visually last chart (CSS order aware) across the leftover space
      var last = kids.map(function(k, i) { return { k: k, o: parseInt(getComputedStyle(k).order, 10) || 0, i: i }; })
        .sort(function(a, b) { return a.o - b.o || a.i - b.i; }).pop().k;
      last.style.setProperty('grid-column', 'span ' + (bestEmpty + 1), 'important');
    }
  });
}

function polishTables() {
  try { layoutChartGrids(); } catch (e) { console.warn('layoutChartGrids', e); }
  var narrow = window.matchMedia('(max-width: 768px)').matches;
  document.querySelectorAll('.table-wrap table').forEach(function(t) {
    if (!t.tBodies[0] || t.offsetParent === null) return;
    var rows = Array.prototype.filter.call(t.tBodies[0].rows, function(r) { return !r.classList.contains('show-more-row') && r.cells.length > 1; });
    if (!rows.length) return;
    var sig = rows.length + '|' + (rows[0].textContent || '').slice(0, 60) + '|' + (narrow ? 'n' : 'w');
    // skip only if these exact row elements were already handled (a redraw creates new rows)
    if (t.dataset.polished === sig && rows[0].dataset.pr === '1') return;
    t.dataset.polished = sig;
    rows.forEach(function(r) { r.dataset.pr = '1'; });
    if (t.dataset.limit && t.id) initTableLimit(t.id, parseInt(t.dataset.limit, 10));
    var sample = rows.filter(function(r) { return r.style.display !== 'none'; }).slice(0, 40);
    var cols = rows[0].cells.length, isNum = [];
    for (var c = 0; c < cols; c++) {
      var n = 0, filled = 0, digits = 0;
      sample.forEach(function(r) {
        var cell = r.cells[c]; if (!cell) return;
        var txt = (cell.textContent || '').trim(); if (!txt) return;
        filled++; if (NUM_CELL.test(txt)) { n++; if (/\d/.test(txt)) digits++; }
      });
      isNum[c] = filled > 0 && digits > 0 && n / filled >= 0.7;
      // years and dates are labels, not amounts: keep them left-aligned
      var hdrTxt = t.tHead && t.tHead.rows[0] && t.tHead.rows[0].cells[c] ? t.tHead.rows[0].cells[c].textContent.trim() : '';
      if (/^(year|season|date|month)$/i.test(hdrTxt)) isNum[c] = false;
    }
    var head = t.tHead && t.tHead.rows[0];
    for (var c2 = 0; c2 < cols; c2++) {
      if (head && head.cells[c2]) head.cells[c2].classList.toggle('num', !!isNum[c2]);
      rows.forEach(function(r) { if (r.cells[c2]) r.cells[c2].classList.toggle('num', !!isNum[c2]); });
    }
    // faint bar behind the key (highlighted) column, in the colour of what it measures
    var hiCol = -1;
    for (var hc = 0; hc < cols; hc++) {
      var hits = sample.filter(function(r) { return r.cells[hc] && r.cells[hc].classList.contains('highlight'); }).length;
      if (isNum[hc] && hits >= Math.max(2, sample.length * 0.6)) { hiCol = hc; break; }
    }
    rows.forEach(function(r) { if (r.cells[hiCol]) r.cells[hiCol].style.backgroundImage = ''; });
    if (hiCol >= 0 && rows.length >= 4) {
      var htxt = head && head.cells[hiCol] ? head.cells[hiCol].textContent : '';
      var role = chartRole(htxt) || chartRole((t.closest('.table-card') || {}).textContent && (t.closest('.table-card').querySelector('.table-title') || {}).textContent) || 'club';
      var colHex = (CLUB_COL[role] || CLUB_COL.club)[0];
      var vals = rows.map(function(r) { return parseFloat(((r.cells[hiCol] || {}).textContent || '').replace(/[^0-9.\-]/g, '')) || 0; });
      var max = Math.max.apply(null, vals.map(Math.abs).concat([0]));
      if (max > 0) rows.forEach(function(r, i) {
        var pct = Math.max(0, Math.min(100, Math.abs(vals[i]) / max * 100));
        if (r.cells[hiCol]) { var _cs = r.cells[hiCol].style; _cs.backgroundImage = 'linear-gradient(to left, ' + _rgba(colHex, 0.7) + ' ' + pct + '%, transparent ' + pct + '%)'; _cs.backgroundSize = '100% 3px'; _cs.backgroundPosition = 'bottom'; _cs.backgroundRepeat = 'no-repeat'; }
      });
    }
    // phones: keep the name column (first non-number column, plus a rank column before it) in view
    var nameCol = isNum[0] ? 1 : 0;
    var all = Array.prototype.slice.call(t.rows);
    all.forEach(function(r) { Array.prototype.forEach.call(r.cells, function(cell) { cell.classList.remove('stick', 'stick-edge'); cell.style.left = ''; }); });
    if (narrow && cols > 3 && t.scrollWidth > t.parentElement.clientWidth + 4) {
      var left = 0;
      for (var s = 0; s <= nameCol; s++) {
        var w = head && head.cells[s] ? head.cells[s].getBoundingClientRect().width : (rows[0].cells[s] ? rows[0].cells[s].getBoundingClientRect().width : 0);
        all.forEach(function(r) {
          var cell = r.cells[s];
          if (cell && cell.colSpan === 1) { cell.classList.add('stick'); if (s === nameCol) cell.classList.add('stick-edge'); cell.style.left = left + 'px'; }
        });
        left += w;
      }
    }
  });
}
(function() {
  var pending = false;
  function schedule() { if (pending) return; pending = true; setTimeout(function() { pending = false; try { polishTables(); } catch (e) { console.warn('polishTables', e); } }, 60); }
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', function() { document.querySelectorAll('.table-wrap table').forEach(function(t) { delete t.dataset.polished; }); schedule(); });
})();



