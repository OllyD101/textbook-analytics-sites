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
