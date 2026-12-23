// ============================================================
// SEARCH INDEX — every player, club, season and page, for the search on Home.
// ============================================================
var _searchIndex = null;

function _buildSearchIndex() {
  // every page by its section ("Stats › Bowling"), with a few words people search for
  var pages = [], more = { trends: ' (bat first, home & away, NRR, close games)', watch: ' (live streams & replays)', league: ' (tables, results, leaders)' };
  NAV_SECTIONS.forEach(function(sec) { sec.pages.forEach(function(p, i) {
    pages.push({ label: sec.pages.length > 1 ? sec.label + ' \u203a ' + sec.names[i] + (more[p] || '') : sec.label + (more[p] || ''), page: p });
  }); });
  pages.push({ label: 'Records \u203a Awards \u203a Season Awards', page: 'seasonawards' }, { label: 'Records \u203a Awards \u203a WAR Leaderboard', page: 'warleaderboard' });
  Object.keys(NAV_KIDS).forEach(function(k) { var of = NAV_KIDS[k].of, sec = navSection(navSectionOf(of)); pages.push({ label: sec.label + ' \u203a ' + sec.names[sec.pages.indexOf(of)] + ' \u203a ' + NAV_KIDS[k].name, page: k }); });
  var playerNames = clubPlayers();
  var opponentNames = Array.from(new Set(CRICKET_DATA.matches.map(function(m) { return m.Opponent; }))).sort();

  var items = [];
  pages.forEach(function(p) { items.push({ type: 'Page', label: p.label, page: p.page }); });
  playerNames.forEach(function(n) { items.push({ type: 'Player', label: n }); });
  opponentNames.forEach(function(n) { items.push({ type: 'Opponent', label: n }); });
  var seen = {}; opponentNames.forEach(function(n) { seen[_crestKey(n)] = 1; });
  _gsTableClubs().forEach(function(n) { var k = _crestKey(n); if (k && !seen[k]) { seen[k] = 1; items.push({ type: 'Club', label: n }); } });   // clubs in our divisions we've never played
  Array.from(new Set(CRICKET_DATA.matches.map(function(m) { return String(m.Date).slice(0, 4); }))).sort().reverse()
    .forEach(function(y) { items.push({ type: 'Season', label: y + ' season', year: y }); });
  if (typeof _gsLeague !== 'undefined' && _gsLeague && _gsLeague.ready) Array.prototype.push.apply(items, _gsLeague.add || []);   // the index is rebuilt when the detail data arrives: keep the league players
  return items;
}

// clubs in the league tables we follow (this season's and last season's)
function _gsTableClubs() {
  var out = [], add = function(rows) { (rows || []).forEach(function(r) { if (!r.isHessle) out.push(String(r.team || '').replace(/\s+\d+(?:st|nd|rd|th)(?:\s+xi)?$/i, '')); }); };
  try {
    _lgXIs().forEach(function(x) { add(_lgRows(x, leagueCurrentYear(x) || _lgCur())); });
    var ys = Object.keys(LEAGUE_HISTORY || {}).sort().reverse().slice(0, 2); ys.forEach(function(y) { Object.keys(LEAGUE_HISTORY[y]).forEach(function(x) { add(LEAGUE_HISTORY[y][x].rows); }); });
  } catch (e) {}
  return out;
}
// league players: read from this season's and last season's league files the first time anyone searches, then added to the index
var _gsLeague = null;
function gsLeagueLoad(done) {
  if (_gsLeague) { if (_gsLeague.ready) { if (done) done(); } else if (done) _gsLeague.wait.push(done); return; }
  _gsLeague = { ready: false, wait: done ? [done] : [], files: [] };
  lgLoadIndex().then(function(idx) {
    if (!idx) return [];
    var ys = Array.from(new Set(idx.files.map(function(f) { return String(f.season); }))).sort().reverse().slice(0, 2);
    return Promise.all(idx.files.filter(function(f) { return ys.indexOf(String(f.season)) !== -1; }).map(function(f) { return lgFile(f.season, f.xi); }));
  }).catch(function() { return []; }).then(function(fs) {
    fs = (fs || []).filter(Boolean); _gsLeague.files = fs;
    if (!fs.length) { var w0 = _gsLeague.wait; _gsLeague = null; w0.forEach(function(f) { try { f(); } catch (e) {} }); return; }   // offline: try again next time
    if (!_searchIndex) _searchIndex = _buildSearchIndex();
    var mine = {}; _searchIndex.forEach(function(x) { if (x.type === 'Player') mine[x.label.toLowerCase()] = 1; });
    var add = _gsLeague.add = lgLeaderStats(fs).filter(function(p) { return p.name && !lgIsHessle(p.team) && !mine[String(p.name).toLowerCase()]; })
      .map(function(p) { return { type: 'League player', label: p.name, id: p.id, team: lgShort(p.team, {}) + (lgXiOf(p.team) ? ' ' + lgXiOf(p.team) + ' XI' : '') }; });
    Array.prototype.push.apply(_searchIndex, add);
    _gsLeague.ready = true; var w = _gsLeague.wait; _gsLeague.wait = []; w.forEach(function(f) { try { f(); } catch (e) {} });
  });
}
// The one search is the box on Home: it answers questions and finds players, clubs, seasons and pages. Every other way in
// (the box at the top, the phone menu, Stat Query when it isn't a stats question) brings you here.
function openSearch(text) {
  showPage('overview');
  var q = document.getElementById('hbQ'); if (!q) return;
  if (text) { q.value = text; hbAnswer(); } else q.focus();
  window.scrollTo(0, 0);
}

// ── Phone menu. Opening it adds a history step, so the phone's back gesture closes the menu instead of leaving the page.
var _mnavStep = false;
function _mnavIsOpen() { return document.getElementById('mobileNavDrawer').classList.contains('open'); }
function _mnavSet(open) {
  var d = document.getElementById('mobileNavDrawer');
  d.classList.toggle('open', open); d.style.transform = '';
  document.getElementById('mobileNavOverlay').classList.toggle('open', open);
  document.documentElement.style.overflow = open ? 'hidden' : '';
  var btn = document.getElementById('hamburgerBtn'); if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  var mb = document.querySelector('#tabbar [data-page="menu"]'); if (mb) mb.setAttribute('aria-expanded', open ? 'true' : 'false');
}
function toggleMobileNav() { if (_mnavIsOpen()) closeMobileNav(); else openMobileNav(); }
function openMobileNav() {
  if (_mnavIsOpen()) return;
  _mnavSet(true);
  try {
    var cur = history.state || {};
    history.replaceState(Object.assign({}, cur, { scroll: window.scrollY }), '', location.href);
    history.pushState({ mnav: 1, depth: cur.depth || 0, fromBelow: _navHere || _navLabel() }, '', location.href); _mnavStep = true;
  } catch (e) {}
  var d = document.getElementById('mobileNavDrawer'), it = d.querySelector('.mobile-nav-items'); if (it) it.scrollTop = 0;
}
function closeMobileNav() {
  if (!_mnavIsOpen()) return;
  _mnavSet(false);
  if (_mnavStep) {   // closed without going anywhere: take back the history step the menu added
    _mnavStep = false; window._mnavIgnorePop = true;
    try { history.back(); } catch (e) { window._mnavIgnorePop = false; }
  }
}
window.addEventListener('popstate', function(e) {
  if (window._mnavIgnorePop) { window._mnavIgnorePop = false; _navSyncBack(); return; }
  if (_mnavIsOpen()) { _mnavStep = false; _mnavSet(false); _navSyncBack(); return; }   // back gesture with the menu open: just close it
  _navRestore(e.state);
});
// swipe the menu down to close it (from the header, or anywhere once the list is scrolled to the top)
(function() {
  var d = document.getElementById('mobileNavDrawer'); if (!d) return;
  var y0 = null, dy = 0;
  d.addEventListener('touchstart', function(e) {
    var it = d.querySelector('.mobile-nav-items');
    y0 = (e.target.closest('.mobile-nav-header') || !it || it.scrollTop <= 0) ? e.touches[0].clientY : null; dy = 0;
  }, { passive: true });
  d.addEventListener('touchmove', function(e) {
    if (y0 === null) return; dy = e.touches[0].clientY - y0;
    if (dy > 0) { d.style.transition = 'none'; d.style.transform = 'translateY(' + dy + 'px)'; } else { y0 = null; d.style.transform = ''; }
  }, { passive: true });
  d.addEventListener('touchend', function() {
    if (y0 === null) return; d.style.transition = '';
    if (dy > 90) closeMobileNav(); else d.style.transform = '';
    y0 = null;
  });
})();
// ── Phone bar shrinks while you scroll down through a page and grows back as soon as you scroll up
(function() {
  var last = window.scrollY, bar = document.getElementById('tabbar'), ticking = false;
  if (!bar) return;
  window.addEventListener('scroll', function() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function() {
      var y = window.scrollY, dy = y - last;
      if (y < 80 || dy < -6 || _mnavIsOpen()) bar.classList.remove('tb-small');
      else if (dy > 10) bar.classList.add('tb-small');
      if (Math.abs(dy) > 6) last = y;
      ticking = false;
    });
  }, { passive: true });
})();
function showTab(page, tab, btn) {
  document.querySelectorAll(`#page-${page} .sub-page`).forEach(p=>p.classList.remove('active'));
  document.getElementById(`${page}-${tab}`).classList.add('active');
  document.querySelectorAll(`#page-${page} .tab`).forEach(t=>t.classList.remove('active'));
  if(btn) btn.classList.add('active');
  // On mobile, scroll tabs into view
  if(btn && window.innerWidth <= 768) btn.scrollIntoView({behavior:'smooth', block:'nearest', inline:'center'});
}


function gsOpenLeaguePlayer(id) {   // a league player's card from anywhere: their latest season in one division, as League › Leaders shows it
  gsLeagueLoad(function() {
    if (!_gsLeague) return;
    var has = function(f) { return f.games.some(function(g) { return (g.inn || []).some(function(i) { return (i.bat || []).concat(i.bowl || []).some(function(b) { return String(b[1]) === String(id); }); }); }); };
    var f = _gsLeague.files.filter(has).sort(function(a, b) { return String(b.season).localeCompare(String(a.season)) || (b.games.length - a.games.length); })[0]; if (!f) return;
    var keep = { files: _LGP.files, y: LG.y, span: LG.span };   // put League's own state back afterwards, so its Leaders cards are unchanged
    _LGP.files = [f]; LG.y = String(f.season); LG.span = 'season';
    try { lgOpenPlayer(id); } finally { _LGP.files = keep.files; LG.y = keep.y; LG.span = keep.span; }
  });
}
