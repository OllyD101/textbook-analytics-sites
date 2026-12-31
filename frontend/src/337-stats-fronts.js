// ════ Batting, Bowling and Fielding front pages, the Records book and the Awards tabs ════
// Each stats page opens with its own season / XI switch, a hero for the leader and leaderboards that open in Stat Query.
var _ST_NO = /^(not out|retired not out)$/i;
function _stSeason() { return _hbSeason(); }
// The front's season / XI switches are the site's Year / Team filters, so the whole page (front and full tables) follows one setting.
function _stYr() { var y = [...selYears]; return y.length === 1 ? y[0] : y.length ? '*' : ''; }
function _stT() { var t = [...selTeams]; return t.length === 1 ? t[0] : t.length ? '*' : ''; }
function _stYL(yr) { return yr === '*' ? yearFilterLabel() : yr; }
function _stOrd(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
function _stWord(n) { return ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'][n] || String(n); }
function _stNum(n) { return Number(n).toLocaleString('en-GB'); }
function _stIco(d, s) { return '<svg aria-hidden="true" viewBox="0 0 24 24" width="' + (s || 14) + '" height="' + (s || 14) + '">' + d + '</svg>'; }
var _ST_ARROW = '<path d="M5 12h14M13 6l6 6-6 6"/>';
function _stFace(n, cls) { return _hbFace(n, 'st-face ' + (cls || '')); }
function _stCut(n) { var p = photoFor(n); return p ? '<img class="st-cut" src="' + p + '" alt="">' : ''; }
function _stCrest(o) { return '<span class="st-cr">' + (crestHTML(o) || '') + '</span>'; }
function _stShort(o) { return String(o || '').replace(/ CC$/, ''); }
function _stQ(s) { return _esc(String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")); }   // inside onclick="f('...')": JS-escaped, then safe in "..." 
function _stMC(r) { return 'openMatchCentre(\'' + r.Date + '\',\'' + r.Team + '\',\'' + _stQ(r.Opponent) + '\')'; }
function _stProf(n) { return 'sdOpenProfile(\'' + _stQ(n) + '\')'; }

function _stRows(cat, yr, team) {
  var nf = { batting: 'Batter', bowling: 'Bowler', fielding: 'Fielder' }[cat];
  var src = cat === 'batting' ? CRICKET_DATA.batting : cat === 'bowling' ? CRICKET_DATA.bowling : getSqFieldingRows();
  return src.filter(function(r) {
    return r[nf] && !NOT_PLAYERS.has(r[nf]) && (cat !== 'batting' || r.Dismissal !== 'DNB') &&
      (!yr || (yr === '*' ? yearInFilter(String(r.Date).slice(0, 4)) : String(r.Date).slice(0, 4) === yr)) && (!team || (team === '*' ? teamInFilter(r.Team) : r.Team === team));
  });
}
function _stGames(yr, team) {
  var g = gamesByPlayer(function(d, t) {
    return (!yr || (yr === '*' ? yearInFilter(d.slice(0, 4)) : d.slice(0, 4) === yr)) && (!team || (team === '*' ? teamInFilter(t) : t === team));
  });
  var o = {}; Object.keys(g).forEach(function(n) { o[n] = Object.keys(g[n]).length; }); return o;
}
// One leaderboard: [{name, v (sort value), d (shown), c (innings / games)}]
function stLB(cat, key, yr, team, min) {
  var nf = { batting: 'Batter', bowling: 'Bowler', fielding: 'Fielder' }[cat], a = {};
  _stRows(cat, yr, team).forEach(function(r) {
    var n = r[nf], x = a[n] = a[n] || { c: 0, v: 0, runs: 0, balls: 0, outs: 0, w: 0, bw: -1, br: 0, no: false };
    x.c++;
    if (cat === 'batting') {
      var ru = r.Runs || 0;
      x.runs += ru; if (!_ST_NO.test(r.Dismissal || '')) x.outs++;
      if (realBalls(r)) { x.sr = (x.sr || 0) + ru; x.balls += r.Balls; x.bi = (x.bi || 0) + 1; }
      if (key === 'sixes') x.v += r['6s'] || 0;
      if (key === 'fifties' && ru >= 50 && ru < 100 || key === 'fiftyplus' && ru >= 50) x.v++;   // a fifty is 50 to 99 wherever it says "Fifties"
      if (key === 'hundreds' && ru >= 100) x.v++;
      if (key === 'highscore' && (ru > x.v || (ru === x.v && _ST_NO.test(r.Dismissal || '')))) { x.v = ru; x.no = _ST_NO.test(r.Dismissal || ''); }
    } else if (cat === 'bowling') {
      var w = r.Wickets || 0, rr = r.Runs || 0;
      x.w += w; x.runs += rr; x.balls += oversToBalls(r.Overs);
      if (key === 'maidens') x.v += r.Maidens || 0;
      if (key === 'fivewkts' && w >= 5) x.v++;
      if (w > x.bw || (w === x.bw && rr < x.br)) { x.bw = w; x.br = rr; }
    } else {
      var dm = r.Dismissal || '';
      if (key === 'dismissals' || (key === 'catches' && dm === 'Caught') || (key === 'runouts' && dm === 'Run Out') || (key === 'stumpings' && /^stump/i.test(dm))) x.v++;
    }
  });
  var games = cat === 'fielding' ? _stGames(yr, team) : null, out = [];
  Object.keys(a).forEach(function(n) {
    var x = a[n], v = null, d;
    if (cat === 'batting') {
      if (key === 'runs') v = x.runs;
      else if (key === 'avg') v = x.c >= min && x.outs ? x.runs / x.outs : null;
      else if (key === 'sr') v = x.bi >= (min || 1) && x.balls ? x.sr / x.balls * 100 : null;
      else v = x.v;
      d = key === 'avg' || key === 'sr' ? (v == null ? '' : v.toFixed(1)) : key === 'highscore' ? v + (x.no ? '*' : '') : _stNum(v);
    } else if (cat === 'bowling') {
      if (key === 'wickets') v = x.w;
      else if (key === 'avg') v = x.c >= min && x.w ? x.runs / x.w : null;
      else if (key === 'econ') v = x.c >= min && x.balls ? x.runs / (x.balls / 6) : null;
      else if (key === 'bestfigs') v = x.bw * 1000 - x.br;
      else v = x.v;
      d = key === 'avg' ? (v == null ? '' : v.toFixed(1)) : key === 'econ' ? (v == null ? '' : v.toFixed(2)) : key === 'bestfigs' ? x.bw + '/' + x.br : _stNum(v);
    } else v = x.v, d = _stNum(v);
    if (v == null || (v <= 0 && key !== 'bestfigs')) return;
    out.push({ name: n, v: v, d: d, c: games ? (games[n] || x.c) : key === 'sr' ? x.bi : x.c });   // strike rate: the innings it really rests on
  });
  var low = (cat === 'bowling' && (key === 'avg' || key === 'econ'));
  out.sort(function(p, q) { return low ? p.v - q.v : q.v - p.v; });
  return out;
}
function stSQ(cat, m, yr, team, min) {
  var ys = yr === '*' ? [...selYears].sort() : [yr, yr]; if (team === '*') team = '';   // several seasons: first to last
  showPage('statquery', document.querySelector('.nav-btn[onclick*="\'statquery\'"]'));
  try { askInit(); } catch (e) {}
  SQX.stack = []; sqReset();
  _sqxApply({ 'sq-category': cat, 'sq-view': 'leaderboard', 'sq-measure': m, 'sq-groupby': 'player', 'sq-team': team || '', 'sq-yearfrom': ys[0] || '', 'sq-yearto': ys[ys.length - 1] || '', 'sq-min': min || '' });
  _sqxRun(); window.scrollTo(0, 0);
}
function _stLink(t, js) { return '<button type="button" class="st-link" onclick="' + js + '">' + t + _stIco(_ST_ARROW, 13) + '</button>'; }
function _stCard(title, rows, unit, sq, n, lt) {
  var row = function(r, i) {
    return '<button type="button" class="st-row' + (i ? '' : ' top') + meCls(r.name) + '" onclick="' + _stProf(r.name) + '"><span class="st-rk">' + (i + 1) + '</span>' + _stFace(r.name, i ? '' : 'gold') +
      '<span class="st-nm"><b>' + _esc(r.label || r.name) + meTag(r.name) + '</b>' + (r.sub || unit ? '<small>' + (r.sub || r.c + ' ' + unit) + '</small>' : '') + '</span><b class="st-v">' + r.d + '</b></button>';
  };
  n = n || 5;
  var mine = rows.findIndex(function(r) { return isMe(r.name); });   // further down: your own row goes underneath
  var body = (rows.slice(0, n).map(row).join('') || '<div class="st-none">Nobody yet</div>') + (mine >= n ? '<div class="me-gap"></div>' + row(rows[mine], mine) : '');
  return '<section class="st-card"><h3>' + title + '</h3>' + body + (sq ? '<div class="st-cardf">' + _stLink(lt || 'Full list in Stat Query', sq) + '</div>' : '') + '</section>';
}
function _stSQjs(cat, m, min) { return 'stSQ(\'' + cat + '\',\'' + m + '\',\'' + _stYr() + '\',\'' + _stT() + '\',\'' + (min || '') + '\')'; }
function _stSeg(opts, cur, fn) {
  return '<div class="st-seg">' + opts.map(function(o) { return '<button type="button" class="' + (o[0] === cur ? 'on' : '') + '" onclick="' + fn + '(\'' + o[0] + '\')">' + o[1] + '</button>'; }).join('') + '</div>';
}
function _stCtrls() { return yxSitePicker(); }
function _stRepaint() { var p = document.querySelector('.page.active'); var id = p && p.id.replace('page-', ''); if (id === 'batting') renderStBat(); if (id === 'bowling') renderStBowl(); if (id === 'fielding') renderStField(); }
function _stScope() { return (teamFilterLabel() || 'All XIs') + ' · ' + (yearFilterLabel() || 'all time'); }
function _stHero(eye, title, sub, right, cls) {
  return '<section class="st-hero ' + (cls || '') + '"><div class="st-hero-l"><div class="st-eye">' + eye + '</div><h2>' + title + '</h2><p>' + sub + '</p></div>' + right + '</section>';
}
function _stEmpty(el, what) { el.innerHTML = _stCtrls() + '<div class="st-none big">No ' + what + ' for ' + _esc(_stScope()) + '.</div>'; }
function _stKpi(l, v, s) { return '<div class="st-kpi"><small>' + l + '</small><b>' + v + '</b>' + (s ? '<span>' + s + '</span>' : '') + '</div>'; }
function _stInn(r, kind) {   // one innings or spell as a card
  var big = kind === 'bat' ? (r.Runs + (_ST_NO.test(r.Dismissal || '') ? '*' : '')) : (r.Wickets + '/' + r.Runs);
  var sub = kind === 'bat' ? (typeof r.Balls === 'number' && r.Balls > 0 && !r.BallsEstimated ? r.Balls + ' balls' : '') : (r.Overs != null ? r.Overs + ' overs' : '');
  var who = kind === 'bat' ? r.Batter : r.Bowler;
  return '<button type="button" class="st-inn" onclick="' + _stMC(r) + '"><span class="st-inn-t"><span class="st-xi x' + r.Team + '">' + r.Team + ' XI</span>' + _stCrest(r.Opponent) + '</span>' +
    '<span class="st-inn-m">' + _stFace(who) + '<span><b class="st-big">' + big + '</b><small>' + sub + '</small></span></span>' +
    '<span class="st-inn-b"><b>' + _esc(who) + '</b><small>v ' + _esc(_stShort(r.Opponent)) + ' · ' + _shortDate(r.Date) + '</small></span></button>';
}
function _stPodium(top) {
  var ord = [[top[1], 2], [top[0], 1], [top[2], 3]];
  return '<div class="st-pod">' + ord.map(function(o) {
    var r = o[0]; if (!r) return '<div></div>';
    return '<button type="button" class="st-pod-c p' + o[1] + '" onclick="' + _stProf(r.name) + '">' + _stFace(r.name, 'pod') + '<b class="st-pod-n">' + _esc(r.name) + meTag(r.name) + '</b><span class="st-pod-b"><b class="st-big">' + r.d + '</b><small>' + r.c + ' inns</small><i>' + o[1] + '</i></span></button>';
  }).join('') + '</div>';
}

// ── Batting
function renderStBat() {
  var el = document.getElementById('st-bat'); if (!el) return;
  var yr = _stYr(), t = _stT(), mn = yr && yr !== '*' ? 6 : 20;
  var runs = stLB('batting', 'runs', yr, t);
  if (!runs.length) return _stEmpty(el, 'batting');
  var a = runs[0], b = runs[1], c = runs[2], title, sub;
  if (c && a.v - c.v <= 20) title = _stWord(a.v - c.v) + ' run' + (a.v - c.v === 1 ? '' : 's') + ' split the top three';
  else title = _esc(a.name) + ', ' + _stNum(a.v) + ' runs';
  sub = _esc(a.name) + ' made ' + _stNum(a.v) + (b ? ', ' + (a.v - b.v) + ' more than ' + _esc(b.name) : '') + (c ? ' and ' + (a.v - c.v) + ' more than ' + _esc(c.name) : '') + '.';
  var right = runs.length >= 3 ? '<div class="st-hero-r st-podw">' + _stPodium(runs.slice(0, 3)) + '</div>' : '';
  var cards = [
    _stCard('Average', stLB('batting', 'avg', yr, t, mn), 'inns', _stSQjs('batting', 'avg', mn)),
    _stCard('High score', stLB('batting', 'highscore', yr, t), 'inns', _stSQjs('batting', 'highscore')),
    _stCard('Sixes', stLB('batting', 'sixes', yr, t), 'inns', _stSQjs('batting', 'sixes')),
    _stCard('Strike rate', stLB('batting', 'sr', yr, t, mn), 'inns with balls recorded', _stSQjs('batting', 'sr', mn)),
    _stCard('50+ scores', stLB('batting', 'fiftyplus', yr, t), 'inns', _stSQjs('batting', 'fifties')),
    _stCard('Most runs', runs, 'inns', _stSQjs('batting', 'runs'))].join('');
  var inns = _stRows('batting', yr, t).filter(function(r) { return (r.Runs || 0) >= (yr ? 100 : 0); }).sort(function(p, q) { return (q.Runs || 0) - (p.Runs || 0) || (p.Date < q.Date ? -1 : 1); });
  var tons = inns.filter(function(r) { return r.Runs >= 100; });
  var head = yr ? (tons.length ? 'All ' + tons.length + ' hundred' + (tons.length > 1 ? 's' : '') + ' in ' + _stYL(yr) : '') : 'Highest scores';
  var list = (yr ? tons : inns.slice(0, 12)).map(function(r) { return _stInn(r, 'bat'); }).join('');
  el.innerHTML = _stCtrls() + _stHero('MOST RUNS · ' + _esc(_stScope()).toUpperCase(), title, sub, right) +
    '<div class="st-sec"><h2>Leaderboards</h2>' + _stLink('Build your own', 'stSQ(\'batting\',\'runs\',\'' + yr + '\',\'' + t + '\')') + '</div><div class="st-grid3">' + cards + '</div>' +
    (head ? '<div class="st-sec"><h2>' + head + '</h2></div><div class="st-inns">' + list + '</div>' : '');
}
// ── Bowling
function _stSeasonRank(cat, name, yr, val) {   // where a season total sits on the all-time list of seasons
  var nf = cat === 'batting' ? 'Batter' : 'Bowler', fld = cat === 'batting' ? 'Runs' : 'Wickets', s = {};
  _stRows(cat, '', '').forEach(function(r) { var k = r[nf] + '|' + String(r.Date).slice(0, 4); s[k] = (s[k] || 0) + (r[fld] || 0); });
  var vals = Object.keys(s).map(function(k) { return s[k]; });
  var above = vals.filter(function(v) { return v > val; }).length, same = vals.filter(function(v) { return v === val; }).length;
  return { rank: above + 1, joint: same > 1 };
}
function renderStBowl() {
  var el = document.getElementById('st-bowl'); if (!el) return;
  var yr = _stYr(), t = _stT(), mn = yr && yr !== '*' ? 6 : 20;
  var wk = stLB('bowling', 'wickets', yr, t);
  if (!wk.length) return _stEmpty(el, 'bowling');
  var a = wk[0], b = wk[1];
  var mine = _stRows('bowling', yr, t).filter(function(r) { return r.Bowler === a.name; });
  var best = mine.slice().sort(function(p, q) { return (q.Wickets || 0) - (p.Wickets || 0) || (p.Runs || 0) - (q.Runs || 0); })[0];
  var five = mine.filter(function(r) { return (r.Wickets || 0) >= 5; }).length;
  var avg = stLB('bowling', 'avg', yr, t, 1).find(function(r) { return r.name === a.name; });
  var sub = b ? (a.v - b.v ? (a.v - b.v) + ' clear of ' + _esc(b.name) : 'Level with ' + _esc(b.name)) : '';
  if (yr && yr !== '*' && !t) { var sr = _stSeasonRank('bowling', a.name, yr, a.v); if (sr.rank <= 10) sub += (sub ? ', and ' : '') + (sr.joint ? 'joint ' : '') + (sr.rank === 1 ? 'the most' : _stOrd(sr.rank) + '-most') + ' wickets in a season in club history'; }
  var right = '<div class="st-hero-r"><div class="st-kpis">' + _stKpi('Wickets', a.v, 'in ' + a.c + ' games') + _stKpi('Best', best ? best.Wickets + '/' + best.Runs : '–', best ? 'v ' + _esc(_stShort(best.Opponent)) : '') +
    _stKpi('Five-fors', five, '') + _stKpi('Average', avg ? avg.d : '–', '') + '</div>' + _stCut(a.name) + '</div>';
  var lastCard;
  if (yr) {
    var sp = {}; _stRows('bowling', yr, t).sort(function(p, q) { return p.Date < q.Date ? -1 : 1; }).forEach(function(r) { (sp[r.Bowler] = sp[r.Bowler] || []).push(r); });
    var form = Object.keys(sp).filter(function(n) { return sp[n].length >= 5; }).map(function(n) { var l = sp[n].slice(-5); return { name: n, l: l, w: l.reduce(function(s, r) { return s + (r.Wickets || 0); }, 0) }; })
      .sort(function(p, q) { return q.w - p.w; }).slice(0, 5);
    lastCard = '<section class="st-card"><h3>In form <small>last five spells, oldest first</small></h3>' + form.map(function(f) {
      return '<button type="button" class="st-row st-form' + meCls(f.name) + '" onclick="' + _stProf(f.name) + '">' + _stFace(f.name) + '<span class="st-nm"><b>' + _esc(f.name) + meTag(f.name) + '</b><small>' + f.w + ' wkts in last 5</small></span><span class="st-bars">' +
        f.l.map(function(r) { var w = r.Wickets || 0; return '<span class="' + (w >= 4 ? 'hi' : '') + '"><i style="height:' + Math.max(3, Math.round(w / 7 * 40)) + 'px"></i><small>' + w + '-' + (r.Runs || 0) + '</small></span>'; }).join('') + '</span></button>';
    }).join('') + '</section>';
  } else lastCard = _stCard('Five-wicket hauls', stLB('bowling', 'fivewkts', yr, t), 'games', _stSQjs('bowling', 'fivewkts'));
  var cards = [_stCard('Most wickets', wk, 'games', _stSQjs('bowling', 'wickets')), _stCard('Average', stLB('bowling', 'avg', yr, t, mn), 'games', _stSQjs('bowling', 'avg', mn)),
    _stCard('Economy', stLB('bowling', 'econ', yr, t, mn), 'games', _stSQjs('bowling', 'econ', mn)), _stCard('Best figures', stLB('bowling', 'bestfigs', yr, t), 'games', _stSQjs('bowling', 'bestfigs')),
    _stCard('Maidens', stLB('bowling', 'maidens', yr, t), 'games', _stSQjs('bowling', 'maidens')), lastCard].join('');
  var spells = _stRows('bowling', yr, t).sort(function(p, q) { return (q.Wickets || 0) - (p.Wickets || 0) || (p.Runs || 0) - (q.Runs || 0); });
  var fives = spells.filter(function(r) { return (r.Wickets || 0) >= 5; });
  var head = yr ? (fives.length ? 'All ' + fives.length + ' five-wicket haul' + (fives.length > 1 ? 's' : '') + ' in ' + _stYL(yr) : '') : 'Best figures';
  el.innerHTML = _stCtrls() + _stHero('MOST WICKETS · ' + _esc(_stScope()).toUpperCase(), _esc(a.name) + ', ' + a.v + ' wickets', sub + (sub ? '.' : ''), right, 'cut') +
    '<div class="st-sec"><h2>Leaderboards</h2>' + _stLink('Build your own', 'stSQ(\'bowling\',\'wickets\',\'' + yr + '\',\'' + t + '\')') + '</div><div class="st-grid3">' + cards + '</div>' +
    (head ? '<div class="st-sec"><h2>' + head + '</h2></div><div class="st-inns">' + (yr ? fives : spells.slice(0, 12)).map(function(r) { return _stInn(r, 'bowl'); }).join('') + '</div>' : '');
}
// ── Fielding
function renderStField() {
  var el = document.getElementById('st-field'); if (!el) return;
  var yr = _stYr(), t = _stT();
  var dis = stLB('fielding', 'dismissals', yr, t);
  if (!dis.length) return _stEmpty(el, 'fielding');
  var a = dis[0];
  var cnt = function(k) { var r = stLB('fielding', k, yr, t).find(function(x) { return x.name === a.name; }); return r ? r.v : 0; };
  var ct = cnt('catches'), stp = cnt('stumpings'), ro = cnt('runouts');
  var held = [];
  if (yr) {
    var allC = stLB('fielding', 'catches', '', ''), allD = stLB('fielding', 'dismissals', '', '');
    if (allC[0] && allC[0].name === a.name) held.push('career catches (' + allC[0].v + ')');
    if (allD[0] && allD[0].name === a.name) held.push('dismissals (' + allD[0].v + ')');
  }
  var sub = 'In ' + a.c + ' games.' + (held.length ? ' ' + _esc(a.name.split(' ')[0]) + ' also holds the club records for ' + held.join(' and ') + '.' : '');
  var right = '<div class="st-hero-r"><div class="st-kpis k3">' + _stKpi('Catches', ct, '') + _stKpi('Stumpings', stp, '') + _stKpi('Run outs', ro, '') + '</div>' + _stCut(a.name) + '</div>';
  var row1 = [_stCard('Catches', stLB('fielding', 'catches', yr, t), 'games', _stSQjs('fielding', 'catches')), _stCard('Stumpings', stLB('fielding', 'stumpings', yr, t), 'games', _stSQjs('fielding', 'stumpings')),
    _stCard('Run outs', stLB('fielding', 'runouts', yr, t), 'games', _stSQjs('fielding', 'runouts'))].join('');
  var row2 = yr ? [_stCard('Catches · all time', stLB('fielding', 'catches', '', t), 'games', 'stSQ(\'fielding\',\'catches\',\'\',\'' + t + '\')'),
    _stCard('Stumpings · all time', stLB('fielding', 'stumpings', '', t), 'games', 'stSQ(\'fielding\',\'stumpings\',\'\',\'' + t + '\')'),
    _stCard('Run outs · all time', stLB('fielding', 'runouts', '', t), 'games', 'stSQ(\'fielding\',\'runouts\',\'\',\'' + t + '\')')].join('') : '';
  el.innerHTML = _stCtrls() + _stHero('MOST DISMISSALS · ' + _esc(_stScope()).toUpperCase(), _esc(a.name) + ', ' + a.v + ' dismissal' + (a.v > 1 ? 's' : ''), sub, right, 'cut') +
    '<div class="st-sec"><h2>' + (yr ? (yr === '*' ? _stYL(yr) : yr) : 'All time') + '</h2></div><div class="st-grid3">' + row1 + '</div>' +
    '<div class="st-sec"><h2>Everything else</h2></div><div class="st-grid3">' + _stCard('All dismissals', dis, 'games', _stSQjs('fielding', 'dismissals')) + _stFieldMore() + '</div>' +
    (yr ? '<div class="st-sec"><h2>All time</h2></div><div class="st-grid3">' + row2 + '</div>' : '');
}
// Who catches off whom, counting wicketkeepers' catches; { pairs, cb } most first. cb: caught and bowled
function _fldPairs() {
  var p = {}, c = {}, list = function(o) { return Object.keys(o).map(function(k) { return o[k]; }).sort(function(a, b) { return b.v - a.v; }); };
  getFiltered(getSqFieldingRows()).forEach(function(r) {
    if ((r.Dismissal || '').toLowerCase() !== 'caught' || !r.Bowler || !r.Fielder || NOT_PLAYERS.has(r.Bowler) || NOT_PLAYERS.has(r.Fielder)) return;
    var own = r.Bowler === r.Fielder, o = own ? c : p, k = r.Bowler + '|' + r.Fielder;
    o[k] = o[k] || { name: r.Fielder, bowler: r.Bowler, v: 0 }; o[k].d = ++o[k].v;
  });
  return { pairs: list(p), cb: list(c) };
}
function stFieldAll(id) {   // open the full tables at one of them
  var d = document.querySelector('#page-fielding .tr-more'), t = document.getElementById(id); if (!d || !t) return;
  d.open = true; t.closest('.table-card').scrollIntoView({ block: 'start' });
}
function _stFieldMore() {
  var k = {}, low = function(r) { return (r.Dismissal || '').toLowerCase(); }, pr = _fldPairs();
  getFiltered(CRICKET_DATA.keeping).forEach(function(r) { if (!r.Keeper || NOT_PLAYERS.has(r.Keeper)) return; var o = k[r.Keeper] = k[r.Keeper] || { name: r.Keeper, v: 0, s: 0 }; o.d = ++o.v; if (low(r) === 'stumping') o.s++; });
  var keep = Object.keys(k).map(function(n) { var o = k[n], c = o.v - o.s; o.sub = c + ' catch' + (c === 1 ? '' : 'es') + ', ' + o.s + ' stumping' + (o.s === 1 ? '' : 's'); return o; }).sort(function(a, b) { return b.v - a.v; });
  var pairs = pr.pairs.slice(0, 5).map(function(x) { return Object.assign({ label: 'c ' + x.name + ' b ' + x.bowler }, x); });
  // every dismissal, including the ones the scorecard doesn't credit to a named player
  var A = CRICKET_DATA._all || CRICKET_DATA, f = getFiltered(A.fielding), w = getFiltered(A.keeping), n = function(l, d) { return _stNum(l.filter(function(r) { return low(r) === d; }).length); };
  var box = function(l, v) { return '<div class="tr-box"><small>' + l + '</small><b>' + v + '</b></div>'; };
  return _stCard('Wicketkeepers', keep, '', keep.length > 5 ? "stFieldAll('tblKeeping')" : '', 5, 'All wicketkeepers') +
    _stCard('Bowler and catcher', pairs, '', pr.pairs.length > 5 ? "stFieldAll('tblBowlField')" : '', 5, 'More pairs') +
    _stCard('Caught and bowled', pr.cb, '', '') +
    '<section class="st-card st-w2"><h3>The whole club</h3><div class="tr-boxes">' + box('Catches in the field', n(f, 'caught')) + box('Run outs', n(f, 'run out')) + box('Catches by the keeper', n(w, 'caught')) + box('Stumpings', n(w, 'stumping')) + '</div></section>';
}

// ── Records book
// A performance's all-time rank: how many are better (rank = that + 1), and whether another equals it.
// The list is sorted once and each performance found by binary search: counting the whole list for each of a
// season's innings meant millions of comparisons, about a second on a phone.
function _stRanker(list, cmp) {
  var sorted = list.slice().sort(cmp), n = sorted.length;
  var first = function(item, strict) {                       // first index whose entry is not better than item (or, strict, is worse)
    var lo = 0, hi = n;
    while (lo < hi) { var mid = (lo + hi) >> 1, c = cmp(sorted[mid], item); if (c < 0 || (strict && c === 0)) lo = mid + 1; else hi = mid; }
    return lo;
  };
  return function(item) { var above = first(item, false), upto = first(item, true); return { rank: above + 1, joint: upto - above > 1 }; };
}
function _stRecCard(cat, val, who, detail, face, opp, gold, js) {
  return '<button type="button" class="st-rec' + (gold ? ' gold' : '') + '"' + (js ? ' onclick="' + js + '"' : '') + '><span class="st-rec-t"><small>' + cat + '</small>' + (opp ? _stCrest(opp) : '') + '</span><b class="st-big">' + val + '</b>' +
    '<span class="st-rec-w">' + (face ? _stFace(face) : '<span class="st-logo"><img src="logo.png" alt=""></span>') + '<span><b>' + _esc(who) + '</b><small>' + detail + '</small></span></span></button>';
}
function _stRankLbl(rk, rec, word) { return rk.rank === 1 ? (rk.joint ? 'Equals the club record ' : 'Club record ') + rec : (rk.joint ? 'Joint ' : '') + _stOrd(rk.rank) + '-' + word; }
function renderStRecords() {
  var el = document.getElementById('st-rec'); if (!el) return;
  var yr = yxSeason(), D = CRICKET_DATA, cards = [], lab = yxLabel(), fy = _stYr(), ft = _stT();   // the records in what's picked above; the top band is that season's place on the all-time lists
  // 1) set or climbed this season
  var bat = _stRows('batting', '', ''), cmpBat = function(p, q) { return (q.Runs || 0) - (p.Runs || 0); }, rankBat = _stRanker(bat, cmpBat);
  bat.filter(function(r) { return String(r.Date).slice(0, 4) === yr && teamInFilter(r.Team); }).forEach(function(r) {
    var rk = rankBat(r); if (rk.rank <= 10) cards.push([rk.rank, _stRecCard(_stRankLbl(rk, 'score', 'highest score ever'), r.Runs + (_ST_NO.test(r.Dismissal || '') ? '*' : ''), r.Batter, r.Team + ' XI v ' + _esc(_stShort(r.Opponent)) + ' · ' + _shortDate(r.Date), r.Batter, r.Opponent, 1, _stMC(r))]);
  });
  var bwl = _stRows('bowling', '', ''), cmpBwl = function(p, q) { return (q.Wickets || 0) - (p.Wickets || 0) || (p.Runs || 0) - (q.Runs || 0); }, rankBwl = _stRanker(bwl, cmpBwl);
  bwl.filter(function(r) { return String(r.Date).slice(0, 4) === yr && teamInFilter(r.Team); }).forEach(function(r) {
    var rk = rankBwl(r); if (rk.rank <= 10) cards.push([rk.rank, _stRecCard(_stRankLbl(rk, 'figures', 'best figures ever'), r.Wickets + '/' + r.Runs, r.Bowler, r.Team + ' XI v ' + _esc(_stShort(r.Opponent)) + ' · ' + _shortDate(r.Date), r.Bowler, r.Opponent, 1, _stMC(r))]);
  });
  var pts = (D.partnerships || []), cmpPt = function(p, q) { return (q.Runs || 0) - (p.Runs || 0); }, rankPt = _stRanker(pts, cmpPt);
  pts.filter(function(r) { return String(r.Date).slice(0, 4) === yr && teamInFilter(r.Team); }).forEach(function(r) {
    var rk = rankPt(r); if (rk.rank <= 5) cards.push([rk.rank, _stRecCard(_stRankLbl(rk, 'stand', 'highest stand on record'), r.Runs + (r.Unbroken ? '*' : ''), r.Batter1 + ' & ' + r.Batter2, _stOrd(r.Wicket) + ' wicket · v ' + _esc(_stShort(r.Opponent)) + ' · ' + _shortDate(r.Date), r.Batter1, r.Opponent, 1, _stMC(r))]);
  });
  [['batting', 'Runs', 'runs'], ['bowling', 'Wickets', 'wickets']].forEach(function(c) {
    var nf = c[0] === 'batting' ? 'Batter' : 'Bowler', s = {};
    _stRows(c[0], '', '').forEach(function(r) { var k = r[nf] + '|' + String(r.Date).slice(0, 4); s[k] = (s[k] || 0) + (r[c[1]] || 0); });
    var all = Object.keys(s).map(function(k) { return { k: k, v: s[k] }; }), cmp = function(p, q) { return q.v - p.v; };
    var rankAll = _stRanker(all, cmp);
    if (!selTeams.size) all.filter(function(x) { return x.k.split('|')[1] === yr; }).forEach(function(x) {
      var rk = rankAll(x), n = x.k.split('|')[0];
      if (rk.rank <= 10) cards.push([rk.rank, _stRecCard(_stRankLbl(rk, 'for ' + c[2] + ' in a season', 'most ' + c[2] + ' in a season'), _stNum(x.v), n, yr + ' season', n, '', 1, _stProf(n))]);
    });
  });
  cards.sort(function(p, q) { return p[0] - q[0]; });
  var band = cards.length ? '<section class="st-band"><div class="st-band-h"><span class="st-eye">ON THE ALL-TIME LISTS IN ' + yr + '</span><small>' + (selTeams.size ? 'The ' + teamFilterLabel() + '’s performances' : 'Performances') + ' from ' + yr + ' in the club’s top ten</small></div><div class="st-grid3">' + cards.slice(0, 6).map(function(c) { return c[1]; }).join('') + '</div></section>' : '';
  // 2) team records
  var ms = getFiltered(D.matches).filter(function(m) { return typeof m['Runs Scored'] === 'number'; });
  var hi = ms.slice().sort(function(p, q) { return q['Runs Scored'] - p['Runs Scored']; })[0];
  var lo = ms.filter(function(m) { return m['Wickets Lost'] === 10; }).sort(function(p, q) { return p['Runs Scored'] - q['Runs Scored']; })[0];
  var wins = ms.filter(function(m) { return m.Result === 'W' && m['Bat/Field First'] === 'Bat' && typeof m['Runs Conceded'] === 'number'; }).sort(function(p, q) { return (q['Runs Scored'] - q['Runs Conceded']) - (p['Runs Scored'] - p['Runs Conceded']); })[0];
  var mjs = function(m) { return 'openMatchCentre(\'' + m.Date + '\',\'' + m.Team + '\',\'' + _stQ(m.Opponent) + '\')'; };
  var team = [hi && _stRecCard('Highest total', hi['Runs Scored'] + (hi['Wickets Lost'] === 10 ? '' : '/' + hi['Wickets Lost']), 'Hessle ' + hi.Team + ' XI', 'v ' + _esc(_stShort(hi.Opponent)) + ' · ' + _shortDate(hi.Date), '', hi.Opponent, 0, mjs(hi)),
    wins && _stRecCard('Biggest win', (wins['Runs Scored'] - wins['Runs Conceded']) + ' runs', 'Hessle ' + wins.Team + ' XI', 'v ' + _esc(_stShort(wins.Opponent)) + ' · ' + _shortDate(wins.Date), '', wins.Opponent, 0, mjs(wins)),
    lo && _stRecCard('Lowest all-out total', lo['Runs Scored'], 'Hessle ' + lo.Team + ' XI', 'v ' + _esc(_stShort(lo.Opponent)) + ' · ' + _shortDate(lo.Date), '', lo.Opponent, 0, mjs(lo))].filter(Boolean).join('');
  // 3) individual records
  var ind = [], top = function(cat, k, min) { return stLB(cat, k, fy, ft, min)[0]; };
  var hsr = getFiltered(bat).sort(cmpBat)[0], bbr = getFiltered(bwl).sort(cmpBwl)[0];
  if (hsr) ind.push(_stRecCard('Highest score', hsr.Runs + (_ST_NO.test(hsr.Dismissal || '') ? '*' : ''), hsr.Batter, hsr.Team + ' XI v ' + _esc(_stShort(hsr.Opponent)) + ' · ' + _shortDate(hsr.Date), hsr.Batter, hsr.Opponent, 0, _stMC(hsr)));
  if (bbr) ind.push(_stRecCard('Best bowling', bbr.Wickets + '/' + bbr.Runs, bbr.Bowler, bbr.Team + ' XI v ' + _esc(_stShort(bbr.Opponent)) + ' · ' + _shortDate(bbr.Date), bbr.Bowler, bbr.Opponent, 0, _stMC(bbr)));
  var add = function(lbl, cat, k, unit) { var r = top(cat, k); if (r) ind.push(_stRecCard(lbl, r.d, r.name, 'in ' + r.c + ' ' + unit, r.name, '', 0, _stProf(r.name))); };
  add('Most runs', 'batting', 'runs', 'innings'); add('Most wickets', 'bowling', 'wickets', 'games');
  [['batting', 'Runs', 'Most runs in a season', 'innings'], ['bowling', 'Wickets', 'Most wickets in a season', 'games']].forEach(function(c) {
    var nf = c[0] === 'batting' ? 'Batter' : 'Bowler', s = {}, g = {};
    _stRows(c[0], fy, ft).forEach(function(r) { var k = r[nf] + '|' + String(r.Date).slice(0, 4); s[k] = (s[k] || 0) + (r[c[1]] || 0); g[k] = (g[k] || 0) + 1; });
    var k = Object.keys(s).sort(function(p, q) { return s[q] - s[p]; })[0]; if (!k) return;
    var n = k.split('|')[0]; ind.push(_stRecCard(c[2], _stNum(s[k]), n, k.split('|')[1] + ' · ' + g[k] + ' ' + c[3], n, '', 0, _stProf(n)));
  });
  var bp = getFiltered(pts).sort(cmpPt)[0];
  if (bp) ind.push(_stRecCard('Highest partnership', bp.Runs + (bp.Unbroken ? '*' : ''), bp.Batter1 + ' & ' + bp.Batter2, _stOrd(bp.Wicket) + ' wicket · ' + bp.Team + ' XI v ' + _esc(_stShort(bp.Opponent)) + ' · ' + String(bp.Date).slice(0, 4), bp.Batter1, bp.Opponent, 0, _stMC(bp)));
  add('Most catches', 'fielding', 'catches', 'games'); add('Most hundreds', 'batting', 'hundreds', 'innings'); add('Most sixes', 'batting', 'sixes', 'innings'); add('Most five-fors', 'bowling', 'fivewkts', 'games');
  var mm = {}; getFiltered(D.motm || []).forEach(function(r) { if (r.MOTM && !NOT_PLAYERS.has(r.MOTM)) mm[r.MOTM] = (mm[r.MOTM] || 0) + 1; });
  var mt = Object.keys(mm).sort(function(p, q) { return mm[q] - mm[p]; })[0];
  if (mt) ind.push(_stRecCard('Most Man of the Match', mm[mt], mt, lab || 'all time', mt, '', 0, _stProf(mt)));
  el.innerHTML = band + (!team && !ind.length ? '<div class="st-none big">No scorecards ' + _esc(yxIn()) + ' to take records from.</div>' : '') + '<div class="st-sec"><h2>Team' + (lab ? ' · ' + _esc(lab) : '') + '</h2></div><div class="st-grid3">' + team + '</div><div class="st-sec"><h2>Individual' + (lab ? ' · ' + _esc(lab) : '') + '</h2>' + _stLink('Ask a record question', _stSQjs('batting', 'highscore')) + '</div><div class="st-grid4">' + ind.join('') + '</div><p class="tr-note">Partnerships are ' + _standsCover().replace('From', 'from') + '. ' + boundaryNote() + gapLink() + '</p>';
}

// ── Awards: the season's winners, every Player of the Season, and the Player of the Month calendar
var _ST_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function _stPOS() { var w = getPlayerOfSeasonWins(), o = {}; Object.keys(w).forEach(function(n) { w[n].forEach(function(x) { (o[x.year] = o[x.year] || {})[x.team] = n; }); }); return o; }
function _stLine(n, yr) {   // what a player did in a season, in a few words
  var b = _stRows('batting', yr, '').filter(function(r) { return r.Batter === n; }), w = _stRows('bowling', yr, '').filter(function(r) { return r.Bowler === n; });
  var runs = b.reduce(function(s, r) { return s + (r.Runs || 0); }, 0), wk = w.reduce(function(s, r) { return s + (r.Wickets || 0); }, 0), out = [];
  if (wk >= 10) out.push(wk + ' wickets'); if (runs >= 150) out.push(_stNum(runs) + ' runs');
  if (!out.length) out.push(wk * 20 >= runs ? wk + ' wickets' : _stNum(runs) + ' runs');
  if (out.length === 2 && runs > wk * 20) out.reverse();
  return out.join(' · ');
}
function renderStAwards() {
  var hub = document.getElementById('awards-hub'); if (!hub) return;
  var pos = _stPOS(), years = Object.keys(pos).sort().reverse(), D = CRICKET_DATA;
  var yr = yxSeason(), xis = ['1st', '2nd', '3rd'].filter(teamInFilter);
  var pc = xis.map(function(x) {
    var n = (pos[yr] || {})[x];
    if (!n) return '<div class="st-pos x' + x + ' none"><span class="st-xi x' + x + '">' + x + ' XI</span><small>No award</small></div>';
    var p = photoFor(n);
    return '<button type="button" class="st-pos x' + x + '" onclick="' + _stProf(n) + '"><span class="st-xi x' + x + '">' + x + ' XI</span><span class="st-pos-p">' + (p ? '<img src="' + p + '" alt="">' : _stFace(n, 'xl')) + '</span><span class="st-pos-n"><b>' + _esc(n) + '</b><small>' + _stLine(n, yr) + '</small></span></button>';
  }).join('');
  var potm = [];
  (D.potm || []).forEach(function(r) { (r.months || []).forEach(function(m) { if (m.split(' ')[1] === yr) potm.push([_ST_MON.indexOf(m.split(' ')[0]), m, r.player]); }); });
  potm.sort(function(p, q) { return p[0] - q[0]; });
  var mm = {}, mmA = {};
  (D.motm || []).forEach(function(r) { if (!r.MOTM || NOT_PLAYERS.has(r.MOTM) || !teamInFilter(r.Team)) return; mmA[r.MOTM] = (mmA[r.MOTM] || 0) + 1; if (String(r.Date).slice(0, 4) === yr) mm[r.MOTM] = (mm[r.MOTM] || 0) + 1; });
  var lb = function(o) { return Object.keys(o).map(function(n) { return { name: n, v: o[n], d: o[n], c: 0 }; }).sort(function(p, q) { return q.v - p.v; }); };
  hub.innerHTML = gapNote([yr], [...selTeams]) + (selYears.size > 1 ? '<p class="tr-note">One season at a time here: ' + yr + ' is the latest you picked.</p>' : '') + '<section class="st-hero st-aw"><div class="st-aw-h"><div><div class="st-eye">PLAYERS OF THE SEASON · ' + yr + '</div><h2>' + (xis.length > 1 ? 'One for each XI' : xis[0] ? 'The ' + xis[0] + ' XI’s best' : 'No award') + '</h2></div></div><div class="st-pos-row n' + xis.length + '">' + pc + '</div></section>' +
    (potm.length ? '<div class="st-sec"><h2>Player of the Month · ' + yr + '</h2>' + _stLink('Every month', 'stAwTab(\'potm\')') + '</div><div class="st-potm">' + potm.map(function(p) {
      return '<button type="button" class="st-potm-c" onclick="stAwTab(\'potm\');stPotm(' + _jsArg(p[1]) + ')"><b>' + p[1].split(' ')[0].toUpperCase() + '</b>' + _stFace(p[2], 'lg') + '<span>' + _esc(p[2]) + '</span></button>'; }).join('') + '</div>' : '') +
    '<div class="st-grid2">' + _stCard('Man of the Match · ' + yr + (selTeams.size ? ', ' + teamFilterLabel() : ''), lb(mm), '', 'stAwTab(\'motm\')', 6, 'Every Man of the Match') + _stCard('Man of the Match · all time' + (selTeams.size ? ', ' + teamFilterLabel() : ''), lb(mmA), '', 'stAwTab(\'leaderboard\')', 6, 'Full leaderboard') + '</div>';
  renderStPOS(pos, years); renderStPotmCal();
}
function stPotm(k) { openPotmDetail(k); var d = document.getElementById('potm-detail-panel'); if (d) setTimeout(function() { d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60); }
function stAwTab(t) { var b = document.querySelector('#page-awards .tab[data-t="' + t + '"]'); showTab('awards', t, b); window.scrollTo(0, 0); }
function renderStPOS(pos, years) {
  var el = document.getElementById('awards-pos'); if (!el) return;
  pos = pos || _stPOS(); years = (years || Object.keys(pos).sort().reverse()).filter(yearInFilter);
  var xis = ['1st', '2nd', '3rd'].filter(teamInFilter), cols = xis.length < 3 ? ' style="grid-template-columns:52px repeat(' + xis.length + ',minmax(0,1fr))"' : '';
  var cnt = {}; years.forEach(function(y) { Object.keys(pos[y]).filter(teamInFilter).forEach(function(x) { var n = pos[y][x]; cnt[n] = (cnt[n] || 0) + 1; }); });
  var cov = seasonCover(), thin = function(y) { return cov[y] && cov[y].cards < cov[y].n / 2; };
  var rows = years.map(function(y) {
    return '<div class="st-tl-r"' + cols + '><b class="st-tl-y">' + y + (thin(y) ? '<sup>†</sup>' : '') + '</b>' + xis.map(function(x) {
      var n = pos[y][x]; return n ? '<button type="button" class="st-tl-c' + (cnt[n] > 1 ? ' rep' : '') + '" onclick="' + _stProf(n) + '">' + _stFace(n, 'x' + x) + '<span>' + _esc(n) + '</span></button>' : '<span class="st-tl-none">No award</span>';
    }).join('') + '</div>';
  }).join('');
  var most = Object.keys(cnt).map(function(n) { return { name: n, v: cnt[n], d: cnt[n], c: 0 }; }).sort(function(p, q) { return q.v - p.v || (p.name < q.name ? -1 : 1); });
  el.innerHTML = '<div class="st-tl-wrap"><section class="st-card st-tl"><div class="st-tl-r st-tl-h"' + cols + '><small>Season</small>' + xis.map(function(x) { return '<span class="st-xi x' + x + '">' + x + ' XI</span>'; }).join('') + '</div>' + rows + '</section>' +
    (years.length > 1 ? _stCard('Most wins', most, '', '', 8) : '') + '</div>' +
    '<p class="gap-note">Highest WAR for each XI, among players in at least half its games. Where balls faced weren’t recorded, they’re estimated.' + (years.some(thin) ? ' † Fewer than half that season’s games have a scorecard.' : '') + gapLink() + '</p>';
}
function renderStPotmCal() {
  var el = document.getElementById('awards-potmcal'); if (!el) return;
  var who = {}, ms = {}, ys = {};
  (CRICKET_DATA.potm || []).forEach(function(r) { (r.months || []).forEach(function(m) { var p = m.split(' '); if (!yearInFilter(p[1])) return; who[m] = r.player; ms[_ST_MON.indexOf(p[0])] = 1; ys[p[1]] = 1; }); });
  var mons = Object.keys(ms).map(Number).sort(function(a, b) { return a - b; }), yrs = Object.keys(ys).sort().reverse();
  var top = (CRICKET_DATA.potm || []).map(function(r) { return { player: r.player, wins: (r.months || []).filter(function(m) { return yearInFilter(m.slice(-4)); }).length }; }).filter(function(r) { return r.wins; }).sort(function(p, q) { return q.wins - p.wins; }), pal = ['#e5484d', '#5b93e8', '#e3b341', '#3fb06a', '#b07ad6'], col = {};
  top.slice(0, 5).forEach(function(r, i) { col[r.player] = pal[i]; });
  var cols = 'grid-template-columns:52px repeat(' + mons.length + ',minmax(0,1fr))';
  var g = '<div class="st-cal-r st-cal-h" style="' + cols + '"><span></span>' + mons.map(function(m) { return '<span>' + _ST_MON[m] + '</span>'; }).join('') + '</div>' + yrs.map(function(y) {
    return '<div class="st-cal-r" style="' + cols + '"><b>' + y + '</b>' + mons.map(function(m) {
      var k = _ST_MON[m] + ' ' + y, n = who[k], c = col[n];
      return n ? '<button type="button" class="st-cal-c' + (c ? ' hot' : '') + '"' + (c ? ' style="--c:' + c + '"' : '') + ' onclick="stPotm(\'' + k + '\')" title="' + _esc(n) + ', ' + k + '">' + _esc(n) + '</button>' : '<span class="st-cal-c none">–</span>';
    }).join('') + '</div>';
  }).join('');
  var lead = top.slice(0, 8).map(function(r, i) { return '<button type="button" class="st-row' + (i ? '' : ' top') + meCls(r.player) + '" onclick="' + _stProf(r.player) + '"><span class="st-dot" style="background:' + (col[r.player] || '#30363d') + '"></span>' + _stFace(r.player) + '<span class="st-nm"><b>' + _esc(r.player) + meTag(r.player) + '</b></span><b class="st-v">' + r.wins + '</b></button>'; }).join('');
  if (!yrs.length) { el.innerHTML = '<div class="st-none big">No Player of the Month for ' + _esc(yearFilterLabel()) + '.</div>'; return; }
  el.innerHTML = '<div class="st-tl-wrap"><section class="st-card st-cal"><div class="st-cal-scroll">' + g + '</div><small class="st-cal-n">Tap a month for that month’s numbers' + (selTeams.size ? '. One award for the whole club, so every XI is in it' : '') + '</small></section><section class="st-card"><h3>Most Player of the Month awards</h3>' + lead + '</section></div>';
}


