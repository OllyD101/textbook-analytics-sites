// ============================================================
// SMART CHART LABELS
// ============================================================
const PLAYER_LABEL_MAP = {
    "Adnan Khan": "A. Khan",
    "Andrew Jude": "Jude",
    "Andy Jude": "Jude",
    "Craig Asquith": "C. Asquith",
    "Danny Hudson": "D. Hudson",
    "Ethan Chappell": "E. Chappell",
    "Graham Broadley": "G. Broadley",
    "Hamed Khan": "Ham. Khan",
    "Hasnain Khan": "Has. Khan",
    "Jack Rudston": "J. Rudston",
    "Jack Walker": "J. Walker",
    "Jacob Hudson": "Ja. Hudson",
    "Joe Broadley": "J. Broadley",
    "Joe Hudson": "Jo. Hudson",
    "Jordan Callis": "Callis",
    "Josh Chappell": "J. Chappell",
    "Kieran Hudson": "K. Hudson",
    "Mark Chappell": "M. Chappell",
    "Mark Rudston": "M. Rudston",
    "Najeeb Shah": "Najeeb",
    "Navin Shah": "Navin",
    "Peter Walker": "P. Walker",
    "Ryan Callis": "Callis",
    "Sam Asquith": "S. Asquith",
    "Simranjeet Singh": "Si. Singh",
    "Sukhjit Singh": "Su. Singh",
    "Waqar Khan": "Waq. Khan"
  };

function chartName(fullName) {
  if(!fullName) return '';
  if(PLAYER_LABEL_MAP[fullName]) return PLAYER_LABEL_MAP[fullName];
  const parts = fullName.trim().split(' ');
  return parts[parts.length - 1];
}

function chartNames(names) {
  return names.map(chartName);
}


// ============================================================
// GLOBAL
// ============================================================
// Global filters: any mix of seasons and XIs (an empty set = all). filterYear / filterTeam hold the one
// season / XI when exactly one is chosen (pages that only make sense for a single season use those).
let filterYear = '', filterTeam = '';
let selYears = new Set(), selTeams = new Set();
function yearInFilter(yr) { return !selYears.size || selYears.has(yr); }
function teamInFilter(tm) { return !selTeams.size || selTeams.has(tm); }
function yearFilterLabel() {   // '' (all), '2019', '2019\u20132023' (a run), or '2019, 2021, 2024'
  var y = [...selYears].sort(); if (!y.length) return '';
  var run = y.every(function(v, i) { return !i || +v === +y[i - 1] + 1; });
  if (run && y.length > 2) return y[0] + '\u2013' + y[y.length - 1];
  return y.length > 4 ? y.slice(0, 3).join(', ') + ' +' + (y.length - 3) + ' more' : y.join(', ');
}
function teamFilterLabel() {   // '' (all), '1st XI', '1st & 3rd XI'
  var t = [...selTeams].sort(function(a, b) { return XI_ORDER.indexOf(a) - XI_ORDER.indexOf(b); });
  return !t.length ? '' : t.join(' & ') + ' XI';
}
let chartInstances = {};
const COLORS = ['#c8202f','#3d7fe0','#2fa35a','#dfe5ee','#8db8f2','#e8666f','#7fd6a0','#9aa4b2','#1f4f99','#8a1520'];
// Ranked single-series bars (top scorers, wicket takers, MoTM...): the leader stands out,
// the rest share one quieter tone, rather than every bar getting an unrelated colour.
const LEADER_COLORS = ['#f0a500'].concat(Array(29).fill('rgba(240,165,0,0.38)'));

function getFiltered(arr, dateKey='Date') {
  return arr.filter(r => {
    const yr = (r[dateKey]||'').slice(0,4);
    const tm = r['Team']||'';
    return yearInFilter(yr) && teamInFilter(tm);
  });
}
function getMOTM(date, opponent, team) {
  // Try exact match first, then fuzzy opponent match
  const opp = (opponent||'').toLowerCase().replace(/[^a-z0-9]/g,' ').trim();
  const m = CRICKET_DATA.motm.find(r => {
    const rOpp = (r.Opponent||'').toLowerCase().replace(/[^a-z0-9]/g,' ').trim();
    return r.Date === date && r.Team === team && (rOpp === opp || rOpp.includes(opp) || opp.includes(rOpp));
  });
  return m ? m.MOTM : '';
}

function syncHeaderHeight() {
  // Use offsetHeight — the header's rendered pixel height, unaffected by scroll position.
  // getBoundingClientRect().bottom was previously used but goes negative once the user
  // scrolls past the header, setting --header-height to 0 and pulling the filter bar
  // to the very top of the viewport instead of just below the header.
  const header = document.querySelector('.header');
  if (!header) return;
  document.documentElement.style.setProperty('--header-height', header.offsetHeight + 'px');
}

// The scorebook export uses '-' / '–' for "not recorded" in numeric columns,
// and '0' as text in a couple of percentage columns. Left as-is, any code that
// adds these up silently glues text together ("30" + "-" = "30-"), which is
// exactly how Stat Query's fours/sixes totals went wrong. Convert once, here,
// so every page sees real numbers or null ("not recorded").
function normaliseCricketData() {
  if (window._dataNormalised) return;
  window._dataNormalised = true;
  var NUMERIC = { batting: ['Runs','Balls','4s','6s','SR','% of TR','Boundary%','Team Runs','Pos','Innings'],
                  bowling: ['Overs','Maidens','Runs','Wickets','Wides','No Balls','Economy','Strike Rate','Balls','Opp Runs','Opp Overs','Innings'] };
  Object.keys(NUMERIC).forEach(function(ds) {
    (CRICKET_DATA[ds] || []).forEach(function(r) {
      NUMERIC[ds].forEach(function(f) {
        var v = r[f];
        if (typeof v === 'string') { var n = parseFloat(v); r[f] = isNaN(n) ? null : n; }
      });
    });
  });
}

// ── XIs: worked out from the data, so a 3rd XI appears everywhere as soon as its games arrive ──
var XI_ORDER = ['1st', '2nd', '3rd', '4th', '5th'];
var TEAMS = ['1st', '2nd'];
function computeTeams() {
  var seen = {}; (CRICKET_DATA.matches || []).forEach(function(m) { if (m.Team) seen[m.Team] = 1; });
  var t = Object.keys(seen).sort(function(a, b) { return ((XI_ORDER.indexOf(a) + 1) || 99) - ((XI_ORDER.indexOf(b) + 1) || 99) || a.localeCompare(b); });
  TEAMS = t.length ? t : ['1st', '2nd'];
}
// The first season in the records, from the data: the one place the site's "since 2006" comes from
// everyone who has played for Hessle, by name: the one list behind Home's count, the profile menu and links to a player
function clubPlayers() {
  var s = new Set(), D = CRICKET_DATA || {};
  [['batting', 'Batter'], ['bowling', 'Bowler'], ['fielding', 'Fielder'], ['keeping', 'Keeper'], ['appearances', 'Player']].forEach(function(k) { (D[k[0]] || []).forEach(function(r) { if (r[k[1]]) s.add(r[k[1]]); }); });
  NOT_PLAYERS.forEach(function(n) { s.delete(n); });
  return Array.from(s).sort();
}
function firstSeason() { return (CRICKET_DATA && CRICKET_DATA.matches || []).reduce(function(a, m) { return !a || m.Date < a ? m.Date : a; }, '').slice(0, 4); }
function xiClass(t) { return ['1st', '2nd', '3rd'].indexOf(t) !== -1 ? t : 'other'; }
function allXisLabel() { return TEAMS.length > 2 ? 'All XIs' : 'Both XI'; }
function extendXiSelects(root) {   // every XI dropdown gets each XI in the data, and "Both XI" becomes "All XIs" when there are 3+
  (root || document).querySelectorAll('select').forEach(function(sel) {
    var vals = [].map.call(sel.options, function(o) { return o.value; });
    if (vals.indexOf('1st') === -1 || vals.indexOf('2nd') === -1) return;
    TEAMS.forEach(function(t) { if (vals.indexOf(t) === -1) { var o = document.createElement('option'); o.value = t; o.textContent = t + ' XI'; sel.appendChild(o); } });
    [].forEach.call(sel.options, function(o) { if (o.value === '' && /Both XIs?/.test(o.textContent) && TEAMS.length > 2) o.textContent = o.textContent.replace(/Both XIs?/, 'All XIs'); });
  });
}

function initDashboard() {
  try {
  normaliseCricketData();
  computeTeams(); extendXiSelects();
  initTheme();
  syncHeaderHeight();
  // Re-measure on resize (orientation change, keyboard show/hide, font
  // loading finishing late, etc.) so the filter bar's sticky offset never
  // drifts out of sync with the header's real rendered height again.
  window.addEventListener('resize', syncHeaderHeight);
  if (window.ResizeObserver) {
    const headerEl = document.querySelector('.header');
    if (headerEl) new ResizeObserver(syncHeaderHeight).observe(headerEl);
  }
  const years = [...new Set(CRICKET_DATA.matches.map(r=>r.Date.slice(0,4)))].sort().reverse();
  buildMultiSelect('mselYear', years.map(y => ({value: y, label: y})), selYears);
  document.getElementById('depthYear').innerHTML = years.map(y => `<option value="${y}">${y}</option>`).join('');
  buildMultiSelect('mselTeam', TEAMS.map(t => ({value: t, label: t + ' XI'})), selTeams);
  // fill each dropdown in one go (adding options one at a time with += re-parsed the whole list every time)
  const _opts = list => list.map(v => `<option value="${v}">${v}</option>`).join('');

  const batters = [...new Set(CRICKET_DATA.batting.map(r=>r.Batter))].filter(Boolean).sort();
  const bowlers = [...new Set(CRICKET_DATA.bowling.map(r=>r.Bowler))].filter(Boolean).sort();

  var _dlb=document.getElementById('dl_batters');if(_dlb)_dlb.innerHTML=batters.map(b=>`<option value="${b}">`).join('');
  var _dlw=document.getElementById('dl_bowlers');if(_dlw)_dlw.innerHTML=bowlers.map(b=>`<option value="${b}">`).join('');
  var _dle=document.getElementById('dl_batters_entry');if(_dle)_dle.innerHTML=batters.map(b=>`<option value="${b}">`).join('');

  const allPlayers = clubPlayers();
  // the profile picker lists every player
  const _allOpts = _opts(allPlayers);
  document.getElementById('profileSelect').insertAdjacentHTML('beforeend', _allOpts);

  // Populate new batting selects
  const _batOpts = _opts(batters);
  ['batOppPlayer', 'batFormPlayer'].forEach(id => { const e = document.getElementById(id); if (e) e.insertAdjacentHTML('beforeend', _batOpts); });

  sqPopulateOpponents();
  sqPopulateYears();
  sqUpdateOptions();

  renderAll();

  // (Phone chart heights now come from the stylesheet: 270px, more for sideways bar charts with many names)

  // Close mobile nav on back button / escape
  document.addEventListener('keydown', e => { if(e.key==='Escape') closeMobileNav(); });
  applyDeepLink();
  setTimeout(function() { _navRestoring = false; _navSyncBack(); _navHere = _navLabel(); }, 700);

  // Hide loading screen after render completes
  } catch(err) { console.error('Dashboard init error:', err); }
  setTimeout(function() {
    var ls = document.getElementById('loading-screen');
    if(ls) ls.classList.add('hidden');
  }, 400);
};

// ---- multi-select filter picker (Years, Team)
function buildMultiSelect(id, items, set) {
  var box = document.getElementById(id), btn = box.querySelector('.msel-btn'), panel = box.querySelector('.msel-panel');
  var opt = function(value, label, checked, extra) {
    return '<label class="msel-opt' + (extra || '') + '"><input type="checkbox" value="' + value + '"' + (checked ? ' checked' : '') + '> ' + label + '</label>';
  };
  panel.innerHTML = opt('', box.dataset.all, !set.size, ' msel-all') +
    '<div class="' + (items.length > 6 ? 'msel-cols' : '') + '">' + items.map(function(it) { return opt(it.value, it.label, set.has(it.value)); }).join('') + '</div>';
  panel.addEventListener('change', function(e) {
    var v = e.target.value;
    if (!v) set.clear();                                  // "All" clears the choice
    else if (e.target.checked) set.add(v); else set.delete(v);
    if (set.size === items.length) set.clear();           // everything ticked = all
    syncMultiSelect(id, set); applyFilters();
  });
  btn.addEventListener('click', function(e) { e.stopPropagation(); toggleMultiSelect(box, panel.hidden); });
  box.addEventListener('keydown', function(e) { if (e.key === 'Escape' && !panel.hidden) { toggleMultiSelect(box, false); btn.focus(); e.stopPropagation(); } });
  panel.addEventListener('click', function(e) { e.stopPropagation(); });
}
function toggleMultiSelect(box, open) {
  document.querySelectorAll('.msel').forEach(function(b) {
    var o = open && b === box;
    b.querySelector('.msel-panel').hidden = !o; b.querySelector('.msel-btn').setAttribute('aria-expanded', o ? 'true' : 'false');
  });
}
document.addEventListener('click', function() { toggleMultiSelect(null, false); });
function syncMultiSelect(id, set) {
  var box = document.getElementById(id);
  box.querySelectorAll('input').forEach(function(i) { i.checked = i.value ? set.has(i.value) : !set.size; });
  var txt = id === 'mselYear' ? yearFilterLabel() : teamFilterLabel();
  box.querySelector('.msel-btn span').textContent = txt || box.dataset.all;
}
function setFilters(years, teams) {   // used by deep links and other pages: arrays, or null to leave alone
  if (years) { selYears = new Set(years.map(String).filter(Boolean)); syncMultiSelect('mselYear', selYears); }
  if (teams) { selTeams = new Set(teams.filter(Boolean)); syncMultiSelect('mselTeam', selTeams); }
  applyFilters();
}
function applyFilters() {
  filterYear = selYears.size === 1 ? [...selYears][0] : '';
  filterTeam = selTeams.size === 1 ? [...selTeams][0] : '';
  var ys = [...selYears].sort(), ts = [...selTeams].sort(function(a, b) { return XI_ORDER.indexOf(a) - XI_ORDER.indexOf(b); });
  updateURL({year: ys.length ? ys.join(',') : null, to: null, team: ts.length ? ts.join(',') : null});
  renderAll();
  // nothing to show (a link to a year we didn't play, or an XI that hadn't started): say so, with a way out
  var ng = document.getElementById('noGames'); if (!ng) return;
  ng.hidden = !CRICKET_DATA.matches.length || getFiltered(CRICKET_DATA.matches).length > 0;
  if (!ng.hidden) ng.querySelector('span').textContent = 'No games for ' + [yearFilterLabel(), teamFilterLabel()].filter(Boolean).join(', ') + '.';
}

function updateLoadingMsg(msg) {
  var el = document.getElementById('loading-msg');
  if(el) el.textContent = msg;
}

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
  bestxi: ['renderTeamPicker', 'renderSquadDepth'],
  methodology: ['renderMethodologyMeta'],
  fingerprints: ['renderFingerprints'], weather: ['renderWeather'], network: ['renderNetwork'], streaks: ['renderStreaksPage'],
  chasing: ['renderChasing', 'renderDefending'],
  awards: ['renderStAwards', 'renderAwards'],
  league: ['renderLg'],
  records: ['renderStRecords', 'renderRecords', 'renderPartnershipRecords', 'renderMilestoneTimeline'],
  statquery: ['askInit']
};
// Charts on a page's hidden tabs: built just after the page appears, so what you see first isn't held up
// (Records' recently-broken list sits far down the page and is the slowest part to work out)
var PAGE_DEFERRED = { awards: ['renderSeasonAwards', 'renderWarLeaderboard'], trends: ['renderHomeAway', 'renderNRR', 'renderCloseGames'], records: ['renderRecentRecords'] };
var LIMITED_TABLES = ['tblBatStats','tblBatInnings','tblBowlStats','tblBowlSpells',
   'tblOpponents','tblBatStats','tblPosBat','tblWinSpells','tblBowlPairs',
   'tblExtras','tblBestChases','tblFailedChases','tblBestDef','tblDefLost',
   'tblFormBat','tblFormBowl'];
var _pageStale = {};
// deferred renders still to run: the front-end tests wait for 0 before reading a page
var _pageDeferredPending = 0;
function _pageLater(fn, ms) { _pageDeferredPending++; setTimeout(function() { try { fn(); } finally { _pageDeferredPending--; } }, ms); }
function _safeRun(fn, name) { try { fn(); } catch (e) { console.error(name + ' failed:', e); } }
// Pages you've left: the last few stay drawn; older heavy ones go back to the empty layout they had before their
// first draw, and are drawn again when you return (phones were holding 50,000+ page elements after a long visit).
var PAGE_KEEP = 3;
var PAGE_FORGETTABLE = ['records', 'batting', 'bowling', 'fielding', 'awards', 'fingerprints', 'network', 'streaks', 'form', 'chasing', 'trends', 'weather'];
var _pageSeen = [], _pageBlank = {};
function _pageForget(name) {
  _pageSeen = _pageSeen.filter(function(n) { return n !== name; }); _pageSeen.push(name);
  while (_pageSeen.length > PAGE_KEEP) {
    var old = _pageSeen.shift(), el = document.getElementById('page-' + old);
    if (!(old in _pageBlank) || !el || el.classList.contains('active')) continue;
    // what you'd chosen on it stays: menus with their options, boxes, charts open or shut (table searches start again)
    var kept = [].map.call(el.querySelectorAll('select[id],input[id]:not(.search-box)'), function(c) { return [c.id, c.value, c.tagName === 'SELECT' ? c.innerHTML : null]; });
    var folds = [].map.call(el.querySelectorAll('details.chart-fold'), function(d) { return d.open; });
    el.innerHTML = _pageBlank[old]; _pageStale[old] = true;
    kept.forEach(function(k) { var c = document.getElementById(k[0]); if (!c) return; if (k[2] !== null) c.innerHTML = k[2]; c.value = k[1]; });
    el.querySelectorAll('details.chart-fold').forEach(function(d, i) { if (folds[i] !== undefined) d.open = folds[i]; });
  }
}
function renderPage(name) {
  var list = PAGE_RENDERERS[name]; if (!list) return;
  if (PAGE_FORGETTABLE.indexOf(name) !== -1 && !(name in _pageBlank)) { var pel = document.getElementById('page-' + name); if (pel) _pageBlank[name] = pel.innerHTML; }
  _pageStale[name] = false;
  list.forEach(function(fnName) { if (typeof window[fnName] === 'function') _safeRun(window[fnName], fnName); });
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


