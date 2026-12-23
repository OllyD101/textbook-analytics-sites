// ============================================================
// NAVIGATION
// ============================================================
// Pages that don't use the Year/Team filters (they have their own selectors, or none) — the filter bar hides there
var FILTERLESS_PAGES = ['compare', 'batting', 'bowling', 'fielding', 'match', 'watch', 'bestxi', 'league', 'methodology', 'season', 'seasonawards', 'statquery', 'warleaderboard','fingerprints','weather','network','streaks'];
function showPage(name, btn) {
  if (!document.getElementById('page-' + name)) { name = 'overview'; btn = null; }   // a page that no longer exists (e.g. an old link to a removed game)
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.getElementById('page-'+name).classList.add('active');
  if (_pageStale[name]) renderPage(name);
  if (typeof _pageForget === 'function') _pageForget(name);
  if (typeof lgLiveCatchUp === 'function') lgLiveCatchUp();
  var _fb = document.querySelector('.filters');
  if (_fb) { _fb.style.display = FILTERLESS_PAGES.indexOf(name) !== -1 ? 'none' : ''; if (typeof syncHeaderHeight === 'function') syncHeaderHeight(); }
  // the menu entry for the page's section lights up; drawer items follow in syncTabbar
  if (typeof navSync === 'function') navSync(name);
  // Scroll to top of page on mobile
  if(window.innerWidth <= 768) { window.scrollTo({top:0, behavior:'smooth'}); var _tb = document.getElementById('tabbar'); if (_tb) _tb.classList.remove('tb-small'); }
  updateURL({page: name==='overview'?null:name, player:null, opponent:null});
}

// Close the phone menu on Escape, for keyboard users
document.addEventListener('keydown', function(e){
  if (e.key !== 'Escape') return;
  var drawer = document.getElementById('mobileNavDrawer');
  if (drawer && drawer.classList.contains('open')) closeMobileNav();
});



