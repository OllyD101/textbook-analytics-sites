// ════ League › Leaders: the best batters and bowlers in the division, this season or the last five ════
// Players are counted by their Play-Cricket id; the name and club shown are from their newest game. Games whose
// batting + extras don't make the total, and games with no scorecard, aren't counted.
var LG_MEAS = [
  ['runs', 'Runs'], ['wkts', 'Wickets'], ['bavg', 'Batting avg'], ['bowlavg', 'Bowling avg'],
  ['sr', 'Strike rate'], ['econ', 'Economy'], ['hs', 'Highest score'], ['best', 'Best bowling']
];
function _lgBalls(o) { var m = /^(\d+)(?:\.(\d))?$/.exec(String(o || '').trim()); return m ? +m[1] * 6 + (+m[2] || 0) : 0; }
function _lgOvers(b) { return Math.floor(b / 6) + (b % 6 ? '.' + (b % 6) : ''); }
function lgLeaderStats(files) {
  var P = {};
  var who = function(id, name, team, d) {
    var p = P[id] = P[id] || { id: id, name: name, team: team, d: '', inns: 0, runs: 0, outs: 0, rInns: 0, rRuns: 0, rBalls: 0, hs: -1, hsNo: false, balls: 0, bRuns: 0, wkts: 0, bw: -1, br: 0 };
    if (d >= p.d) { p.d = d; p.name = name; p.team = team; }
    return p;
  };
  files.forEach(function(f) {
    f.games.forEach(function(g) {
      if (g.nosc || !lgTotalsOk(g)) return;
      (g.inn || []).forEach(function(i) {
        var bt = f.teams[i.t] || '', ft = f.teams[i.t === g.h ? g.a : g.h] || '';
        (i.bat || []).forEach(function(b) {
          if (!b[1] || /did not bat/i.test(b[4] || '')) return;
          var p = who(b[1], b[0], bt, g.d), r = b[2] || 0, no = /not out/i.test(b[4] || '') || /^retired$/i.test(b[4] || '');
          p.inns++; p.runs += r; if (!no) p.outs++;
          if (typeof b[3] === 'number' && b[3] > 0) { p.rInns++; p.rRuns += r; p.rBalls += b[3]; }
          if (r > p.hs || (r === p.hs && no)) { p.hs = r; p.hsNo = no; }
        });
        (i.bowl || []).forEach(function(b) {
          if (!b[1]) return;
          var p = who(b[1], b[0], ft, g.d), w = b[5] || 0, r = b[4] || 0;
          p.balls += _lgBalls(b[2]); p.bRuns += r; p.wkts += w;
          if (w > p.bw || (w === p.bw && r < p.br)) { p.bw = w; p.br = r; }
        });
      });
    });
  });
  return Object.keys(P).map(function(k) { return P[k]; });
}
var _lgAvg = function(a, b) { return b ? (a / b).toFixed(1) : '–'; };
// [keep(p), sort value (bigger first), shown value, two supporting columns [label, value]]
var LG_DEFS = {
  runs: { keep: function(p) { return p.inns; }, v: function(p) { return p.runs; }, show: function(p) { return p.runs; }, cols: [['Inns', function(p) { return p.inns; }], ['Avg', function(p) { return _lgAvg(p.runs, p.outs); }]] },
  wkts: { keep: function(p) { return p.balls; }, v: function(p) { return p.wkts; }, show: function(p) { return p.wkts; }, cols: [['Overs', function(p) { return _lgOvers(p.balls); }], ['Avg', function(p) { return _lgAvg(p.bRuns, p.wkts); }]] },
  bavg: { keep: function(p) { return p.inns >= 5 && p.outs; }, v: function(p) { return p.runs / p.outs; }, show: function(p) { return _lgAvg(p.runs, p.outs); }, cols: [['Inns', function(p) { return p.inns; }], ['Runs', function(p) { return p.runs; }]] },
  bowlavg: { keep: function(p) { return p.balls >= 60 && p.wkts; }, v: function(p) { return -p.bRuns / p.wkts; }, show: function(p) { return _lgAvg(p.bRuns, p.wkts); }, cols: [['Overs', function(p) { return _lgOvers(p.balls); }], ['Wkts', function(p) { return p.wkts; }]] },
  sr: { keep: function(p) { return p.rInns >= 5; }, v: function(p) { return p.rRuns / p.rBalls; }, show: function(p) { return (p.rRuns / p.rBalls * 100).toFixed(1); }, cols: [['Runs', function(p) { return p.rRuns; }], ['Balls', function(p) { return p.rBalls; }]] },
  econ: { keep: function(p) { return p.balls >= 60; }, v: function(p) { return -p.bRuns / p.balls; }, show: function(p) { return (p.bRuns / p.balls * 6).toFixed(2); }, cols: [['Overs', function(p) { return _lgOvers(p.balls); }], ['Wkts', function(p) { return p.wkts; }]] },
  hs: { keep: function(p) { return p.inns; }, v: function(p) { return p.hs + (p.hsNo ? 0.5 : 0); }, show: function(p) { return p.hs + (p.hsNo ? '*' : ''); }, cols: [['Inns', function(p) { return p.inns; }], ['Runs', function(p) { return p.runs; }]] },
  best: { keep: function(p) { return p.bw > 0; }, v: function(p) { return p.bw * 1000 - p.br; }, show: function(p) { return p.bw + '/' + p.br; }, cols: [['Wkts', function(p) { return p.wkts; }], ['Avg', function(p) { return _lgAvg(p.bRuns, p.wkts); }]] }
};
function lgSetSpan(s) { LG.span = s; renderLg(); }
function lgSetMeas(m) { LG.meas = m; renderLg(); }
function _lgTop(ps, key, n) {
  var d = LG_DEFS[key];
  return ps.filter(d.keep).sort(function(a, b) { return (d.v(b) - d.v(a)) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0); }).slice(0, n);
}
function _lgList(ps, key, n, title, more) {
  var d = LG_DEFS[key], top = _lgTop(ps, key, n), me = top.filter(function(p) { return lgIsHessle(p.team); }).length;
  var label = (LG_MEAS.filter(function(m) { return m[0] === key; })[0] || [0, ''])[1];
  var head = '<div class="lgl-top"><h3>' + _esc(title) + '</h3>' + (more ? '<button type="button" class="lgx-all" onclick="lgSetMeas(\'' + key + '\')">See all</button>' : me ? '<small>' + me + ' Hessle in the top ' + n + '</small>' : '') + '</div>';
  var rows = top.map(function(p, k) {
    return '<div class="lgl-r' + (lgIsHessle(p.team) ? ' me' : '') + '"><span class="lgl-k">' + (k + 1) + '</span>' + _lgBadge(p.team) + '<span class="lgl-who"><b class="lgl-nm">' + _esc(p.name) + '</b><small>' + _esc(lgShort(p.team, {})) + '</small></span>' +
      d.cols.map(function(c) { return '<span class="lgl-c">' + c[1](p) + '</span>'; }).join('') + '<b class="lgl-v">' + d.show(p) + '</b></div>';
  }).join('');
  return '<section class="st-card lgl-list">' + head + '<div class="lgl-r lgl-h"><span>#</span><span></span><span>Player</span>' + d.cols.map(function(c) { return '<span class="lgl-c">' + c[0] + '</span>'; }).join('') + '<span class="lgl-v">' + _esc(label) + '</span></div>' +
    (rows || '<p class="lgl-none">Nobody has reached the minimum yet.</p>') + '</section>';
}
function _lgYears2(ss) {   // ["2026","2025","2024"] → "2024–26"
  var ys = ss.map(Number).sort(), runs = [], a = ys[0], b = ys[0];
  for (var k = 1; k <= ys.length; k++) { if (ys[k] === b + 1) { b = ys[k]; continue; } runs.push(a === b ? String(a) : a + '–' + String(b).slice(2)); a = b = ys[k]; }
  return runs.join(', ');
}
function _lgLeaders(body, req) {
  var y = LG.y, xi = LG.m, span = LG.span || 'season', key = LG.meas || 'runs';
  _lgWithFile(body, req, y, xi, function(f, idx) {
    var seasons = span === 'five' ? lgSeasonsWithFiles(idx, xi).filter(function(s) { return s <= String(y); }).slice(0, 5) : [String(y)];
    Promise.all(seasons.map(function(s) { return lgFile(s, xi); })).then(function(fs) {
      if (req !== LG.req) return;
      fs = fs.filter(Boolean);
      var ps = lgLeaderStats(fs);
      var seg = '<div class="lgl-span st-seg" role="group" aria-label="Seasons">' + [['season', 'This season'], ['five', 'Last 5 seasons']].map(function(o) {
        return '<button type="button" class="' + (span === o[0] ? 'on' : '') + '" aria-pressed="' + (span === o[0]) + '" onclick="lgSetSpan(\'' + o[0] + '\')">' + o[1] + '</button>'; }).join('') + '</div>';
      var meas = '<div class="lgl-meas lgr-clubs hs" role="group" aria-label="Measure">' + LG_MEAS.map(function(m) {
        return '<button type="button" class="' + (key === m[0] ? 'on' : '') + '" aria-pressed="' + (key === m[0]) + '" onclick="lgSetMeas(\'' + m[0] + '\')"><span>' + m[1] + '</span></button>'; }).join('') + '</div>';
      var divs = '';
      if (span === 'five') {
        var by = {}; fs.forEach(function(q) { var n = q.division_name || 'Division'; (by[n] = by[n] || []).push(String(q.season)); });
        divs = '<p class="lgl-divs">' + Object.keys(by).map(function(n) { return _esc(n) + ' ' + _lgYears2(by[n]); }).join(' · ') + '</p>';
      }
      var title = (LG_MEAS.filter(function(m) { return m[0] === key; })[0] || [0, 'Runs'])[1];
      title = { runs: 'Most runs', wkts: 'Most wickets', hs: 'Highest scores', best: 'Best bowling' }[key] || title;
      body.innerHTML = seg + meas + divs + _lgList(ps, key, 10, title) + (key === 'runs' ? _lgList(ps, 'wkts', 5, 'Most wickets', true) : '') +
        '<p class="lgl-foot">Averages need 5 innings or 10 overs. Strike rate counts only innings with balls recorded.</p>';
    });
  });
}
