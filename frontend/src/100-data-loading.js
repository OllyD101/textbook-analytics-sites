

const _KMAP = {"k0": "% of TR", "k1": "4s", "k2": "6s", "k3": "Balls", "k4": "Bat/Field First", "k5": "Batter", "k6": "Boundary%", "k7": "Bowler", "k8": "Date", "k9": "Dismissal", "k10": "Economy", "k11": "Economy.1", "k12": "Fielder", "k13": "Home/Away", "k14": "Innings", "k15": "Keeper", "k16": "MOTM", "k17": "Maidens", "k18": "No Balls", "k19": "Opp Overs", "k20": "Opp Runs", "k21": "Opp Runs.1", "k22": "Opponent", "k23": "Overs", "k24": "Overs Batted", "k25": "Overs Bowled", "k26": "Pos", "k27": "Result", "k28": "Runs", "k29": "Runs Conceded", "k30": "Runs Scored", "k31": "SR", "k32": "Strike Rate", "k33": "Team", "k34": "Team Runs", "k35": "Toss Won/Lost", "k36": "W/L", "k37": "Wickets", "k38": "Wickets Lost", "k39": "Wickets Taken", "k40": "Wides", "k41": "months", "k42": "player", "k43": "wins", "k44": "BatterId", "k45": "BowlerId", "k46": "FielderId", "k47": "How", "k48": "Side", "k49": "Wicket", "k50": "Out", "k51": "OutId", "k52": "Batter1", "k53": "Batter2", "k54": "Unbroken"};
function _expand(rec) {
  const out = {};
  for (const k in rec) out[_KMAP[k] || k] = rec[k];
  return out;
}

let CRICKET_DATA = null;

var NOT_PLAYERS = new Set(['Unsure']);   // same list as NOT_PLAYERS in pipeline/fantasy.py and pipeline/awards.py

async function _loadCricketData() {
  try {
    // these started with the page (000-head.html); the scorecard detail (data-detail.json) follows once the page is showing
    const leagueP = EARLY['league.json'];
    const metaP = EARLY['data-meta.json'];
    const photosP = EARLY['players/index.json'].then(function(r) { return r && r.ok ? r.json() : null; }).catch(function() { return null; });
    _loadStreams();
    const res = await fetch('./data.json', { cache: 'no-cache' });   // always check for a newer copy
    if (!res.ok) throw new Error('HTTP ' + res.status);
    ldStep(.6);
    const raw = await res.json();
    moreLoad();
    ldStep(.9);
    for (const grp in raw) {
      raw[grp] = raw[grp].map(_expand);
    }
    // someone who never came out to bat (absent) has no innings, so no duck
    raw.batting.forEach(function(r) { if (/^absent/i.test(r.Dismissal || '')) { r.Dismissal = 'DNB'; r.Runs = null; } });
    // Placeholder names ("Unsure" = a player the scorecard doesn't name) aren't a person, so they're left out of
    // every player stat, leaderboard, record and game. Team totals and match scorecards still use every row (_all).
    raw._all = { batting: raw.batting, bowling: raw.bowling, fielding: raw.fielding, keeping: raw.keeping };
    const notPlayer = function(n) { return NOT_PLAYERS.has(n); };
    raw.batting = raw.batting.filter(function(r) { return !notPlayer(r.Batter); });
    raw.bowling = raw.bowling.filter(function(r) { return !notPlayer(r.Bowler); });
    raw.fielding = raw.fielding.filter(function(r) { return !notPlayer(r.Fielder); });
    raw.keeping = raw.keeping.filter(function(r) { return !notPlayer(r.Keeper); });
    if (raw.appearances) raw.appearances = raw.appearances.filter(function(r) { return !notPlayer(r.Player); });
    if (raw.motm) raw.motm = raw.motm.filter(function(r) { return !notPlayer(r.MOTM); });
    if (raw.potm) raw.potm = raw.potm.filter(function(r) { return !notPlayer(r.player); });
    CRICKET_DATA = raw;
    // League tables written by the Play-Cricket automation (pipeline/run.py).
    // Optional: if league.json isn't there yet, the built-in tables are used.
    try {
      const lr = await leagueP;
      if (lr && lr.ok) {
        const lg = await lr.json();
        const t = (lg && lg.tables) || {};
        if (t['1st'] && t['1st'].rows && t['1st'].rows.length) LEAGUE_TABLE = t['1st'].rows;
        if (t['2nd'] && t['2nd'].rows && t['2nd'].rows.length) LEAGUE_TABLE_2ND = t['2nd'].rows;
        Object.keys(t).forEach(function(k) { if (k !== '1st' && k !== '2nd' && t[k] && t[k].rows && t[k].rows.length) LEAGUE_TABLES[k] = t[k].rows; });
        window._leagueUpdated = lg.updated || null;
        Object.keys(t).forEach(function(k) { if (t[k] && t[k].division_name) LEAGUE_DIVS[k] = t[k].division_name; });
        LEAGUE_HISTORY = (lg && lg.history) || {};
      }
    } catch (e) { console.warn('league.json not loaded, using built-in tables', e); }
    // When the automation last changed the data (pipeline/run.py writes data-meta.json). Optional, so nothing waits for it.
    metaP.then(function(r) { return r && r.ok ? r.json() : null; }).then(function(m) { window._dataMeta = m; if (m) _safeRun(renderDataStamp, 'data stamp'); }).catch(function() {});
    try { var ph = await photosP; PLAYER_PHOTOS = (ph && ph.players) || {}; } catch (e) {}
    document.querySelectorAll('[data-first-season]').forEach(function(e) { e.textContent = firstSeason(); });
    document.getElementById('data-loading-overlay').style.display = 'none';
    if (location.search || location.hash) await new Promise(whenAll);   // a link to a page, player or filter needs all the code (098-two-parts.js)
    initDashboard();
    _safeRun(renderDataStamp, 'data stamp');
    _scheduleDetailData();
    setTimeout(function() { _safeRun(saveClubRecords, 'club records'); }, 2500);
  } catch (err) {
    console.error('Failed to load data.json:', err);
    document.querySelectorAll('[data-first-season]').forEach(function(e) { e.textContent = firstSeason(); });
    document.getElementById('data-loading-overlay').style.display = 'none';
    document.getElementById('data-error-overlay').style.display = 'flex';
  }
}

// The full-scorecard detail (opposition players, dismissals, partnerships) is over half the data but only a few
// views use it, so it loads just after the first page appears. An older single data.json already has it.
var DETAIL_READY = false;
// Home doesn't need it, so it waits until another page is opened
function _scheduleDetailData() {
  var go = function() { if (_scheduleDetailData.done) return; _scheduleDetailData.done = true; _loadDetailData(); };
  var act = document.querySelector('.page.active');
  if (act && act.id !== 'page-overview') return go();
  onPageShown(function(name) { if (name !== 'overview') go(); });
}
var _detailLoading = null;
function _loadDetailData() { return _detailLoading || (_detailLoading = _loadDetailOnce().finally(function() { _detailLoading = null; })); }
async function _loadDetailOnce() {
  var sets = ['opp_batting', 'opp_bowling', 'dismissals', 'partnerships'];
  if (sets.some(function(k) { return (CRICKET_DATA[k] || []).length; })) { DETAIL_READY = true; return; }
  try {
    const r = await fetch('./data-detail.json', { cache: 'no-cache' });
    if (r.ok) {                                   // a failed fetch still marks the data ready, so waiting pages redraw
      const det = await r.json();
      for (const grp in det) CRICKET_DATA[grp] = det[grp].map(_expand);
    }
  } catch (e) { console.warn('data-detail.json not loaded', e); }
  DETAIL_READY = true;
  if (typeof SD !== 'undefined') SD._ix = null;
  if (typeof _searchIndex !== 'undefined') _searchIndex = null;
  Object.keys(PAGE_RENDERERS).forEach(function(p) { _pageStale[p] = true; });
  var act = document.querySelector('.page.active'), name = act ? act.id.replace('page-', '') : 'overview';
  if (name !== 'overview') {
    var y = window.scrollY;
    renderPage(name);
    if (name === 'profiles' && typeof renderProfile === 'function' && document.getElementById('profileSelect').value) _safeRun(renderProfile, 'profile');
    // Stat Query's renderer only builds the page once, so a question that was waiting for the scorecards is asked again
    if (name === 'statquery' && window._SQ_LOADING) _safeRun(function() { if (typeof SQX !== 'undefined' && SQX.asked) askRun(); else runStatQuery(); }, 'statquery');
    window.scrollTo(0, y);
  } else _pageStale.overview = false;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', _loadCricketData);
} else {
  _loadCricketData();
}

;
;
;
;
;
;


