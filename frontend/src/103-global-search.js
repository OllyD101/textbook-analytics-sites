// ============================================================
// GLOBAL SEARCH — quick jump to any player, opponent, or page.
// ============================================================
var _globalSearchIndex = null;
var _globalSearchSelected = -1;

function _buildGlobalSearchIndex() {
  var pages = [
    { label: 'Overview', page: 'overview' }, { label: 'Batting', page: 'batting' },
    { label: 'Bowling', page: 'bowling' }, { label: 'Player Profiles', page: 'profiles' },
    { label: 'Matches', page: 'matches' }, { label: 'Watch (live streams & replays)', page: 'watch' }, { label: 'Fielding', page: 'fielding' },
    { label: 'Compare Players', page: 'compare' }, { label: 'Season', page: 'season' },
    { label: 'Opponents', page: 'opponents' }, { label: 'Form', page: 'form' },
    { label: 'Chase & Defend', page: 'chasing' }, { label: 'Team Trends (bat first, home & away, NRR, close games)', page: 'trends' }, { label: 'Stat Query', page: 'statquery' },
    { label: 'Awards', page: 'awards' }, { label: 'Club Records', page: 'records' },
    { label: 'Team Picker', page: 'bestxi' }, { label: 'Season Awards', page: 'seasonawards' },
    { label: 'League Table', page: 'league' },
    { label: 'About & Methodology', page: 'methodology' },
    { label: 'Data Quality', page: 'dataquality' },
    { label: 'Player Fingerprints', page: 'fingerprints' },
    { label: 'Weather', page: 'weather' },
    { label: 'Club Network', page: 'network' },
    { label: 'Streaks & Ever-presents', page: 'streaks' },
    { label: 'WAR Leaderboard', page: 'warleaderboard' },
  ];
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
  return items;
}

function openGlobalSearch() {
  if (!_globalSearchIndex) _globalSearchIndex = _buildGlobalSearchIndex();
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
      '<span>' + r.label + '</span>' +
      '<span style="font-size:0.68rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.5px">' + r.type + '</span>' +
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
  } else if (r.type === 'Opponent') {
    showPage('opponents', null);
    setTimeout(function() { openOppDetail(r.label); }, 150);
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
// ── Phone bar hides while you scroll down through a page and comes back as soon as you scroll up
(function() {
  var last = window.scrollY, bar = document.getElementById('tabbar'), ticking = false;
  if (!bar) return;
  window.addEventListener('scroll', function() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function() {
      var y = window.scrollY, dy = y - last;
      if (y < 80 || dy < -6 || _mnavIsOpen()) bar.classList.remove('tb-hide');
      else if (dy > 10) bar.classList.add('tb-hide');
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

