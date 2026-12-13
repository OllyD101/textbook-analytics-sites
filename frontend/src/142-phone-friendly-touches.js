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
var M_CARD_TABLES = ['tblSeason', 'tblAllMatches', 'tblOppGames', 'tblMotmLog', 'tblBatInnings', 'tblBowlSpells', 'tblClose', 'tblBestChases', 'tblFailedChases', 'tblDefLost', 'tblBestDef', 'tblWinSpells', 'tblChaseBandDetail', 'tblDefBandDetail'];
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
  _cardify(); _pgHeadMore();
}
new MutationObserver(function(ms) {
  ms.forEach(function(m) { if (m.type === 'characterData') _mPend.push(m.target); else m.addedNodes.forEach(function(n) { _mPend.push(n); }); });
  if (!_mRaf) _mRaf = requestAnimationFrame(_mFlush);
}).observe(document.body, { childList: true, subtree: true, characterData: true });
_mPend.push(document.body); _mRaf = requestAnimationFrame(_mFlush);

// ── the Years / Team filters fold into one chip on phones
(function() {
  var f = document.querySelector('.filters'); if (!f) return;
  var b = document.createElement('button'); b.type = 'button'; b.className = 'fl-chip'; b.setAttribute('aria-expanded', 'false');
  f.insertBefore(b, f.firstChild);
  function sync() {
    var y = document.getElementById('mselYearText'), t = document.getElementById('mselTeamText');
    b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/></svg><span>' + _esc((y ? y.textContent : 'All years') + ' · ' + (t ? t.textContent : 'All XIs')) + '</span><svg class="fl-caret" aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
  }
  sync();
  ['mselYearText', 'mselTeamText'].forEach(function(id) { var e = document.getElementById(id); if (e) new MutationObserver(sync).observe(e, { childList: true, characterData: true, subtree: true }); });
  b.onclick = function() { var o = f.classList.toggle('fl-open'); b.setAttribute('aria-expanded', o ? 'true' : 'false'); };
})();

// ── page intros show one line on phones; tap to read the rest
function _pgHeadMore() {
  if (!window.matchMedia || !matchMedia('(max-width: 640px)').matches) return;
  document.querySelectorAll('.page.active .pg-head p').forEach(function(p) {
    if (p.dataset.more || !p.offsetWidth) return;
    p.dataset.more = 1; p.classList.add('pg-clamp');
    if (p.scrollHeight <= p.clientHeight + 2) { p.classList.remove('pg-clamp'); return; }
    p.addEventListener('click', function() { p.classList.toggle('pg-open'); });
  });
}
(function() { var _spM = showPage; showPage = function() { var r = _spM.apply(this, arguments); setTimeout(_pgHeadMore, 30); return r; }; })();

// ── jump links along the top of a player profile



// ── a nudge to add the site to the home screen: phones only, not once installed, from the second visit,
// gone by itself after 20 seconds, and at most three times (or never again once closed or installed)
var _a2hsEvt = null, _a2hsVisits = 0;
try { _a2hsVisits = (parseInt(localStorage.getItem('hessle-visits'), 10) || 0) + 1; localStorage.setItem('hessle-visits', String(_a2hsVisits)); } catch (e) {}
window.addEventListener('beforeinstallprompt', function(e) { e.preventDefault(); _a2hsEvt = e; });
setTimeout(function() {
  var shown = 0;
  try { if (localStorage.getItem('hessle-a2hs')) return; shown = parseInt(localStorage.getItem('hessle-a2hs-shown'), 10) || 0; } catch (e) { return; }
  if (_a2hsVisits < 2 || shown >= 3) return;
  if (!window.matchMedia || !matchMedia('(max-width: 640px)').matches || (typeof _isInstalled === 'function' && _isInstalled())) return;
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  var how = _a2hsEvt ? 'Install it like an app for one-tap access on match days.' : ios ? 'Tap <b>Share</b> <svg class="a2-share" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 15V3M8 7l4-4 4 4M5 11v9h14v-9"/></svg> then <b>Add to Home Screen</b>.' : 'Open your browser menu and choose <b>Add to Home screen</b>.';
  var el = document.createElement('div'); el.className = 'a2hs';
  el.innerHTML = '<img src="' + ((document.querySelector('.header img') || {}).src || 'logo.png') + '" alt=""><div class="a2-t"><b>Keep Hessle CC on your phone</b><span>' + how + '</span></div>' + (_a2hsEvt ? '<button class="a2-go">Install</button>' : '') + '<button class="a2-x" aria-label="Dismiss">✕</button>';
  document.body.appendChild(el);
  try { localStorage.setItem('hessle-a2hs-shown', String(shown + 1)); } catch (e) {}
  var done = function() { el.remove(); try { localStorage.setItem('hessle-a2hs', '1'); } catch (e) {} };
  setTimeout(function() { if (el.isConnected) el.remove(); }, 20000);
  el.querySelector('.a2-x').onclick = done;
  var go = el.querySelector('.a2-go'); if (go) go.onclick = function() { _a2hsEvt.prompt(); done(); };
}, 12000);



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
