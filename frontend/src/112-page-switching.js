// ============================================================
// NAVIGATION
// ============================================================
// Pages that don't use the Year/Team filters (they have their own selectors, or none) — the filter bar hides there
var FILTERLESS_PAGES = ['compare', 'batting', 'bowling', 'fielding', 'match', 'watch', 'bestxi', 'league', 'methodology', 'season', 'seasonawards', 'statquery', 'warleaderboard','weather','network','streaks'];
var OLD_PAGES = { seasonawards: ['awards', 'season'], warleaderboard: ['awards', 'war'] };   // pages that are now a tab of another; old links still work

// "Page shown": anything that must happen whenever a page opens registers here, in the file it belongs to, and is told the
// page's name once it's on screen. Never replace showPage itself. onTabShown is the same for tabs (page, tab).
// One listener going wrong doesn't stop the others.
var _pageShown = [], _tabShown = [];
function onPageShown(fn) { _pageShown.push(fn); }
function onTabShown(fn) { _tabShown.push(fn); }
function _tellAll(list, args) { list.slice().forEach(function(fn) { try { fn.apply(null, args); } catch (e) { console.error('page shown:', e); } }); }

function showPage(name) {
  if (!MORE.ready && name !== 'overview') return whenAll(function() { showPage(name); });
  var old = OLD_PAGES[name];
  if (old) { showPage(old[0]); showTab(old[0], old[1], document.querySelector('#page-' + old[0] + ' .tab[onclick*="\'' + old[1] + '\'"]')); return; }
  if (!document.getElementById('page-' + name)) name = 'overview';   // a page that no longer exists (e.g. an old link to a removed game)
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.getElementById('page-'+name).classList.add('active');
  if (_pageStale[name]) renderPage(name);
  _pageForget(name);
  var _fb = document.querySelector('.filters');
  if (_fb) { _fb.style.display = FILTERLESS_PAGES.indexOf(name) !== -1 ? 'none' : ''; syncHeaderHeight(); }
  if (name === 'awards') _awardsFilters();
  navSync(name);   // the menu entry for the page's section lights up
  // Scroll to top of page on mobile
  if(window.innerWidth <= 768) { window.scrollTo({top:0, behavior:'smooth'}); var _tb = document.getElementById('tabbar'); if (_tb) _tb.classList.remove('tb-small'); }
  updateURL({page: name==='overview'?null:name, player:null, opponent:null});
  _tellAll(_pageShown, [name]);
}
function showTab(page, tab, btn) {
  document.querySelectorAll(`#page-${page} .sub-page`).forEach(p=>p.classList.remove('active'));
  document.getElementById(`${page}-${tab}`).classList.add('active');
  document.querySelectorAll(`#page-${page} .tab`).forEach(t=>t.classList.remove('active'));
  if(btn) btn.classList.add('active');
  // On mobile, scroll tabs into view
  if(btn && window.innerWidth <= 768) btn.scrollIntoView({behavior:'smooth', block:'nearest', inline:'center'});
  if (page === 'awards') _awardsFilters();
  _tellAll(_tabShown, [page, tab]);
}
// A link to a tab that sits in a folded section opens the section
onTabShown(function(page, tab) { var el = document.getElementById(page + '-' + tab), d = el && el.closest('details'); if (d) d.open = true; });
// Season Awards and WAR have their own season pickers, so the Years/Team bar hides on those tabs
function _awardsFilters() {
  var act = document.querySelector('#page-awards .sub-page.active'), fb = document.querySelector('.filters'); if (!act || !fb) return;
  fb.style.display = /^awards-(season|war)$/.test(act.id) ? 'none' : ''; syncHeaderHeight();
}

// Close the phone menu on Escape, for keyboard users
document.addEventListener('keydown', function(e){
  if (e.key !== 'Escape') return;
  var drawer = document.getElementById('mobileNavDrawer');
  if (drawer && drawer.classList.contains('open')) closeMobileNav();
});

