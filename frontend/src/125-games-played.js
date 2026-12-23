// ============================================================
// GAMES PLAYED: the one count every page uses
// ============================================================
// A game counts if you're anywhere on its scorecard (batted, did not bat, bowled, fielded, kept) or on its team sheet, which
// is all an abandoned game and some old ones have. Pages used to count for themselves, and gave one player 228 and 217.
// Catches are the same idea: getSqFieldingRows() (stat-query-sums) has every catch, in the field or as keeper.
var _FX = { games: null };
function fxGames() {
  if (_FX.games) return _FX.games;
  var g = {};
  function add(r, name) {
    if (!name || NOT_PLAYERS.has(name) || !r.Date || !r.Team) return;
    var k = r.Date + '|' + r.Team;
    (g[k] = g[k] || { date: r.Date, team: r.Team, players: new Set() }).players.add(name);
  }
  (CRICKET_DATA.batting || []).forEach(function(r) { add(r, r.Batter); });
  (CRICKET_DATA.bowling || []).forEach(function(r) { add(r, r.Bowler); });
  (CRICKET_DATA.fielding || []).forEach(function(r) { add(r, r.Fielder); });
  (CRICKET_DATA.keeping || []).forEach(function(r) { add(r, r.Keeper); });
  (CRICKET_DATA.appearances || []).forEach(function(r) { add(r, r.Player); });
  _FX.games = g;
  return g;
}
// { player: { 'date|XI': 1 } } for the games keep(date, XI) says yes to
function gamesByPlayer(keep) {
  var g = fxGames(), out = {};
  Object.keys(g).forEach(function(k) {
    if (keep && !keep(g[k].date, g[k].team)) return;
    g[k].players.forEach(function(n) { (out[n] = out[n] || {})[k] = 1; });
  });
  return out;
}
