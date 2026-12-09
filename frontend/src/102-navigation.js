// ============================================================
// NAVIGATION
// ============================================================
// Pages that don't use the Year/Team filters (they have their own selectors, or none) — the filter bar hides there
var FILTERLESS_PAGES = ['compare', 'batting', 'bowling', 'fielding', 'match', 'watch', 'bestxi', 'dataquality', 'league', 'methodology', 'season', 'seasonawards', 'statquery', 'warleaderboard','fingerprints','weather','network','streaks'];
function showPage(name, btn) {
  if (!document.getElementById('page-' + name)) { name = 'overview'; btn = null; }   // a page that no longer exists (e.g. an old link to a removed game)
  // opened from a link elsewhere (no menu button passed): highlight the page's own menu item
  if (!btn || !(btn.classList.contains('nav-btn') || btn.classList.contains('mobile-nav-item')))
    btn = document.querySelector('#mainNav .nav-btn[onclick^="showPage(\'' + name + '\'"]') || btn;
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.getElementById('page-'+name).classList.add('active');
  if (_pageStale[name]) renderPage(name);
  var _fb = document.querySelector('.filters');
  if (_fb) { _fb.style.display = FILTERLESS_PAGES.indexOf(name) !== -1 ? 'none' : ''; if (typeof syncHeaderHeight === 'function') syncHeaderHeight(); }
  // Sync desktop nav
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
  if(btn && btn.classList.contains('nav-btn')) btn.classList.add('active');
  // Sync mobile nav
  document.querySelectorAll('.mobile-nav-item').forEach(b=>b.classList.remove('active'));
  if(btn && btn.classList.contains('mobile-nav-item')) btn.classList.add('active');
  // Sync dropdown groups: highlight the parent dropdown button if the active page
  // lives inside one of its menus, and close any open dropdown menus.
  document.querySelectorAll('.nav-dropdown-btn').forEach(b=>b.classList.remove('active'));
  document.querySelectorAll('.nav-dropdown').forEach(function(dd){
    dd.classList.remove('open');
    if (btn && dd.contains(btn)) {
      dd.querySelector('.nav-dropdown-btn').classList.add('active');
    }
  });
  // Auto-expand the mobile accordion section containing the newly active page
  // (e.g. arriving via a deep link) so the highlighted item is actually visible.
  document.querySelectorAll('.mobile-nav-section').forEach(function(sec){
    if (btn && sec.contains(btn)) {
      sec.classList.add('open');
      var header = sec.querySelector('.mobile-nav-section-header');
      if (header) header.setAttribute('aria-expanded', 'true');
    }
  });
  // Scroll to top of page on mobile
  if(window.innerWidth <= 768) { window.scrollTo({top:0, behavior:'smooth'}); var _tb = document.getElementById('tabbar'); if (_tb) _tb.classList.remove('tb-hide'); }
  updateURL({page: name==='overview'?null:name, player:null, opponent:null});
}

function toggleNavDropdown(key) {
  var dd = document.getElementById('navDropdown-'+key);
  if (!dd) return;
  var wasOpen = dd.classList.contains('open');
  document.querySelectorAll('.nav-dropdown').forEach(function(d){
    d.classList.remove('open');
    var b = d.querySelector('.nav-dropdown-btn');
    if (b) b.setAttribute('aria-expanded', 'false');
  });
  if (!wasOpen) {
    dd.classList.add('open');
    var btn = dd.querySelector('.nav-dropdown-btn');
    if (btn) btn.setAttribute('aria-expanded', 'true');
    _fitNavMenu(dd);
  }
}
// keep an open dropdown menu inside the window: if it would run off the right, shift it left
function _fitNavMenu(dd) {
  var m = dd && dd.querySelector('.nav-dropdown-menu'); if (!m) return;
  m.style.left = '0px'; m.style.right = 'auto';
  var r = m.getBoundingClientRect(), vw = document.documentElement.clientWidth, pad = 10;
  if (r.right > vw - pad) m.style.left = Math.max(pad - (r.left - m.offsetLeft), m.offsetLeft - (r.right - vw + pad)) + 'px';
}
window.addEventListener('resize', function() { _fitNavMenu(document.querySelector('.nav-dropdown.open')); });

// Close any open nav dropdown when clicking outside it
document.addEventListener('click', function(e){
  if (!e.target.closest('.nav-dropdown')) {
    document.querySelectorAll('.nav-dropdown').forEach(function(d){
      d.classList.remove('open');
      var b = d.querySelector('.nav-dropdown-btn');
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  }
});

// Close open dropdowns/mobile nav on Escape, for keyboard users
document.addEventListener('keydown', function(e){
  if (e.key !== 'Escape') return;
  document.querySelectorAll('.nav-dropdown').forEach(function(d){
    d.classList.remove('open');
    var b = d.querySelector('.nav-dropdown-btn');
    if (b) b.setAttribute('aria-expanded', 'false');
  });
  var drawer = document.getElementById('mobileNavDrawer');
  if (drawer && drawer.classList.contains('open')) closeMobileNav();
});



