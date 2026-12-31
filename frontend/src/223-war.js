// ============================================================
// DATA QUALITY CHECKER — automated versions of the checks that have
// otherwise been done by hand on every data update: duplicate/orphaned
// records, opponent-name inconsistencies, impossible dates, invalid overs
// notation, and MOTM coverage gaps.
// ============================================================
// ============================================================
// WAR — wins above replacement, built so that an XI's players add up to the games it won.
// Par is what BOTH sides managed in that XI's games that season, so a good side's players come out ahead of it. (Measured against
// their own team's average, as WAR used to be, the players of a great side and a poor one add up to the same.)
//   Batting: runs, less par for the balls faced and the wicket if out. Bowling: par for the balls bowled and the wickets, less runs.
//   Half of par is charged to the balls and half to the wickets, so nothing is counted twice.
//   Fielding: catches, stumpings and run-outs against the XI's own rate, which moves credit between fielders but adds none.
// A win is worth WAR_WIN of an innings: how our results have followed runs. A side of stand-ins would win WAR_STANDIN of its games,
// and the gap from there up to par is shared out by balls faced, balls bowled and overs in the field.
// tests/frontend/test_war.py checks WAR still follows results. The write-up is on the About page.
// ============================================================
var WAR_WIN = 2.25, WAR_STANDIN = 0.10, WAR_SHARE = { bat: 0.45, bowl: 0.45, field: 0.10 };
var WAR_FIELD = { 'Caught': 0.25, 'Run Out': 1 }, WAR_KEEP = { 'Caught': 0.25, 'Stumping': 0.5, 'Stumped': 0.5 }, WAR_KEEPER = 3;   // share of a wicket; the keeper counts as three fielders

var _warIdx = null;   // every game with a scorecard, by season and XI, and what a typical game looks like
function _warGames() {
  var D = CRICKET_DATA; if (_warIdx && _warIdx.of === D.matches) return _warIdx;
  var by = {}, key = function(r) { return r.Date + '|' + r.Team + '|' + r.Opponent; }, put = function(rows, k) { rows.forEach(function(r) { var g = by[key(r)]; if (g) g[k].push(r); }); };
  D.matches.forEach(function(m) { by[key(m)] = { m: m, bf: oversToBalls(m['Overs Batted'] || 0), bb: oversToBalls(m['Overs Bowled'] || 0), bat: [], bowl: [], field: [], keep: [] }; });
  put(D.batting, 'bat'); put(D.bowling, 'bowl'); put(D.fielding, 'field'); put(D.keeping, 'keep');
  var all = Object.values(by).filter(function(g) { return g.bf && g.bb && g.bat.length && g.bowl.length; }), scope = {};
  all.forEach(function(g) { var k = g.m.Date.slice(0, 4) + '|' + g.m.Team; (scope[k] = scope[k] || []).push(g); });
  var sum = function(f) { return all.reduce(function(s, g) { return s + f(g); }, 0) || 1; }, of = function(rows, k) { return rows.reduce(function(s, r) { return s + (r[k] || 0); }, 0); }, n = all.length || 1;
  return _warIdx = { of: D.matches, scope: scope,
    game: { runs: sum(function(g) { return g.m['Runs Scored'] + g.m['Runs Conceded']; }) / n, outs: sum(function(g) { return g.m['Wickets Lost'] + g.m['Wickets Taken']; }) / n, balls: sum(function(g) { return g.bf + g.bb; }) / n },
    offBat: sum(function(g) { return of(g.bat, 'Runs'); }) / sum(function(g) { return g.m['Runs Scored']; }),          // the rest are extras
    offBowl: sum(function(g) { return of(g.bowl, 'Runs'); }) / sum(function(g) { return g.m['Runs Conceded']; }),      // the rest are byes
    byBowl: sum(function(g) { return of(g.bowl, 'Wickets'); }) / sum(function(g) { return g.m['Wickets Taken']; }) };  // the rest are run-outs
}
// Runs a win is worth in a typical season. The parts of WAR are kept in runs (bRAR, bwRAR, fRAR) and divided by this.
function getWarRPW() { return _warGames().game.runs / 2 * WAR_WIN; }

// Balls each batter faced. Where the scorer didn't write them down, the balls left over in the innings are shared out by runs made.
function _warBalls(g) {
  var ins = g.bat.filter(function(r) { return r.Dismissal !== 'DNB' && r.Dismissal !== 'Absent' && typeof r.Runs === 'number'; }), left = g.bf, w = 0;
  ins.forEach(function(r) { if (realBalls(r)) left -= r.Balls; else w += r.Runs + 6; });
  return ins.map(function(r) { return { r: r, balls: realBalls(r) ? r.Balls : Math.max(left, 0) * (r.Runs + 6) / w }; });
}

// One XI in one season
var _warScopes = {};
function computeWarForScope(year, team) {
  var X = _warGames(), k = year + '|' + team; if (_warScopes.of !== X.of) _warScopes = { of: X.of };
  if (_warScopes[k]) return _warScopes[k];
  var games = X.scope[k] || [], T = X.game, RPW = getWarRPW(), out = {};
  // par, with three typical games mixed in so the first weeks of a season don't swing it
  var tot = function(f, typical) { return games.reduce(function(s, g) { return s + f(g); }, 3 * typical); };
  var runs = tot(function(g) { return g.m['Runs Scored'] + g.m['Runs Conceded']; }, T.runs), outs = tot(function(g) { return g.m['Wickets Lost'] + g.m['Wickets Taken']; }, T.outs), balls = tot(function(g) { return g.bf + g.bb; }, T.balls);
  var wkt = runs / outs / 2, ball = runs / balls / 2, scale = T.runs / (runs / (games.length + 3));   // scale: runs in a high-scoring season buy fewer wins
  var stand = (0.5 - WAR_STANDIN) * RPW / (T.balls / 2);                                             // what a stand-in costs per ball of a whole innings
  var worth = function(rows, w) { return rows.reduce(function(s, r) { return s + (w[r.Dismissal] || 0); }, 0); }, kept = games.filter(function(g) { return g.keep.length; });
  var rate = function(gs, rows, w) { var b = gs.reduce(function(s, g) { return s + g.bb; }, 0); return b ? gs.reduce(function(s, g) { return s + worth(g[rows], w); }, 0) / b : 0; };
  var fieldRate = rate(games, 'field', WAR_FIELD) / 10, keepRate = rate(kept, 'keep', WAR_KEEP);
  var add = function(p, part, v) { if (p) (out[p] = out[p] || { bRAR: 0, bwRAR: 0, fRAR: 0 })[part] += v; };
  games.forEach(function(g) {
    _warBalls(g).forEach(function(b) { add(b.r.Batter, 'bRAR', (b.r.Runs / X.offBat - ball * b.balls - (wasNotOut(b.r) ? 0 : wkt)) * scale + stand * WAR_SHARE.bat * b.balls); });
    g.bowl.forEach(function(r) { var b = oversToBalls(r.Overs); add(r.Bowler, 'bwRAR', (ball * b + wkt / X.byBowl * (r.Wickets || 0) - (r.Runs || 0) / X.offBowl) * scale + stand * WAR_SHARE.bowl * b); });
    var keepers = new Set(g.keep.map(function(r) { return r.Keeper; })), side = new Set([].concat(g.bat.map(function(r) { return r.Batter; }), g.bowl.map(function(r) { return r.Bowler; }), g.field.map(function(r) { return r.Fielder; }), [...keepers]));
    side.forEach(function(p) { var kp = keepers.has(p); add(p, 'fRAR', g.bb * (stand * WAR_SHARE.field * (kp ? WAR_KEEPER / keepers.size : 1) / (10 + WAR_KEEPER) - wkt * scale * (kp ? keepRate / keepers.size : fieldRate))); });
    g.field.forEach(function(r) { add(r.Fielder, 'fRAR', (WAR_FIELD[r.Dismissal] || 0) * wkt * scale); });
    g.keep.forEach(function(r) { add(r.Keeper, 'fRAR', (WAR_KEEP[r.Dismissal] || 0) * wkt * scale); });
  });
  return _warScopes[k] = { perPlayer: out, games: games, RPW: RPW };
}

// The leaderboard for a season and XI, several (a list), or all of either ('' or an empty list): seasons and XIs are always worked out one at a time and added up.
function computeWarLeaderboard(yearFilter, teamFilter) {
  var ys = [].concat(yearFilter || []), ts = [].concat(teamFilter || []);
  var RPW = getWarRPW(), sum = {}, years = ys.length ? ys : [...new Set(CRICKET_DATA.matches.map(function(m) { return m.Date.slice(0, 4); }))];
  years.forEach(function(y) { (ts.length ? ts : TEAMS).forEach(function(t) {
    var per = computeWarForScope(y, t).perPlayer;
    Object.keys(per).forEach(function(p) { var s = sum[p] = sum[p] || { player: p, bRAR: 0, bwRAR: 0, fRAR: 0 }; s.bRAR += per[p].bRAR; s.bwRAR += per[p].bwRAR; s.fRAR += per[p].fRAR; });
  }); });
  var rows = Object.values(sum); rows.forEach(function(s) { s.total = s.bRAR + s.bwRAR + s.fRAR; s.war = s.total / RPW; });
  return { rows: rows.sort(function(a, b) { return b.war - a.war; }), RPW: RPW };
}

// Player of the Season winners, across every year on record for both XIs —
// cached since this is a property of the whole dataset, not any one player
// or page, and would otherwise be recomputed unnecessarily on every profile
// view. Returns a map of player name -> array of {year, team} wins.
// To win, a player must have been in at least half of the XI's games that say who played (a scorecard or a team sheet).
// Counting games nobody wrote a team down for would leave some old seasons with no winner at all.
function seasonAwardRows(year, team) {
  var inIt = function(d, t) { return t === team && d.slice(0, 4) === year; }, g = fxGames();
  var n = Object.keys(g).filter(function(k) { return inIt(g[k].date, g[k].team); }).length, by = gamesByPlayer(inIt);
  return computeWarLeaderboard(year, team).rows.filter(function(r) { return Object.keys(by[r.player] || {}).length >= n / 2; });
}
var _playerOfSeasonCache = null;
function getPlayerOfSeasonWins() {
  if (_playerOfSeasonCache) return _playerOfSeasonCache;
  var wins = {};
  var years = [...new Set(CRICKET_DATA.matches.map(function(m){return m.Date.slice(0,4);}))];
  years.forEach(function(year) {
    TEAMS.forEach(function(team) {
      var rows = seasonAwardRows(year, team);
      if (rows.length) {
        var winner = rows[0].player;
        if (!wins[winner]) wins[winner] = [];
        wins[winner].push({year: year, team: team});
      }
    });
  });
  _playerOfSeasonCache = wins;
  return wins;
}

function renderWarLeaderboard() {
  var el = document.getElementById('aw-war'); if (!el) return;
  var W = computeWarLeaderboard([...selYears], [...selTeams]), L = W.rows.filter(function(r) { return !NOT_PLAYERS.has(r.player); }), v = function(x) { return (x / W.RPW).toFixed(2).replace(/^-(0\.00)$/, '$1'); };
  if (!L.length) { el.innerHTML = '<div class="st-none big">No scorecards ' + _esc(yxIn()) + ' to work it out from.</div>'; return; }
  var S = {}, add = function(n, k, x) { if (n) (S[n] = S[n] || { r: 0, w: 0 })[k] += x || 0; };
  getFiltered(CRICKET_DATA.batting).forEach(function(r) { if (r.Dismissal !== 'DNB') add(r.Batter, 'r', r.Runs); }); getFiltered(CRICKET_DATA.bowling).forEach(function(r) { add(r.Bowler, 'w', r.Wickets); });
  var parts = [['Batting', 'bRAR', '#e3b341'], ['Bowling', 'bwRAR', '#5b93e8'], ['Fielding', 'fRAR', '#3fb06a']], t = L[0], big = Math.max.apply(null, L.slice(0, 50).map(function(r) { return parts.reduce(function(s, p) { return s + Math.max(r[p[1]], 0); }, 0); })) || 1, n = AW.war, mine = L.findIndex(function(r) { return isMe(r.player); });
  var row = function(r, i) {
    var s = S[r.player] || { r: 0, w: 0 }, did = [s.r >= (s.w ? 100 : 1) || !s.w ? _stNum(s.r) + ' runs' : '', s.w ? _awN(s.w, 'wicket') : ''].filter(Boolean).join(' · ');
    return '<button type="button" class="st-row aw-w' + (i ? '' : ' top') + meCls(r.player) + '" data-war="' + parts.map(function(p) { return v(r[p[1]]); }).concat(r.war.toFixed(2)).join(',') + '" onclick="' + _stProf(r.player) + '">' + _stFace(r.player, i ? '' : 'gold') + '<span class="st-nm"><span class="aw-wt"><b>' + (i + 1) + '. ' + _esc(r.player) + meTag(r.player) + '</b><b class="st-v">' + r.war.toFixed(2) + '</b></span>' +
      '<span class="aw-bar" aria-hidden="true">' + parts.map(function(p) { return '<i style="width:' + (100 * Math.max(r[p[1]], 0) / big).toFixed(1) + '%;background:' + p[2] + '"></i>'; }).join('') + '</span><small>' + did + '<span class="aw-parts">' + parts.map(function(p) { return p[0] + ' ' + v(r[p[1]]); }).join(', ') + '</span></small></span></button>';
  };
  el.innerHTML = _awHero(_awEye('Most valuable'), _esc(t.player), 'Worth ' + t.war.toFixed(1) + ' extra wins' + (yxIn() ? ' ' + _esc(yxIn()) : ' since ' + firstSeason()) + '.', parts.map(function(p) { return [p[0], v(t[p[1]])]; }), t.player) +
    '<p class="aw-what">WAR is how many more games a player wins his side than a stand-in would, from batting, bowling and fielding. <a href="#" onclick="awHowWar();return false">How it’s worked out</a></p>' +
    '<section class="st-card"><h3>Rankings <small>extra wins</small></h3><div class="sq-key aw-key">' + parts.map(function(p) { return '<span><i style="background:' + p[2] + '"></i>' + p[0] + '</span>'; }).join('') + '</div>' +
    L.slice(0, n).map(row).join('') + (mine >= n ? '<div class="me-gap"></div>' + row(L[mine], mine) : '') + (L.length > n ? _awMore('AW.war+=20;renderWarLeaderboard()', 'Show more') : '') + '<p class="tr-note">A part that cost his side runs isn’t in the bar, but it is in the total.</p></section>';
}
function awHowWar() { showPage('methodology'); setTimeout(function() { var t = document.getElementById('meth-war'); if (t) { t.open = true; t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 60); }
