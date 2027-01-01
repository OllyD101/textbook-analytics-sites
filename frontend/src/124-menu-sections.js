// ════ Sections: ten menu entries; pages that belong together share a row of section links at the top ════
// The pages themselves are unchanged and keep their own names, so every old ?page= address still works.
var NAV_SECTIONS = [
  { k: 'overview', label: 'Home', pages: ['overview'] },
  { k: 'matches', label: 'Matches', pages: ['matches', 'season', 'watch'], names: ['Results', 'Season', 'Watch'] },
  { k: 'league', label: 'League', pages: ['league'] },
  { k: 'opponents', label: 'Opponents', pages: ['opponents'] },
  { k: 'players', label: 'Players', pages: ['profiles', 'compare', 'form', 'numbers'], names: ['Profiles', 'Compare', 'Form', 'Numbers'] },
  { k: 'stats', label: 'Stats', pages: ['batting', 'bowling', 'fielding'], names: ['Batting', 'Bowling', 'Fielding'] },
  { k: 'team', label: 'Team', pages: ['trends', 'bestxi', 'squad'], names: ['Trends', 'Team Picker', 'Squad Depth'] },
  { k: 'coaching', label: 'Coaching', pages: ['coaching'] },
  { k: 'records', label: 'Records', pages: ['records', 'awards'], names: ['Club Records', 'Awards'] },
  { k: 'statquery', label: 'Stat Query', pages: ['statquery'] },
  { k: 'methodology', label: 'About', pages: ['methodology'] }
];
// pages that sit inside another one: they keep their own address, but the menus and section links show the page they belong to
var NAV_KIDS = { chasing: { of: 'trends', name: 'Chase & Defend' }, weather: { of: 'trends', name: 'Weather' }, streaks: { of: 'records', name: 'Streaks' }, network: { of: 'profiles', name: 'Club network' }, claims: { of: 'profiles', name: 'Claims to fame' } };
function navHome(page) { return NAV_KIDS[page] ? NAV_KIDS[page].of : page; }
// the row of views on those pages: [page, tab in it or null, label]
var PAGE_VIEWS = {
  trends: [['trends', 'batfirst', 'Bat First vs Second'], ['trends', 'homeaway', 'Home vs Away'], ['trends', 'nrr', 'Net Run Rate'], ['trends', 'close', 'Close Games'], ['chasing', null, 'Chase & Defend'], ['weather', null, 'Weather']],
  records: [['records', null, 'All-time records'], ['streaks', null, 'Streaks']]
};
function navSection(k) { return NAV_SECTIONS.filter(function(s) { return s.k === k; })[0]; }
function navSectionOf(page) {
  if (page === 'match') return 'matches';   // a game's Match Centre belongs with the results
  page = navHome(page);
  var s = NAV_SECTIONS.filter(function(x) { return x.pages.indexOf(page) !== -1; })[0];
  return s ? s.k : '';
}
var _NAV_LAST = 'hessle.navLast';
function _navLast() { try { return JSON.parse(sessionStorage.getItem(_NAV_LAST) || '{}') || {}; } catch (e) { return {}; } }
function _navRemember(page) { var k = navSectionOf(page); if (!k) return; var m = _navLast(); m[k] = navHome(page); try { sessionStorage.setItem(_NAV_LAST, JSON.stringify(m)); } catch (e) {} }
// a menu entry: the page you were last on in that section (this visit), or its first page; Matches goes to Watch while a game is streaming
function navLive() { return typeof STREAMS !== 'undefined' && !!(STREAMS.live && STREAMS.live.live); }   // a home game is streaming (the bar's LIVE tag uses this too)
function navGo(k) {
  var s = navSection(k); if (!s) return;
  var live = k === 'matches' && navLive();
  var p = live ? 'watch' : _navLast()[k];
  if (s.pages.indexOf(p) === -1) p = s.pages[0];
  showPage(p);
}
function _navStrip(s, page) {
  return '<nav class="sec-strip" aria-label="' + _esc(s.label) + '">' + s.pages.map(function(p, i) {
    var on = p === navHome(page);
    return '<button type="button"' + (on ? ' aria-current="page" class="on"' : '') + ' onclick="navStripGo(\'' + p + '\')">' + _esc(s.names[i]) + '</button>';
  }).join('') + '</nav>';
}
function navStripGo(p) {   // keep keyboard focus on the strip: the button pressed is on the page that just hid
  showPage(p);
  var b = document.querySelector('#page-' + p + ' > .sec-strip [aria-current]'); if (b) b.focus({ preventScroll: true });
}
function navAddStrips() {
  NAV_SECTIONS.forEach(function(s) {
    if (s.pages.length < 2) return;
    s.pages.concat(Object.keys(NAV_KIDS).filter(function(k) { return s.pages.indexOf(NAV_KIDS[k].of) !== -1; })).forEach(function(p) {
      var el = document.getElementById('page-' + p); if (!el || el.querySelector(':scope > .sec-strip')) return;
      el.insertAdjacentHTML('afterbegin', _navStrip(s, p));
    });
  });
}
function navAddViews() {
  Object.keys(PAGE_VIEWS).forEach(function(k) {
    var V = PAGE_VIEWS[k], html = '<div class="pg-views" role="group" aria-label="Views">' + V.map(function(v) { return '<button type="button" data-p="' + v[0] + '" data-v="' + (v[1] || '') + '" onclick="navViewGo(\'' + v[0] + '\',\'' + (v[1] || '') + '\')">' + _esc(v[2]) + '</button>'; }).join('') + '</div>';
    Array.from(new Set(V.map(function(v) { return v[0]; }))).forEach(function(p) { var h = document.querySelector('#page-' + p + ' > .pg-head'); if (h) { h.insertAdjacentHTML('afterend', html); navViewsSync(p); } });
  });
}
function navViewsSync(page) {   // light the view on show, and bring it into sight on a phone
  var row = document.querySelector('#page-' + page + ' > .pg-views'); if (!row) return null;
  var tab = document.querySelector('#page-' + page + ' > .sub-page.active'), t = tab ? tab.id.replace(page + '-', '') : '', hit = null;
  row.querySelectorAll('button').forEach(function(b) {
    var on = b.dataset.p === page && (!b.dataset.v || b.dataset.v === t);
    b.classList.toggle('on', on); if (on) { hit = b; b.setAttribute('aria-current', 'true'); } else b.removeAttribute('aria-current');
  });
  if (hit) row.scrollLeft = hit.offsetLeft - row.offsetLeft - (row.clientWidth - hit.offsetWidth) / 2;
  return hit;
}
function navViewGo(page, tab) {
  var a = document.querySelector('.page.active'); if (!a || a.id !== 'page-' + page) showPage(page);
  if (tab) showTab(page, tab);
  var b = navViewsSync(page); if (b) b.focus({ preventScroll: true });
}
function navSync(page) {
  navViewsSync(page);
  var k = navSectionOf(page);
  document.querySelectorAll('#mainNav [data-sec]').forEach(function(b) {
    var on = b.dataset.sec === k; b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  _navRemember(page);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function() { navAddStrips(); navAddViews(); }); else { navAddStrips(); navAddViews(); }
