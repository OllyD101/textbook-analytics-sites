// ════ Hessle numbers: everyone numbered in the order they first played, like caps. The records start in 2006, so earlier games
// can't count. Two starting on the same day go by XI (1sts first), then surname. ════
var HN = { c: null, all: false, q: '' };
function hnNumbers() {
  if (HN.c && HN.c.src === CRICKET_DATA.matches) return HN.c;
  var first = {}, opp = {}, G = fxGames();
  Object.keys(G).forEach(function(k) { G[k].players.forEach(function(p) { if (!first[p] || k < first[p]) first[p] = k; }); });   // k is 'date|XI'
  ['matches', 'abandoned', 'appearances', 'batting'].forEach(function(s) { (CRICKET_DATA[s] || []).forEach(function(r) { var k = r.Date + '|' + r.Team; if (!opp[k] && r.Opponent) opp[k] = { o: r.Opponent, home: r['Home/Away'] !== 'Away' }; }); });
  var sur = function(p) { return p.split(/\s+/).pop().toLowerCase(); }, by = {};
  var list = Object.keys(first).sort(function(a, b) { return first[a] < first[b] ? -1 : first[a] > first[b] ? 1 : sur(a) < sur(b) ? -1 : sur(a) > sur(b) ? 1 : a < b ? -1 : 1; }).map(function(p, i) {
    var k = first[p].split('|'), o = opp[first[p]] || {};
    return (by[p] = { p: p, n: i + 1, date: k[0], xi: k[1], opp: String(o.o || '').replace(/ CC\b.*$/, '').replace(/^unknown.*$/i, ''), home: o.home });
  });
  return (HN.c = { src: CRICKET_DATA.matches, list: list, by: by });
}
function _hnFirst(x) { return x.xi + ' XI' + (x.opp ? (x.home ? ' v ' : ' at ') + x.opp : '') + ', ' + _shortDate(x.date); }
function _hnRow(x, small) {
  return '<button type="button" class="hn-r' + meCls(x.p) + '" data-n="' + _esc(x.p) + '"><b class="hn-n">' + x.n + '</b>' + _hbFace(x.p) + '<span class="hn-t"><b>' + _esc(x.p) + meTag(x.p) + '</b><small>' + _esc(small || _hnFirst(x)) + '</small></span></button>';
}
function _hnHit(x, q) { return /^\d+$/.test(q) ? String(x.n) === q : x.p.toLowerCase().indexOf(q) !== -1; }
function _hnList() {
  var N = hnNumbers(), L = N.list, q = HN.q.trim().replace(/^no\.?\s*|^#/i, '').toLowerCase(), host = document.getElementById('hn-list'); if (!host) return;
  if (q || HN.all) {
    var hit = q ? L.filter(function(x) { return _hnHit(x, q); }) : L;
    host.innerHTML = '<section class="st-card"><h3>' + (q ? 'Found' : 'Everyone') + ' <small>' + hit.length + ' player' + (hit.length === 1 ? '' : 's') + '</small></h3>' + (hit.map(function(x) { return _hnRow(x); }).join('') || '<p class="fx-note">No player or number matches that.</p>') + (q ? '' : '<button type="button" class="w-more" data-all="0">Show fewer</button>') + '</section>';
  } else {
    var last = L[L.length - 1].date.slice(0, 4), g = gamesByPlayer(), c = function(p) { return Object.keys(g[p] || {}).length; };
    var fresh = L.filter(function(x) { return x.date.slice(0, 4) === last; }), d0 = L[0].date, one = L.filter(function(x) { return x.date === d0; });
    host.innerHTML = '<section class="st-card"><h3>Newest <small>' + fresh.length + ' new in ' + last + '</small></h3>' + L.slice(-5).reverse().map(function(x) { return _hnRow(x); }).join('') + '<button type="button" class="w-more" data-all="1">Show all ' + L.length + '</button></section>' +
      '<div class="hn-col"><section class="st-card"><h3>Most games</h3>' + L.slice().sort(function(a, b) { return c(b.p) - c(a.p) || a.n - b.n; }).slice(0, 5).map(function(x) { return _hnRow(x, c(x.p) + ' games since ' + _shortDate(x.date)); }).join('') + '</section>' +
      '<section class="st-card"><h3>Where it starts</h3><p class="hn-p">' + _esc(_hnFirst(L[0])) + '. The site’s records begin here, so earlier games don’t count.</p><div class="hn-one">' + one.map(function(x) { return '<button type="button" data-n="' + _esc(x.p) + '"><b class="hn-n">' + x.n + '</b><span>' + _esc(x.p) + '</span></button>'; }).join('') + '</div></section></div>';
  }
  host.classList.toggle('one', !!q || HN.all);
  host.querySelectorAll('[data-n]').forEach(function(b) { b.onclick = function() { sdOpenProfile(b.dataset.n); }; });
  var m = host.querySelector('[data-all]'); if (m) m.onclick = function() { HN.all = m.dataset.all === '1'; _hnList(); if (!HN.all) window.scrollTo(0, 0); };
}
function renderNumbers() {
  var el = document.getElementById('hn'); if (!el || !hnNumbers().list.length) return;
  var me = hnNumbers().by[meName()];
  el.innerHTML = (me ? '<button type="button" class="wi-red hn-me" data-n="' + _esc(me.p) + '" onclick="sdOpenProfile(this.dataset.n)"><b>' + me.n + '</b><span><small>Your number</small><strong>' + _esc(me.p) + '</strong><small>' + _esc(_hnFirst(me)) + '</small></span></button>' : '') +
    '<label class="sr-only" for="hnQ">Find a name or number</label><input id="hnQ" class="wi-q" type="search" autocomplete="off" placeholder="Find a name or number" value="' + _esc(HN.q) + '"><div id="hn-list" class="hn-list"></div>' +
    '<p class="wi-note">Players who started on the same day go by XI, then surname.</p><button type="button" class="w-more" onclick="cfOpen()">See everyone’s claim to fame</button>';
  document.getElementById('hnQ').oninput = function() { HN.q = this.value; _hnList(); };
  _hnList();
}
function hnOpen() { HN.q = ''; HN.all = false; _pageStale.numbers = true; showPage('numbers'); }
PAGE_RENDERERS.numbers = ['renderNumbers'];
