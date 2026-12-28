// ════ League › Leaders: the best batters and bowlers in the division, this season or the last five ════
// Players are counted by their Play-Cricket id; the name and club shown are from their newest game. Every
// game with a scorecard counts. Some don't quite add up (usually the extras are a run or two out): leaving those games out
// cost bowlers whole hauls and put the wrong names on top, so they count and the footnote says how many there are.
var LG_MEAS = [
  ['runs', 'Runs'], ['wkts', 'Wickets'], ['bavg', 'Batting avg'], ['bowlavg', 'Bowling avg'],
  ['sr', 'Strike rate'], ['econ', 'Economy'], ['hs', 'Highest score'], ['best', 'Best bowling']
];
function _lgBalls(o) { var m = /^(\d+)(?:\.(\d))?$/.exec(String(o || '').trim()); return m ? +m[1] * 6 + (+m[2] || 0) : 0; }
function _lgOvers(b) { return Math.floor(b / 6) + (b % 6 ? '.' + (b % 6) : ''); }
function lgLeaderStats(files) {
  var P = {};
  var who = function(id, name, team, d) {
    var p = P[id] = P[id] || { id: id, name: name, team: team, d: '', inns: 0, runs: 0, outs: 0, rInns: 0, rRuns: 0, rBalls: 0, hs: -1, hsNo: false, f50: 0, h100: 0, balls: 0, mdns: 0, bRuns: 0, wkts: 0, bw: -1, br: 0, fivew: 0 };
    if (d >= p.d) { p.d = d; p.name = name; p.team = team; }
    return p;
  };
  files.forEach(function(f) {
    f.games.forEach(function(g) {
      if (g.nosc) return;
      (g.inn || []).forEach(function(i) {
        var bt = f.teams[i.t] || '', ft = f.teams[i.t === g.h ? g.a : g.h] || '';
        (i.bat || []).forEach(function(b) {
          if (!b[1] || lgNoInnings(b[4])) return;
          var p = who(b[1], b[0], bt, g.d), r = b[2] || 0, no = lgNotOut(b[4]);
          p.inns++; p.runs += r; if (!no) p.outs++;
          if (typeof b[3] === 'number' && b[3] > 0) { p.rInns++; p.rRuns += r; p.rBalls += b[3]; }
          if (r > p.hs || (r === p.hs && no)) { p.hs = r; p.hsNo = no; }
          if (r >= 100) p.h100++; else if (r >= 50) p.f50++;
        });
        (i.bowl || []).forEach(function(b) {
          if (!b[1]) return;
          var p = who(b[1], b[0], ft, g.d), w = b[5] || 0, r = b[4] || 0;
          p.balls += _lgBalls(b[2]); p.bRuns += r; p.wkts += w; p.mdns += b[3] || 0; if (w >= 5) p.fivew++;
          if (w > p.bw || (w === p.bw && r < p.br)) { p.bw = w; p.br = r; }
        });
      });
    });
  });
  return Object.keys(P).map(function(k) { return P[k]; });
}
var _lgAvg = function(a, b) { return b ? (a / b).toFixed(1) : '–'; };
// Columns. v: the number sorted on (null sorts last); low: smaller is better; min: who counts when sorting by it
var LG_COLS = {
  bat: [
    { k: 'runs', l: 'Runs', v: function(p) { return p.runs; }, s: function(p) { return p.runs; } },
    { k: 'inns', l: 'Inns', v: function(p) { return p.inns; }, s: function(p) { return p.inns; } },
    { k: 'no', l: 'NO', v: function(p) { return p.inns - p.outs; }, s: function(p) { return p.inns - p.outs; } },
    { k: 'hs', l: 'HS', v: function(p) { return p.hs + (p.hsNo ? 0.5 : 0); }, s: function(p) { return p.hs + (p.hsNo ? '*' : ''); } },
    { k: 'bavg', l: 'Avg', v: function(p) { return p.outs ? p.runs / p.outs : null; }, s: function(p) { return _lgAvg(p.runs, p.outs); }, min: function(p) { return p.inns >= 5 && p.outs; } },
    { k: 'sr', l: 'SR', v: function(p) { return p.rBalls ? p.rRuns / p.rBalls : null; }, s: function(p) { return p.rBalls ? (p.rRuns / p.rBalls * 100).toFixed(1) : '–'; }, min: function(p) { return p.rInns >= 5; } },
    { k: 'f50', l: '50s', v: function(p) { return p.f50; }, s: function(p) { return p.f50; } },
    { k: 'h100', l: '100s', v: function(p) { return p.h100; }, s: function(p) { return p.h100; } }
  ],
  bowl: [
    { k: 'wkts', l: 'Wkts', v: function(p) { return p.wkts; }, s: function(p) { return p.wkts; } },
    { k: 'overs', l: 'Overs', v: function(p) { return p.balls; }, s: function(p) { return _lgOvers(p.balls); } },
    { k: 'mdns', l: 'Mdns', v: function(p) { return p.mdns; }, s: function(p) { return p.mdns; } },
    { k: 'bruns', l: 'Runs', v: function(p) { return p.bRuns; }, s: function(p) { return p.bRuns; }, low: true },
    { k: 'best', l: 'Best', v: function(p) { return p.bw >= 0 ? p.bw * 1000 - p.br : null; }, s: function(p) { return p.bw >= 0 ? p.bw + '/' + p.br : '–'; } },
    { k: 'bowlavg', l: 'Avg', v: function(p) { return p.wkts ? p.bRuns / p.wkts : null; }, s: function(p) { return _lgAvg(p.bRuns, p.wkts); }, low: true, min: function(p) { return p.balls >= 60 && p.wkts; } },
    { k: 'econ', l: 'Econ', v: function(p) { return p.balls ? p.bRuns / p.balls : null; }, s: function(p) { return p.balls ? (p.bRuns / p.balls * 6).toFixed(2) : '–'; }, low: true, min: function(p) { return p.balls >= 60; } },
    { k: 'fivew', l: '5w', v: function(p) { return p.fivew; }, s: function(p) { return p.fivew; } }
  ]
};
var LG_CHIP = { runs: ['bat', 'runs'], wkts: ['bowl', 'wkts'], bavg: ['bat', 'bavg'], bowlavg: ['bowl', 'bowlavg'], sr: ['bat', 'sr'], econ: ['bowl', 'econ'], hs: ['bat', 'hs'], best: ['bowl', 'best'] };
function _lgCol(kind, k) { return LG_COLS[kind].filter(function(c) { return c.k === k; })[0]; }
function lgSetSpan(s) { LG.span = s; renderLg(); }
function lgSetMeas(m) { LG.meas = m; LG.sort = null; LG.lim = 0; renderLg(); }
function lgSortBy(k) {
  var kind = LG_CHIP[LG.meas || 'runs'][0], c = _lgCol(kind, k); if (!c) return;
  var cur = LG.sort || { k: LG_CHIP[LG.meas || 'runs'][1], dir: 0 };
  LG.sort = { k: k, dir: cur.k === k ? -_lgDir(kind, cur) : (c.low ? 1 : -1) };
  renderLg();
}
function _lgDir(kind, s) { if (s.dir) return s.dir; var c = _lgCol(kind, s.k); return c && c.low ? 1 : -1; }
function lgShowMore() { LG.lim = Math.max(10, LG.lim || 10) + 50; renderLg(); }
var _lgQT;
// Typing in the search box redraws only the rows below it, so the box (and a phone's keyboard) stays put
function lgSearch(q) {
  LG.q = q; clearTimeout(_lgQT);
  _lgQT = setTimeout(function() {
    var L = _LGP.last, box = document.querySelector('#lg-body .lgl-list .lgl-res');
    if (!L || !box) return renderLg();
    box.innerHTML = _lgTable(L.ps, L.kind, L.sort, Object.assign({}, L.opts, { q: LG.q, only: true }));
  }, 150);
}
// The rows for one table: sorted, minimum applied only for a column that has one
function _lgRank(ps, kind, sort) {
  var c = _lgCol(kind, sort.k), dir = _lgDir(kind, sort);
  var base = ps.filter(function(p) { return kind === 'bat' ? p.inns > 0 : p.balls > 0; }).filter(c.min || function() { return true; });
  return base.sort(function(a, b) {
    var x = c.v(a), y = c.v(b);
    if (x == null || y == null) return (x == null) - (y == null);
    return (x - y) * dir || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  });
}
function _lgTable(ps, kind, sort, opts) {
  var cols = LG_COLS[kind], first = _lgCol(kind, sort.k), dir = _lgDir(kind, sort);
  cols = [first].concat(cols.filter(function(c) { return c !== first; }));
  var all = _lgRank(ps, kind, sort).map(function(p, i) { return { p: p, n: i + 1 }; });
  var q = (opts.q || '').trim().toLowerCase();
  var lim = Math.max(opts.n, opts.lim || 0), shown = q ? all.filter(function(o) { return (o.p.name + ' ' + lgShort(o.p.team, {})).toLowerCase().indexOf(q) !== -1; }) : all.slice(0, lim);
  var me = all.slice(0, opts.n).filter(function(o) { return lgIsHessle(o.p.team); }).length;
  var head = '<div class="lgl-top"><h3>' + _esc(opts.title) + '</h3>' + (opts.more ? '<button type="button" class="lgx-all" onclick="' + opts.more + '">See all</button>' : (!q && me ? '<small>' + me + ' Hessle in the top ' + opts.n + '</small>' : '')) + '</div>';
  var th = '<thead><tr class="lgl-h"><th class="lgl-k" scope="col">#</th><th class="lgl-p" scope="col">Player</th>' + cols.map(function(c) {
    var on = c === first, arrow = on ? (dir > 0 ? ' ▲' : ' ▼') : '';
    return '<th scope="col" class="' + (on ? 'on' : '') + '"' + (on ? ' aria-sort="' + (dir > 0 ? 'ascending' : 'descending') + '"' : '') + '>' + (opts.sortable ? '<button type="button" onclick="lgSortBy(\'' + c.k + '\')">' + c.l + arrow + '</button>' : c.l) + '</th>';
  }).join('') + '</tr></thead>';
  var rows = shown.map(function(o) {
    var p = o.p;
    return '<tr class="lgl-r' + (lgIsHessle(p.team) ? ' me' : '') + '"><td class="lgl-k">' + o.n + '</td><td class="lgl-p"><button type="button" class="lgl-who" onclick="lgOpenPlayer(\'' + String(p.id).replace(/[^0-9a-z]/gi, '') + '\',this)">' + _lgBadge(p.team) + '<span><b class="lgl-nm">' + _esc(p.name) + (lgIsHessle(p.team) ? meTag(p.name) : '') + '</b><small>' + _esc(lgShort(p.team, {})) + '</small></span></button></td>' +
      cols.map(function(c, k) { return '<td class="' + (k === 0 ? 'lgl-v' : 'lgl-c') + '">' + _esc(String(c.s(p))) + '</td>'; }).join('') + '</tr>';
  }).join('');
  var empty = !all.length ? '<p class="lgl-none">' + (first.min ? 'Nobody has reached the minimum yet.' : 'No one yet.') + '</p>' : (q && !shown.length ? '<p class="lgl-none">No player or club matches “' + _esc(opts.q) + '”.</p>' : '');
  var left = all.length - lim, more = !q && opts.showAll && left > 0 ? '<button type="button" class="lgl-more" onclick="lgShowMore()">Show ' + Math.min(50, left) + ' more (' + left + ' left)</button>' : '';
  var res = (all.length && shown.length ? '<div class="lgl-scroll"><table class="lgl-t">' + th + '<tbody>' + rows + '</tbody></table></div>' : '') + empty + more;
  if (opts.only) return res;
  return '<section class="st-card lgl-list">' + head + (opts.search ? '<input type="search" class="lgl-q" placeholder="Find a player or club" aria-label="Find a player or club" value="' + _esc(opts.q || '') + '" oninput="lgSearch(this.value)">' : '') +
    '<div class="lgl-res" aria-live="polite">' + res + '</div></section>';
}
function _lgYears2(ss) {   // ["2026","2025","2024"] → "2024–26"
  var ys = ss.map(Number).sort(), runs = [], a = ys[0], b = ys[0];
  for (var k = 1; k <= ys.length; k++) { if (ys[k] === b + 1) { b = ys[k]; continue; } runs.push(a === b ? String(a) : a + '–' + String(b).slice(2)); a = b = ys[k]; }
  return runs.join(', ');
}
function _lgLeaders(body, req) {
  var y = LG.y, xi = LG.m, span = LG.span || 'season', key = LG.meas || 'runs', chip = LG_CHIP[key], kind = chip[0];
  var sort = LG.sort && _lgCol(kind, LG.sort.k) ? LG.sort : { k: chip[1], dir: 0 };
  _lgWithFile(body, req, y, xi, function(f, idx) {
    var seasons = span === 'five' ? lgSeasonsWithFiles(idx, xi).filter(function(s) { return s <= String(y); }).slice(0, 5) : [String(y)];
    Promise.all(seasons.map(function(s) { return lgFile(s, xi); })).then(function(fs) {
      if (req !== LG.req) return;
      fs = fs.filter(Boolean);
      _LGP.files = fs;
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
      var title = { runs: 'Most runs', wkts: 'Most wickets', bavg: 'Batting averages', bowlavg: 'Bowling averages', sr: 'Strike rates', econ: 'Economy rates', hs: 'Highest scores', best: 'Best bowling' }[key];
      var mainOpts = { n: 10, title: title, lim: LG.lim, q: LG.q, search: true, sortable: true, showAll: true };
      _LGP.last = { ps: ps, kind: kind, sort: sort, opts: mainOpts };
      var off = fs.reduce(function(n, f) { return n + f.games.filter(function(g) { return !g.nosc && !lgTotalsOk(g); }).length; }, 0);
      var foc = document.activeElement, fk = foc && foc.closest && foc.closest('#lg-body th') ? foc.getAttribute('onclick') : '';
      body.innerHTML = seg + meas + divs + _lgTable(ps, kind, sort, mainOpts) +
        (key === 'runs' ? _lgTable(ps, 'bowl', { k: 'wkts', dir: 0 }, { n: 5, title: 'Most wickets', more: "lgSetMeas('wkts')" }) : '') +
        '<p class="lgl-foot">Averages need 5 innings or 10 overs. Strike rate counts only innings with balls recorded. Every game with a scorecard counts, abandoned ones too.' +
          (off ? ' In ' + off + ' of them the batting and extras don’t quite add up to the total.' : '') + '</p>';
      if (fk) { var nb = body.querySelector('th button[onclick="' + fk + '"]'); if (nb) nb.focus(); }   // a heading tapped from the keyboard keeps focus
    });
  });
}
var _LGP = { files: [] };
