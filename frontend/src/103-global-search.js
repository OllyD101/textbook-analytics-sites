// ============================================================
// GLOBAL SEARCH — quick jump to any player, opponent, or page.
// ============================================================
var _globalSearchIndex = null;
var _globalSearchSelected = -1;

function _buildGlobalSearchIndex() {
  // every page by its section ("Stats › Bowling"), with a few words people search for
  var pages = [], more = { trends: ' (bat first, home & away, NRR, close games)', watch: ' (live streams & replays)', league: ' (tables, results, leaders)' };
  NAV_SECTIONS.forEach(function(sec) { sec.pages.forEach(function(p, i) {
    pages.push({ label: sec.pages.length > 1 ? sec.label + ' \u203a ' + sec.names[i] + (more[p] || '') : sec.label + (more[p] || ''), page: p });
  }); });
  pages.push({ label: 'Records \u203a Awards \u203a Season Awards', page: 'seasonawards' }, { label: 'Records \u203a Awards \u203a WAR Leaderboard', page: 'warleaderboard' });
  var playerNames = Array.from(new Set(
    CRICKET_DATA.batting.map(function(r) { return r.Batter; })
      .concat(CRICKET_DATA.bowling.map(function(r) { return r.Bowler; }))
      .filter(Boolean)
  )).sort();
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
    if (!_globalSearchIndex) _globalSearchIndex = _buildGlobalSearchIndex();
    var mine = {}; _globalSearchIndex.forEach(function(x) { if (x.type === 'Player') mine[x.label.toLowerCase()] = 1; });
    var add = _gsLeague.add = lgLeaderStats(fs).filter(function(p) { return p.name && !lgIsHessle(p.team) && !mine[String(p.name).toLowerCase()]; })
      .map(function(p) { return { type: 'League player', label: p.name, id: p.id, team: lgShort(p.team, {}) + (lgXiOf(p.team) ? ' ' + lgXiOf(p.team) + ' XI' : '') }; });
    Array.prototype.push.apply(_globalSearchIndex, add);
    _gsLeague.ready = true; var w = _gsLeague.wait; _gsLeague.wait = []; w.forEach(function(f) { try { f(); } catch (e) {} });
  });
}
function openGlobalSearch() {
  if (!_globalSearchIndex) _globalSearchIndex = _buildGlobalSearchIndex();
  gsLeagueLoad(function() { var gi = document.getElementById('globalSearchInput'); if (document.getElementById('globalSearchOverlay').style.display === 'flex' && gi.value.trim()) renderGlobalSearchResults(gi.value); });
  var overlay = document.getElementById('globalSearchOverlay');
  overlay.style.display = 'flex';
  var input = document.getElementById('globalSearchInput');
  input.value = '';
  renderGlobalSearchResults('');
  setTimeout(function() { input.focus(); }, 30);
}

function closeGlobalSearch(e) {
  if (e && e.target && e.target.id !== 'globalSearchOverlay') return;
  document.getElementById('globalSearchOverlay').style.display = 'none';
}

function renderGlobalSearchResults(query) {
  _globalSearchSelected = -1;
  var q = (query || '').trim().toLowerCase();
  var results;
  if (!q) {
    // No query yet — show a handful of pages as a helpful starting point.
    results = _globalSearchIndex.filter(function(x) { return x.type === 'Page'; }).slice(0, 8);
  } else {
    results = _globalSearchIndex.filter(function(x) { return x.label.toLowerCase().includes(q); })
      .sort(function(a, b) {
        var aStarts = a.label.toLowerCase().indexOf(q) === 0 ? 0 : 1;
        var bStarts = b.label.toLowerCase().indexOf(q) === 0 ? 0 : 1;
        return aStarts - bStarts || a.label.length - b.label.length;
      }).slice(0, 30);
  }

  var container = document.getElementById('globalSearchResults');
  if (results.length === 0) {
    container.innerHTML = '<div style="padding:20px;text-align:center;color:var(--muted);font-size:0.85rem">No matches</div>';
    return;
  }
  container.innerHTML = results.map(function(r, i) {
    return '<div class="gs-result" data-idx="' + i + '" onclick="selectGlobalSearchResult(' + i + ')" ' +
      'style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:8px;cursor:pointer">' +
      '<span>' + _esc(r.label) + (r.team ? ' <small style="color:var(--muted)">' + _esc(r.team) + '</small>' : '') + '</span>' +
      '<span style="font-size:0.68rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.5px">' + _esc(r.type) + '</span>' +
    '</div>';
  }).join('');
  container._results = results;
}

function _highlightGlobalSearchRow(idx) {
  var rows = document.querySelectorAll('.gs-result');
  rows.forEach(function(row, i) {
    row.style.background = i === idx ? 'var(--surface2)' : 'none';
  });
  if (rows[idx]) rows[idx].scrollIntoView({ block: 'nearest' });
}

function globalSearchKeyNav(e) {
  var container = document.getElementById('globalSearchResults');
  var results = container._results || [];
  if (e.key === 'Escape') { closeGlobalSearch(); return; }
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    _globalSearchSelected = Math.min(_globalSearchSelected + 1, results.length - 1);
    _highlightGlobalSearchRow(_globalSearchSelected);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    _globalSearchSelected = Math.max(_globalSearchSelected - 1, 0);
    _highlightGlobalSearchRow(_globalSearchSelected);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    var idx = _globalSearchSelected >= 0 ? _globalSearchSelected : 0;
    if (results[idx]) selectGlobalSearchResult(idx);
  }
}

function selectGlobalSearchResult(idx) {
  var container = document.getElementById('globalSearchResults');
  var r = (container._results || [])[idx];
  if (!r) return;
  closeGlobalSearch();
  if (r.type === 'Page') {
    showPage(r.page, null);
  } else if (r.type === 'Player') {
    showPage('profiles', null);
    setTimeout(function() {
      var sel = document.getElementById('profileSelect');
      if (sel) { sel.value = r.label; renderProfile(); }
    }, 100);
  } else if (r.type === 'Opponent' || r.type === 'Club') {
    openOppDetail(r.label);
  } else if (r.type === 'Season') {
    showPage('season', null); if (typeof ssSetY === 'function') ssSetY(r.year);
  } else if (r.type === 'League player') {
    gsOpenLeaguePlayer(r.id);
  }
}

document.addEventListener('keydown', function(e) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openGlobalSearch();
  }
});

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
