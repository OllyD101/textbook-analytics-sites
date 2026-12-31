// ════ Search, part 1 of 3: the numbers ════
// Every innings, spell, catch and appearance joined to its game, and one tally that every measure is read from. So any measure can
// be asked for with any condition (a month, a ground, a batting position, "when chasing over 200") and still be the same sum.
// search-reader turns the words into a query; search-replies answers it.
var QX = {};
var QX_MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
var QX_DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function qxData() {
  if (QX.d && QX.src === CRICKET_DATA.matches && QX.det === !!DETAIL_READY) return QX.d;
  var D = CRICKET_DATA, M = {}, list = [], num = function(v) { return typeof v === 'number' && !isNaN(v) ? v : null; };
  var add = function(m, off) {
    var k = m.Date + '|' + m.Team, us = num(m['Runs Scored']), them = num(m['Runs Conceded']);
    M[k] = { k: k, d: m.Date, t: m.Team, o: m.Opponent, ha: m['Home/Away'], y: m.Date.slice(0, 4), mo: +m.Date.slice(5, 7), dow: _isoDay(m.Date).getDay(), off: !!off,
      bf: m['Bat/Field First'] === 'Bat', toss: m['Toss Won/Lost'], res: off ? 'A' : m.Result === 'D' && us === them ? 'T' : m.Result,
      rs: us, rc: them, wl: num(m['Wickets Lost']), wt: num(m['Wickets Taken']), raw: m };
    list.push(M[k]);
  };
  D.matches.forEach(function(m) { add(m); }); (D.abandoned || []).forEach(function(m) { if (!M[m.Date + '|' + m.Team]) add(m, true); });
  var byDate = function(a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : XI_ORDER.indexOf(a.t) - XI_ORDER.indexOf(b.t); };
  list.sort(byDate); list.forEach(function(m, i) { m.i = i; });
  var at = function(r) { return M[r.Date + '|' + r.Team]; }, ok = function(n) { return n && !NOT_PLAYERS.has(n); };
  var bat = [], bowl = [], fld = [], play = [], mom = [];
  D.batting.forEach(function(r) {
    var m = at(r); if (!m || !ok(r.Batter) || r.Dismissal === 'DNB' || num(r.Runs) === null) return;
    var how = r.Dismissal || ''; bat.push({ p: r.Batter, m: m, runs: r.Runs, balls: realBalls(r) ? r.Balls : null, f4: num(r['4s']) || 0, f6: num(r['6s']) || 0,
      out: !/^(not out|retired not out)$/i.test(how), how: how === 'Ct & B' ? 'Caught' : how, pos: num(r.Pos) });
  });
  D.bowling.forEach(function(r) { var m = at(r); if (m && ok(r.Bowler)) bowl.push({ p: r.Bowler, m: m, b: oversToBalls(r.Overs), r: num(r.Runs) || 0, w: num(r.Wickets) || 0, md: num(r.Maidens) || 0, wd: num(r.Wides) || 0, nb: num(r['No Balls']) || 0 }); });
  (D.fielding || []).forEach(function(r) { var m = at(r); if (m && ok(r.Fielder)) fld.push({ p: r.Fielder, m: m, how: r.Dismissal === 'Run Out' ? 'ro' : 'ct', by: r.Bowler }); });
  (D.keeping || []).forEach(function(r) { var m = at(r); if (m && ok(r.Keeper)) fld.push({ p: r.Keeper, m: m, how: /stump/i.test(r.Dismissal) ? 'st' : 'ct', kp: true, by: r.Bowler }); });
  var G = fxGames(); Object.keys(G).forEach(function(k) { var m = M[k]; if (m) G[k].players.forEach(function(p) { play.push({ p: p, m: m }); }); });
  (D.motm || []).forEach(function(r) { var m = at(r); if (m && ok(r.MOTM)) mom.push({ p: r.MOTM, m: m }); });
  [bat, bowl, fld, play, mom].forEach(function(a) { a.sort(function(x, y) { return x.m.i - y.m.i; }); });
  var games = {}; play.forEach(function(r) { games[r.p] = (games[r.p] || 0) + 1; });
  QX.src = D.matches; QX.det = !!DETAIL_READY; QX.names = null;
  return QX.d = { M: M, list: list, res: list.filter(function(m) { return !m.off; }), bat: bat, bowl: bowl, fld: fld, play: play, mom: mom, games: games,
    years: Array.from(new Set(D.matches.map(function(m) { return m.Date.slice(0, 4); }))).sort(), last: list.length ? list[list.length - 1].d : '' };
}
// stands, how our wickets fell and the other side's batting and bowling come with the full scorecards, which load when first asked for
function qxDetail() {
  var d = qxData(); if (d.pair) return d;
  var D = CRICKET_DATA, at = function(r) { return d.M[r.Date + '|' + r.Team]; }, ok = function(n) { return n && !NOT_PLAYERS.has(n); }, out = function(h) { return !/^(not out|retired not out|dnb|did not bat|absent.*)?$/i.test(h || ''); };
  d.pair = sqPartnershipRows().map(function(r) { return { a: r.Batter1, b: r.Batter2, p: r.Pair, m: at(r), runs: r.Runs, no: r.Unbroken, wk: r.Wicket }; }).filter(function(r) { return r.m; });
  d.fell = (D.dismissals || []).map(function(r) { return { p: r.Batter, how: r.How, by: r.Bowler, ct: r.Fielder, m: at(r) }; }).filter(function(r) { return r.m && ok(r.p); });
  d.obat = (D.opp_batting || []).map(function(r) { return { p: r.Batter, m: at(r), runs: r.Runs || 0, out: out(r.Dismissal), how: r.Dismissal, by: r.Bowler, ct: r.Fielder }; }).filter(function(r) { return r.m && ok(r.p); });
  d.obowl = (D.opp_bowling || []).map(function(r) { return { p: r.Bowler, m: at(r), b: oversToBalls(r.Overs), r: r.Runs || 0, w: r.Wickets || 0 }; }).filter(function(r) { return r.m && ok(r.p); });
  return d;
}
function qxAcc(p, u, m) {
  return { p: p, u: u, m: m, bi: 0, br: 0, bo: 0, no: 0, ri: 0, rr: 0, rb: 0, hs: null, f30: 0, f50: 0, f100: 0, n90: 0, dk: 0, gd: 0, f4: 0, f6: 0, how: {},
    sp: 0, b: 0, r: 0, w: 0, best: null, w3: 0, w4: 0, w5: 0, w0: 0, md: 0, wd: 0, nb: 0, ct: 0, kct: 0, ro: 0, st: 0, kdis: 0, g: 0, won: 0, lost: 0, tie: 0, off: 0, mom: 0, rt: 0, rn: 0 };
}
var QX_ADD = {
  bat: function(a, r) {
    a.bi++; a.br += r.runs; if (r.out) { a.bo++; a.how[r.how] = (a.how[r.how] || 0) + 1; } else a.no++;
    if (r.balls) { a.ri++; a.rr += r.runs; a.rb += r.balls; if (r.runs === 0 && r.balls === 1 && r.out) a.gd++; }
    if (!a.hs || r.runs > a.hs.runs || (r.runs === a.hs.runs && !r.out && a.hs.out)) a.hs = r;
    if (r.runs >= 30) a.f30++; if (r.runs >= 50) a.f50++; if (r.runs >= 100) a.f100++; if (r.runs >= 90 && r.runs < 100) a.n90++; if (!r.runs && r.out) a.dk++; a.f4 += r.f4; a.f6 += r.f6;
  },
  bowl: function(a, r) {
    a.sp++; a.b += r.b; a.r += r.r; a.w += r.w; a.md += r.md; a.wd += r.wd; a.nb += r.nb; if (r.w >= 3) a.w3++; if (r.w >= 4) a.w4++; if (r.w >= 5) a.w5++; if (!r.w) a.w0++;
    if (!a.best || r.w > a.best.w || (r.w === a.best.w && r.r < a.best.r)) a.best = r;
  },
  fld: function(a, r) { if (r.how === 'ct') { a.ct++; if (r.kp) a.kct++; } else if (r.how === 'ro') a.ro++; else a.st++; if (r.kp) a.kdis++; },
  play: function(a, r) { a.g++; (a.yy = a.yy || {})[r.m.y] = 1; if (r.m.res === 'W') a.won++; else if (r.m.res === 'L') a.lost++; else if (r.m.res === 'A') a.off++; else a.tie++; },
  mom: function(a) { a.mom++; },
  rate: function(a, r) { a.rt += r.r; a.rn++; }
};
// what a game (or innings) belongs to, for "in a season", "by opponent", "which month"
var QX_UNIT = {
  season: { n: 'season', k: function(m) { return m.y; }, l: function(k) { return k; } },
  monthof: { n: 'month', k: function(m) { return m.d.slice(0, 7); }, l: function(k) { return QX_MO[+k.slice(5) - 1] + ' ' + k.slice(0, 4); } },
  month: { n: 'month', k: function(m) { return String(m.mo); }, l: function(k) { return QX_MO[k - 1]; } },
  opp: { n: 'opponent', k: function(m) { return m.o; }, l: function(k) { return 'v ' + qxShort(k); } },
  xi: { n: 'XI', k: function(m) { return m.t; }, l: function(k) { return k + ' XI'; } },
  ha: { n: 'venue', k: function(m) { return m.ha; }, l: function(k) { return k === 'Home' ? 'At home' : k === 'Away' ? 'Away' : 'Unknown'; } },
  dow: { n: 'day', k: function(m) { return String(m.dow); }, l: function(k) { return QX_DAY[k]; } },
  bf: { n: 'innings', k: function(m) { return m.bf ? 'a' : 'b'; }, l: function(k) { return k === 'a' ? 'Batting first' : 'Batting second'; } },
  toss: { n: 'toss', k: function(m) { return m.toss; }, l: function(k) { return k === 'W' ? 'Toss won' : 'Toss lost'; } },
  res: { n: 'result', k: function(m) { return m.res; }, l: function(k) { return { W: 'In wins', L: 'In defeats', T: 'In ties', D: 'In draws', A: 'Abandoned' }[k] || k; } },
  pos: { n: 'position', k: function(m, r) { return r && r.pos ? String(r.pos) : null; }, l: function(k) { return 'Number ' + k; } },
  game: { n: 'game', k: function(m) { return m.k; }, l: function(k) { var m = qxData().M[k]; return m ? qxGameName(m) : k; } }
};
function qxShort(o) { return String(o || '').replace(/ CC(, Yorks)?$/, ''); }
function qxGameName(m) { return 'v ' + qxShort(m.o) + ', ' + _shortDate(m.d); }
// The tally. o.match(m) and o.row(kind, row) choose what counts; o.unit splits it; o.team adds everyone together; o.only limits the players
function qxTally(o) {
  var d = qxData(), U = o.unit ? QX_UNIT[o.unit] : null, out = {}, posOnly = o.unit === 'pos' || o.pos;
  var kinds = posOnly ? ['bat'] : ['play', 'bat', 'bowl', 'fld', 'mom'];
  kinds.forEach(function(kind) {
    d[kind].forEach(function(r) {
      if ((o.only && !o.only.has(r.p)) || (o.match && !o.match(r.m)) || (o.allow && !(o.allow[r.p] && o.allow[r.p].has(r.m.k)))) return;
      if (o.pos && o.pos.indexOf(r.pos) === -1) return;
      var u = U ? U.k(r.m, r) : ''; if (u === null || u === undefined) return;
      var k = (o.team ? '' : r.p) + '\u0001' + u, a = out[k] || (out[k] = qxAcc(o.team ? '' : r.p, u, r.m));
      if (o.team && (kind === 'play' || posOnly)) { a.seen = a.seen || {}; if (kind === 'play' && a.seen[r.m.k]) return; a.seen[r.m.k] = 1; }   // a game is one game, however many played in it
      a.lastm = r.m; QX_ADD[kind](a, r);
      if (posOnly) { a.g++; if (r.m.res === 'W') a.won++; else if (r.m.res === 'L') a.lost++; }
    });
  });
  if (o.rate) allRatings().forEach(function(x) {
    var m = d.M[x.m.Date + '|' + x.m.Team]; if (!m || (o.only && !o.only.has(x.name)) || (o.match && !o.match(m)) || (o.allow && !(o.allow[x.name] && o.allow[x.name].has(m.k)))) return;
    var a = out[(o.team ? '' : x.name) + '\u0001' + (U ? U.k(m, x) : '')]; if (a) QX_ADD.rate(a, { r: x.r });
  });
  return Object.keys(out).map(function(k) { return out[k]; });
}
// a player's last n games or innings that fit, as { player: Set of games }
function qxLastN(o, n, kind, players) {
  var seen = {}, d = qxData(), out = {};
  d[kind].forEach(function(r) { if ((!players || players.has(r.p)) && (!o.match || o.match(r.m)) && !(o.pos && o.pos.indexOf(r.pos) === -1)) (seen[r.p] = seen[r.p] || []).push(r.m.k); });
  Object.keys(seen).forEach(function(p) { out[p] = new Set(seen[p].slice(-n)); });
  return out;
}
var _qxOne = function(v) { return v.toFixed(1); }, _qxN = function(v) { return Number(v).toLocaleString('en-GB'); };
// n: name for the measure; one: for exactly 1; rate: what its minimum counts (shown as min words); low: a lower figure is better;
// inn: which rows make one of these on its own, for lists ("every fifty") and "when did he last"
var QX_M = {
  runs: { n: 'runs', one: 'run', L: 'Total Runs', c: 'Batting', g: function(a) { return a.br; }, base: 'bi', inn: 'bat' },
  avg: { n: 'batting average', L: 'Batting Average', c: 'Batting', g: function(a) { return a.bo ? a.br / a.bo : null; }, f: _qxOne, rate: 'bi', base: 'bi' },
  sr: { n: 'strike rate', L: 'Strike Rate', c: 'Batting', g: function(a) { return a.rb ? 100 * a.rr / a.rb : null; }, f: _qxOne, rate: 'ri', base: 'ri', rw: 'innings with balls recorded' },
  hs: { n: 'highest score', L: 'Highest Score', c: 'Batting', g: function(a) { return a.hs ? a.hs.runs + (a.hs.out ? 0 : 0.5) : null; }, f: function(v) { return Math.floor(v) + (v % 1 ? '*' : ''); }, base: 'bi', gm: function(a) { return a.hs.m; } },
  f50: { n: 'scores of 50 or more', one: 'score of 50 or more', L: 'Scores of 50 or more', c: 'Batting', g: function(a) { return a.f50; }, base: 'bi', inn: 'bat', test: function(r) { return r.runs >= 50; } },
  f100: { n: 'hundreds', one: 'hundred', L: 'Hundreds (100+)', c: 'Batting', g: function(a) { return a.f100; }, base: 'bi', inn: 'bat', test: function(r) { return r.runs >= 100; } },
  f30: { n: 'scores of 30 or more', one: 'score of 30 or more', L: 'Scores of 30+', c: 'Batting', g: function(a) { return a.f30; }, base: 'bi', inn: 'bat', test: function(r) { return r.runs >= 30; } },
  n90: { n: 'scores in the nineties', one: 'score in the nineties', L: 'Nineties', c: 'Batting', g: function(a) { return a.n90; }, base: 'bi', inn: 'bat', test: function(r) { return r.runs >= 90 && r.runs < 100; } },
  dk: { n: 'ducks', one: 'duck', L: 'Ducks', c: 'Batting', g: function(a) { return a.dk; }, base: 'bi', bad: 1, inn: 'bat', test: function(r) { return !r.runs && r.out; } },
  gd: { n: 'golden ducks', one: 'golden duck', L: 'Golden Ducks', c: 'Batting', g: function(a) { return a.gd; }, base: 'ri', bad: 1, inn: 'bat', test: function(r) { return !r.runs && r.out && r.balls === 1; }, balls: 1 },
  f4: { n: 'fours', one: 'four', L: 'Total 4s', c: 'Batting', g: function(a) { return a.f4; }, base: 'bi', inn: 'bat', v: 'f4' },
  f6: { n: 'sixes', one: 'six', L: 'Total 6s', c: 'Batting', g: function(a) { return a.f6; }, base: 'bi', inn: 'bat', v: 'f6' },
  bd: { n: 'fours and sixes', L: 'Boundaries', c: 'Batting', g: function(a) { return a.f4 + a.f6; }, base: 'bi' },
  bdr: { n: 'runs in fours and sixes', L: 'Runs in Fours and Sixes', c: 'Batting', g: function(a) { return a.f4 * 4 + a.f6 * 6; }, base: 'bi' },
  conv: { n: 'share of fifties turned into hundreds', L: 'Fifties Turned into Hundreds', c: 'Batting', g: function(a) { return a.f50 ? 100 * a.f100 / a.f50 : null; }, f: function(v) { return Math.round(v) + '%'; }, rate: 'f50', base: 'f50' },
  balls: { n: 'balls faced', one: 'ball faced', L: 'Balls Faced', c: 'Batting', g: function(a) { return a.rb; }, base: 'ri', inn: 'bat', v: 'balls', balls: 1 },
  no: { n: 'not outs', one: 'not out', L: 'Not Outs', c: 'Batting', g: function(a) { return a.no; }, base: 'bi', inn: 'bat', test: function(r) { return !r.out; } },
  bi: { n: 'innings', one: 'innings', L: 'Innings Played', c: 'Batting', g: function(a) { return a.bi; }, base: 'g', inn: 'bat' },
  wk: { n: 'wickets', one: 'wicket', L: 'Total Wickets', c: 'Bowling', g: function(a) { return a.w; }, base: 'sp', inn: 'bowl' },
  bavg: { n: 'bowling average', L: 'Bowling Average', c: 'Bowling', g: function(a) { return a.w ? a.r / a.w : null; }, f: _qxOne, rate: 'sp', base: 'sp', low: 1 },
  econ: { n: 'economy rate', L: 'Economy Rate', c: 'Bowling', g: function(a) { return a.b ? 6 * a.r / a.b : null; }, f: function(v) { return v.toFixed(2); }, rate: 'sp', base: 'sp', low: 1 },
  bsr: { n: 'bowling strike rate', L: 'Bowling Strike Rate (balls per wicket)', c: 'Bowling', g: function(a) { return a.w ? a.b / a.w : null; }, f: _qxOne, rate: 'sp', base: 'sp', low: 1 },
  best: { n: 'best figures', L: 'Best Figures', c: 'Bowling', g: function(a) { return a.best && a.best.w ? a.best.w * 1000 - a.best.r : null; }, f: function(v, a) { return a.best.w + '/' + a.best.r; }, base: 'sp', gm: function(a) { return a.best.m; } },
  w5: { n: 'five-wicket hauls', one: 'five-wicket haul', L: '5-Wicket Hauls', c: 'Bowling', g: function(a) { return a.w5; }, base: 'sp', inn: 'bowl', test: function(r) { return r.w >= 5; } },
  w4: { n: 'hauls of four wickets or more', one: 'haul of four wickets or more', L: '4+ Wicket Hauls', c: 'Bowling', g: function(a) { return a.w4; }, base: 'sp', inn: 'bowl', test: function(r) { return r.w >= 4; } },
  w3: { n: 'hauls of three wickets or more', one: 'haul of three wickets or more', L: '3+ Wicket Hauls', c: 'Bowling', g: function(a) { return a.w3; }, base: 'sp', inn: 'bowl', test: function(r) { return r.w >= 3; } },
  w0: { n: 'spells without a wicket', one: 'spell without a wicket', L: 'Wicketless Spells', c: 'Bowling', g: function(a) { return a.w0; }, base: 'sp', bad: 1, inn: 'bowl', test: function(r) { return !r.w; } },
  md: { n: 'maidens', one: 'maiden', L: 'Total Maidens', c: 'Bowling', g: function(a) { return a.md; }, base: 'sp', inn: 'bowl', v: 'md' },
  ov: { n: 'overs bowled', L: 'Overs Bowled', c: 'Bowling', g: function(a) { return a.b / 6; }, f: function(v) { return String(ballsToOvers(Math.round(v * 6))); }, base: 'sp', inn: 'bowl', v: 'b' },
  rc: { n: 'runs conceded', one: 'run conceded', L: 'Runs Conceded', c: 'Bowling', g: function(a) { return a.r; }, base: 'sp', bad: 1, inn: 'bowl', v: 'r' },
  wd: { n: 'wides', one: 'wide', L: 'Wides', c: 'Bowling', g: function(a) { return a.wd; }, base: 'sp', bad: 1, inn: 'bowl', v: 'wd' },
  nb: { n: 'no-balls', one: 'no-ball', L: 'No Balls', c: 'Bowling', g: function(a) { return a.nb; }, base: 'sp', bad: 1, inn: 'bowl', v: 'nb' },
  ex: { n: 'wides and no-balls', L: 'Wides and No Balls', c: 'Bowling', g: function(a) { return a.wd + a.nb; }, base: 'sp', bad: 1 },
  sp: { n: 'spells bowled', one: 'spell bowled', L: 'Spells Bowled', c: 'Bowling', g: function(a) { return a.sp; }, base: 'g', inn: 'bowl' },
  ct: { n: 'catches', one: 'catch', L: 'Catches Taken', c: 'Fielding', g: function(a) { return a.ct; }, base: 'g', inn: 'fld', test: function(r) { return r.how === 'ct'; } },
  kct: { n: 'catches as keeper', one: 'catch as keeper', L: 'Catches as Keeper', c: 'Fielding', g: function(a) { return a.kct; }, base: 'g', inn: 'fld', test: function(r) { return r.how === 'ct' && r.kp; } },
  ro: { n: 'run outs', one: 'run out', L: 'Run Outs', c: 'Fielding', g: function(a) { return a.ro; }, base: 'g', inn: 'fld', test: function(r) { return r.how === 'ro'; } },
  st: { n: 'stumpings', one: 'stumping', L: 'Stumpings', c: 'Fielding', g: function(a) { return a.st; }, base: 'g', inn: 'fld', test: function(r) { return r.how === 'st'; } },
  dis: { n: 'catches, run outs and stumpings', L: 'Dismissals Involved In', c: 'Fielding', g: function(a) { return a.ct + a.ro + a.st; }, base: 'g', inn: 'fld' },
  kdis: { n: 'dismissals as keeper', one: 'dismissal as keeper', L: 'Dismissals as Keeper', c: 'Fielding', g: function(a) { return a.kdis; }, base: 'g', inn: 'fld', test: function(r) { return r.kp; } },
  gm: { n: 'games', one: 'game', L: 'Matches Played', c: 'Games', g: function(a) { return a.g; }, base: 'g', inn: 'play' },
  ys: { n: 'seasons', one: 'season', L: 'Seasons Played In', c: 'Games', g: function(a) { return Object.keys(a.yy || {}).length; }, base: 'g' },
  won: { n: 'wins', one: 'win', L: 'Games Won', c: 'Games', g: function(a) { return a.won; }, base: 'g', inn: 'play', test: function(r) { return r.m.res === 'W'; } },
  lost: { n: 'defeats', one: 'defeat', L: 'Games Lost', c: 'Games', g: function(a) { return a.lost; }, base: 'g', bad: 1, inn: 'play', test: function(r) { return r.m.res === 'L'; } },
  winp: { n: 'win percentage', L: 'Win Percentage', c: 'Games', g: function(a) { var n = a.g - a.off; return n > 0 ? 100 * a.won / n : null; }, f: function(v) { return Math.round(v) + '%'; }, rate: 'g', base: 'g' },
  mom: { n: 'Man of the Match awards', one: 'Man of the Match award', L: 'Man of the Match Awards', c: 'Awards', g: function(a) { return a.mom; }, base: 'g', inn: 'mom' },
  rate: { n: 'average match rating', L: 'Average Match Rating', c: 'Ratings', g: function(a) { return a.rn ? a.rt / a.rn : null; }, f: function(v) { return v.toFixed(2); }, rate: 'rn', base: 'rn', rates: 1 },
  ar: { n: 'runs plus 20 a wicket', L: 'All-round Points (runs, and 20 a wicket)', c: 'All-round', g: function(a) { var t = a.br + a.w * 20; return t && Math.min(a.br, a.w * 20) >= t / 4 ? t : null; }, base: 'g', all: 1 }
};
['LBW', 'Bowled', 'Caught', 'Run Out', 'Stumped', 'Hit Wicket'].forEach(function(h) {
  QX_M['out' + h.toLowerCase().replace(' ', '')] = { n: 'times out ' + (h === 'LBW' ? 'lbw' : h.toLowerCase()), one: 'time out ' + (h === 'LBW' ? 'lbw' : h.toLowerCase()), L: 'Times Out: ' + h, c: 'Batting', g: function(a) { return a.how[h] || 0; }, base: 'bi', bad: 1, inn: 'bat', test: function(r) { return r.out && r.how === h; } };
});
var QX_BASE = { f50: ['score of 50 or more', 'scores of 50 or more'], bi: ['innings', 'innings'], ri: ['innings with balls recorded', 'innings with balls recorded'], sp: ['spell', 'spells'], g: ['game', 'games'], rn: ['rated game', 'rated games'] };
function qxVal(k, a) { var M = QX_M[k], v = M.g(a); return v === null || v === undefined ? null : v; }
function qxShow(k, a) { var M = QX_M[k], v = qxVal(k, a); return v === null ? '–' : M.f ? M.f(v, a) : _qxN(v); }
function qxBase(k, a) { var b = QX_M[k].base, n = a[b]; return _qxN(n) + ' ' + QX_BASE[b][n === 1 ? 0 : 1]; }
function qxPlural(k, n) { var M = QX_M[k]; return _qxN(n) + ' ' + (n === 1 && M.one ? M.one : M.n); }
