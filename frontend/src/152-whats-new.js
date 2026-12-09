// ════ What's new: what changed each gameweek, the run and wicket races, and "This is me" (home page) ════
// Everything here is worked out from CRICKET_DATA: an item is "the state before a gameweek" against "the state after it".
// The thresholds are here so they can be tuned.
var WN = { maxLatest: 8, maxOlder: 4, perPlayer: 2, raceGapRuns: 20, raceGapWkts: 3, ratingMin: 8.5, fantasyBig: 60, top: 10, raceShow: 5, offSeasonDays: 21 };

function _wnIso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
// a match belongs to the most recent Saturday on or before it (as Fantasy and the Streaks page count weekends)
function wnGameweek(iso) { return _skWeekend(iso); }
// the last date in the gameweek: the Monday after its Saturday (bank holiday Mondays)
function wnGwEnd(gw) { var d = _isoDay(gw); d.setDate(d.getDate() + 2); return _wnIso(d); }
function wnSinceYear() { return CRICKET_DATA.matches.reduce(function(a, m) { return !a || m.Date < a ? m.Date : a; }, '').slice(0, 4); }
function _wnOrd(n) { return n + sdOrd(n); }
function _wnMc(r) { return 'openMatchCentre(' + JSON.stringify(r.Date) + ',' + JSON.stringify(r.Team) + ',' + JSON.stringify(r.Opponent) + ')'; }
function _wnInGw(date, gw) { return date >= gw && date <= wnGwEnd(gw); }

// season runs and wickets up to a date: [{name, value, pos}], most first, equal values share a position
function wnRaces(season, upto) {
  var tot = function(rows, who, val) {
    var o = {};
    rows.forEach(function(r) {
      if (r.Date.slice(0, 4) !== season || r.Date > upto || !r[who] || NOT_PLAYERS.has(r[who])) return;
      var v = val(r); if (typeof v === 'number' && v > 0) o[r[who]] = (o[r[who]] || 0) + v;
    });
    var a = Object.keys(o).map(function(n) { return { name: n, value: o[n] }; }).sort(function(x, y) { return y.value - x.value || (x.name < y.name ? -1 : x.name > y.name ? 1 : 0); });
    a.forEach(function(x, i) { x.pos = i && a[i - 1].value === x.value ? a[i - 1].pos : i + 1; });
    return a;
  };
  return {
    runs: tot(CRICKET_DATA.batting, 'Batter', function(r) { return r.Runs; }),
    wkts: tot(CRICKET_DATA.bowling, 'Bowler', function(r) { return r.Wickets; })
  };
}

// performances in a gameweek that entered a whole-club, all-time top 10 (as it stood at the end of that gameweek)
function wnRecordItems(gw) {
  var D = CRICKET_DATA, end = wnGwEnd(gw), Y = wnSinceYear(), out = [];
  var byDate = function(a, b) { return a.Date < b.Date ? -1 : a.Date > b.Date ? 1 : 0; };
  var lead = function(rank) { return rank === 1 ? 'Best since ' + Y + ': ' : _wnOrd(rank) + '-best since ' + Y + ': '; };
  var list = function(rows, cmp, fmt) {
    var top = rows.filter(function(r) { return r.Date <= end; }).sort(function(a, b) { return cmp(a, b) || byDate(a, b); }).slice(0, WN.top);
    top.forEach(function(r, i) { if (_wnInGw(r.Date, gw)) out.push(fmt(r, i + 1)); });
  };
  var item = function(r, text, players) { return { gw: gw, src: r.Date, type: 'record', players: players, text: text, link: _wnMc(r) }; };
  var notOut = function(r) { return /not out/i.test(r.Dismissal || '') ? '*' : ''; };

  list(D.batting.filter(function(r) { return typeof r.Runs === 'number' && r.Batter && !NOT_PLAYERS.has(r.Batter); }),
    function(a, b) { return b.Runs - a.Runs; },
    function(r, k) { return item(r, lead(k) + r.Runs + notOut(r) + ' by ' + r.Batter + ' v ' + r.Opponent + ' (' + r.Team + ' XI)', [r.Batter]); });
  list(D.bowling.filter(function(r) { return typeof r.Wickets === 'number' && r.Wickets > 0 && r.Bowler && !NOT_PLAYERS.has(r.Bowler); }),
    function(a, b) { return b.Wickets - a.Wickets || (a.Runs || 0) - (b.Runs || 0); },
    function(r, k) { return item(r, lead(k) + r.Wickets + '/' + (r.Runs || 0) + ' by ' + r.Bowler + ' v ' + r.Opponent + ' (' + r.Team + ' XI)', [r.Bowler]); });
  list(D.matches.filter(function(m) { return typeof m['Runs Scored'] === 'number'; }),
    function(a, b) { return b['Runs Scored'] - a['Runs Scored']; },
    function(m, k) { return item(m, lead(k) + 'a ' + m.Team + ' XI total of ' + m['Runs Scored'] + ' v ' + m.Opponent, []); });

  if (typeof DETAIL_READY === 'undefined' || DETAIL_READY) {
    var ps = (D.partnerships || []).filter(function(r) { return typeof r.Runs === 'number' && !NOT_PLAYERS.has(r.Batter1) && !NOT_PLAYERS.has(r.Batter2); });
    var stand = function(r) { return r.Runs + (r.Unbroken ? '*' : ''); };
    var shown = [];
    list(ps, function(a, b) { return b.Runs - a.Runs; },
      function(r, k) { shown.push(r); return item(r, lead(k) + 'a stand of ' + stand(r) + ' by ' + r.Batter1 + ' and ' + r.Batter2 + ' v ' + r.Opponent, [r.Batter1, r.Batter2]); });
    for (var w = 1; w <= 10; w++) {
      var best = ps.filter(function(r) { return r.Wicket === w && r.Date <= end; }).sort(function(a, b) { return b.Runs - a.Runs || byDate(a, b); })[0];
      if (best && _wnInGw(best.Date, gw) && shown.indexOf(best) < 0)
        out.push(item(best, 'Best ' + _wnOrd(w) + ' wicket stand since ' + Y + ': ' + stand(best) + ' by ' + best.Batter1 + ' and ' + best.Batter2 + ' v ' + best.Opponent, [best.Batter1, best.Batter2]));
    }
  }
  return out;
}
