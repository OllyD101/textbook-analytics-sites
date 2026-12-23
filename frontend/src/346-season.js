// ════ Season: one XI's season — Player of the Season, the supporting cast, the season in stretches, leaderboards ════
var SS = { y: '', xi: '1st' };
function _ssYears() { var o = {}; CRICKET_DATA.matches.forEach(function(m) { o[String(m.Date).slice(0, 4)] = 1; }); return Object.keys(o).sort().reverse(); }
function _ssMatches(y, xi) { return CRICKET_DATA.matches.filter(function(m) { return m.Team === xi && String(m.Date).slice(0, 4) === y; }).sort(function(a, b) { return a.Date < b.Date ? -1 : 1; }); }
function _ssMoM() { var o = {}; (CRICKET_DATA.motm || []).forEach(function(r) { if (r.MOTM && !NOT_PLAYERS.has(r.MOTM)) o[r.Date + '|' + r.Team] = r.MOTM; }); return o; }
function _ssR(m) { return m.Result === 'W' ? 'W' : m.Result === 'L' ? 'L' : 'T'; }
function _ssList(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
function _ssMon(d) { return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+String(d).slice(5, 7) - 1]; }
function ssSetY(y) { SS.y = y; renderSs(); }
function ssSetX(x) { SS.xi = x; renderSs(); }
function _ssTile(m, small) {
  var r = _ssR(m);
  return '<button type="button" class="ss-t ' + r + (small ? ' sm' : '') + '" title="' + _esc(_shortDate(m.Date) + ' v ' + _stShort(m.Opponent) + ' · ' + (_mcMargin(m) || 'tied')) + '" onclick="openMatchCentre(\'' + m.Date + '\',\'' + m.Team + '\',\'' + _stQ(m.Opponent) + '\')">' + (small ? _stCrest(m.Opponent) : r) + '</button>';
}
// Split the season into stretches: runs of 3+ of the same result stand alone; a single result just before a streak joins it;
// other short runs form mixed spells, cut at month ends so none runs past 8 games.
function _ssChapters(ms) {
  var runs = [];
  ms.forEach(function(m) { var r = _ssR(m); if (runs.length && runs[runs.length - 1].r === r) runs[runs.length - 1].ms.push(m); else runs.push({ r: r, ms: [m] }); });
  var ch = [], open = null, pre = null;
  runs.forEach(function(s, i) {
    if (s.ms.length >= 3) { if (open) { ch.push(open); open = null; } ch.push({ long: !pre, ms: (pre || []).concat(s.ms) }); pre = null; return; }
    var nx = runs[i + 1];
    if (s.ms.length === 1 && !open && nx && nx.ms.length >= 3) { pre = s.ms.slice(); return; }
    open = open || { long: false, ms: [] }; open.ms = open.ms.concat(s.ms);
  });
  if (open) ch.push(open);
  var out = [];   // merge neighbouring mixed spells up to 8 games
  ch.forEach(function(c) { var l = out[out.length - 1]; if (l && !l.long && !c.long && l.ms.length + c.ms.length <= 8) l.ms = l.ms.concat(c.ms); else out.push(c); });
  ch = [];
  out.forEach(function(c) {   // cut long mixed spells at month ends
    if (c.long || c.ms.length <= 8) { ch.push(c); return; }
    var parts = [], cur = [];
    c.ms.forEach(function(m, i) { cur.push(m); var nx = c.ms[i + 1]; if (!nx || (String(nx.Date).slice(5, 7) !== String(m.Date).slice(5, 7) && cur.length >= 4) || cur.length >= 8) { parts.push(cur); cur = []; } });
    if (parts.length > 1 && parts[parts.length - 1].length < 3) { var t = parts.pop(); parts[parts.length - 1] = parts[parts.length - 1].concat(t); }
    parts.forEach(function(p) { ch.push({ long: false, ms: p }); });
  });
  while (ch.length > 5) {
    var best = 0, size = 1e9;
    for (var i = 0; i < ch.length - 1; i++) { var t2 = ch[i].ms.length + ch[i + 1].ms.length + (ch[i].long || ch[i + 1].long ? 100 : 0); if (t2 < size) { size = t2; best = i; } }
    ch.splice(best, 2, { long: false, ms: ch[best].ms.concat(ch[best + 1].ms) });
  }
  return ch.map(function(c, i) {
    var w = c.ms.filter(function(m) { return _ssR(m) === 'W'; }).length, l = c.ms.filter(function(m) { return _ssR(m) === 'L'; }).length, n = c.ms.length;
    var first = i === 0, lastc = i === ch.length - 1, wd = function(k) { return _stWord(k).toLowerCase(); }, t;
    if (w === n && n >= 3) t = first ? 'Won the first ' + wd(n) : lastc ? 'Won the last ' + wd(n) : _stWord(n) + ' wins in a row';
    else if (l === n && n >= 3) t = first ? 'Lost the first ' + wd(n) : lastc ? 'Lost the last ' + wd(n) : _stWord(n) + ' defeats in a row';
    else if (first && w === 0) t = 'A slow start';
    else if (first && l === 0) t = 'A winning start';
    else t = w === 0 ? 'No wins in ' + wd(n) : (w === 1 ? 'One win' : _stWord(w) + ' wins') + ' from ' + wd(n);
    return { title: t, ms: c.ms, w: w, l: l };
  });
}
function _ssPlayerLine(n, y, xi) {   // the Player of the Season's numbers for this XI and season
  var bat = stLB('batting', 'runs', y, xi).find(function(r) { return r.name === n; }), wk = stLB('bowling', 'wickets', y, xi).find(function(r) { return r.name === n; });
  var runs = bat ? bat.v : 0, w = wk ? wk.v : 0;
  return { bowler: w * 20 >= runs && w > 0, runs: runs, w: w, inns: bat ? bat.c : 0, games: wk ? wk.c : 0 };
}
function renderSs() {
  var el = document.getElementById('ss'); if (!el) return;
  var ys = _ssYears(); if (!SS.y || ys.indexOf(SS.y) === -1) SS.y = ys[0];
  var y = SS.y, xis = ['1st', '2nd'].concat(Object.keys(LEAGUE_TABLES || {})).filter(function(x, i, a) { return a.indexOf(x) === i; });
  xis = XI_ORDER.filter(function(x) { return _ssMatches(y, x).length; }).concat(xis.filter(function(x) { return XI_ORDER.indexOf(x) === -1 && _ssMatches(y, x).length; }));
  if (xis.indexOf(SS.xi) === -1) SS.xi = xis[0];
  var xi = SS.xi, ms = _ssMatches(y, xi), mom = _ssMoM();
  var ctl = '<div class="ss-ctl"><div class="lg-tabs">' + xis.map(function(x) { return '<button type="button" class="' + (x === xi ? 'on' : '') + '" onclick="ssSetX(\'' + x + '\')">' + x + ' XI</button>'; }).join('') + '</div>' +
    '<div class="lg-years"><div class="st-seg">' + ys.slice(0, 3).map(function(v) { return '<button type="button" class="' + (v === y ? 'on' : '') + '" onclick="ssSetY(\'' + v + '\')">' + v + '</button>'; }).join('') + '</div>' +
    (ys.length > 3 ? '<select class="st-sel" aria-label="Earlier seasons" onchange="ssSetY(this.value)"><option value="">Earlier</option>' + ys.slice(3).map(function(v) { return '<option' + (v === y ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select>' : '') + '</div></div>';
  if (!ms.length) { el.innerHTML = ctl + '<div class="st-none big">No ' + xi + ' XI games in ' + y + '.</div>'; return; }
  var W = ms.filter(function(m) { return _ssR(m) === 'W'; }).length, L = ms.filter(function(m) { return _ssR(m) === 'L'; }).length, T = ms.length - W - L;
  var lrows = (typeof _lgRows === 'function') ? _lgRows(xi, y) : [], lme = lrows.find(function(r) { return r.isHessle; });
  var recTxt = W + ' won, ' + L + ' lost' + (T ? ', ' + T + ' tied' : '') + (lme ? ' · ' + _lgOrd(lme.pos) + ' of ' + lrows.length : '');
  var strip = '<div class="ss-strip">' + ms.map(function(m) { return _ssTile(m); }).join('') + '</div>';
  // Hero: Player of the Season for this XI, or the team when there is none
  var pos = (_stPOS()[y] || {})[xi], hero;
  if (pos) {
    var pl = _ssPlayerLine(pos, y, xi), k, head;
    if (pl.bowler) {
      var sp = _stRows('bowling', y, xi).filter(function(r) { return r.Bowler === pos; });
      var best = sp.slice().sort(function(a, b) { return (b.Wickets || 0) - (a.Wickets || 0) || (a.Runs || 0) - (b.Runs || 0); })[0];
      var avg = stLB('bowling', 'avg', y, xi, 1).find(function(r) { return r.name === pos; });
      var topClub = stLB('bowling', 'wickets', y, '')[0], topXI = stLB('bowling', 'wickets', y, xi)[0];
      head = _esc(pos) + ' took ' + pl.w + ' wickets as the ' + xi + ' XI won ' + W + ' of ' + ms.length;
      k = _stKpi('Wickets', pl.w, topClub && topClub.name === pos ? 'most at the club' : topXI && topXI.name === pos ? 'most in the ' + xi + ' XI' : 'in ' + pl.games + ' games') +
        _stKpi('Best', best ? best.Wickets + '/' + best.Runs : '–', best ? 'v ' + _esc(_stShort(best.Opponent)) : '') + _stKpi('Five-fors', sp.filter(function(r) { return (r.Wickets || 0) >= 5; }).length, '') + _stKpi('Average', avg ? avg.d : '–', '');
    } else {
      var inn = _stRows('batting', y, xi).filter(function(r) { return r.Batter === pos; });
      var hs = inn.slice().sort(function(a, b) { return (b.Runs || 0) - (a.Runs || 0); })[0];
      var bav = stLB('batting', 'avg', y, xi, 1).find(function(r) { return r.name === pos; });
      var topC = stLB('batting', 'runs', y, '')[0], topX = stLB('batting', 'runs', y, xi)[0];
      head = _esc(pos) + ' scored ' + _stNum(pl.runs) + ' runs as the ' + xi + ' XI won ' + W + ' of ' + ms.length;
      k = _stKpi('Runs', _stNum(pl.runs), topC && topC.name === pos ? 'most at the club' : topX && topX.name === pos ? 'most in the ' + xi + ' XI' : 'in ' + pl.inns + ' innings') +
        _stKpi('High score', hs ? hs.Runs + (_ST_NO.test(hs.Dismissal || '') ? '*' : '') : '–', hs ? 'v ' + _esc(_stShort(hs.Opponent)) : '') + _stKpi('50+ scores', inn.filter(function(r) { return (r.Runs || 0) >= 50; }).length, '') + _stKpi('Average', bav ? bav.d : '–', '');
    }
    var ph = photoFor(pos);
    hero = '<section class="ss-hero"><button type="button" class="ss-hero-p" onclick="' + _stProf(pos) + '" aria-label="' + _esc(pos) + '’s profile">' + (ph ? '<img src="' + ph + '" alt="">' : _stFace(pos, 'xl')) + '</button>' +
      '<div class="ss-hero-b"><div class="st-eye">' + xi.toUpperCase() + ' XI PLAYER OF THE SEASON · ' + y + '</div><h2>' + head + '</h2><div class="st-kpis ss-k4">' + k + '</div>' +
      '<div class="ss-sh"><span>The team’s season · ' + recTxt + '</span><span>' + _ssMon(ms[0].Date) + ' → ' + _ssMon(ms[ms.length - 1].Date) + '</span></div>' + strip + '</div></section>';
  } else {
    var hiM = ms.slice().sort(function(a, b) { return (b['Runs Scored'] || 0) - (a['Runs Scored'] || 0); })[0];
    hero = '<section class="ss-hero np"><div class="ss-hero-b"><div class="st-eye">' + xi.toUpperCase() + ' XI · ' + y + ' SEASON</div><h2>The ' + xi + ' XI won ' + W + ' of ' + ms.length + '</h2><div class="st-kpis ss-k4">' +
      _stKpi('Won', W, '') + _stKpi('Lost', L, '') + _stKpi('League', lme ? _lgOrd(lme.pos) : '–', lme ? 'of ' + lrows.length : '') + _stKpi('Top total', hiM ? hiM['Runs Scored'] + (hiM['Wickets Lost'] === 10 ? '' : '/' + hiM['Wickets Lost']) : '–', hiM ? 'v ' + _esc(_stShort(hiM.Opponent)) : '') + '</div>' +
      '<div class="ss-sh"><span>' + recTxt + '</span><span>' + _ssMon(ms[0].Date) + ' → ' + _ssMon(ms[ms.length - 1].Date) + '</span></div>' + strip + '</div></section>';
  }
  // Supporting cast: top scorer, best average, most catches, best figures — skipping anyone already shown
  var used = {}; if (pos) used[pos] = 1;
  var pick = function(list) { var r = list.find(function(x) { return !used[x.name]; }); if (r) used[r.name] = 1; return r; };
  var cast = [], r;
  if ((r = pick(stLB('batting', 'runs', y, xi)))) { var hsr = _stRows('batting', y, xi).filter(function(q) { return q.Batter === r.name; }).sort(function(a, b) { return (b.Runs || 0) - (a.Runs || 0); })[0]; cast.push([r.name, r.d, 'runs', r.c + ' innings · top score ' + (hsr ? hsr.Runs + (_ST_NO.test(hsr.Dismissal || '') ? '*' : '') : '–')]); }
  if ((r = pick(stLB('batting', 'avg', y, xi, 5)))) { var rr = stLB('batting', 'runs', y, xi).find(function(q) { return q.name === r.name; }); cast.push([r.name, r.d, 'batting average', (rr ? _stNum(rr.v) : 0) + ' runs in ' + r.c + ' innings']); }
  if ((r = pick(stLB('fielding', 'catches', y, xi)))) cast.push([r.name, r.d, 'catches', 'in ' + r.c + ' games']);
  if ((r = pick(stLB('bowling', 'bestfigs', y, xi)))) { var ww = stLB('bowling', 'wickets', y, xi).find(function(q) { return q.name === r.name; }); cast.push([r.name, r.d, 'best figures', (ww ? ww.v : 0) + ' wickets in ' + r.c + ' games']); }
  var castH = cast.length ? '<div class="st-sec"><h2>The supporting cast</h2>' + _stLink('Every player’s season', 'stSQ(\'batting\',\'runs\',\'' + y + '\',\'' + xi + '\')') + '</div><div class="ss-cast">' + cast.map(function(c) {
    var p = photoFor(c[0]);
    return '<button type="button" class="ss-c" onclick="' + _stProf(c[0]) + '"><span class="ss-c-top"><span><b class="st-big">' + c[1] + '</b><small>' + c[2] + '</small></span>' + (p ? '<img src="' + p + '" alt="">' : _stFace(c[0], 'lg')) + '</span><span class="ss-c-b"><b>' + _esc(c[0]) + '</b><small>' + c[3] + '</small></span></button>';
  }).join('') + '</div>' : '';
  // The season in stretches
  var chs = _ssChapters(ms);
  var bar = '<div class="ss-bar">' + chs.map(function(c, i) { return '<div style="flex:' + c.ms.length + '"><span>' + c.ms.map(function(m) { return '<i class="' + _ssR(m) + '"></i>'; }).join('') + '</span><small>' + (i + 1) + '. ' + c.title + '</small></div>'; }).join('') + '</div>';
  var cards = chs.map(function(c, i) {
    var beat = [], lost = [], mm = {};
    c.ms.forEach(function(m) { var o = _stShort(m.Opponent); if (_ssR(m) === 'W' && beat.indexOf(o) === -1) beat.push(o); if (_ssR(m) === 'L' && lost.indexOf(o) === -1) lost.push(o); var p = mom[m.Date + '|' + m.Team]; if (p) mm[p] = (mm[p] || 0) + 1; });
    var star = Object.keys(mm).sort(function(a, b) { return mm[b] - mm[a]; })[0];
    var txt = (beat.length ? 'Beat ' + _esc(_ssList(beat)) + '. ' : '') + (lost.length ? 'Lost to ' + _esc(_ssList(lost)) + '.' : '');
    var when = _ssMon(c.ms[0].Date) === _ssMon(c.ms[c.ms.length - 1].Date) ? _ssMon(c.ms[0].Date) : _ssMon(c.ms[0].Date) + ' – ' + _ssMon(c.ms[c.ms.length - 1].Date);
    return '<section class="ss-ch"><div><small>CHAPTER ' + (i + 1) + ' · ' + when.toUpperCase() + '</small><h3>' + c.title + '</h3><span class="ss-ch-r ' + (c.w > c.l ? 'up' : c.l > c.w ? 'down' : '') + '">' + c.w + ' won · ' + c.l + ' lost' + (c.ms.length - c.w - c.l ? ' · ' + (c.ms.length - c.w - c.l) + ' tied' : '') + '</span></div>' +
      '<div class="ss-ch-t">' + c.ms.map(function(m) { return _ssTile(m, 1); }).join('') + '</div><p>' + txt + '</p>' +
      (star ? '<button type="button" class="ss-ch-s" onclick="' + _stProf(star) + '">' + _stFace(star) + '<span><b>' + _esc(star) + '</b><small>Man of the Match ' + (mm[star] === 2 ? 'twice' : mm[star] > 2 ? mm[star] + ' times' : 'once') + ' in this spell</small></span></button>' : '') + '</section>';
  }).join('');
  var lbs = '<div class="st-grid3">' + _stCard('Most runs', stLB('batting', 'runs', y, xi), 'inns', 'stSQ(\'batting\',\'runs\',\'' + y + '\',\'' + xi + '\')') + _stCard('Most wickets', stLB('bowling', 'wickets', y, xi), 'games', 'stSQ(\'bowling\',\'wickets\',\'' + y + '\',\'' + xi + '\')') +
    _stCard('Best batting average', stLB('batting', 'avg', y, xi, 5), 'inns', 'stSQ(\'batting\',\'avg\',\'' + y + '\',\'' + xi + '\',\'5\')') + '</div>';
  el.innerHTML = ctl + gapNote([y], [xi]) + hero + castH + '<div class="st-sec"><h2>The season in ' + _stWord(chs.length).toLowerCase() + ' stretch' + (chs.length > 1 ? 'es' : '') + '</h2><small class="ss-note">Tap a result to open the match</small></div>' + bar +
    '<div class="ss-chs" style="grid-template-columns:repeat(' + Math.min(chs.length, 5) + ',minmax(0,1fr))">' + cards + '</div><div class="st-sec"><h2>Leaderboards</h2></div>' + lbs;
}


