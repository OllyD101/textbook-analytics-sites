// ── Build pages only when they're first opened ──────────────────────────────
// Building all ~37 sections up front froze phones for 5-6 seconds on load. Now startup builds just
// the page you're on, every other page is built the first time you open it, and a filter change
// rebuilds the current page straight away and the rest when you next visit them.
var PAGE_RENDERERS = {
  watch: ['renderWatch'],
  match: ['renderMatchCentre'],
  overview: ['renderLiveCard', 'renderHub'],
  trends: ['renderBatFirst'],
  batting: ['renderStBat', 'renderBatStats', 'renderBatInnings', 'renderBatCharts', 'renderBatByPosition', 'renderBatPartnerships', 'renderBatDismissals'],
  bowling: ['renderStBowl', 'renderBowlStats', 'renderBowlSpells', 'renderBowlCharts', 'renderWinSpells', 'renderBowlPartnerships', 'renderBowlExtras', 'renderBowlVictims'],
  fielding: ['renderStField', 'renderFielding', 'renderBowlerFielderPartnerships'],
  season: ['renderSs'],
  profiles: ['renderProfile'],
  opponents: ['renderOpponents'],
  form: ['renderFx', 'renderForm'],
  compare: ['renderCx'],
  matches: ['renderMatchesPage'],
  bestxi: ['renderTeamPicker'],
  squad: ['renderSquadDepth'],
  methodology: ['renderMethodologyMeta'],
  weather: ['renderWeather'], network: ['renderNetwork'], streaks: ['renderStreaksPage'],
  chasing: ['renderChasing', 'renderDefending'],
  awards: ['renderStAwards', 'renderAwards'],
  league: ['renderLg'],
  records: ['renderStRecords', 'renderRecords', 'renderPartnershipRecords', 'renderMilestoneTimeline'],
  statquery: ['askInit', 'sqxFollow']
};
// Charts on a page's hidden tabs: built just after the page appears, so what you see first isn't held up
// (Records' recently-broken list sits far down the page and is the slowest part to work out)
var PAGE_DEFERRED = { awards: ['renderSeasonAwards', 'renderWarLeaderboard'], trends: ['renderHomeAway', 'renderNRR', 'renderCloseGames'], records: ['renderRecentRecords'] };
var LIMITED_TABLES = ['tblBatStats','tblBatInnings','tblBowlStats','tblBowlSpells',
   'tblOpponents','tblBatStats','tblPosBat','tblWinSpells','tblBowlPairs',
   'tblExtras','tblBestChases','tblFailedChases','tblBestDef','tblDefLost',
   'tblFormBat','tblFormBowl','tblMotmLeaderboard','tblPotmLeaderboard','tblSeasonLeaderboard','tblMotmLog','tblWar'];
var _pageStale = {};
// deferred renders still to run: the front-end tests wait for 0 before reading a page
var _pageDeferredPending = 0;
function _pageLater(fn, ms) { _pageDeferredPending++; setTimeout(function() { try { fn(); } finally { _pageDeferredPending--; } }, ms); }
function _safeRun(fn, name) { try { fn(); } catch (e) { console.error(name + ' failed:', e); } }
// Pages you've left: the last few stay drawn; older heavy ones go back to the empty layout they had before their
// first draw, and are drawn again when you return (phones were holding 50,000+ page elements after a long visit).
var PAGE_KEEP = 3;
var PAGE_FORGETTABLE = ['records', 'batting', 'bowling', 'fielding', 'awards', 'network', 'streaks', 'form', 'chasing', 'trends', 'weather'];
var _pageSeen = [], _pageBlank = {};
function _pageForget(name) {
  _pageSeen = _pageSeen.filter(function(n) { return n !== name; }); _pageSeen.push(name);
  while (_pageSeen.length > PAGE_KEEP) {
    var old = _pageSeen.shift(), el = document.getElementById('page-' + old);
    if (!(old in _pageBlank) || !el || el.classList.contains('active')) continue;
    // what you'd chosen on it stays: menus with their options, boxes, charts open or shut (table searches start again)
    var kept = [].map.call(el.querySelectorAll('select[id],input[id]:not(.search-box)'), function(c) { return [c.id, c.value, c.tagName === 'SELECT' ? c.innerHTML : null]; });
    var folds = [].map.call(el.querySelectorAll('details.chart-fold'), function(d) { return d.open; });
    var more = [].map.call(el.querySelectorAll('details.tr-more'), function(d) { return d.open; });
    dropChartsIn(el);
    el.innerHTML = _pageBlank[old]; _pageStale[old] = true;
    el.querySelectorAll('details.tr-more').forEach(function(d, i) { d.open = !!more[i]; });
    kept.forEach(function(k) { var c = document.getElementById(k[0]); if (!c) return; if (k[2] !== null) c.innerHTML = k[2]; c.value = k[1]; });
    el.querySelectorAll('details.chart-fold').forEach(function(d, i) { if (folds[i] !== undefined) d.open = folds[i]; });
  }
}
function renderPage(name) {
  var list = PAGE_RENDERERS[name]; if (!list) return;
  if (PAGE_FORGETTABLE.indexOf(name) !== -1 && !(name in _pageBlank)) { var pel = document.getElementById('page-' + name); if (pel) _pageBlank[name] = pel.innerHTML; }
  _pageStale[name] = false;
  list.forEach(function(fnName) { if (typeof window[fnName] === 'function') _safeRun(window[fnName], fnName); });
  _safeRun(function() { fillGapNotes(name); }, 'gapNotes');
  if (name === 'overview') _pageLater(function() { _safeRun(renderOverviewSparklines, 'sparklines'); }, 50);
  (PAGE_DEFERRED[name] || []).forEach(function(fnName, i) {
    _pageLater(function() { if (typeof window[fnName] === 'function') _safeRun(window[fnName], fnName); }, 80 + i * 40);
  });
  var page = document.getElementById('page-' + name);
  LIMITED_TABLES.forEach(function(t) { var el = document.getElementById(t); if (el && page && page.contains(el)) _safeRun(function() { initTableLimit(t); }, 'limit:' + t); });
}
function renderAll() {
  _safeRun(function() { updateLoadingMsg('Loading match data...'); }, 'loadingMsg');
  Object.keys(PAGE_RENDERERS).forEach(function(p) { _pageStale[p] = true; });
  var active = document.querySelector('.page.active');
  renderPage(active ? active.id.replace('page-', '') : 'overview');
}


