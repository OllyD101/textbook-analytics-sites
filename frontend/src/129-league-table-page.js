// ============================================================
// LEAGUE TABLE PAGE
// ============================================================

// FINAL STANDINGS — season complete.
var LEAGUE_TABLE = [
  {pos:1,  team:'Cottingham CC',        short:'Cottingham',    P:22, W:17, T:1, L:2,  pts:189, nrr: 2.01, isHessle:false},
  {pos:2,  team:'Beverley Town CC',     short:'Beverley',      P:22, W:15, T:0, L:7,  pts:166, nrr: 0.90, isHessle:false},
  {pos:3,  team:'Driffield Town CC',    short:'Driffield',     P:22, W:16, T:0, L:6,  pts:162, nrr: 0.88, isHessle:false},
  {pos:4,  team:'Hessle CC',            short:'Hessle',        P:22, W:15, T:0, L:5,  pts:158, nrr: 0.61, isHessle:true},
  {pos:5,  team:'Welton CC',            short:'Welton',        P:22, W:12, T:0, L:9,  pts:132, nrr: 0.29, isHessle:false},
  {pos:6,  team:'Kirkella CC',          short:'Kirkella',      P:22, W:9,  T:0, L:11, pts:114, nrr:-0.35, isHessle:false},
  {pos:7,  team:'Sutton-on-Hull CC',    short:'Sutton',        P:22, W:8,  T:1, L:13, pts:105, nrr: 0.26, isHessle:false},
  {pos:8,  team:'Hull Strikers CC',     short:'Hull Strikers', P:22, W:9,  T:0, L:11, pts:102, nrr:-0.34, isHessle:false},
  {pos:9,  team:'North Ferriby CC',     short:'N. Ferriby',    P:22, W:9,  T:0, L:12, pts:102, nrr:-0.07, isHessle:false},
  {pos:10, team:'Walkington CC',        short:'Walkington',    P:22, W:7,  T:0, L:11, pts:84,  nrr:-0.97, isHessle:false},
  {pos:11, team:'Cherry Burton CC',     short:'Cherry Burton', P:22, W:6,  T:0, L:15, pts:72,  nrr:-1.21, isHessle:false},
  {pos:12, team:'Brandesburton CC',     short:'Brandesburton', P:22, W:2,  T:0, L:18, pts:42,  nrr:-2.11, isHessle:false},
];

// FINAL STANDINGS — season complete. Hessle CC 2nd XI finished 2nd, promoted
// (PROMO_SPOTS_2ND = 2). This league is decided by Points Per Game (PPG).
var LEAGUE_TABLE_2ND = [
  {pos:1,  team:'Londesborough Park CC', short:'Londesborough', P:17, W:15, T:0, L:0,  pts:158, nrr: 4.43, isHessle:false, rem:0},
  {pos:2,  team:'Hessle CC 2nd XI',      short:'Hessle 2nd',    P:17, W:14, T:0, L:3,  pts:142, nrr: 0.85, isHessle:true,  rem:0},
  {pos:3,  team:'Humbleton CC',          short:'Humbleton',     P:18, W:11, T:1, L:5,  pts:123, nrr: 0.60, isHessle:false, rem:0},
  {pos:4,  team:'South Holderness CC',   short:'S.Holderness',  P:17, W:11, T:0, L:4,  pts:116, nrr: 1.46, isHessle:false, rem:0},
  {pos:5,  team:'Dalton Holme CC',       short:'Dalton Holme',  P:18, W:10, T:1, L:7,  pts:111, nrr:-0.03, isHessle:false, rem:0},
  {pos:6,  team:'Beverley Town CC 5th',  short:'Beverley 5th',  P:18, W:7,  T:0, L:10, pts:84,  nrr:-0.63, isHessle:false, rem:0},
  {pos:7,  team:'Swanland CC',           short:'Swanland',      P:18, W:6,  T:0, L:11, pts:82,  nrr:-0.80, isHessle:false, rem:0},
  {pos:8,  team:'Old Hymerians CC',      short:'Old Hymerians', P:18, W:7,  T:0, L:11, pts:80,  nrr:-0.23, isHessle:false, rem:0},
  {pos:9,  team:'South Cave CC',         short:'South Cave',    P:17, W:6,  T:0, L:10, pts:72,  nrr:-0.34, isHessle:false, rem:0},
  {pos:10, team:'Cottingham CC 3rd XI',  short:'Cottingham 3rd',P:18, W:7,  T:0, L:11, pts:76,  nrr:-0.23, isHessle:false, rem:0},
  {pos:11, team:'Kirkella CC 2nd XI',    short:'Kirkella 2nd',  P:17, W:6,  T:0, L:11, pts:64,  nrr:-1.39, isHessle:false, rem:0},
  {pos:12, team:'Hutton Cranswick CC',   short:'Hutton Cr.',    P:17, W:5,  T:0, L:12, pts:62,  nrr:-1.18, isHessle:false, rem:0},
  {pos:13, team:'Eastrington CC',        short:'Eastrington',   P:18, W:4,  T:0, L:12, pts:56,  nrr:-1.44, isHessle:false, rem:0},
];

// Unused since the season ended and the live-odds engine was removed —
// left in place harmlessly rather than risk disturbing nearby declarations.
var MC_PROMO_2ND = [99.1, 81.7, 18.8, 0.3, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0];
var MC_RELG_2ND  = [0.0,  0.0,  0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0];
var SCENARIO_ODDS_2ND = {3: 100.0, 2: 90.3, 1: 58.4, 0: 4.3};
var TOTAL_SEASON_2ND = 17;
var PROMO_SPOTS_2ND = 2;
var LEAGUE_TABLES = {};   // tables for other XIs (e.g. the 3rd XI), from league.json
// Past seasons' final tables (league.json "history": season -> XI -> table), kept by the automation
var LEAGUE_HISTORY = {};
function leaguePast(xi) {   // the chosen past season's table for this XI, or null for the current one
  var y = window._leagueSeason; return y && LEAGUE_HISTORY[y] && LEAGUE_HISTORY[y][xi] ? LEAGUE_HISTORY[y][xi] : null;
}
function leagueTable(xi) {
  var past = leaguePast(xi); if (past) return past.rows;
  return xi === '1st' ? LEAGUE_TABLE : xi === '2nd' ? LEAGUE_TABLE_2ND : (LEAGUE_TABLES[xi] || []);
}
function leagueCurrentYear(xi) {
  var last = CRICKET_DATA.matches.filter(function(m) { return m.Team === xi; }).reduce(function(a, m) { return m.Date > a ? m.Date : a; }, '');
  return last.slice(0, 4);
}
function selectLeagueSeason(y) {
  var xi = window._leagueXI || '1st';
  window._leagueSeason = y === leagueCurrentYear(xi) ? '' : y;
  document.getElementById('league-xi-label').textContent = xi + ' XI — ' + (leaguePast(xi) ? 'Final Standing, ' + y : leagueSeasonLabel(xi));
  renderLeague(xi);
}
function buildLeagueButtons() {
  var box = document.getElementById('league-xi-buttons'); if (!box) return;
  var xis = ['1st', '2nd'].concat(Object.keys(LEAGUE_TABLES).sort(function(a, b) { return ((XI_ORDER.indexOf(a) + 1) || 99) - ((XI_ORDER.indexOf(b) + 1) || 99); }));
  box.innerHTML = xis.map(function(x) { return '<button class="btn-primary" onclick="selectLeagueXI(\'' + x + '\')" style="font-size:1rem;padding:14px 36px">' + x + ' XI</button>'; }).join('');
}

// 2nd XI remaining fixtures
// (South Cave & Brantingham CC already played — removed from list; PPG-based odds, 11 Aug 2026)
// This league is decided by Points Per Game (PPG), not raw points total — teams play
// uneven numbers of games, so promotion odds are simulated on final PPG, not final points.
// (Eastrington CC won 29 Aug, Old Hymerians CC won 5 Sep, Swanland CC won 12 Sep — all removed.
// Hessle's 2nd XI season is now complete — no fixtures remaining.)
var HESSLE_REMAINING_2ND = [
];
var FIXTURE_ODDS_2ND = {
};

var TOTAL_SEASON_GAMES = 22;
var PROMO_SPOTS = 2;
var RELG_SPOTS  = 2;


// ════════════════════════════════════════════════════════════════════════
// LIVE PROMOTION/RELEGATION SIMULATOR
// Runs a Monte Carlo simulation of the rest of the season directly in the
// browser, using each team's current season win-rate (from LEAGUE_TABLE /
// LEAGUE_TABLE_2ND) as its strength — no separately-maintained "form" data,
// so this recalculates itself automatically every time the table is updated.
//
// TO KEEP THIS ACCURATE EACH WEEK, UPDATE:
//   1. LEAGUE_TABLE / LEAGUE_TABLE_2ND — points, W/L, pos (as before)
//   2. HESSLE_REMAINING / HESSLE_REMAINING_2ND — remove Hessle's played games
//   3. LEAGUE_FIXTURES_REMAINING / LEAGUE_FIXTURES_REMAINING_2ND below —
//      remove OTHER teams' played games (Hessle's own games are already
//      covered by HESSLE_REMAINING and should NOT also appear here)
// Unused since the season ended and the live-odds engine was removed —
// MC_PROMO, MC_RELG, SCENARIO_ODDS and FIXTURE_ODDS (and their _2ND
// versions) are left in place harmlessly rather than risk disturbing
// nearby declarations still in use.
// ════════════════════════════════════════════════════════════════════════

// All-team remaining fixtures (excluding Hessle's own — those live in
// HESSLE_REMAINING already and are simulated alongside these).
var LEAGUE_FIXTURES_REMAINING = [
  ["Brandesburton CC","Cottingham CC"],
  ["Driffield Town CC","North Ferriby CC"],
  ["Kirkella CC","Hull Strikers CC"],
  ["Walkington CC","Sutton-on-Hull CC"],
  ["Welton CC","Cherry Burton CC"]
];
var LEAGUE_FIXTURES_REMAINING_2ND = [
  ["Dalton Holme CC","Beverley Town CC"],
  ["Eastrington CC","Humbleton CC"],
  ["South Cave & Brantingham CC","Hutton Cranswick CC"],
  ["South Holderness CC","Kirkella CC"],
  ["Swanland CC","Londesborough Park CC"]
];

// Full remaining-fixture list for a league, combining the "other teams"
// list above with Hessle's own remaining games — built on demand (not as a
// top-level constant) since HESSLE_REMAINING is declared further down.
// "Final Standing, 2026" once that XI's season is over; "Standing, 2027 · after 15 May" while it's on
// (the table follows the latest league game the automation fetched, so the year follows the data)
function leagueSeasonLabel(xi) {
  var last = CRICKET_DATA.matches.filter(function(m) { return m.Team === xi; }).reduce(function(a, m) { return m.Date > a ? m.Date : a; }, '');
  if (!last) return 'League Standing';
  var year = last.slice(0, 4), days = (Date.now() - _isoDay(last).getTime()) / 86400000;
  var over = days > 21 || new Date().getFullYear() > +year;
  return over ? 'Final Standing, ' + year : 'Standing, ' + year + ' \u00b7 after ' + _isoDay(last).getDate() + ' ' + _MONTHS[_isoDay(last).getMonth()];
}

function selectLeagueXI(xi) {
  window._leagueXI = xi; // persist so re-renders after toggle picks use correct xi
  window._leagueSeason = '';
  var cur = leagueCurrentYear(xi);
  var years = [cur].concat(Object.keys(LEAGUE_HISTORY).filter(function(y) { return LEAGUE_HISTORY[y][xi] && y !== cur; })).filter(Boolean).sort().reverse();
  var ls = document.getElementById('leagueSeason');
  ls.innerHTML = years.map(function(y) { return '<option value="' + y + '">' + y + '</option>'; }).join('');
  ls.value = cur; ls.disabled = years.length < 2;
  document.getElementById('league-xi-picker').style.display = 'none';
  document.getElementById('league-main').style.display = 'block';
  document.getElementById('league-xi-label').textContent = xi + ' XI — ' + leagueSeasonLabel(xi);
  renderLeague(xi);
}

function resetLeagueXI() {
  document.getElementById('league-xi-picker').style.display = 'flex';
  document.getElementById('league-main').style.display = 'none';
  if (window._leaguePtsChart) { window._leaguePtsChart.destroy(); window._leaguePtsChart = null; }
}

function renderLeague(xi) {
  xi = xi || '1st';
  var is2nd    = xi !== '1st';   // XIs below the 1st use the 2nd XI's rules: promotion places, no relegation
  var tbl      = leagueTable(xi);
  var past     = leaguePast(xi);   // a finished past season: no promotion/relegation claims (the rules varied)
  var titleEl = document.getElementById('leagueTitle'), legendEl = document.getElementById('leagueLegend');
  if (titleEl) titleEl.textContent = past ? 'Final Standings — ' + window._leagueSeason + (past.division_name ? ' · ' + past.division_name : '')
                                          : leagueSeasonLabel(xi).replace(/^Final Standing/, 'Final Standings').replace(/^Standing/, 'Standings');
  if (legendEl) legendEl.style.display = past ? 'none' : '';

  var hessleIdx = tbl.findIndex(function(t){ return t.isHessle; });
  var hessle   = tbl[hessleIdx];
  var hPts     = hessle.pts;
  var hPos     = hessle.pos;
  var promoSpots = is2nd ? PROMO_SPOTS_2ND : PROMO_SPOTS;

  // ── KPI row — season is complete, so this shows the final result, not odds ──
  var promoted  = hPos <= promoSpots;
  var relegated = !is2nd && hPos > tbl.length - RELG_SPOTS;
  var resultLabel = promoted ? 'Promoted' : relegated ? 'Relegated' : 'Mid-table finish';
  var resultClass = promoted ? 'green' : relegated ? 'red' : 'blue';

  // Gap to the nearest thing that mattered: promotion line if missed it,
  // or margin secured above the drop/3rd place if it was achieved.
  var gapLabel, gapVal;
  if (promoted) {
    var next = tbl[promoSpots] || null; // first team outside the promotion spots
    gapVal = next ? hPts - next.pts : 0;
    gapLabel = 'Clear of 3rd by';
  } else {
    var lastPromo = tbl[promoSpots - 1];
    gapVal = lastPromo ? lastPromo.pts - hPts : 0;
    gapLabel = 'Missed promotion by';
  }

  var ordinal = function(n) { var s=['th','st','nd','rd'],v=n%100; return n+(s[(v-20)%10]||s[v]||s[0]); };

  var kpisEl = document.getElementById('league-kpis');
  if (kpisEl && past) {
    kpisEl.innerHTML =
      '<div class="kpi blue"><div class="kpi-val">' + hPts + '</div><div class="kpi-label">Final Points</div></div>' +
      '<div class="kpi"><div class="kpi-val">' + ordinal(hPos) + '</div><div class="kpi-label">Final Position (of ' + tbl.length + ')</div></div>' +
      '<div class="kpi"><div class="kpi-val">' + hessle.W + '–' + hessle.L + (hessle.T ? '–' + hessle.T : '') + '</div><div class="kpi-label">Won–Lost' + (hessle.T ? '–Tied' : '') + '</div></div>';
  } else if (kpisEl) kpisEl.innerHTML =
    '<div class="kpi blue"><div class="kpi-val">' + hPts + '</div><div class="kpi-label">Final Points</div></div>' +
    '<div class="kpi"><div class="kpi-val">' + ordinal(hPos) + '</div><div class="kpi-label">Final Position</div></div>' +
    '<div class="kpi amber"><div class="kpi-val">' + gapVal + ' pts</div><div class="kpi-label">' + gapLabel + '</div></div>' +
    '<div class="kpi ' + resultClass + '"><div class="kpi-val">' + resultLabel + '</div><div class="kpi-label">Result</div></div>';

  // ── League table ──────────────────────────────────────────
  var tbody = document.getElementById('league-tbody');
  if (tbody) {
    tbody.innerHTML = '';
    tbl.forEach(function(team) {
      var rowStyle = '';
      if (team.isHessle)       rowStyle = 'background:rgba(88,166,255,0.10);font-weight:600;';
      else if (past)           rowStyle = '';
      else if (team.pos <= promoSpots)  rowStyle = 'background:rgba(63,185,80,0.10);';
      else if (!is2nd && team.pos > tbl.length - RELG_SPOTS) rowStyle = 'background:rgba(248,81,73,0.10);';

      tbody.innerHTML +=
        '<tr style="' + rowStyle + '">' +
        '<td>' + team.pos + '</td>' +
        '<td>' + (team.isHessle ? '<span class="crest crest-xs"><img src="logo.png" alt=""></span>' : crestHTML(team.team, 'crest-xs')) + team.team + '</td>' +
        '<td>' + team.P + '</td>' +
        '<td>' + team.W + '</td>' +
        '<td>' + team.T + '</td>' +
        '<td>' + team.L + '</td>' +
        '<td><strong>' + team.pts + '</strong></td>' +
        '<td style="color:' + (team.nrr >= 0 ? 'var(--green)' : 'var(--red)') + '">' +
          (team.nrr >= 0 ? '+' : '') + team.nrr.toFixed(2) + '</td>' +
        '</tr>';
    });
  }
}

// ============================================================
// SEASON AWARDS — a season's trophy cabinet: Team of the Season plus
// individual award categories, each shareable as an image.
// ============================================================
var _seasonAwardsYearsPopulated = false;

function renderSeasonAwards() {
  var yearSel = document.getElementById('saYear');
  if (!yearSel) return;

  if (!_seasonAwardsYearsPopulated) {
    var years = Array.from(new Set(CRICKET_DATA.matches.map(function(m) { return m.Date.slice(0, 4); }))).sort().reverse();
    yearSel.innerHTML = years.map(function(y) { return '<option value="' + y + '">' + y + '</option>'; }).join('');
    _seasonAwardsYearsPopulated = true;
  }

  var year = yearSel.value;

  // Whole club, both XIs combined — no team filter.
  var batF = CRICKET_DATA.batting.filter(function(r) { return r.Date.slice(0, 4) === year; });
  var bowlF = CRICKET_DATA.bowling.filter(function(r) { return r.Date.slice(0, 4) === year; });
  var fldF = CRICKET_DATA.fielding.filter(function(r) { return r.Date.slice(0, 4) === year; });
  var kpF = CRICKET_DATA.keeping.filter(function(r) { return r.Date.slice(0, 4) === year; });
  var motmF = CRICKET_DATA.motm.filter(function(r) { return r.Date.slice(0, 4) === year; });

  // ── Team of the Season: a genuinely balanced XI, not just the top 11 by
  // raw score. Every player is classified by role from their own season
  // data (batting load vs bowling load vs any wicketkeeping), then the XI
  // is filled against a normal cricket template: 5 batters, 1 keeper, 2
  // all-rounders, 3 bowlers — falling back to the next-best player
  // regardless of role if any bucket comes up short.
  document.getElementById('sa-toty-title').textContent = 'Balanced XI by role — ' + year;
  var allPlayers = Array.from(new Set(batF.map(function(r) { return r.Batter; }).concat(bowlF.map(function(r) { return r.Bowler; })).filter(Boolean)));

  // A genuine squad regular should have played a reasonable slice of the
  // season, not just turned out once or twice — otherwise the fallback fill
  // below can end up including someone with a handful of matches and almost
  // no output just to reach 11 names. The bar scales with how much cricket
  // was actually played that year, so short/interrupted seasons aren't
  // unfairly emptied out by a fixed number.
  var seasonMatchCount = new Set(CRICKET_DATA.matches.filter(function(m) { return m.Date.slice(0, 4) === year; }).map(function(m) { return m.Date + m.Team + m.Opponent; })).size;
  var minMatchesForEligibility = Math.max(4, Math.round(seasonMatchCount * 0.25));

  var playerData = {};
  allPlayers.forEach(function(p) {
    var pBat = batF.filter(function(r) { return r.Batter === p; });
    var pBowl = bowlF.filter(function(r) { return r.Bowler === p; });
    var pFld = fldF.filter(function(r) { return r.Fielder === p; });
    var pKp = kpF.filter(function(r) { return r.Keeper === p; });
    var ms = new Set(
      pBat.map(function(r) { return r.Date + r.Team + r.Opponent; })
      .concat(pBowl.map(function(r) { return r.Date + r.Team + r.Opponent; }))
    );
    var matchCount = ms.size;
    var impact = computeImpact(p, pBat, pBowl, pFld, pKp, motmF, matchCount);

    var batInns = pBat.filter(function(r) { return r.Dismissal !== 'DNB' && typeof r.Runs === 'number'; }).length;
    var battingOuts = pBat.filter(function(r) { return r.Dismissal !== 'DNB' && r.Dismissal !== 'Not Out' && typeof r.Runs === 'number'; }).length;
    // A true average (runs per dismissal, not runs per innings) — a total can
    // look respectable while hiding a string of failures padded by one good
    // day. If they were never out, fall back to their raw total rather than
    // an undefined average.
    var trueBattingAvg = battingOuts > 0 ? impact.runs / battingOuts : impact.runs;
    var bowlMatches = new Set(pBowl.map(function(r) { return r.Date + r.Team + r.Opponent; })).size;
    var wkts = pBowl.reduce(function(s, r) { return s + (r.Wickets || 0); }, 0);
    var wpm = bowlMatches > 0 ? wkts / bowlMatches : 0;
    var battingAvgProxy = batInns > 0 ? impact.runs / batInns : 0;
    // Count distinct MATCHES kept, not keeping dismissal records — someone
    // with 3 catches in a single fill-in appearance shouldn't outrank a
    // genuine season-long keeper who kept in several different matches.
    var keptMatches = new Set(pKp.map(function(r) { return r.Date + r.Team + r.Opponent; })).size;
    var hasKept = keptMatches >= 3;

    var role;
    if (hasKept) role = 'Keeper';
    else {
      var bowlsEnough = bowlMatches >= 3;
      var batsEnough = batInns >= 3;
      if (bowlsEnough && !batsEnough) role = 'Bowler';
      else if (batsEnough && !bowlsEnough) role = 'Batter';
      else if (bowlsEnough && batsEnough) {
        if (wpm >= 1.0 && battingAvgProxy < 15) role = 'Bowler';
        else if (wpm < 0.5 && battingAvgProxy >= 15) role = 'Batter';
        else role = 'All-rounder';
      } else {
        // Not enough of either to call them a genuine specialist — rather
        // than defaulting blindly to Batter, lean toward whichever
        // discipline they actually contributed more value to, even on a
        // small sample (roughly weighting a wicket like 20 runs).
        role = (wkts * 20 > impact.runs) ? 'Bowler' : 'Batter';
      }
    }

    playerData[p] = { player: p, role: role, impact: impact, matchCount: matchCount, batInns: batInns, wkts: wkts, trueBattingAvg: trueBattingAvg };
  });

  // Playing enough matches isn't the same as actually contributing while out
  // there — someone can turn out regularly and still have a genuinely weak
  // season. Require a sensible minimum output for the role they've been
  // classified into (a keeper's primary value is glovework, so no batting
  // bar there; a batter needs both a real base of runs AND a genuine
  // average — a padded total from lots of low scores shouldn't count).
  function meetsQualityBar(x) {
    if (x.role === 'Keeper') return true;
    if (x.role === 'Batter') return x.impact.runs >= 50 && x.trueBattingAvg >= 12;
    if (x.role === 'Bowler') return x.wkts >= 5;
    if (x.role === 'All-rounder') return x.impact.runs >= 30 && x.wkts >= 3;
    return true;
  }
  var pool = Object.values(playerData).filter(function(x) { return x.matchCount >= minMatchesForEligibility && meetsQualityBar(x); });
  function takeTop(fromRole, n, excludeSet) {
    return pool.filter(function(x) { return x.role === fromRole && !excludeSet.has(x.player); })
      .sort(function(a, b) { return b.impact.total - a.impact.total; }).slice(0, n);
  }

  var picked = [], pickedNames = new Set();
  function addPicks(arr) { arr.forEach(function(x) { picked.push(x); pickedNames.add(x.player); }); }

  addPicks(takeTop('Keeper', 1, pickedNames));
  addPicks(takeTop('All-rounder', 2, pickedNames));
  addPicks(takeTop('Bowler', 3, pickedNames));
  addPicks(takeTop('Batter', 5, pickedNames));

  // Fill any shortfall (e.g. not enough genuine all-rounders this season)
  // from whoever's left, best impact score first, regardless of role.
  if (picked.length < 11) {
    var remaining = pool.filter(function(x) { return !pickedNames.has(x.player); })
      .sort(function(a, b) { return b.impact.total - a.impact.total; });
    while (picked.length < 11 && remaining.length) {
      var next = remaining.shift();
      picked.push(next); pickedNames.add(next.player);
    }
  }
  // Display in a real batting order — openers through the top/middle order,
  // then the keeper (a common slot for a genuine keeper-batter), then
  // all-rounders, then bowlers at the tail — not just ranked by raw impact.
  // Best player within each role still bats highest in that group.
  var battingOrderTier = { 'Batter': 1, 'Keeper': 2, 'All-rounder': 3, 'Bowler': 4 };
  picked.sort(function(a, b) {
    return (battingOrderTier[a.role] - battingOrderTier[b.role]) || (b.impact.total - a.impact.total);
  });

  window._seasonTeamData = { xi: picked, year: year };

  var totyList = document.getElementById('sa-toty-list');
  if (picked.length === 0) {
    totyList.innerHTML = '<div style="padding:16px;text-align:center;color:var(--muted);font-size:0.85rem">Not enough data for this season yet.</div>';
  } else {
    var roleColor = { Keeper: '#cfd6e0', 'All-rounder': '#4cc27c', Bowler: '#5b93e8', Batter: '#f0717b' };
    totyList.innerHTML = picked.map(function(s, i) {
      var newGroup = i > 0 && picked[i-1].role !== s.role;
      return '<div style="display:flex;align-items:center;gap:12px;padding:8px 4px;border-bottom:1px solid var(--border)' + (newGroup ? ';margin-top:12px' : '') + '">' +
        '<div style="width:24px;color:var(--muted);font-weight:700;font-size:0.85rem">' + (i + 1) + '</div>' +
        '<div style="flex:1;min-width:0"><strong>' + s.player + '</strong> ' +
          '<span style="font-size:0.72rem;color:' + (roleColor[s.role] || 'var(--muted)') + ';font-weight:600;margin-left:6px">' + s.role + '</span></div>' +
        '<div style="font-size:0.78rem;color:var(--muted)">' + s.impact.runs + ' runs \u00b7 ' + s.impact.wickets + ' wkts \u00b7 ' + s.impact.field + ' field</div>' +
      '</div>';
    }).join('');
  }

  // ── Individual season awards (club-wide, both XIs combined) ──
  var awards = [];

  // Player of the Season, by WAR — computed separately per XI since the two
  // teams play at genuinely different competitive levels (see the WAR
  // Leaderboard methodology), so "best player" should mean best relative to
  // that XI's own peers, not a single pooled comparison across both.
  TEAMS.forEach(function(team) {
    var w = computeWarLeaderboard(year, team);
    if (w.rows.length) awards.push({ label: team + ' XI Player of the Season', value: w.rows[0].war.toFixed(2) + ' WAR', who: w.rows[0].player, detail: year });
  });

  // Most Improved — biggest rise in total WAR (both XIs combined, each judged
  // against its own baseline) from the previous season. Only players who
  // appeared in both seasons qualify, so a debut season can't count as
  // "improvement" from nothing.
  var prevYear = String(parseInt(year, 10) - 1);
  var hasPrev = CRICKET_DATA.matches.some(function(m){ return m.Date.slice(0,4) === prevYear; });
  if (hasPrev) {
    var nowRows = computeWarLeaderboard(year, '').rows, prevRows = computeWarLeaderboard(prevYear, '').rows;
    var prevMap = {};
    prevRows.forEach(function(r){ prevMap[r.player] = r.war; });
    var best = null;
    nowRows.forEach(function(r) {
      if (!(r.player in prevMap)) return;
      var delta = r.war - prevMap[r.player];
      if (!best || delta > best.delta) best = {player: r.player, delta: delta, from: prevMap[r.player], to: r.war};
    });
    if (best && best.delta > 0) {
      awards.push({ label: 'Most Improved', value: '+' + best.delta.toFixed(2) + ' WAR', who: best.player,
        detail: prevYear + ': ' + best.from.toFixed(2) + ' \u2192 ' + year + ': ' + best.to.toFixed(2) });
    }
  }

  function topBy(rows, valueFn, playerFn, minCount) {
    var totals = {}, counts = {};
    rows.forEach(function(r) {
      var p = playerFn(r);
      if (!p) return;
      totals[p] = (totals[p] || 0) + valueFn(r);
      counts[p] = (counts[p] || 0) + 1;
    });
    var entries = Object.keys(totals).filter(function(p) { return !minCount || counts[p] >= minCount; });
    if (!entries.length) return null;
    entries.sort(function(a, b) { return totals[b] - totals[a]; });
    return { player: entries[0], value: totals[entries[0]] };
  }

  var battingInns = batF.filter(function(r) { return r.Dismissal !== 'DNB' && typeof r.Runs === 'number'; });
  var mostRuns = topBy(battingInns, function(r) { return r.Runs; }, function(r) { return r.Batter; });
  if (mostRuns) awards.push({ label: 'Batter of the Season', value: mostRuns.value + ' runs', who: mostRuns.player, detail: year });

  var avgTotals = {}, avgOuts = {}, avgCounts = {};
  battingInns.forEach(function(r) {
    avgTotals[r.Batter] = (avgTotals[r.Batter] || 0) + r.Runs;
    if (r.Dismissal !== 'Not Out') avgOuts[r.Batter] = (avgOuts[r.Batter] || 0) + 1;
    avgCounts[r.Batter] = (avgCounts[r.Batter] || 0) + 1;
  });
  var avgEntries = Object.keys(avgTotals).filter(function(p) { return avgCounts[p] >= 5 && avgOuts[p] > 0; })
    .map(function(p) { return { p: p, avg: avgTotals[p] / avgOuts[p] }; }).sort(function(a, b) { return b.avg - a.avg; });
  if (avgEntries.length) awards.push({ label: 'Best Batting Average', value: avgEntries[0].avg.toFixed(1), who: avgEntries[0].p, detail: 'Min 5 innings \u2014 ' + year });

  var mostWkts = topBy(bowlF, function(r) { return r.Wickets || 0; }, function(r) { return r.Bowler; });
  if (mostWkts) awards.push({ label: 'Bowler of the Season', value: mostWkts.value + ' wickets', who: mostWkts.player, detail: year });

  var econRuns = {}, econBalls = {}, econCounts = {};
  bowlF.forEach(function(r) {
    econRuns[r.Bowler] = (econRuns[r.Bowler] || 0) + (r.Runs || 0);
    econBalls[r.Bowler] = (econBalls[r.Bowler] || 0) + oversToBalls(r.Overs);
    econCounts[r.Bowler] = (econCounts[r.Bowler] || 0) + 1;
  });
  var econEntries = Object.keys(econRuns).filter(function(p) { return econCounts[p] >= 5 && econBalls[p] > 0; })
    .map(function(p) { return { p: p, econ: econRuns[p] / (econBalls[p] / 6) }; }).sort(function(a, b) { return a.econ - b.econ; });
  if (econEntries.length) awards.push({ label: 'Best Economy Rate', value: econEntries[0].econ.toFixed(2), who: econEntries[0].p, detail: 'Min 5 spells \u2014 ' + year });

  var mostField = topBy(fldF, function(r) { return (r.Dismissal === 'Caught' || r.Dismissal === 'Run Out') ? 1 : 0; }, function(r) { return r.Fielder; });
  if (mostField) awards.push({ label: 'Fielder of the Season', value: mostField.value + ' dismissals', who: mostField.player, detail: year });

  var mostMotm = topBy(motmF, function() { return 1; }, function(r) { return r.MOTM; });
  if (mostMotm) awards.push({ label: 'Most Man of the Match Awards', value: mostMotm.value, who: mostMotm.player, detail: year });

  var potmByYear = {};
  CRICKET_DATA.potm.forEach(function(r) {
    r.months.forEach(function(mo) {
      if (mo.slice(-4) === year) potmByYear[r.player] = (potmByYear[r.player] || 0) + 1;
    });
  });
  var potmEntries = Object.keys(potmByYear).sort(function(a, b) { return potmByYear[b] - potmByYear[a]; });
  if (potmEntries.length) awards.push({ label: 'Most Player of the Month Awards', value: potmEntries[0], noWho: true, valueIsWinner: true, count: potmByYear[potmEntries[0]], detail: year });

  // Leaderboards behind each award — built from exactly the same season data the award used
  function rankTotals(rows, valueFn, playerFn, fmt) {
    return function() {
      var t = {}; rows.forEach(function(r) { var p = playerFn(r), v = valueFn(r); if (typeof v !== 'number') v = parseFloat(v); if (p && v && !isNaN(v)) t[p] = (t[p] || 0) + v; });
      return Object.keys(t).sort(function(a, b) { return t[b] - t[a]; }).slice(0, 10).map(function(p) { return { player: p, value: fmt ? fmt(t[p]) : t[p] }; });
    };
  }
  var BOARDS = {};
  TEAMS.forEach(function(XI_POTS_TEAM) { BOARDS[XI_POTS_TEAM + ' XI Player of the Season'] = function() { return computeWarLeaderboard(year, XI_POTS_TEAM).rows.slice(0, 10).map(function(r) { return { player: r.player, value: r.war.toFixed(2) + ' WAR' }; }); }; });
  Object.assign(BOARDS, {
    'Most Improved': function() {
      var pm = {}; computeWarLeaderboard(prevYear, '').rows.forEach(function(r) { pm[r.player] = r.war; });
      return computeWarLeaderboard(year, '').rows.filter(function(r) { return r.player in pm; })
        .map(function(r) { return { player: r.player, d: r.war - pm[r.player], from: pm[r.player], to: r.war }; })
        .sort(function(a, b) { return b.d - a.d; }).slice(0, 10)
        .map(function(e) { return { player: e.player, value: (e.d >= 0 ? '+' : '') + e.d.toFixed(2) + ' WAR', detail: e.from.toFixed(2) + ' \u2192 ' + e.to.toFixed(2) }; });
    },
    'Batter of the Season': rankTotals(battingInns, function(r) { return r.Runs; }, function(r) { return r.Batter; }, function(v) { return v + ' runs'; }),
    'Best Batting Average': function() { return avgEntries.slice(0, 10).map(function(e) { return { player: e.p, value: e.avg.toFixed(1), detail: avgCounts[e.p] + ' innings' }; }); },
    'Bowler of the Season': rankTotals(bowlF, function(r) { return r.Wickets || 0; }, function(r) { return r.Bowler; }, function(v) { return v + ' wickets'; }),
    'Best Economy Rate': function() { return econEntries.slice(0, 10).map(function(e) { return { player: e.p, value: e.econ.toFixed(2), detail: econCounts[e.p] + ' spells' }; }); },
    'Fielder of the Season': rankTotals(fldF, function(r) { return (r.Dismissal === 'Caught' || r.Dismissal === 'Run Out') ? 1 : 0; }, function(r) { return r.Fielder; }, function(v) { return v + ' dismissals'; }),
    'Most Man of the Match Awards': rankTotals(motmF, function() { return 1; }, function(r) { return r.MOTM; }, function(v) { return v + (v === 1 ? ' award' : ' awards'); }),
    'Most Player of the Month Awards': function() { return Object.keys(potmByYear).sort(function(a, b) { return potmByYear[b] - potmByYear[a]; }).slice(0, 10)
      .map(function(p) { return { player: p, value: potmByYear[p] + (potmByYear[p] === 1 ? ' month' : ' months') }; }); }
  });
  var NOTES = { 'Best Batting Average': 'Minimum 5 innings', 'Best Economy Rate': 'Minimum 5 spells', 'Most Improved': 'Change in total WAR from ' + prevYear + ' (players who appeared in both seasons)' };
  awards.forEach(function(a) { a.board = BOARDS[a.label]; a.boardNote = NOTES[a.label]; a.boardYear = year; });
  window._seasonAwardsData = awards;
  var grid = document.getElementById('sa-awards-grid');
  if (awards.length === 0) {
    grid.innerHTML = '<div style="padding:16px;text-align:center;color:var(--muted);font-size:0.85rem">Not enough data for this season yet.</div>';
    return;
  }
  var GROUPS = [
    {name:'Headline', cls:'sa-headline', labels:TEAMS.map(function(t) { return t + ' XI Player of the Season'; }).concat(['Most Improved'])},
    {name:'Batting', labels:['Batter of the Season','Best Batting Average']},
    {name:'Bowling', labels:['Bowler of the Season','Best Economy Rate']},
    {name:'Fielding & recognition', labels:['Fielder of the Season','Most Man of the Match Awards','Most Player of the Month Awards']}
  ];
  function cardHTML(a, idx) {
    var who = a.valueIsWinner ? a.value : a.who;
    var val = a.valueIsWinner ? (a.count + (a.count === 1 ? ' month' : ' months'))
            : (a.label === 'Most Man of the Match Awards' ? (a.value + (a.value === 1 ? ' award' : ' awards')) : a.value);
    // The year is already chosen at the top of the page, so don't repeat it on every card
    var det = (a.detail === year) ? '' : String(a.detail).replace(' \u2014 ' + year, '');
    var SHORT = {'Most Man of the Match Awards':'Most Man of the Match','Most Player of the Month Awards':'Most Player of the Month'};
    var AWARD_ROLE = {'Batter of the Season': 'batting', 'Best Batting Average': 'batting', 'Bowler of the Season': 'bowling',
                      'Best Economy Rate': 'bowling', 'Fielder of the Season': 'fielding'};
    return '<div class="sa-card lb-clickable" data-chart-role="' + (AWARD_ROLE[a.label] || 'club') + '" role="button" tabindex="0" title="View top 10" onclick="openSeasonAwardBoard(' + idx + ')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();openSeasonAwardBoard(' + idx + ');}"><div class="sa-card-top"><div class="sa-card-label">' + (SHORT[a.label] || a.label) + '</div>' +
      '<button onclick="event.stopPropagation();shareSeasonAward(' + idx + ')" title="Share as image">Share</button></div>' +
      '<div class="sa-card-who" title="' + who + '">' + who + '</div>' +
      '<div class="sa-card-val">' + val + '</div>' +
      (det ? '<div class="sa-card-detail">' + det + '</div>' : '') + '</div>';
  }
  var used = {};
  var out = GROUPS.map(function(g) {
    var cards = awards.map(function(a, idx) { return {a:a, idx:idx}; }).filter(function(x) { return g.labels.indexOf(x.a.label) !== -1; });
    cards.forEach(function(x) { used[x.idx] = true; });
    if (!cards.length) return '';
    return '<div class="sa-group ' + (g.cls || '') + '"><div class="sa-group-title">' + g.name + '</div><div class="sa-cards">' +
      cards.map(function(x) { return cardHTML(x.a, x.idx); }).join('') + '</div></div>';
  }).join('');
  var rest = awards.map(function(a, idx) { return used[idx] ? '' : cardHTML(a, idx); }).join('');
  grid.innerHTML = out + (rest ? '<div class="sa-group"><div class="sa-group-title">Other</div><div class="sa-cards">' + rest + '</div></div>' : '');
}

function shareSeasonAward(idx) {
  var a = (window._seasonAwardsData || [])[idx];
  if (!a) return;
  renderMilestoneCardCanvas({
    statBig: a.valueIsWinner ? String(a.count) : String(a.value),
    statLabel: a.label,
    player: a.valueIsWinner ? a.value : a.who,
    subtitle: a.valueIsWinner ? (a.count === 1 ? 'award win' : 'award wins') : '',
    context: 'Season Award',
    dateLabel: a.detail
  });
}

function shareSeasonTeamCard() {
  var data = window._seasonTeamData;
  if (!data || !data.xi.length) return;
  var W = 1080, H = 1350;
  var canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  var ctx = canvas.getContext('2d');

  function draw(logoImg) {
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#161b22'); grad.addColorStop(1, '#0d1117');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#c5202f'; ctx.fillRect(0, 0, W, 12);
    ctx.textAlign = 'center';
    if (logoImg) ctx.drawImage(logoImg, W/2 - 70, 50, 140, 140);
    ctx.fillStyle = '#8b949e';
    ctx.font = '700 30px "Inter", sans-serif';
    ctx.fillText('HESSLE CRICKET CLUB', W/2, 230);
    ctx.fillStyle = '#ffffff';
    ctx.font = '400 64px "Bebas Neue", sans-serif';
    ctx.fillText('TEAM OF THE SEASON', W/2, 300);
    ctx.fillStyle = '#e6edf3';
    ctx.font = '600 32px "Inter", sans-serif';
    ctx.fillText(data.year, W/2, 345);

    var startY = 420;
    data.xi.forEach(function(s, i) {
      var y = startY + i * 78;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#8b949e';
      ctx.font = '700 28px "Inter", sans-serif';
      ctx.fillText(String(i + 1), 100, y);
      ctx.fillStyle = '#e6edf3';
      ctx.font = '700 36px "Inter", sans-serif';
      ctx.fillText(s.player, 150, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#8b949e';
      ctx.font = '400 22px "Inter", sans-serif';
      ctx.fillText(s.role.toUpperCase() + '  \u00b7  ' + s.impact.runs + ' runs \u00b7 ' + s.impact.wickets + ' wkts', W - 100, y);
      ctx.textAlign = 'center';
    });

    _downloadCanvasAsImage(canvas, 'Team_of_the_Season_' + data.year);
  }

  var finish = function() {
    var logo = document.querySelector('.header img');
    if (!logo || !logo.src) { draw(null); return; }
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function() { draw(img); };
    img.onerror = function() { draw(null); };
    img.src = logo.src;
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(finish).catch(finish);
  else finish();
}

// ============================================================
// DATA QUALITY CHECKER — automated versions of the checks that have
// otherwise been done by hand on every data update: duplicate/orphaned
// records, opponent-name inconsistencies, impossible dates, invalid overs
// notation, and MOTM coverage gaps.
// ============================================================
// ============================================================
// WAR LEADERBOARD — a cricket adaptation of baseball's Wins Above
// Replacement. Batting runs above a replacement-level baseline, plus
// bowling runs saved, plus fielding value (catches, run-outs, stumpings),
// converted into wins via a runs-per-win constant derived from this club's
// own results. See About & Methodology for the full write-up.
// ============================================================

// The runs-per-win constant is deliberately NOT recomputed per filter — it's
// a stable property of how runs translate to wins for this club overall,
// derived once from every decided match in the whole dataset. Recomputing
// it on a small filtered slice (e.g. one team, one season) produces a wildly
// unstable number if that slice happens to over- or under-perform its own
// run difference, which defeats the point of a fixed conversion constant.
var _warRPW = null;
function getWarRPW() {
  if (_warRPW !== null) return _warRPW;
  var matches = CRICKET_DATA.matches.filter(function(m) { return m.Result !== 'D'; });
  var G = matches.length;
  var avgRS = matches.reduce(function(s,m){return s+m['Runs Scored'];}, 0) / G;
  var avgRA = matches.reduce(function(s,m){return s+m['Runs Conceded'];}, 0) / G;
  var k = 2;
  var dWinPct_dRS = k * Math.pow(avgRS, k-1) * Math.pow(avgRA, k) / Math.pow(Math.pow(avgRS,k)+Math.pow(avgRA,k), 2);
  _warRPW = 1 / dWinPct_dRS;
  return _warRPW;
}

// Computes RAR for one specific team scope (matches played, batting, bowling,
// fielding all filtered to that team) using baselines relative to THAT team's
// own player pool. 1st and 2nd XI play at genuinely different competitive
// levels — pooling both into one baseline would unfairly penalise 2nd XI
// players against a baseline dragged up by the club's strongest batters, and
// flatter 1st XI players against one dragged down by the 2nd XI. Keeping
// baselines separate per XI avoids that.
function computeWarForScope(yearFilter, team) {
  function inScope(r) {
    if (yearFilter && r.Date.slice(0,4) !== yearFilter) return false;
    if (r.Team !== team) return false;
    return true;
  }
  var bat = CRICKET_DATA.batting.filter(function(r) {
    return inScope(r) && r.Dismissal !== 'DNB' && typeof r.Runs === 'number' && typeof r.Balls === 'number' && r.Balls > 0;
  });
  var bowl = CRICKET_DATA.bowling.filter(inScope);
  var fld = CRICKET_DATA.fielding.filter(inScope);
  var kp = CRICKET_DATA.keeping.filter(inScope);

  var totalRunsBat = bat.reduce(function(s,r){return s+r.Runs;}, 0);
  var totalBallsBat = bat.reduce(function(s,r){return s+r.Balls;}, 0);
  var replacementSR = totalBallsBat > 0 ? (totalRunsBat / totalBallsBat) * 0.70 : 0;
  // Mirrors the bowling wicket fix: a batter's own dismissal uses up one of
  // the team's limited wickets, independent of how fast they scored getting
  // there. Without this, two batters with identical runs and balls faced are
  // valued identically even if one got out every innings and the other was
  // frequently not out — a real gap, since preserving a wicket has value a
  // pure strike-rate lens can't see. Replacement-level batters are dismissed
  // MORE often per ball than average (mirroring replacement economy being
  // worse than average), not less.
  var totalDismissalsBat = bat.reduce(function(s,r){return s+(r.Dismissal!=='Not Out'?1:0);}, 0);
  var replacementDismissalRate = totalBallsBat > 0 ? (totalDismissalsBat / totalBallsBat) * 1.30 : 0;

  var totalRunsBowl = bowl.reduce(function(s,r){return s+(r.Runs||0);}, 0);
  var totalBallsBowl = bowl.reduce(function(s,r){return s+oversToBalls(r.Overs);}, 0);
  var replacementEcon = totalBallsBowl > 0 ? (totalRunsBowl / (totalBallsBowl/6)) * 1.30 : 0;

  var totalWkts = bowl.reduce(function(s,r){return s+(r.Wickets||0);}, 0);
  var runsPerWicket = totalWkts > 0 ? totalRunsBowl / totalWkts : 0;
  var totalBowlOvers = totalBallsBowl / 6;
  var squadWktsPerOver = totalBowlOvers > 0 ? totalWkts / totalBowlOvers : 0;
  var replacementWktRate = squadWktsPerOver * 0.70;

  // Replacement-level fielding: everyone who plays a match is expected to
  // contribute SOME general fielding value, at a baseline rate derived from
  // this scope's own average dismissals per OVER FIELDED — not per match
  // played. Matches vary hugely in how many overs get bowled (from 17 to a
  // full 45 this season alone), so a player who fields a full 45-over
  // innings and one who fields a 17-over blowout had very different real
  // opportunity, even though both count as "1 match" the same way. Run-outs
  // are also weighted higher than catches here, consistent with the
  // Fielder of the Season analysis — a more purely self-made play, not
  // dependent on a bowler creating a false shot. Wicketkeeping is
  // deliberately excluded from this baseline: only one person keeps per
  // match, so it isn't something everyone is expected to do, and stays as
  // pure bonus value on top.
  var FIELDING_TYPE_WEIGHT = {'Caught': 1.0, 'Run Out': 1.5};
  var matchOversLookup = {};
  CRICKET_DATA.matches.filter(inScope).forEach(function(m) {
    matchOversLookup[m.Date + '|' + m.Opponent] = m['Overs Bowled'] || 0;
  });
  var matchesPlayed = {};
  [['batting','Batter'], ['bowling','Bowler'], ['fielding','Fielder']].forEach(function(pair) {
    CRICKET_DATA[pair[0]].filter(inScope).forEach(function(r) {
      if (r.Dismissal === 'DNB') return;
      var p = r[pair[1]];
      if (!matchesPlayed[p]) matchesPlayed[p] = new Set();
      matchesPlayed[p].add(r.Date + '|' + r.Opponent);
    });
  });
  var oversFielded = {};
  Object.keys(matchesPlayed).forEach(function(p) {
    oversFielded[p] = 0;
    matchesPlayed[p].forEach(function(key) { oversFielded[p] += matchOversLookup[key] || 0; });
  });
  var totalOversFielded = Object.keys(oversFielded).reduce(function(s,p){return s+oversFielded[p];}, 0);
  var totalWeightedFieldingDismissals = fld.reduce(function(s,r) {
    return s + (FIELDING_TYPE_WEIGHT[r.Dismissal] || 0);
  }, 0);
  var avgFieldingRate = totalOversFielded > 0 ? totalWeightedFieldingDismissals / totalOversFielded : 0;
  var replacementFieldingRate = avgFieldingRate * 0.70;

  var RPW = getWarRPW();

  var batStats = {};
  bat.forEach(function(r) {
    if (!batStats[r.Batter]) batStats[r.Batter] = {runs:0, balls:0, outs:0};
    batStats[r.Batter].runs += r.Runs;
    batStats[r.Batter].balls += r.Balls;
    if (r.Dismissal !== 'Not Out') batStats[r.Batter].outs += 1;
  });
  var bRAR = {};
  Object.keys(batStats).forEach(function(p) {
    var srRAR = batStats[p].runs - (replacementSR * batStats[p].balls);
    var expectedOuts = replacementDismissalRate * batStats[p].balls;
    var wicketPreservation = (expectedOuts - batStats[p].outs) * runsPerWicket;
    bRAR[p] = srRAR + wicketPreservation;
  });

  var bowlStats = {};
  bowl.forEach(function(r) {
    if (!bowlStats[r.Bowler]) bowlStats[r.Bowler] = {runs:0, balls:0, wkts:0};
    bowlStats[r.Bowler].runs += (r.Runs||0);
    bowlStats[r.Bowler].balls += oversToBalls(r.Overs);
    bowlStats[r.Bowler].wkts += (r.Wickets||0);
  });
  // Bowling RAR has two genuinely separate components, mirroring how baseball's
  // own pitching WAR isolates strikeouts (an outcome needing no fielder) from
  // runs allowed. Economy captures containment skill; wickets are credited
  // separately using the same runs-per-wicket value used for fielding credit,
  // since cricket has no baseball equivalent — wickets are a scarce resource
  // that can end an innings outright, not just suppress scoring.
  var bwRAR = {};
  Object.keys(bowlStats).forEach(function(p) {
    var overs = bowlStats[p].balls/6;
    var economyRAR = (replacementEcon * overs) - bowlStats[p].runs;
    var expectedWkts = replacementWktRate * overs;
    var wicketValue = (bowlStats[p].wkts - expectedWkts) * runsPerWicket;
    bwRAR[p] = economyRAR + wicketValue;
  });

  // General fielding RAR: weighted dismissals vs. the replacement-level rate
  // scaled by overs actually fielded — this is where negative fielding
  // value comes from.
  var fRAR = {};
  Object.keys(matchesPlayed).forEach(function(p) {
    var actualWeighted = fld.filter(function(r){return r.Fielder===p;})
      .reduce(function(s,r){return s + (FIELDING_TYPE_WEIGHT[r.Dismissal] || 0);}, 0);
    var expected = replacementFieldingRate * oversFielded[p];
    fRAR[p] = (actualWeighted - expected) * runsPerWicket;
  });
  // Keeping RAR: gets its OWN replacement-level baseline, calibrated to the
  // keeper-specific dismissal rate per match kept (roughly 7x the general
  // fielding rate, since a keeper is involved in every ball) — not treated
  // as pure bonus. Without this, every dismissal a keeper takes counts as
  // "above and beyond" value, when a large share of it is simply what a
  // competent keeper is expected to do by standing there. Only dismissals
  // above that expected rate represent genuine above-replacement value.
  var matchesKept = {};
  kp.forEach(function(r) {
    var p = r.Keeper;
    if (!matchesKept[p]) matchesKept[p] = new Set();
    matchesKept[p].add(r.Date + '|' + r.Opponent);
  });
  var totalMatchesKept = Object.keys(matchesKept).reduce(function(s,p){return s+matchesKept[p].size;}, 0);
  var totalKeepingDismissals = kp.filter(function(r){return r.Dismissal==='Caught'||r.Dismissal==='Stumping'||r.Dismissal==='Stumped';}).length;
  var avgKeepingRate = totalMatchesKept > 0 ? totalKeepingDismissals / totalMatchesKept : 0;
  var replacementKeepingRate = avgKeepingRate * 0.70;

  var kRAR = {};
  Object.keys(matchesKept).forEach(function(p) {
    var actualDismissals = kp.filter(function(r){return r.Keeper===p && (r.Dismissal==='Caught'||r.Dismissal==='Stumping'||r.Dismissal==='Stumped');}).length;
    var expected = replacementKeepingRate * matchesKept[p].size;
    kRAR[p] = (actualDismissals - expected) * runsPerWicket;
  });

  var allPlayers = {};
  Object.keys(bRAR).forEach(function(p){allPlayers[p]=true;});
  Object.keys(bwRAR).forEach(function(p){allPlayers[p]=true;});
  Object.keys(fRAR).forEach(function(p){allPlayers[p]=true;});
  Object.keys(kRAR).forEach(function(p){allPlayers[p]=true;});

  var perPlayer = {};
  Object.keys(allPlayers).forEach(function(p) {
    perPlayer[p] = {bRAR: bRAR[p]||0, bwRAR: bwRAR[p]||0, fRAR: (fRAR[p]||0) + (kRAR[p]||0)};
  });

  return {perPlayer: perPlayer, RPW: RPW, replacementSR: replacementSR, replacementEcon: replacementEcon, runsPerWicket: runsPerWicket, replacementKeepingRate: replacementKeepingRate, replacementWktRate: replacementWktRate, replacementDismissalRate: replacementDismissalRate};
}

function computeWarLeaderboard(yearFilter, teamFilter) {
  var scopes = teamFilter ? [teamFilter] : TEAMS.slice();
  var scopeResults = scopes.map(function(t) { return computeWarForScope(yearFilter, t); });

  var RPW = scopeResults[0].RPW; // same constant regardless of scope

  var merged = {};
  scopeResults.forEach(function(res) {
    Object.keys(res.perPlayer).forEach(function(p) {
      if (!merged[p]) merged[p] = {bRAR:0, bwRAR:0, fRAR:0};
      merged[p].bRAR += res.perPlayer[p].bRAR;
      merged[p].bwRAR += res.perPlayer[p].bwRAR;
      merged[p].fRAR += res.perPlayer[p].fRAR;
    });
  });

  var rows = Object.keys(merged).map(function(p) {
    var m = merged[p];
    var total = m.bRAR + m.bwRAR + m.fRAR;
    return {player:p, bRAR:m.bRAR, bwRAR:m.bwRAR, fRAR:m.fRAR, total:total, war: total/RPW};
  });
  rows.sort(function(a,b){return b.war - a.war;});

  return {
    rows: rows, RPW: RPW,
    replacementSR: scopeResults.map(function(r){return r.replacementSR;}),
    replacementEcon: scopeResults.map(function(r){return r.replacementEcon;}),
    runsPerWicket: scopeResults.map(function(r){return r.runsPerWicket;}),
    replacementKeepingRate: scopeResults.map(function(r){return r.replacementKeepingRate;}),
    replacementWktRate: scopeResults.map(function(r){return r.replacementWktRate;}),
    replacementDismissalRate: scopeResults.map(function(r){return r.replacementDismissalRate;}),
    scopeLabels: scopes
  };
}

// Player of the Season winners, across every year on record for both XIs —
// cached since this is a property of the whole dataset, not any one player
// or page, and would otherwise be recomputed unnecessarily on every profile
// view. Returns a map of player name -> array of {year, team} wins.
var _playerOfSeasonCache = null;
function getPlayerOfSeasonWins() {
  if (_playerOfSeasonCache) return _playerOfSeasonCache;
  var wins = {};
  var years = [...new Set(CRICKET_DATA.matches.map(function(m){return m.Date.slice(0,4);}))];
  years.forEach(function(year) {
    TEAMS.forEach(function(team) {
      var result = computeWarLeaderboard(year, team);
      if (result.rows.length) {
        var winner = result.rows[0].player;
        if (!wins[winner]) wins[winner] = [];
        wins[winner].push({year: year, team: team});
      }
    });
  });
  _playerOfSeasonCache = wins;
  return wins;
}

function populateWarYears() {
  var sel = document.getElementById('warYear');
  if (!sel || sel.options.length > 1) return; // already populated
  var years = [...new Set(CRICKET_DATA.matches.map(function(m){return m.Date.slice(0,4);}))].sort().reverse();
  years.forEach(function(y) {
    sel.innerHTML += '<option value="' + y + '">' + y + '</option>';
  });
}

function renderWarLeaderboard() {
  populateWarYears();
  var yearFilter = document.getElementById('warYear').value;
  var teamFilter = document.getElementById('warTeam').value;
  var result = computeWarLeaderboard(yearFilter, teamFilter);

  // When both XIs are shown, baselines were computed separately per XI (see
  // computeWarForScope) rather than pooled — 1st and 2nd XI play at genuinely
  // different levels, so display each scope's own value rather than a single
  // blended number that would misrepresent both.
  function fmtScoped(vals, fmt) {
    if (vals.length === 1) return fmt(vals[0]);
    return result.scopeLabels.map(function(label, i) { return label + ' XI: ' + fmt(vals[i]); }).join(' / ');
  }

  var kpisEl = document.getElementById('war-kpis');
  if (kpisEl) kpisEl.innerHTML =
    '<div class="kpi"><div class="kpi-val">' + result.RPW.toFixed(0) + '</div><div class="kpi-label">Runs Per Win</div></div>' +
    '<div class="kpi"><div class="kpi-val" style="font-size:1.1rem">' + fmtScoped(result.replacementSR, function(v){return (v*100).toFixed(1);}) + '</div><div class="kpi-label">Replacement SR</div></div>' +
    '<div class="kpi"><div class="kpi-val" style="font-size:1.1rem">' + fmtScoped(result.replacementEcon, function(v){return v.toFixed(2);}) + '</div><div class="kpi-label">Replacement Economy</div></div>' +
    '<div class="kpi"><div class="kpi-val" style="font-size:1.1rem">' + fmtScoped(result.runsPerWicket, function(v){return v.toFixed(1);}) + '</div><div class="kpi-label">Runs / Fielding Dismissal</div></div>' +
    '<div class="kpi"><div class="kpi-val" style="font-size:1.1rem">' + fmtScoped(result.replacementKeepingRate, function(v){return v.toFixed(2);}) + '</div><div class="kpi-label">Replacement Keeping Rate /match</div></div>' +
    '<div class="kpi"><div class="kpi-val" style="font-size:1.1rem">' + fmtScoped(result.replacementWktRate, function(v){return v.toFixed(3);}) + '</div><div class="kpi-label">Replacement Wickets /over</div></div>' +
    '<div class="kpi"><div class="kpi-val" style="font-size:1.1rem">' + fmtScoped(result.replacementDismissalRate, function(v){return (v*100).toFixed(2);}) + '</div><div class="kpi-label">Replacement Dismissal% /ball</div></div>';

  var tbody = document.getElementById('war-tbody');
  if (tbody) {
    tbody.innerHTML = result.rows.map(function(r, i) {
      return '<tr>' +
        '<td>' + (i+1) + '</td>' +
        '<td><strong>' + r.player + '</strong></td>' +
        '<td style="color:' + (r.bRAR>=0?'var(--green)':'var(--red)') + '">' + r.bRAR.toFixed(0) + '</td>' +
        '<td style="color:' + (r.bwRAR>=0?'var(--green)':'var(--red)') + '">' + r.bwRAR.toFixed(0) + '</td>' +
        '<td style="color:' + (r.fRAR>=0?'var(--green)':'var(--red)') + '">' + r.fRAR.toFixed(0) + '</td>' +
        '<td><strong>' + r.total.toFixed(0) + '</strong></td>' +
        '<td style="color:' + (r.war>=0?'var(--text)':'var(--red)') + '"><strong>' + r.war.toFixed(2) + '</strong></td>' +
        '</tr>';
    }).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:24px;">No data for this selection</td></tr>';
    if (typeof initTableLimit === 'function') initTableLimit('tblWar');
  }
}

function renderDataQuality() {
  var summaryEl = document.getElementById('dq-summary');
  var resultsEl = document.getElementById('dq-results');
  if (!summaryEl || !resultsEl) return;

  var checks = [];

  // ── 1. Opponent name consistency ──────────────────────────
  (function() {
    function baseName(o) {
      return o.replace(/\s*&\s*/g, ' and ').replace(/\bCC\b/gi, '').replace(/\s+/g, ' ').trim().toLowerCase();
    }
    var byBase = {};
    ['matches', 'batting', 'bowling', 'fielding', 'keeping'].forEach(function(cat) {
      (CRICKET_DATA[cat] || []).forEach(function(r) {
        if (!r.Opponent) return;
        var base = baseName(r.Opponent);
        if (!byBase[base]) byBase[base] = new Set();
        byBase[base].add(r.Opponent);
      });
    });
    var issues = [];
    Object.keys(byBase).forEach(function(base) {
      if (byBase[base].size > 1) issues.push(Array.from(byBase[base]).join('  vs  '));
    });
    checks.push({ name: 'Opponent name consistency', issues: issues,
      pass: 'Every opponent has exactly one spelling across all datasets.' });
  })();

  // ── 2. Per-innings ball-count consistency ─────────────────
  (function() {
    var matchOvers = {};
    CRICKET_DATA.matches.forEach(function(m) {
      matchOvers[m.Date + '|' + m.Team + '|' + m.Opponent] = m['Overs Batted'];
    });
    var byInnings = {};
    CRICKET_DATA.batting.forEach(function(r) {
      if (r.Dismissal === 'DNB') return;
      var key = r.Date + '|' + r.Team + '|' + r.Opponent;
      if (!byInnings[key]) byInnings[key] = 0;
      if (!r.BallsEstimated) byInnings[key] += (r.Balls || 0);
    });
    var issues = [];
    Object.keys(byInnings).forEach(function(key) {
      var trueOvers = matchOvers[key];
      if (trueOvers === undefined) return;
      var trueBalls = oversToBalls(trueOvers);
      if (byInnings[key] > trueBalls * 1.15) {
        var parts = key.split('|');
        issues.push(parts[0] + ' \u2014 ' + parts[1] + ' XI vs ' + parts[2] +
          ': recorded balls faced (' + byInnings[key] + ') exceed the match\'s actual overs (' + trueBalls + ' balls)');
      }
    });
    checks.push({ name: 'Per-innings ball counts vs. match record', issues: issues,
      pass: 'No innings has individually-recorded balls faced exceeding the real overs bowled at it.' });
  })();

  // ── 3. Invalid overs notation (fractional part outside 0\u20135) ──
  (function() {
    function fracOf(o) {
      if (typeof o !== 'number') return null;
      var whole = Math.trunc(o);
      return Math.round((o - whole) * 10);
    }
    var issues = [];
    CRICKET_DATA.bowling.forEach(function(r) {
      var f = fracOf(r.Overs);
      if (f !== null && f >= 6) issues.push(r.Date + ' \u2014 ' + r.Bowler + ' vs ' + r.Opponent + ': Overs=' + r.Overs);
    });
    CRICKET_DATA.matches.forEach(function(m) {
      ['Overs Batted', 'Overs Bowled'].forEach(function(field) {
        var f = fracOf(m[field]);
        if (f !== null && f >= 6) issues.push(m.Date + ' \u2014 ' + m.Team + ' XI vs ' + m.Opponent + ': ' + field + '=' + m[field]);
      });
    });
    checks.push({ name: 'Invalid overs notation', issues: issues,
      pass: 'Every recorded overs value has a valid 0\u20135 ball fraction.' });
  })();

  // ── 4. Orphaned records (no matching match) ───────────────
  (function() {
    var matchKeys = new Set(CRICKET_DATA.matches.map(function(m) { return m.Date + '|' + m.Team + '|' + m.Opponent; }));
    var issues = [];
    var cats = [['batting', 'Batter'], ['bowling', 'Bowler'], ['fielding', 'Fielder'], ['keeping', 'Keeper']];
    cats.forEach(function(pair) {
      var seen = new Set();
      (CRICKET_DATA[pair[0]] || []).forEach(function(r) {
        var key = r.Date + '|' + r.Team + '|' + r.Opponent;
        if (!matchKeys.has(key) && !seen.has(key)) {
          seen.add(key);
          issues.push(pair[0] + ': ' + key.replace(/\|/g, ' \u2014 '));
        }
      });
    });
    checks.push({ name: 'Orphaned records (no matching match)', issues: issues,
      pass: 'Every batting, bowling, fielding and keeping record ties back to a real match.' });
  })();

  // ── 5. MOTM coverage ───────────────────────────────────────
  (function() {
    var motmKeys = new Set(CRICKET_DATA.motm.map(function(m) { return m.Date + '|' + m.Team + '|' + m.Opponent; }));
    var issues = [];
    CRICKET_DATA.matches.forEach(function(m) {
      var key = m.Date + '|' + m.Team + '|' + m.Opponent;
      if (!motmKeys.has(key)) issues.push(m.Date + ' \u2014 ' + m.Team + ' XI vs ' + m.Opponent);
    });
    checks.push({ name: 'Man of the Match coverage', issues: issues,
      pass: 'Every match has a Man of the Match on record (' + CRICKET_DATA.matches.length + ' of ' + CRICKET_DATA.matches.length + ').' });
  })();

  // ── 6. Unexpected dismissal labels ─────────────────────────
  (function() {
    var validBat = ['Caught','Bowled','LBW','Run Out','Stumped','Not Out','DNB','Ct & B','Hit Wicket','Retired','Retired Not Out','Did Not Bat'];
    var validField = ['Caught','Run Out'];
    var validKeep = ['Caught','Stumping','Stumped'];
    var issues = [];
    var seenBad = new Set();
    CRICKET_DATA.batting.forEach(function(r) {
      if (validBat.indexOf(r.Dismissal) === -1 && !seenBad.has('bat:'+r.Dismissal)) {
        seenBad.add('bat:'+r.Dismissal);
        issues.push('Batting: unrecognised dismissal "' + r.Dismissal + '"');
      }
    });
    CRICKET_DATA.fielding.forEach(function(r) {
      if (validField.indexOf(r.Dismissal) === -1 && !seenBad.has('fld:'+r.Dismissal)) {
        seenBad.add('fld:'+r.Dismissal);
        issues.push('Fielding: unrecognised dismissal "' + r.Dismissal + '"');
      }
    });
    CRICKET_DATA.keeping.forEach(function(r) {
      if (validKeep.indexOf(r.Dismissal) === -1 && !seenBad.has('kp:'+r.Dismissal)) {
        seenBad.add('kp:'+r.Dismissal);
        issues.push('Keeping: unrecognised dismissal "' + r.Dismissal + '"');
      }
    });
    checks.push({ name: 'Dismissal label consistency', issues: issues,
      pass: 'Every dismissal type across batting, fielding and keeping is a recognised value.' });
  })();

  // ── 8. Batted but no runs recorded ──────────────────────────
  (function() {
    var issues = CRICKET_DATA.batting.filter(function(r) {
      return r.Dismissal && ['DNB','Did Not Bat'].indexOf(r.Dismissal) === -1 && typeof r.Runs !== 'number';
    }).map(function(r) { return r.Date + ' \u2014 ' + r.Batter + ' (' + r.Team + ' XI vs ' + r.Opponent + '): dismissal "' + r.Dismissal + '" but no runs recorded'; });
    checks.push({ name: 'Innings with no runs recorded', issues: issues,
      pass: 'Every innings marked as batted has a runs figure.' });
  })();

  // ── 7. Date sanity ─────────────────────────────────────────
  (function() {
    var today = new Date();
    var issues = [];
    CRICKET_DATA.matches.forEach(function(m) {
      var d = new Date(m.Date + 'T12:00:00');
      if (isNaN(d.getTime()) || d.getFullYear() < 2015 || d > new Date(today.getFullYear() + 1, 11, 31)) {
        issues.push(m.Date + ' \u2014 ' + m.Team + ' XI vs ' + m.Opponent + ' (outside a sensible date range)');
      }
      if (m['Home/Away'] !== 'Home' && m['Home/Away'] !== 'Away') {
        issues.push(m.Date + ' vs ' + m.Opponent + ': Home/Away = "' + m['Home/Away'] + '"');
      }
    });
    checks.push({ name: 'Date and Home/Away sanity', issues: issues,
      pass: 'Every match date is plausible and Home/Away is always Home or Away.' });
  })();

  // ── Render ──────────────────────────────────────────────────
  var totalIssues = checks.reduce(function(s, c) { return s + c.issues.length; }, 0);
  summaryEl.innerHTML = '<div class="kpi-row">' +
    '<div class="kpi ' + (totalIssues === 0 ? 'green' : 'amber') + '"><div class="kpi-val">' + totalIssues + '</div><div class="kpi-label">Issues Found</div></div>' +
    '<div class="kpi"><div class="kpi-val">' + checks.length + '</div><div class="kpi-label">Checks Run</div></div>' +
    '<div class="kpi blue"><div class="kpi-val">' + checks.filter(function(c){return c.issues.length===0;}).length + '</div><div class="kpi-label">Checks Passed</div></div>' +
  '</div>';

  resultsEl.innerHTML = checks.map(function(c) {
    var ok = c.issues.length === 0;
    return '<div class="table-card"><div style="padding:14px 18px">' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:' + (ok ? '0' : '8') + 'px">' +
        '<span style="color:' + (ok ? 'var(--green)' : 'var(--red)') + ';font-size:1.1rem">' + (ok ? '\u2713' : '\u26a0') + '</span>' +
        '<strong style="font-size:0.92rem">' + c.name + '</strong>' +
        (ok ? '' : '<span style="font-size:0.75rem;color:var(--red);margin-left:auto">' + c.issues.length + ' found</span>') +
      '</div>' +
      (ok
        ? '<div style="font-size:0.82rem;color:var(--muted);padding-left:26px">' + c.pass + '</div>'
        : '<div style="font-size:0.8rem;color:var(--muted);padding-left:26px;max-height:200px;overflow-y:auto">' +
            c.issues.slice(0, 30).map(function(i) { return '<div style="padding:3px 0;border-bottom:1px solid var(--border)">' + i + '</div>'; }).join('') +
            (c.issues.length > 30 ? '<div style="padding:6px 0;color:var(--muted)">\u2026 and ' + (c.issues.length - 30) + ' more</div>' : '') +
          '</div>') +
    '</div></div>';
  }).join('');
}

// ============================================================
// LEADERBOARD POP-UP — opened from any club record, recently-broken record
// or season award. Each source supplies its own board() built from the same
// calculation as the record itself, so the #1 here always matches the card.
// ============================================================
function showLeaderboard(title, subtitle, rows) {
  var ov = document.getElementById('lb-overlay');
  if (!ov) {
    ov = document.createElement('div'); ov.id = 'lb-overlay';
    ov.innerHTML = '<div class="lb-modal" role="dialog" aria-modal="true" aria-labelledby="lb-title">' +
      '<div class="lb-head"><div><div id="lb-title" class="lb-title"></div><div id="lb-sub" class="lb-sub"></div></div>' +
      '<button class="lb-close" onclick="closeLeaderboard()" aria-label="Close">\u2715</button></div>' +
      '<div id="lb-body" class="lb-body"></div></div>';
    ov.addEventListener('click', function(e) { if (e.target === ov) closeLeaderboard(); });
    ov.addEventListener('click', function(e) { var l = e.target.closest('.lb-player'); if (l) { e.preventDefault(); closeLeaderboard(); goToPlayer(l.dataset.player); } });
    document.body.appendChild(ov);
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape' && ov.classList.contains('open')) closeLeaderboard(); });
  }
  document.getElementById('lb-title').textContent = title;
  document.getElementById('lb-sub').textContent = subtitle || '';
  var safe = function(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  rows = (rows || []).slice(0, 10);
  document.getElementById('lb-body').innerHTML = (rows && rows.length) ?
    '<table class="lb-table"><tbody>' + rows.map(function(r, i) {
      return '<tr' + (i === 0 ? ' class="lb-first"' : '') + '><td class="lb-rank">' + (i + 1) + '</td>' +
        '<td>' + (r.noLink ? '<span style="font-weight:600">' + safe(r.player) + '</span>'
                           : '<a href="#" class="lb-player" data-player="' + safe(r.player) + '">' + safe(r.player) + '</a>') +
        (r.detail ? '<div class="lb-detail">' + safe(r.detail) + '</div>' : '') + '</td>' +
        '<td class="lb-val">' + safe(r.value) + '</td></tr>';
    }).join('') + '</tbody></table>'
    : '<div style="padding:24px;text-align:center;color:var(--muted)">No ranking available for this one.</div>';
  window._lbReturnFocus = document.activeElement;
  ov.classList.add('open');
  ov.querySelector('.lb-close').focus();
}
function closeLeaderboard() {
  var ov = document.getElementById('lb-overlay'); if (ov) ov.classList.remove('open');
  if (window._lbReturnFocus && window._lbReturnFocus.focus) window._lbReturnFocus.focus();
}
function _boardRows(item) { try { return typeof item.board === 'function' ? item.board() : (item.board || []); } catch (e) { console.warn('leaderboard failed', e); return []; } }
function openClubRecordBoard(i) {
  var r = (window._clubRecords || [])[i]; if (!r) return;
  showLeaderboard(r.label, r.boardNote || 'Top 10, using the current Year and Team filters', _boardRows(r));
}
function openRecentRecordBoard(i) {
  var r = (window._recentRecordsData || [])[i]; if (!r) return;
  showLeaderboard(r.label, r.boardNote || 'Top 10 all time', _boardRows(r));
}
function openSeasonAwardBoard(i) {
  var a = (window._seasonAwardsData || [])[i]; if (!a) return;
  showLeaderboard(a.label + ' \u2014 ' + a.boardYear, a.boardNote || 'Top 10 this season', _boardRows(a));
}

// ── Headline cards on other pages that open a top 10 ───────────────────────
// Each provider uses exactly the same scope as the card it's attached to
// (all-time, the Year/Team filters, or the Season page's own pickers).
function _countBy(rows, playerFn, valueFn) {
  var t = {}; rows.forEach(function(r) { var p = playerFn(r); if (!p) return; var v = valueFn ? valueFn(r) : 1; if (v) t[p] = (t[p] || 0) + v; });
  return Object.keys(t).sort(function(a, b) { return t[b] - t[a]; }).map(function(p) { return { player: p, n: t[p] }; });
}
function _plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
function _filterNote() {
  return 'Top 10' + (yearFilterLabel() ? ', ' + yearFilterLabel() : ', all years') +
         (teamFilterLabel() ? ', ' + teamFilterLabel() : ', all XIs');
}
var KPI_BOARDS = [
  { box: 'overview-kpis', match: /Top MoTM/i, title: 'Most Man of the Match awards', note: function() { return 'Top 10, all time'; },
    rows: function() { return _countBy(CRICKET_DATA.motm, function(r) { return r.MOTM; }).map(function(e) { return { player: e.player, value: _plural(e.n, 'award', 'awards') }; }); } },
  { box: 'awards-kpis', match: /Most MoTM/i, title: 'Most Man of the Match awards', note: function() { return 'Top 10, all time'; },
    rows: function() { return _countBy(CRICKET_DATA.motm, function(r) { return r.MOTM; }).map(function(e) { return { player: e.player, value: _plural(e.n, 'award', 'awards') }; }); } },
  { box: 'awards-kpis', match: /Most PotM/i, title: 'Most Player of the Month awards', note: function() { return 'Top 10, all time'; },
    rows: function() { return CRICKET_DATA.potm.slice().sort(function(a, b) { return b.months.length - a.months.length; })
      .map(function(r) { return { player: r.player, value: _plural(r.months.length, 'month', 'months') }; }); } },
  { box: 'awards-kpis', match: /Most Player of Season/i, title: 'Most Player of the Season awards', note: function() { return 'Top 10, all time (by WAR, one winner per XI each season)'; },
    rows: function() { var w = getPlayerOfSeasonWins(); return Object.keys(w).sort(function(a, b) { return w[b].length - w[a].length; })
      .map(function(p) { return { player: p, value: _plural(w[p].length, 'season', 'seasons'), detail: w[p].map(function(x) { return x.year + ' ' + x.team; }).join(', ') }; }); } },
  { box: 'fielding-kpis', match: /^Field Dismissals$/i, title: 'Most fielding dismissals', note: _filterNote,
    rows: function() { return _countBy(getFiltered(CRICKET_DATA.fielding), function(r) { return r.Fielder; }).map(function(e) { return { player: e.player, value: e.n }; }); } },
  { box: 'fielding-kpis', match: /^Catches$/i, title: 'Most catches', note: _filterNote,
    rows: function() { return _countBy(getFiltered(CRICKET_DATA.fielding), function(r) { return r.Fielder; }, function(r) { return (r.Dismissal || '').toLowerCase() === 'caught' ? 1 : 0; }).map(function(e) { return { player: e.player, value: e.n }; }); } },
  { box: 'fielding-kpis', match: /^Run Outs$/i, title: 'Most run outs', note: _filterNote,
    rows: function() { return _countBy(getFiltered(CRICKET_DATA.fielding), function(r) { return r.Fielder; }, function(r) { return (r.Dismissal || '').toLowerCase() === 'run out' ? 1 : 0; }).map(function(e) { return { player: e.player, value: e.n }; }); } },
  { box: 'fielding-kpis', match: /^WK Dismissals$/i, title: 'Most wicketkeeping dismissals', note: _filterNote,
    rows: function() { return _countBy(getFiltered(CRICKET_DATA.keeping), function(r) { return r.Keeper; }).map(function(e) { return { player: e.player, value: e.n }; }); } },
  { box: 'fielding-kpis', match: /^Stumpings$/i, title: 'Most stumpings', note: _filterNote,
    rows: function() { return _countBy(getFiltered(CRICKET_DATA.keeping), function(r) { return r.Keeper; }, function(r) { return (r.Dismissal || '').toLowerCase() === 'stumping' ? 1 : 0; }).map(function(e) { return { player: e.player, value: e.n }; }); } },
  { box: 'season-kpis', match: /^Wkts Taken$/i, title: 'Top wicket-takers',
    note: function() { var yr = document.getElementById('seasonYear').value, tm = document.getElementById('seasonTeam').value;
      return 'Top 10, ' + yr + (tm ? ', ' + tm + ' XI' : ', both XIs') + '. The team total also includes run-outs, which aren\'t credited to a bowler.'; },
    rows: function() { var yr = document.getElementById('seasonYear').value, tm = document.getElementById('seasonTeam').value;
      return _countBy(CRICKET_DATA.bowling.filter(function(r) { return r.Date.slice(0, 4) === yr && (!tm || r.Team === tm); }), function(r) { return r.Bowler; }, function(r) { return r.Wickets || 0; })
        .map(function(e) { return { player: e.player, value: _plural(e.n, 'wicket', 'wickets') }; }); } },
  { box: 'chase-kpis', match: /^Highest Successful Chase$/i, title: 'Highest successful chases', note: _filterNote,
    rows: function() { return getFiltered(CRICKET_DATA.matches).filter(function(r) { return r['Bat/Field First'] === 'Field' && r.Result === 'W'; })
      .sort(function(a, b) { return (b['Runs Conceded'] || 0) - (a['Runs Conceded'] || 0); })
      .map(function(r) { return { player: 'vs ' + r.Opponent, noLink: true, value: (r['Runs Conceded'] || 0) + ' target',
        detail: r.Date + ' \u00b7 ' + r.Team + ' XI \u00b7 made ' + (r['Runs Scored'] || 0) + '/' + (r['Wickets Lost'] || 0) }; }); } }
];
function markKpiBoards() {
  KPI_BOARDS.forEach(function(b, i) {
    var box = document.getElementById(b.box); if (!box) return;
    box.querySelectorAll('.kpi').forEach(function(k) {
      var lbl = k.querySelector('.kpi-label'); if (!lbl) return;
      var text = lbl.textContent.replace(/\s+/g, ' ').trim();
      if (!b.match.test(text) || k.dataset.kpiboard === String(i)) return;
      k.dataset.kpiboard = i; k.classList.add('lb-clickable');
      k.setAttribute('role', 'button'); k.setAttribute('tabindex', '0'); k.title = 'View top 10';
    });
  });
}
function _openKpiBoard(el) {
  var b = KPI_BOARDS[+el.dataset.kpiboard]; if (!b) return;
  var rows = []; try { rows = b.rows(); } catch (e) { console.warn('leaderboard failed', e); }
  showLeaderboard(b.title, b.note ? b.note() : '', rows);
}
document.addEventListener('click', function(e) { var k = e.target.closest('[data-kpiboard]'); if (k) _openKpiBoard(k); });
document.addEventListener('keydown', function(e) { if (e.key !== 'Enter' && e.key !== ' ') return; var k = e.target.closest && e.target.closest('[data-kpiboard]'); if (k) { e.preventDefault(); _openKpiBoard(k); } });
// Cards are re-rendered whenever filters change, so re-attach after any re-render
(function() {
  var pending = false;
  new MutationObserver(function() { if (pending) return; pending = true; setTimeout(function() { pending = false; markKpiBoards(); }, 30); })
    .observe(document.documentElement, { childList: true, subtree: true });
})();


// ── Table readability: number columns right-aligned with even-width digits,
// "Show more" for tables marked data-limit, and on phones the player-name
// column stays in place while scrolling sideways. Runs after any re-render.
var NUM_CELL = /^[+\-\u2212]?[\d,]*\.?\d+[*%]?$|^\d+\/\d+$|^[\-\u2013\u2014]$/;
// ── Chart grids: choose the number of columns that leaves no empty slots
// (4 charts -> 2 x 2, 9 -> 3 x 3, 10 -> 5 rows of 2). If nothing divides evenly,
// the last chart stretches to fill its row. Phones keep their single column.
function layoutChartGrids() {
  document.querySelectorAll('.charts-grid, .pf-charts').forEach(function(g) {
    if (g.offsetParent === null) return;
    var kids = Array.prototype.filter.call(g.children, function(k) { return k.offsetParent !== null || getComputedStyle(k).display !== 'none'; })
      .filter(function(k) { return getComputedStyle(k).display !== 'none'; });
    kids.forEach(function(k) { k.style.removeProperty('grid-column'); });
    var n = kids.length;
    var minW = g.classList.contains('pf-charts') ? 360 : 380, gap = parseFloat(getComputedStyle(g).columnGap) || 16;
    g.style.removeProperty('grid-template-columns');
    var maxCols = Math.max(1, Math.floor((g.clientWidth + gap) / (minW + gap)));
    if (maxCols <= 1 || n <= 1) return;
    maxCols = Math.min(maxCols, n);
    var best = maxCols, bestEmpty = 99;
    for (var c = maxCols; c >= 2; c--) {
      var empty = (c - n % c) % c;
      if (empty < bestEmpty) { best = c; bestEmpty = empty; }
      if (empty === 0) break;
    }
    g.style.setProperty('grid-template-columns', 'repeat(' + best + ', minmax(0, 1fr))', 'important');
    if (bestEmpty) {
      // stretch the visually last chart (CSS order aware) across the leftover space
      var last = kids.map(function(k, i) { return { k: k, o: parseInt(getComputedStyle(k).order, 10) || 0, i: i }; })
        .sort(function(a, b) { return a.o - b.o || a.i - b.i; }).pop().k;
      last.style.setProperty('grid-column', 'span ' + (bestEmpty + 1), 'important');
    }
  });
}

function polishTables() {
  try { layoutChartGrids(); } catch (e) { console.warn('layoutChartGrids', e); }
  var narrow = window.matchMedia('(max-width: 768px)').matches;
  document.querySelectorAll('.table-wrap table').forEach(function(t) {
    if (!t.tBodies[0] || t.offsetParent === null) return;
    var rows = Array.prototype.filter.call(t.tBodies[0].rows, function(r) { return !r.classList.contains('show-more-row') && r.cells.length > 1; });
    if (!rows.length) return;
    var sig = rows.length + '|' + (rows[0].textContent || '').slice(0, 60) + '|' + (narrow ? 'n' : 'w');
    // skip only if these exact row elements were already handled (a redraw creates new rows)
    if (t.dataset.polished === sig && rows[0].dataset.pr === '1') return;
    t.dataset.polished = sig;
    rows.forEach(function(r) { r.dataset.pr = '1'; });
    if (t.dataset.limit && t.id) initTableLimit(t.id, parseInt(t.dataset.limit, 10));
    var sample = rows.filter(function(r) { return r.style.display !== 'none'; }).slice(0, 40);
    var cols = rows[0].cells.length, isNum = [];
    for (var c = 0; c < cols; c++) {
      var n = 0, filled = 0, digits = 0;
      sample.forEach(function(r) {
        var cell = r.cells[c]; if (!cell) return;
        var txt = (cell.textContent || '').trim(); if (!txt) return;
        filled++; if (NUM_CELL.test(txt)) { n++; if (/\d/.test(txt)) digits++; }
      });
      isNum[c] = filled > 0 && digits > 0 && n / filled >= 0.7;
      // years and dates are labels, not amounts: keep them left-aligned
      var hdrTxt = t.tHead && t.tHead.rows[0] && t.tHead.rows[0].cells[c] ? t.tHead.rows[0].cells[c].textContent.trim() : '';
      if (/^(year|season|date|month)$/i.test(hdrTxt)) isNum[c] = false;
    }
    var head = t.tHead && t.tHead.rows[0];
    for (var c2 = 0; c2 < cols; c2++) {
      if (head && head.cells[c2]) head.cells[c2].classList.toggle('num', !!isNum[c2]);
      rows.forEach(function(r) { if (r.cells[c2]) r.cells[c2].classList.toggle('num', !!isNum[c2]); });
    }
    // faint bar behind the key (highlighted) column, in the colour of what it measures
    var hiCol = -1;
    for (var hc = 0; hc < cols; hc++) {
      var hits = sample.filter(function(r) { return r.cells[hc] && r.cells[hc].classList.contains('highlight'); }).length;
      if (isNum[hc] && hits >= Math.max(2, sample.length * 0.6)) { hiCol = hc; break; }
    }
    rows.forEach(function(r) { if (r.cells[hiCol]) r.cells[hiCol].style.backgroundImage = ''; });
    if (hiCol >= 0 && rows.length >= 4) {
      var htxt = head && head.cells[hiCol] ? head.cells[hiCol].textContent : '';
      var role = chartRole(htxt) || chartRole((t.closest('.table-card') || {}).textContent && (t.closest('.table-card').querySelector('.table-title') || {}).textContent) || 'club';
      var colHex = (CLUB_COL[role] || CLUB_COL.club)[0];
      var vals = rows.map(function(r) { return parseFloat(((r.cells[hiCol] || {}).textContent || '').replace(/[^0-9.\-]/g, '')) || 0; });
      var max = Math.max.apply(null, vals.map(Math.abs).concat([0]));
      if (max > 0) rows.forEach(function(r, i) {
        var pct = Math.max(0, Math.min(100, Math.abs(vals[i]) / max * 100));
        if (r.cells[hiCol]) { var _cs = r.cells[hiCol].style; _cs.backgroundImage = 'linear-gradient(to left, ' + _rgba(colHex, 0.7) + ' ' + pct + '%, transparent ' + pct + '%)'; _cs.backgroundSize = '100% 3px'; _cs.backgroundPosition = 'bottom'; _cs.backgroundRepeat = 'no-repeat'; }
      });
    }
    // phones: keep the name column (first non-number column, plus a rank column before it) in view
    var nameCol = isNum[0] ? 1 : 0;
    var all = Array.prototype.slice.call(t.rows);
    all.forEach(function(r) { Array.prototype.forEach.call(r.cells, function(cell) { cell.classList.remove('stick', 'stick-edge'); cell.style.left = ''; }); });
    if (narrow && cols > 3 && t.scrollWidth > t.parentElement.clientWidth + 4) {
      var left = 0;
      for (var s = 0; s <= nameCol; s++) {
        var w = head && head.cells[s] ? head.cells[s].getBoundingClientRect().width : (rows[0].cells[s] ? rows[0].cells[s].getBoundingClientRect().width : 0);
        all.forEach(function(r) {
          var cell = r.cells[s];
          if (cell && cell.colSpan === 1) { cell.classList.add('stick'); if (s === nameCol) cell.classList.add('stick-edge'); cell.style.left = left + 'px'; }
        });
        left += w;
      }
    }
  });
}
(function() {
  var pending = false;
  function schedule() { if (pending) return; pending = true; setTimeout(function() { pending = false; try { polishTables(); } catch (e) { console.warn('polishTables', e); } }, 60); }
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', function() { document.querySelectorAll('.table-wrap table').forEach(function(t) { delete t.dataset.polished; }); schedule(); });
})();



function renderMethodologyMeta() {
  var el = document.getElementById('meth-updated');
  if (!el) return;
  var matches = CRICKET_DATA.matches;
  if (!matches.length) return;
  var latest = matches.reduce(function(a, b) { return a.Date > b.Date ? a : b; });
  var d = new Date(latest.Date + 'T12:00:00');
  var formatted = _shortDate(latest.Date);
  el.textContent = 'Data current through ' + formatted + ' \u2014 ' + matches.length + ' matches, ' +
    CRICKET_DATA.batting.length + ' batting innings on record.';
  var rpwEl = document.getElementById('meth-rpw');
  if (rpwEl && typeof getWarRPW === 'function') rpwEl.textContent = Math.round(getWarRPW());
}


// ── Header "Ask anything": a stats question goes to Stat Query and is answered there;
// anything else (a player, an opponent, a page) opens the quick search with the text filled in.
function headerAsk(e) {
  if (e) e.preventDefault();
  var box = document.getElementById('hdrAsk'), v = box.value.trim();
  if (!v) { openGlobalSearch(); return; }
  // the home page answers it: same answers wherever you ask
  if (document.getElementById('hub')) {
    showPage('overview'); window.scrollTo(0, 0);
    setTimeout(function() { var q = document.getElementById('hbQ'); if (q) { q.value = v; hbAnswer(); } }, 60);
    box.value = ''; box.blur(); return;
  }
  var q = null; try { q = askParse(v); } catch (err) {}
  if (q && q.meas) {
    showPage('statquery'); askInit();
    document.getElementById('askBox').value = v; askRun();
    box.value = ''; box.blur(); window.scrollTo(0, 0);
  } else {
    openGlobalSearch();
    var gi = document.getElementById('globalSearchInput'); gi.value = v; renderGlobalSearchResults(v);
    box.value = '';
  }
}
document.addEventListener('keydown', function(e) {
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K') && document.getElementById('hdrAsk')) {
    e.preventDefault(); e.stopImmediatePropagation(); document.getElementById('hdrAsk').focus();
  }
}, true);

// ── Phone tab bar: highlight the tab for the page on show
var TABBAR_MAP = { overview: 'overview', matches: 'matches', match: 'matches', watch: 'watch', profiles: 'profiles', compare: 'profiles', form: 'profiles', bestxi: 'profiles' };
function syncTabbar(name) {
  var t = TABBAR_MAP[name] || 'menu';
  document.querySelectorAll('#tabbar button').forEach(function(b) {
    var on = b.dataset.page === t && t !== 'menu';
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  document.querySelectorAll('#mobileNavDrawer .mobile-nav-item').forEach(function(b) {
    b.classList.toggle('active', (b.getAttribute('onclick') || '').indexOf("showPage('" + name + "'") === 0);
  });
}
(function() {
  var _sp = showPage;
  showPage = function(name, btn) { var r = _sp.apply(this, arguments); try { syncTabbar(name); } catch (e) {} return r; };
  syncTabbar((document.querySelector('.page.active') || { id: 'page-overview' }).id.replace('page-', ''));
})();

// ── Fewer charts up front: where a section also has tables or headline numbers,
// its charts fold behind a "Show charts" button. Sections that are only charts stay open.
var _CHARTS_KEY = 'hessle.chartsOpen';
function foldChartGrids() {
  var st = null; try { st = localStorage.getItem(_CHARTS_KEY); } catch (e) {}
  var keepOpen = st === '1' || (st === null && window.matchMedia && matchMedia('(min-width:1240px)').matches);
  document.querySelectorAll('.main .charts-grid').forEach(function(g) {
    if (g.parentNode.classList.contains('chart-fold') || g.closest('.chart-fold')) return;
    var box = g.closest('.sub-page') || g.closest('.page'); if (!box) return;
    var other = Array.prototype.some.call(box.querySelectorAll('.table-card, .kpi-row'), function(x) { return !g.contains(x); });
    if (!other) return;
    var n = g.querySelectorAll('canvas').length; if (!n) return;
    var d = document.createElement('details'); d.className = 'chart-fold'; if (keepOpen) d.open = true;
    var sm = document.createElement('summary'); sm.textContent = (keepOpen ? 'Charts' : 'Show charts') + ' (' + n + ')';
    d.appendChild(sm); g.parentNode.insertBefore(d, g); d.appendChild(g);
    if (g.parentNode && d.parentNode.querySelectorAll(':scope > .chart-fold').length === 1) d.parentNode.classList.add('rail-host'); else d.parentNode.classList.remove('rail-host');
    d.addEventListener('toggle', function() {
      sm.textContent = (d.open ? 'Charts' : 'Show charts') + ' (' + n + ')';
      try { localStorage.setItem(_CHARTS_KEY, d.open ? '1' : '0'); } catch (e) {}
      if (d.open) { try { layoutChartGrids(); } catch (e) {} g.querySelectorAll('canvas').forEach(function(c) { var ch = window.Chart && Chart.getChart(c); if (ch) ch.resize(); }); }
    });
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', foldChartGrids); else foldChartGrids();
try { if (matchMedia('(max-width:768px)').matches) document.getElementById('hdrAsk').placeholder = 'Ask anything\u2026'; } catch (e) {}

// ── Overview: leaders (top three in each headline stat) and milestones within reach




// ── Profile: debut, appearances and career span; batting form over time (moved from Batting)



// ── Old addresses for the merged pages still work
(function() {
  var ALIAS = { seasonawards: ['awards', 'season'], warleaderboard: ['awards', 'war'] };
  var _sp2 = showPage;
  showPage = function(name, btn) {
    var a = ALIAS[name];
    if (!a) {
      var r0 = _sp2.apply(this, arguments);
      if (name === 'awards') { var act = document.querySelector('#page-awards .sub-page.active'), fb0 = document.querySelector('.filters');
        if (act && fb0 && /awards-(season|war)$/.test(act.id)) fb0.style.display = 'none'; }
      return r0;
    }
    var r = _sp2.call(this, a[0], null);
    var tb = document.querySelector('#page-awards .tab[onclick*="\'' + a[1] + '\'"]');
    showTab(a[0], a[1], tb);
    return r;
  };
  // Season Awards and WAR have their own season pickers, so the Years/Team bar hides on those tabs
  var _st = showTab;
  showTab = function(page, tab, btn) {
    var r = _st.apply(this, arguments);
    if (page === 'awards') { var fb = document.querySelector('.filters'); if (fb) { fb.style.display = (tab === 'season' || tab === 'war') ? 'none' : ''; if (typeof syncHeaderHeight === 'function') syncHeaderHeight(); } }
    return r;
  };
})();

// ── Overview: the latest season at a glance, per XI and its leading players


