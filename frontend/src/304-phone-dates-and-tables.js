// ════ Phone-friendly touches: short dates, the filter chip, short intros, game lists as cards, jump links, install nudge ════

// ── Dates read "05 Apr 26" everywhere. Raw 2026-04-05 dates in any rendered text are rewritten as they appear;
// table cells keep the original in data-iso so sorting and row clicks still work.
var _ISO_RE = /\b(19|20)(\d\d)-(\d\d)-(\d\d)\b/g;
function _fixText(n) {
  var v = n.nodeValue; if (!v || v.indexOf('-') < 0 || !/\d{4}-\d\d-\d\d/.test(v)) return;
  var first = null, out = v.replace(_ISO_RE, function(m, a, b, c, d) { var mo = +c; if (mo < 1 || mo > 12) return m; if (!first) first = m; return d + ' ' + _MONTHS[mo - 1] + ' ' + b; });
  if (out === v) return;
  n.nodeValue = out;
  var p = n.parentNode, td = p && p.closest && p.closest('td,th'); if (td && first && !td.dataset.iso) td.dataset.iso = first;
}
function _fixDates(root) {
  if (!root || !root.isConnected) return;
  if (root.nodeType === 3) { _fixText(root); return; }
  if (root.nodeType !== 1 || /^(SCRIPT|STYLE|TEXTAREA|CANVAS)$/.test(root.nodeName)) return;
  var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, list = [];
  while ((n = w.nextNode())) if (/\d{4}-\d\d-\d\d/.test(n.nodeValue) && !/^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode.nodeName)) list.push(n);
  list.forEach(_fixText);
}
// a cell's value for sorting: the original date where we have it, short dates turned back into yyyymmdd
function _cellSortText(c) {
  if (!c) return '';
  if (c.dataset && c.dataset.iso) return c.dataset.iso.replace(/-/g, '');
  var t = c.textContent.trim(), m = t.match(/^(?:[A-Z][a-z]{2} )?(\d{1,2}) ([A-Z][a-z]{2}) (\d{2}|\d{4})$/);
  if (m && _MONTHS.indexOf(m[2]) >= 0) { var y = m[3].length === 2 ? '20' + m[3] : m[3]; return y + ('0' + (_MONTHS.indexOf(m[2]) + 1)).slice(-2) + ('0' + m[1]).slice(-2); }
  return t;
}

// ── Game lists become cards on phones (labels come from the table's own headings), with a Sort menu in place of the headings
var M_CARD_TABLES = ['tblOppGames', 'tblMotmLog', 'tblBatInnings', 'tblBowlSpells', 'tblClose', 'tblBestChases', 'tblFailedChases', 'tblDefLost', 'tblBestDef', 'tblWinSpells', 'tblChaseBandDetail', 'tblDefBandDetail'];
function _cardify() {
  M_CARD_TABLES.forEach(function(id) { var t = document.getElementById(id); if (t) t.classList.add('m-cards'); });
  document.querySelectorAll('table.m-cards').forEach(function(t) {
    var hr = t.tHead && t.tHead.rows[0]; if (!hr || !t.tBodies[0]) return;
    var labels = [].map.call(hr.cells, function(c) { return c.textContent.replace(/[▾▴▲▼]/g, '').trim(); });
    [].forEach.call(t.tBodies[0].rows, function(r) {
      if (r.dataset.ml === String(labels.length)) return; r.dataset.ml = labels.length;
      [].forEach.call(r.cells, function(c, i) { c.setAttribute('data-l', r.cells.length === 1 ? '' : labels[i] || ''); });
    });
    if (t.dataset.msort) return; t.dataset.msort = 1;
    var sortable = [].filter.call(hr.cells, function(c) { return c.getAttribute('onclick') || c.classList.contains('wx-th'); });
    if (!sortable.length) return;
    var sel = document.createElement('select'); sel.className = 'm-sort'; sel.setAttribute('aria-label', 'Sort');
    sel.innerHTML = '<option value="">Sort by…</option>' + sortable.map(function(c) { var i = [].indexOf.call(hr.cells, c); return labels[i] ? '<option value="' + i + '">' + _esc(labels[i]) + '</option>' : ''; }).join('');
    sel.onchange = function() { if (this.value !== '') hr.cells[+this.value].click(); };
    var host = t.closest('.table-wrap') || t; host.parentNode.insertBefore(sel, host);
  });
}

// ── one observer catches everything the pages draw
var _mPend = [], _mRaf = 0;
function _mFlush() {
  _mRaf = 0; var list = _mPend; _mPend = [];
  list.forEach(_fixDates);
  _sortHeads(); _cardify(); _pgHeadMore();
}
new MutationObserver(function(ms) {
  ms.forEach(function(m) { if (m.type === 'characterData') _mPend.push(m.target); else m.addedNodes.forEach(function(n) { _mPend.push(n); }); });
  if (!_mRaf) _mRaf = requestAnimationFrame(_mFlush);
}).observe(document.body, { childList: true, subtree: true, characterData: true });
_mPend.push(document.body); _mRaf = requestAnimationFrame(_mFlush);

