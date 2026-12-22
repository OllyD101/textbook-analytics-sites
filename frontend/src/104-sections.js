// ════ Sections: ten menu entries; pages that belong together share a row of section links at the top ════
// The pages themselves are unchanged and keep their own names, so every old ?page= address still works.
var NAV_SECTIONS = [
  { k: 'overview', label: 'Home', pages: ['overview'] },
  { k: 'matches', label: 'Matches', pages: ['matches', 'season', 'watch'], names: ['Results', 'Season', 'Watch'] },
  { k: 'league', label: 'League', pages: ['league'] },
  { k: 'opponents', label: 'Opponents', pages: ['opponents'] },
  { k: 'players', label: 'Players', pages: ['profiles', 'compare', 'form', 'fingerprints', 'network'], names: ['Profiles', 'Compare', 'Form', 'Fingerprints', 'Network'] },
  { k: 'stats', label: 'Stats', pages: ['batting', 'bowling', 'fielding'], names: ['Batting', 'Bowling', 'Fielding'] },
  { k: 'team', label: 'Team', pages: ['trends', 'chasing', 'weather', 'bestxi'], names: ['Trends', 'Chase & Defend', 'Weather', 'Team Picker'] },
  { k: 'records', label: 'Records', pages: ['records', 'awards', 'streaks'], names: ['Club Records', 'Awards', 'Streaks'] },
  { k: 'statquery', label: 'Stat Query', pages: ['statquery'] },
  { k: 'methodology', label: 'About', pages: ['methodology'] }
];
function navSection(k) { return NAV_SECTIONS.filter(function(s) { return s.k === k; })[0]; }
function navSectionOf(page) {
  if (page === 'match') return 'matches';   // a game's Match Centre belongs with the results
  var s = NAV_SECTIONS.filter(function(x) { return x.pages.indexOf(page) !== -1; })[0];
  return s ? s.k : '';
}
var _NAV_LAST = 'hessle.navLast';
function _navLast() { try { return JSON.parse(sessionStorage.getItem(_NAV_LAST) || '{}') || {}; } catch (e) { return {}; } }
function _navRemember(page) { var k = navSectionOf(page); if (!k) return; var m = _navLast(); m[k] = page; try { sessionStorage.setItem(_NAV_LAST, JSON.stringify(m)); } catch (e) {} }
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
    var on = p === page;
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
    s.pages.forEach(function(p) {
      var el = document.getElementById('page-' + p); if (!el || el.querySelector(':scope > .sec-strip')) return;
      el.insertAdjacentHTML('afterbegin', _navStrip(s, p));
    });
  });
}
function navSync(page) {
  var k = navSectionOf(page);
  document.querySelectorAll('#mainNav [data-sec]').forEach(function(b) {
    var on = b.dataset.sec === k; b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  _navRemember(page);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', navAddStrips); else navAddStrips();
