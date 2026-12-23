// ════ Compare: two careers head to head ════
var CX = { a: '', b: '' };
function _cxPlayers() { var o = {}; CRICKET_DATA.batting.forEach(function(r) { if (r.Batter) o[r.Batter] = 1; }); CRICKET_DATA.bowling.forEach(function(r) { if (r.Bowler) o[r.Bowler] = 1; }); return Object.keys(o).filter(function(n) { return !NOT_PLAYERS.has(n); }).sort(); }
function _cxCareer(n) {
  var f = function(cat, k, min) { var r = stLB(cat, k, '', '', min).find(function(x) { return x.name === n; }); return r || null; };
  var g = {}, ys = {};
  CRICKET_DATA.batting.concat(CRICKET_DATA.bowling).forEach(function(r) { if ((r.Batter || r.Bowler) === n) { g[r.Date + '|' + r.Team] = 1; ys[String(r.Date).slice(0, 4)] = 1; } });
  var mm = (CRICKET_DATA.motm || []).filter(function(r) { return r.MOTM === n; }).length, pos = (getPlayerOfSeasonWins()[n] || []).length;
  var yl = Object.keys(ys).sort();
  return { n: n, games: g, nGames: Object.keys(g).length, from: yl[0], to: yl[yl.length - 1],
    runs: f('batting', 'runs'), avg: f('batting', 'avg', 1), hs: f('batting', 'highscore'), h: f('batting', 'hundreds'), f50: f('batting', 'fifties'), six: f('batting', 'sixes'), sr: f('batting', 'sr', 1),
    w: f('bowling', 'wickets'), ba: f('bowling', 'avg', 1), ec: f('bowling', 'econ', 1), bb: f('bowling', 'bestfigs'), fw: f('bowling', 'fivewkts'), ct: f('fielding', 'catches'),
    mm: { v: mm, d: String(mm) }, pos: { v: pos, d: String(pos) } };
}
var _CX_ROWS = [['Batting', [['Runs', 'runs', 1], ['Average', 'avg', 1], ['High score', 'hs', 1], ['Hundreds', 'h', 1], ['Fifties', 'f50', 1], ['Sixes', 'six', 1], ['Strike rate', 'sr', 1]]],
  ['Bowling', [['Wickets', 'w', 1], ['Average', 'ba', -1], ['Economy', 'ec', -1], ['Best figures', 'bb', 1], ['Five-fors', 'fw', 1]]],
  ['Fielding & awards', [['Catches', 'ct', 1], ['Man of the Match', 'mm', 1], ['Player of the Season', 'pos', 1]]]];
function cxSet(side, v) { CX[side] = v; renderCx(); }
function cxSwap() { var t = CX.a; CX.a = CX.b; CX.b = t; renderCx(); }
function renderCx() {
  var el = document.getElementById('cx'); if (!el) return;
  var all = _cxPlayers();
  if (!CX.a || !CX.b) {   // start with the two players with the most Man of the Match awards
    var mm = {}; (CRICKET_DATA.motm || []).forEach(function(r) { if (r.MOTM && !NOT_PLAYERS.has(r.MOTM)) mm[r.MOTM] = (mm[r.MOTM] || 0) + 1; });
    var top = Object.keys(mm).sort(function(p, q) { return mm[q] - mm[p]; });
    CX.a = CX.a || top[0]; CX.b = CX.b || top.filter(function(n) { return n !== CX.a; })[0];
  }
  var A = _cxCareer(CX.a), B = _cxCareer(CX.b);
  var both = Object.keys(A.games).filter(function(k) { return B.games[k]; });
  var bm = CRICKET_DATA.matches.filter(function(m) { return both.indexOf(m.Date + '|' + m.Team) !== -1; });
  var tw = bm.filter(function(m) { return m.Result === 'W'; }).length, tl = bm.filter(function(m) { return m.Result === 'L'; }).length;
  var sel = function(side, cur) { return '<label class="cx-pick ' + side + '"><span class="sr-only">Player ' + (side === 'a' ? 1 : 2) + '</span>' + _stFace(cur) + '<select onchange="cxSet(\'' + side + '\',this.value)">' + all.map(function(n) { return '<option' + (n === cur ? ' selected' : '') + '>' + _esc(n) + '</option>'; }).join('') + '</select></label>'; };
  var lead = function(k, d) { var a = A[k], b = B[k]; if (!a || !b || a.v === b.v) return a && !b ? 1 : b && !a ? 2 : 0; return (a.v > b.v) === (d > 0) ? 1 : 2; };
  var tally = [0, 0, 0];
  var groups = _CX_ROWS.map(function(g) {
    return '<section class="cx-g"><h2>' + g[0] + '</h2>' + g[1].map(function(r) {
      var k = r[1], d = r[2], a = A[k], b = B[k], w = lead(k, d); tally[w]++;
      var av = a ? a.v : 0, bv = b ? b.v : 0, pa, pb;
      if (k === 'bb') { pa = w === 1 ? 60 : w === 2 ? 40 : a ? 50 : 0; pb = w === 2 ? 60 : w === 1 ? 40 : b ? 50 : 0; }
      else { var t = (av + bv) || 1; pa = (d < 0 ? (b ? bv : 0) : av) / t * 100; pb = (d < 0 ? (a ? av : 0) : bv) / t * 100; if (d < 0 && (!a || !b)) { pa = a ? 100 : 0; pb = b ? 100 : 0; } }
      return '<div class="cx-r"><b class="cx-va' + (w === 1 ? ' on' : '') + '">' + (a ? a.d : '–') + '</b><span class="cx-bar a"><i style="width:' + pa.toFixed(0) + '%"' + (w === 1 ? ' class="on"' : '') + '></i></span>' +
        '<span class="cx-l">' + r[0] + (d < 0 ? '<small>lower is better</small>' : '') + '</span><span class="cx-bar b"><i style="width:' + pb.toFixed(0) + '%"' + (w === 2 ? ' class="on"' : '') + '></i></span><b class="cx-vb' + (w === 2 ? ' on' : '') + '">' + (b ? b.d : '–') + '</b></div>';
    }).join('') + '</section>';
  }).join('');
  var side = function(p, cls) {
    var ph = photoFor(p.n);
    return '<div class="cx-side ' + cls + '">' + (ph ? '<img class="cx-cut" src="' + ph + '" alt="">' : _stFace(p.n, 'xl')) + '<div class="cx-info"><small>' + (p.from === p.to ? p.from : p.from + '–' + p.to) + ' · ' + p.nGames + ' GAMES</small>' +
      '<button type="button" class="cx-name" onclick="' + _stProf(p.n) + '">' + _esc(p.n) + '</button><div class="cx-k">' + _stKpi('Man of the Match', p.mm.v, '') + _stKpi('Player of the Season', p.pos.v, '') + '</div></div></div>';
  };
  var hero = '<section class="cx-hero">' + side(A, 'a') + '<div class="cx-mid"><b class="st-big">' + tally[1] + '<span>–</span>' + tally[2] + '</b><small>stats each leads</small>' +
    '<p>' + (both.length ? 'Together in ' + both.length + ' game' + (both.length > 1 ? 's' : '') + '<br><b>won ' + tw + ', lost ' + tl + '</b>' : 'Never played in the same game') + '</p><button type="button" class="cx-swap" onclick="cxSwap()">⇄ Swap</button></div>' + side(B, 'b') + '</section>';
  el.innerHTML = '<div class="cx-pickers">' + sel('a', CX.a) + '<span class="cx-v">v</span>' + sel('b', CX.b) + '</div>' + hero + '<div class="cx-groups">' + groups + '</div>';
}

// ════ Form: who's rising, who's falling, and the best games of the season ════
var FX = { n: 5 };
function fxSetN(n) { FX.n = +n; renderFx(); }
function _fxCol(r) { return r >= 8.5 ? '#3fb06a' : r >= 7.5 ? '#7fc97f' : r >= 6.5 ? '#c9b458' : r >= 5.5 ? '#d98a4a' : '#e5484d'; }
function renderFx() {
  var el = document.getElementById('fx'); if (!el) return;
  var keep = {}; getFiltered(CRICKET_DATA.matches).forEach(function(m) { keep[m.Date + '|' + m.Team + '|' + m.Opponent] = 1; });
  var R = allRatings().filter(function(x) { return keep[x.m.Date + '|' + x.m.Team + '|' + x.m.Opponent]; });
  if (!R.length) { el.innerHTML = ''; return; }
  var year = R.reduce(function(y, x) { return x.m.Date.slice(0, 4) > y ? x.m.Date.slice(0, 4) : y; }, '');
  var YR = R.filter(function(x) { return x.m.Date.slice(0, 4) === year; }), N = FX.n, by = {};
  YR.forEach(function(x) { (by[x.name] = by[x.name] || []).push(x); });
  var avg = function(l) { return l.reduce(function(s, x) { return s + x.r; }, 0) / l.length; };
  var P = Object.keys(by).filter(function(n) { return by[n].length >= N + 1 && !NOT_PLAYERS.has(n); }).map(function(n) {
    var l = by[n].sort(function(a, b) { return a.m.Date < b.m.Date ? -1 : 1; }), last = l.slice(-N);
    return { n: n, s: avg(l), l: avg(last), d: avg(last) - avg(l), seq: last };
  });
  var up = P.slice().sort(function(a, b) { return b.d - a.d; }).filter(function(p) { return p.d > 0; }).slice(0, 6);
  var dn = P.slice().sort(function(a, b) { return a.d - b.d; }).filter(function(p) { return p.d < 0; }).slice(0, 6);
  var lastDate = YR.reduce(function(d, x) { return x.m.Date > d ? x.m.Date : d; }, '');
  var over = (Date.now() - new Date(lastDate + 'T12:00:00').getTime()) > 14 * 86400000;
  var first = function(n) { return _esc(String(n).split(' ')[0]); };
  var spark = function(seq) { return '<span class="fx-sp">' + seq.map(function(x) { return '<i title="' + _esc(_stShort(x.m.Opponent) + ' · ' + _shortDate(x.m.Date) + ' · ' + x.r.toFixed(1)) + '" style="height:' + Math.max(3, Math.round(x.r / 10 * 34)) + 'px;background:' + _fxCol(x.r) + '"></i>'; }).join('') + '</span>'; };
  var list = function(t, sub, arr, cls) {
    return '<section class="st-card"><h3>' + t + ' <small>' + sub + '</small></h3>' + (arr.length ? arr.map(function(p, i) {
      return '<button type="button" class="st-row fx-r' + (i ? '' : ' top') + '" onclick="' + _stProf(p.n) + '">' + _stFace(p.n) + '<span class="st-nm"><b>' + _esc(p.n) + '</b><small>' + p.s.toFixed(1) + ' season → ' + p.l.toFixed(1) + ' last ' + N + '</small></span>' + spark(p.seq) + '<b class="fx-d ' + cls + '">' + (p.d > 0 ? '+' : '−') + Math.abs(p.d).toFixed(1) + '</b></button>';
    }).join('') : '<div class="st-none">Nobody yet</div>') + '</section>';
  };
  var hero = '';
  if (up.length) {
    var a = up[0], b = up[1], c = dn[0];
    var head = b ? first(a.n) + ' and ' + first(b.n) + (over ? ' finished the season flying' : ' are flying') : first(a.n) + (over ? ' finished the season flying' : ' is flying');
    var sub = (b ? 'In their last ' + N + ' games they averaged ' + a.d.toFixed(1) + ' and ' + b.d.toFixed(1) + ' above their season ratings.' : 'In his last ' + N + ' games he averaged ' + a.d.toFixed(1) + ' above his season rating.') +
      (c ? ' ' + _esc(c.n) + ' has dropped the most, ' + Math.abs(c.d).toFixed(1) + ' below his season average.' : '');
    hero = '<section class="st-hero fx-hero"><div class="st-hero-l"><div class="st-eye">FORM · ' + (over ? 'END OF ' + year : year + ' SO FAR') + ' · LAST ' + N + ' GAMES</div><h2>' + head + '</h2><p>' + sub + '</p></div><div class="st-hero-r"><div class="st-kpis">' +
      [a, b].filter(Boolean).map(function(p) { return _stKpi(_esc(p.n), '+' + p.d.toFixed(1), 'rated ' + p.l.toFixed(2) + ' in last ' + N); }).join('') + '</div></div></section>';
  }
  var best = YR.slice().sort(function(p, q) { return q.r - p.r; }).slice(0, 8).map(function(x) {
    return '<button type="button" class="st-inn" onclick="openMatchCentre(\'' + x.m.Date + '\',\'' + x.m.Team + '\',\'' + _stQ(x.m.Opponent) + '\')"><span class="st-inn-t"><span class="st-xi x' + x.m.Team + '">' + x.m.Team + ' XI</span>' + _stCrest(x.m.Opponent) + '</span>' +
      '<span class="st-inn-m">' + _stFace(x.name) + '<span><b class="st-big" style="color:' + _fxCol(x.r) + '">' + x.r.toFixed(1) + '</b><small>out of 10</small></span></span><span class="st-inn-b"><b>' + _esc(x.name) + '</b><small>v ' + _esc(_stShort(x.m.Opponent)) + ' · ' + _shortDate(x.m.Date) + '</small></span></button>';
  }).join('');
  el.innerHTML = '<div class="st-ctrls">' + _stSeg([['5', 'Last 5'], ['3', 'Last 3']], String(N), 'fxSetN') + '</div>' + hero +
    '<p class="fx-key fx-note">Players get a rating out of 10 for each game. The + and − figures show how far their last ' + N + ' games are above or below their season average.</p>' +
    '<div class="st-grid2 fx-lists">' + list('Heating up', 'biggest rise on season average', up, 'up') + list('Cooling off', 'biggest drop', dn, 'down') + '</div>' +
    '<div class="st-sec"><h2>Best single games of ' + year + '</h2><small class="ss-note">Ratings out of 10 from each Match Centre</small></div><div class="st-inns fx-best">' + best + '</div>' +
    '<div class="st-sec st-sec-more"><h2>Form table and Player of the Month</h2></div>';
}

