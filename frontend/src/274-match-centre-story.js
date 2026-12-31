// ════ Match Centre: one page per game, with the story, key moments, charts, context and both scorecards ════
var _MC = null;
function _mcFind(date, team, opp) {
  var f = function(x) { return x.Date === date && x.Team === team && (!opp || x.Opponent === opp); };
  return CRICKET_DATA.matches.find(f) || (CRICKET_DATA._all && CRICKET_DATA._all.matches ? CRICKET_DATA._all.matches.find(f) : null);
}
function openMatchCentre(date, team, opp, tab) {
  var m = _mcFind(date, team, opp);
  if (!m) return;
  try { if (typeof closeMatchDetail === 'function') closeMatchDetail(); } catch (e) {}
  document.querySelectorAll('.modal-overlay.open,.mc-overlay.open').forEach(function(o) { o.classList.remove('open'); });
  _MC = m; _MC_TAB = tab || 'summary';
  showPage('match');
  updateURL({ page: 'match', d: m.Date, t: m.Team, o: m.Opponent, tab: _MC_TAB === 'summary' ? null : _MC_TAB, player: null });
  renderMatchCentre(); window.scrollTo(0, 0);
}
function _ini(n) { var p = String(n || '').split(' '); return p.length > 1 ? p[0][0] + ' ' + p.slice(1).join(' ') : n; }
function _mcScore(r, w) { return typeof r === 'number' ? r + (w === 10 ? '' : '/' + (w == null ? '?' : w)) : '–'; }
// A tie is stored as a draw with the scores level (the league gives them the same points), so say which it was
function isTie(m) { return m.Result === 'T' || (m.Result === 'D' && typeof m['Runs Scored'] === 'number' && m['Runs Scored'] === m['Runs Conceded']); }
function resKey(m) { return isTie(m) ? 'T' : m.Result; }
function drawnText(ms) {   // "2 drawn", "1 tied", "1 tied, 2 drawn"
  var t = ms.filter(isTie).length, d = ms.filter(function(m) { return m.Result === 'D'; }).length - ms.filter(function(m) { return m.Result === 'D' && isTie(m); }).length;
  return [t ? t + ' tied' : '', d ? d + ' drawn' : ''].filter(Boolean).join(', ');
}
// Not out: "Not Out" and "Retired Not Out" (hurt, or chose to go off). Plain "Retired" is out: the scorecard counts it as a wicket.
function wasNotOut(r) { return /^(retired )?not out$/i.test(r.Dismissal || ''); }
function _mcMargin(m) {
  var us = m['Runs Scored'], th = m['Runs Conceded'], wl = m['Wickets Lost'], wt = m['Wickets Taken'], f = m['Bat/Field First'];
  var pl = function(n, w) { return 'by ' + n + ' ' + w + (n === 1 ? '' : 's'); };
  if (typeof us !== 'number' || typeof th !== 'number') return '';
  if (m.Result === 'W' && f === 'Bat' && us <= th || m.Result === 'L' && f === 'Field' && th <= us) return '';   // the card has fewer runs than the side it says lost: no margin to give
  if (m.Result === 'W') return f === 'Bat' ? pl(us - th, 'run') : (wl < 10 ? pl(10 - wl, 'wicket') : '');
  if (m.Result === 'L') return f === 'Field' ? pl(th - us, 'run') : (wt < 10 ? pl(10 - wt, 'wicket') : '');
  return '';
}
// "Won by 23 runs", "Lost by 4 wickets", "Drawn": the one wording for a result in a table
function resultText(m) { return isTie(m) ? 'Tied' : m.Result === 'D' ? 'Drawn' : ((m.Result === 'W' ? 'Won ' : 'Lost ') + _mcMargin(m)).trim(); }
function _mcHow(how, bowler, fielder) {
  var b = bowler ? ' b ' + bowler.split(' ').slice(-1)[0] : '', f = fielder ? fielder.split(' ').slice(-1)[0] : '';
  switch (how) {
    case 'Caught': return f ? 'c ' + f + b : 'ct' + b;
    case 'Ct & B': return 'c &amp; b ' + (bowler || '').split(' ').slice(-1)[0];
    case 'Bowled': return 'b ' + (bowler || '').split(' ').slice(-1)[0];
    case 'LBW': return 'lbw' + b;
    case 'Stumped': return (f ? 'st ' + f : 'st') + b;
    case 'Run Out': return f ? 'run out (' + f + ')' : 'run out';
    case 'Not Out': return 'not out';
    case 'Retired Not Out': return 'retired not out';
    default: return _esc((how || '').toLowerCase());
  }
}
function _mcData(m) {
  var k = function(r) { return r.Date === m.Date && r.Team === m.Team; };
  var D = CRICKET_DATA, pos = function(a, b) { return (a.Pos || 99) - (b.Pos || 99); };
  var bat = D.batting.filter(k).sort(pos), dis = (D.dismissals || []).filter(k);
  bat.forEach(function(r) { var d = dis.find(function(x) { return x.Batter === r.Batter; }); r._how = _mcHow(r.Dismissal, d && d.Bowler, null); });
  var oBat = (D.opp_batting || []).filter(k).sort(pos);
  oBat.forEach(function(r) { r._how = _mcHow(r.Dismissal, r.Bowler, r.Fielder); });
  return { bat: bat, bowl: D.bowling.filter(k), fld: D.fielding.filter(k), keep: (D.keeping || []).filter(k), pts: (D.partnerships || []).filter(k).sort(function(a, b) { return a.Wicket - b.Wicket; }),
           oBat: oBat, oBowl: (D.opp_bowling || []).filter(k), motm: ((D.motm || []).find(k) || {}).MOTM || '',
           sheet: (D.appearances || []).filter(k).map(function(r) { return r.Player; }) };
}
var _did = function(r) { return r.Dismissal && ['DNB', 'Absent', '-'].indexOf(r.Dismissal) < 0 && typeof r.Runs === 'number'; };
function _mcPerformers(m, d) {
  var P = {};
  var get = function(n, side) { return P[side + n] || (P[side + n] = { name: n, side: side, runs: 0, balls: 0, out: true, w: 0, r: 0, o: 0, ct: 0, st: 0, ro: 0 }); };
  d.bat.filter(_did).forEach(function(r) { var p = get(r.Batter, 'us'); p.runs = r.Runs; p.balls = typeof r.Balls === 'number' && !r.BallsEstimated ? r.Balls : 0; p.out = !/not out/i.test(r.Dismissal); });
  d.bowl.forEach(function(r) { var p = get(r.Bowler, 'us'); p.w = +r.Wickets || 0; p.r = +r.Runs || 0; p.o = oversToBalls(r.Overs) / 6; });
  // catches, run-outs, and the keeper's catches and stumpings (kept in their own table) all count the same
  d.fld.forEach(function(r) { if (!r.Fielder) return; if (/caught/i.test(r.Dismissal || '')) get(r.Fielder, 'us').ct++; else if (/run out/i.test(r.Dismissal || '')) get(r.Fielder, 'us').ro++; });
  (d.keep || []).forEach(function(r) { if (!r.Keeper) return; if (/caught/i.test(r.Dismissal || '')) get(r.Keeper, 'us').ct++; else if (/stump/i.test(r.Dismissal || '')) get(r.Keeper, 'us').st++; });
  d.oBat.filter(_did).forEach(function(r) { var p = get(r.Batter, 'them'); p.runs = r.Runs; p.balls = typeof r.Balls === 'number' && !r.BallsEstimated ? r.Balls : 0; p.out = !/not out/i.test(r.Dismissal); });
  d.oBowl.forEach(function(r) { var p = get(r.Bowler, 'them'); p.w = r.Wickets || 0; p.r = r.Runs || 0; p.o = oversToBalls(r.Overs) / 6; });
  Object.keys(P).forEach(function(k) {
    var p = P[k], econ = p.o ? p.r / p.o : 0;
    p.score = p.runs + (p.runs >= 50 ? 10 : 0) + (p.balls ? Math.max(-10, (p.runs / p.balls * 100 - 75) * p.balls / 250) : 0)
            + p.w * 22 + (p.w >= 5 ? 15 : 0) - (p.o ? Math.max(0, econ - 4.5) * p.o * 1.2 : 0) + (p.ct + p.st + p.ro) * 8;
    var bits = [];
    if (p.balls || p.runs) bits.push(p.runs + (p.out ? '' : '*') + (p.balls ? ' (' + p.balls + ')' : ''));
    if (p.o) bits.push(p.w + '/' + p.r);
    if (p.ct) bits.push(p.ct + ' ct'); if (p.st) bits.push(p.st + ' st'); if (p.ro) bits.push(p.ro + ' run out' + (p.ro > 1 ? 's' : ''));
    p.line = bits.join(' &middot; ');
  });
  return Object.values(P).sort(function(a, b) { return b.score - a.score; });
}
function _mcContext(m, d) {
  var D = CRICKET_DATA, out = [], before = function(r) { return r.Date < m.Date; };
  d.bat.filter(function(r) { return _did(r) && r.Runs >= 30 && !NOT_PLAYERS.has(r.Batter); }).sort(function(a, b) { return b.Runs - a.Runs; }).slice(0, 2).forEach(function(r) {
    var prev = D.batting.filter(function(x) { return x.Batter === r.Batter && before(x) && _did(x); });
    var better = prev.filter(function(x) { return x.Runs >= r.Runs; });
    if (prev.length >= 5 && !better.length) out.push(sdLink(r.Batter) + '’s ' + r.Runs + ' is a <b>career-best score</b>.');
    else if (better.length) {
      var last = better.reduce(function(a, x) { return x.Date > a.Date ? x : a; });
      if (m.Date.slice(0, 4) - last.Date.slice(0, 4) >= 2) out.push(sdLink(r.Batter) + '’s ' + r.Runs + ' is <b>his highest score since ' + last.Date.slice(0, 4) + '</b>.');
    }
    if (r.Runs >= 50 && !prev.some(function(x) { return x.Date.slice(0, 4) === m.Date.slice(0, 4) && x.Runs >= 50; }))
      out.push(sdLink(r.Batter) + '’s <b>first fifty of the ' + m.Date.slice(0, 4) + ' season</b>.');
  });
  d.bowl.filter(function(r) { return (r.Wickets || 0) >= 3; }).forEach(function(r) {
    var prev = D.bowling.filter(function(x) { return x.Bowler === r.Bowler && before(x); });
    var best = prev.some(function(x) { return x.Wickets > r.Wickets || (x.Wickets === r.Wickets && x.Runs <= r.Runs); });
    if (prev.length >= 5 && !best) out.push(sdLink(r.Bowler) + '’s ' + r.Wickets + '/' + r.Runs + ' are the <b>best figures of his career</b>.');
    if (r.Wickets >= 5) { var n = prev.filter(function(x) { return x.Wickets >= 5; }).length + 1; out.push(sdLink(r.Bowler) + '’s <b>' + n + sdOrd(n) + ' five-wicket haul</b> for Hessle.'); }
  });
  var h2h = D.matches.filter(function(x) { return x.Opponent === m.Opponent && x.Team === m.Team && x.Date <= m.Date; }).sort(function(a, b) { return a.Date < b.Date ? -1 : 1; });
  if (h2h.length >= 2) {
    var w = h2h.filter(function(x) { return x.Result === 'W'; }).length, l = h2h.filter(function(x) { return x.Result === 'L'; }).length, run = 0;
    for (var i = h2h.length - 1; i >= 0 && h2h[i].Result === m.Result && (m.Result === 'W' || m.Result === 'L'); i--) run++;
    out.push('The ' + m.Team + ' XI’s record against ' + _esc(m.Opponent) + ' is now <b>won ' + w + ', lost ' + l + '</b> in ' + h2h.length + ' games' +
      (run >= 3 ? ', the ' + run + sdOrd(run) + ' ' + (m.Result === 'W' ? 'win' : 'defeat') + ' in a row' : '') + '.');
  }
  var xi = D.matches.filter(function(x) { return x.Team === m.Team && x.Date <= m.Date; }).sort(function(a, b) { return a.Date < b.Date ? -1 : 1; }), s = 0;
  for (var j = xi.length - 1; j >= 0 && xi[j].Result === 'W'; j--) s++;
  if (m.Result === 'W' && s >= 3) out.push('It was the ' + m.Team + ' XI’s <b>' + s + sdOrd(s) + ' win in a row</b>.');
  var season = D.matches.filter(function(x) { return x.Team === m.Team && x.Date.slice(0, 4) === m.Date.slice(0, 4) && x.Date <= m.Date && typeof x['Runs Scored'] === 'number'; });
  if (season.length >= 4 && season.every(function(x) { return x['Runs Scored'] <= m['Runs Scored']; })) out.push('<b>Hessle’s highest total</b> of the ' + m.Date.slice(0, 4) + ' season so far.');
  return out.slice(0, 5);
}
function _mcStory(m, d) {
  var us = 'Hessle', them = _esc(m.Opponent), batFirst = m['Bat/Field First'] === 'Bat', S = [];
  var won = m['Toss Won/Lost'] === 'W';
  if (m['Toss Won/Lost']) S.push((won ? us : them) + ' won the toss and chose to ' + ((won ? batFirst : !batFirst) ? 'bat' : 'bowl') + '.');
  var topUs = d.bat.filter(_did).sort(function(a, b) { return b.Runs - a.Runs; })[0];
  var topThem = d.oBat.filter(_did).sort(function(a, b) { return b.Runs - a.Runs; })[0];
  var bowlUs = d.bowl.slice().sort(function(a, b) { return (b.Wickets || 0) - (a.Wickets || 0) || (a.Runs || 0) - (b.Runs || 0); })[0];
  var bowlThem = d.oBowl.slice().sort(function(a, b) { return (b.Wickets || 0) - (a.Wickets || 0) || (a.Runs || 0) - (b.Runs || 0); })[0];
  var usLine = function() {
    return us + ' made <b>' + _mcScore(m['Runs Scored'], m['Wickets Lost']) + '</b> in ' + m['Overs Batted'] + ' overs' +
      (topUs ? ', ' + sdLink(topUs.Batter) + ' top-scoring with ' + topUs.Runs + (topUs.Balls ? ' off ' + topUs.Balls + ' balls' : '') : '') +
      (bowlThem && bowlThem.Wickets >= 3 ? ', while ' + _esc(bowlThem.Bowler) + ' took ' + bowlThem.Wickets + '/' + bowlThem.Runs + ' for ' + them : '') + '.';
  };
  var themLine = function() {
    return them + ' made <b>' + _mcScore(m['Runs Conceded'], m['Wickets Taken']) + '</b> in ' + m['Overs Bowled'] + ' overs' +
      (topThem ? ', ' + _esc(topThem.Batter) + ' top-scoring with ' + topThem.Runs : '') +
      (bowlUs && bowlUs.Wickets >= 2 ? '. ' + sdLink(bowlUs.Bowler) + ' led the attack with ' + bowlUs.Wickets + '/' + bowlUs.Runs : '') + '.';
  };
  if (batFirst) S.push(usLine(), themLine()); else S.push(themLine(), usLine());
  var big = d.pts.slice().sort(function(a, b) { return b.Runs - a.Runs; })[0];
  if (big && big.Runs >= 40) S.push(sdLink(big.Batter1) + ' and ' + sdLink(big.Batter2) + ' put on <b>' + big.Runs + (big.Unbroken ? '*' : '') + '</b> for the ' + big.Wicket + sdOrd(big.Wicket) + ' wicket.');
  var cum = 0, at = d.pts.map(function(p) { cum += p.Runs; return cum; });
  for (var i = 0; i + 2 < d.pts.length; i++) {
    var lost = d.pts[i].Runs + d.pts[i + 1].Runs + d.pts[i + 2].Runs;
    if (lost - d.pts[i].Runs <= 12 && d.pts[i + 2].Unbroken !== true && i + 3 <= d.pts.length) {
      S.push('A wobble: Hessle went from ' + at[i] + '/' + (i + 1) + ' to ' + at[i + 2] + '/' + (i + 3) + '.'); break;
    }
  }
  var marg = _mcMargin(m);
  if (m.Result === 'W') S.push('<b>Hessle won ' + marg + '</b>' + (d.motm ? ', with ' + sdLink(d.motm) + ' named Man of the Match' : '') + '.');
  else if (m.Result === 'L') S.push('<b>' + them + ' won ' + marg + '</b>' + (d.motm ? '. Hessle’s Man of the Match was ' + sdLink(d.motm) : '') + '.');
  else if (m.Result) S.push('<b>The game was ' + ({ D: 'drawn', T: 'tied', A: 'abandoned', C: 'cancelled' }[resKey(m)] || m.Result) + '.</b>');
  return S;
}
function _mcMoments(m, d) {
  var out = [], cum = 0;
  d.pts.forEach(function(p) {
    cum += p.Runs;
    if (p.Runs >= 50) out.push(['🤝', p.Runs + (p.Unbroken ? '*' : '') + ' stand for the ' + p.Wicket + sdOrd(p.Wicket) + ' wicket', sdLink(p.Batter1) + ' &amp; ' + sdLink(p.Batter2), 'us']);
  });
  d.bat.filter(function(r) { return _did(r) && r.Runs >= 50; }).forEach(function(r) { out.push([r.Runs >= 100 ? '💯' : '🏏', (r.Runs >= 100 ? 'Hundred' : 'Fifty') + ': ' + r.Runs + (/not out/i.test(r.Dismissal) ? '*' : '') + (r.Balls ? ' off ' + r.Balls : ''), sdLink(r.Batter), 'us']); });
  d.oBat.filter(function(r) { return _did(r) && r.Runs >= 50; }).forEach(function(r) { out.push(['🏏', (r.Runs >= 100 ? 'Hundred' : 'Fifty') + ' against us: ' + r.Runs + (r.Balls ? ' off ' + r.Balls : ''), _esc(r.Batter), 'them']); });
  d.bowl.filter(function(r) { return (r.Wickets || 0) >= 4; }).forEach(function(r) { out.push(['🎯', r.Wickets + '/' + r.Runs + ' in ' + r.Overs + ' overs', sdLink(r.Bowler), 'us']); });
  d.oBowl.filter(function(r) { return (r.Wickets || 0) >= 4; }).forEach(function(r) { out.push(['🎯', r.Wickets + '/' + r.Runs + ' against us', _esc(r.Bowler), 'them']); });
  if (d.motm) out.push(['⭐', 'Man of the Match', sdLink(d.motm), 'us']);
  return out;
}
function _mcRunsBar(label, rows, total, us) {
  var cols = us ? ['#d63a46', '#e0646e', '#b52a36', '#f08a92', '#8f1c27', '#e9a1a7'] : ['#3d7fe0', '#6b9ee8', '#2a5fb0', '#93b8f0', '#204a8a', '#b5cdf4'];
  var segs = rows.filter(function(r) { return _did(r) && r.Runs > 0; }).sort(function(a, b) { return b.Runs - a.Runs; });
  var sum = segs.reduce(function(a, r) { return a + r.Runs; }, 0), extras = Math.max(0, (total || 0) - sum);
  if (!total) return '';
  var html = segs.map(function(r, i) {
    var pc = 100 * r.Runs / total;
    return '<span style="width:' + pc + '%;background:' + cols[i % cols.length] + '" title="' + _esc(r.Batter) + ' ' + r.Runs + '">' + (pc >= 9 ? _esc(r.Batter.split(' ').slice(-1)[0]) + ' ' + r.Runs : '') + '</span>';
  }).join('') + (extras ? '<span style="width:' + (100 * extras / total) + '%;background:#56606e" title="Extras ' + extras + '">' + (100 * extras / total >= 9 ? 'Extras ' + extras : '') + '</span>' : '');
  return '<div class="mcx-bar-l"><b>' + label + '</b><span>' + total + '</span></div><div class="mcx-bar" role="img" aria-label="' + label + ': ' + segs.map(function(r) { return _esc(r.Batter) + ' ' + r.Runs; }).join(', ') + (extras ? ', extras ' + extras : '') + '">' + html + '</div>';
}

