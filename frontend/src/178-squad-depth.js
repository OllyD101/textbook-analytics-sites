// ============================================================
// SQUAD DEPTH: who did each job for one XI in one season, who has filled in, and who played when
// ============================================================
function sqSetY(y) { SS.y = y; renderSquadDepth(); yxKeep(y, ''); }
function sqSetX(x) { SS.xi = x; renderSquadDepth(); yxKeep('', x); _yxFocus('.yx-xi .on'); }
// The jobs: how often each player did each one, most first. A regular did it in about a quarter of the games (bowled 2.5 overs a game).
// want: how many regulars it takes to be covered when one is missing.
function sqJobs(y, xi, n) {
  var rows = function(ds, who) { return CRICKET_DATA[ds].filter(function(r) { return r[who] && r.Team === xi && r.Date.slice(0, 4) === y; }); }, bat = {}, bowl = {}, keep = {};
  rows('batting', 'Batter').forEach(function(r) { if (r.Dismissal === 'DNB' || typeof r.Runs !== 'number') return; var p = bat[r.Batter] = bat[r.Batter] || { runs: 0, outs: 0, pos: [] }; p.runs += r.Runs; if (!/not out/i.test(r.Dismissal || '')) p.outs++; if (typeof r.Pos === 'number') p.pos.push(r.Pos); });
  rows('bowling', 'Bowler').forEach(function(r) { var p = bowl[r.Bowler] = bowl[r.Bowler] || { b: 0, w: 0 }; p.b += oversToBalls(r.Overs); p.w += r.Wickets || 0; });
  rows('keeping', 'Keeper').forEach(function(r) { (keep[r.Keeper] = keep[r.Keeper] || {})[r.Date] = 1; });
  // the scorecards only name the keeper when he takes a catch or makes a stumping: so it's out of the games that had one
  var kd = {}; Object.keys(keep).forEach(function(p) { Object.keys(keep[p]).forEach(function(d) { kd[d] = 1; }); }); var kn = Object.keys(kd).length;
  var avg = function(p) { var b = bat[p]; return b && b.outs ? 'average ' + (b.runs / b.outs).toFixed(1) : b ? b.runs + (b.runs === 1 ? ' run' : ' runs') : 'didn’t bat'; };
  var job = function(k, name, count, unit, least, want, line) { var L = Object.keys(count).map(function(p) { return { p: p, n: count[p], s: line(p) }; }).filter(function(x) { return x.n; }).sort(function(a, b) { return b.n - a.n || (a.p < b.p ? -1 : 1); });
    return { k: k, name: name, unit: unit, want: want, all: L, reg: L.filter(function(x) { return x.n >= least; }), rest: L.filter(function(x) { return x.n < least; }) }; };
  var at = function(lo, hi) { var o = {}; Object.keys(bat).forEach(function(p) { o[p] = bat[p].pos.filter(function(q) { return q >= lo && q <= hi; }).length; }); return o; }, of = function(m, f) { var o = {}; Object.keys(m).forEach(function(p) { o[p] = f(m[p]); }); return o; };
  var q = Math.max(2, Math.ceil(n / 4));
  var out = [job('keep', 'Keeping wicket', of(keep, function(d) { return Object.keys(d).length; }), 'game', Math.max(2, Math.ceil(kn / 4)), 2, avg), job('open', 'Opening the batting', at(1, 2), 'innings', q, 3, avg), job('top', 'Numbers 3 to 5', at(3, 5), 'innings', q, 4, avg),
    job('mid', 'Numbers 6 and 7', at(6, 7), 'innings', Math.max(2, Math.ceil(n / 7)), 3, avg), job('bowl', 'Bowling', of(bowl, function(b) { return Math.floor(b.b / 6); }), 'over', Math.max(4, Math.ceil(n * 2.5)), 5, function(p) { return bowl[p].w + (bowl[p].w === 1 ? ' wicket' : ' wickets'); })].filter(function(j) { return j.all.length; });
  out.forEach(function(j) { if (j.k === 'keep') { j.of = kn; j.unsure = kn < 4; } });   // too few to say who kept
  return out;
}
function _sqUnit(j, n) { return n === 1 || j.unit === 'innings' ? j.unit : j.unit + 's'; }
function _sqRow(p, mid, right) { return '<button type="button" class="sq-r" onclick="' + _stProf(p) + '">' + _stFace(p) + '<span>' + mid + '</span>' + (right || '') + '</button>'; }
function _sqNames(list, max) { return list.slice(0, max).map(function(x) { return _esc(x.p); }).join(', ') + (list.length > max ? ' and ' + (list.length - max) + ' more' : ''); }
function renderSquadDepth() {
  var el = document.getElementById('squad'); if (!el) return;
  var ys = _ssYears(); if (!SS.y || ys.indexOf(SS.y) === -1) SS.y = ys[0];
  var y = SS.y, xis = XI_ORDER.filter(function(x) { return _ssMatches(y, x).length; }); if (xis.indexOf(SS.xi) === -1) SS.xi = xis[0];
  var xi = SS.xi, G = fxGames(), ctl = yxPicker({ xis: xis, xi: [xi], years: ys, y: y, label: y, setXi: 'sqSetX', setY: 'sqSetY' });
  // only games where we know who played
  var ms = _ssMatches(y, xi).filter(function(m) { return G[m.Date + '|' + xi]; }), n = ms.length;
  if (n < 4) { el.innerHTML = ctl + gapNote([y], [xi]) + '<div class="st-none big">Only ' + (n || 'none') + ' of the ' + xi + ' XI’s games in ' + y + ' have a scorecard, which isn’t enough to go on.</div>'; return; }
  var on = {}; ms.forEach(function(m, i) { G[m.Date + '|' + xi].players.forEach(function(p) { (on[p] = on[p] || [])[i] = xi; }); });
  Object.keys(on).forEach(function(p) { ms.forEach(function(m, i) { if (on[p][i]) return; on[p][i] = XI_ORDER.filter(function(t) { var g = G[m.Date + '|' + t]; return t !== xi && g && g.players.has(p); })[0] || ''; }); });
  var games = function(p) { return on[p].filter(function(t) { return t === xi; }).length; }, P = Object.keys(on).sort(function(a, b) { return games(b) - games(a) || (a < b ? -1 : 1); });
  // the headline: the job with fewest regulars for what it needs
  var J = sqJobs(y, xi, n), thin = J.filter(function(j) { return !j.unsure && j.reg.length < j.want; }).sort(function(a, b) { return a.reg.length - a.want - (b.reg.length - b.want); }), t = thin[0], also = thin.slice(1).map(function(j) { return j.name.toLowerCase(); });
  var who = { keep: 'keeper', open: 'opener', bowl: 'bowler' }, h, line;
  if (!t) { h = 'Cover for every job'; line = 'If one regular was missing, there was another to step in.'; }
  else {
    var c = t.reg.length; h = who[t.k] ? (c ? _stWord(c) : 'No') + ' regular ' + who[t.k] + (c === 1 ? '' : 's') : 'Thin at ' + t.name.toLowerCase();
    var f = t.all[0]; line = (t.k === 'keep' ? f.p + ' was behind the stumps in ' + f.n + ' of the ' + t.of + ' games where we know who kept.' : (c ? c === 1 ? 'Only ' + t.reg[0].p + ' did it regularly.' : _ssList(t.reg.map(function(x) { return x.p; })) + ' did it regularly.' : 'Nobody did it regularly.')) + (also.length ? ' Also thin: ' + _ssList(also) + '.' : ' Everywhere else had cover.');
  }
  var kpi = function(k) { var j = J.filter(function(x) { return x.k === k; })[0]; return j ? j.reg.length : 0; };
  var hero = _trHero((xi + ' XI · ' + y + ' · ' + n + ' games').toUpperCase(), h, _esc(line), [['Players used', P.length], ['Openers', kpi('open')], ['Bowlers', kpi('bowl')]]);
  var jobs = J.map(function(j) {
    return '<section class="sq-card"><h3>' + j.name + (j.unsure ? '' : '<span class="sq-tag' + (j.reg.length < j.want ? ' thin' : '') + '">' + j.reg.length + (j.reg.length === 1 ? ' regular' : ' regulars') + '</span>') + '</h3>' +
      j.reg.map(function(x) { return _sqRow(x.p, '<b>' + _esc(x.p) + '</b><small>' + x.s + '</small>', '<span class="sq-n"><i>' + x.n + '</i><small>' + _sqUnit(j, x.n) + '</small></span>'); }).join('') +
      (j.rest.length ? '<p class="sq-more">' + (j.reg.length ? 'Also did it: ' : 'Did it now and then: ') + '<span>' + _sqNames(j.rest, 5) + '</span></p>' : '') + (j.k === 'keep' ? '<p class="sq-more">Scorecards only name the keeper when he takes a catch or makes a stumping: ' + j.of + ' of these ' + n + ' games.</p>' : '') + '</section>';
  }).join('');
  // who played when: a square a game, in the colour of the XI he played for that day
  var last = '', mo = ms.map(function(m, i) { var a = _ssMon(m.Date), nx = ms[i + 1] ? _ssMon(ms[i + 1].Date) : a; if (a === last || nx !== a) return ''; last = a; return a; }), months = '<div class="sq-mo" aria-hidden="true">' + mo.map(function(a) { return '<span>' + a + '</span>'; }).join('') + '</div>';
  var role = {}; tpSquadFor(xi, y).forEach(function(v) { role[v.name] = v.role; });
  var few = Math.max(1, Math.round(n / 10)), when = [['Batters', 'bat'], ['Keepers', 'wk'], ['All-rounders', 'ar'], ['Bowlers', 'bowl']].map(function(g) {
    var L = P.filter(function(p) { return (role[p] || 'bat') === g[1]; }), main = L.filter(function(p) { return games(p) > few; }), rest = L.filter(function(p) { return games(p) <= few; }); if (!L.length) return '';
    return '<section class="sq-card"><h3><span>' + g[0] + ' <small>' + L.length + '</small></span></h3>' + (main.length ? months : '') + main.map(function(p) {
      var other = {}; on[p].forEach(function(t) { if (t && t !== xi) other[t] = (other[t] || 0) + 1; });
      return _sqRow(p, '<span class="sq-w"><b>' + _esc(p) + '</b><em><i>' + games(p) + '</i> of ' + n + '</em></span><span class="sq-g" aria-hidden="true">' + on[p].map(function(t) { return t ? '<i style="background:' + (XI_COL[t] || '#8b949e') + '"></i>' : '<i></i>'; }).join('') + '</span>' + Object.keys(other).map(function(t) { return '<span class="sr-only">, and ' + other[t] + ' for the ' + t + ' XI on the same days</span>'; }).join('')); }).join('') +
      (rest.length ? '<p class="sq-more">' + (few === 1 ? 'One game: ' : _stWord(few) + ' games or fewer: ') + '<span>' + _sqNames(rest.map(function(p) { return { p: p }; }), 12) + '</span></p>' : '') + '</section>';
  }).join('');
  var seen = XI_ORDER.filter(function(t) { return t !== xi && P.some(function(p) { return on[p].indexOf(t) !== -1; }); });
  el.innerHTML = ctl + gapNote([y], [xi]) + hero + '<div class="sq-jobs">' + jobs + '</div><p class="tr-note">A regular did the job in about a quarter of the games (numbers 6 and 7: one in seven), or bowled 2.5 overs a game. Averages are for the whole season.</p>' +
    '<div class="st-sec"><h2>Who played when</h2></div><div class="sq-key"><span><i style="background:' + XI_COL[xi] + '"></i>' + xi + ' XI</span>' + seen.map(function(t) { return '<span><i style="background:' + XI_COL[t] + '"></i>' + t + ' XI that day</span>'; }).join('') + '<span><i></i>Didn’t play</span></div><div class="sq-when">' + when + '</div>';
}
