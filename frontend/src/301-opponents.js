// ════ Opponents: a crest grid of every club, and a scouting report for each ════
var OP = { q: '', sort: 'played', sel: null, all: false };
function _opGames(name) { return getFiltered(CRICKET_DATA.matches).filter(function(m) { return /^[WLDT]$/.test(m.Result || '') && (name ? m.Opponent === name : m.Opponent !== 'Unknown opponent'); }).sort(function(a, b) { return a.Date < b.Date ? -1 : a.Date > b.Date ? 1 : XI_ORDER.indexOf(a.Team) - XI_ORDER.indexOf(b.Team); }); }
function _opRec(ms) { var r = { n: ms.length, W: 0, L: 0, D: 0 }; ms.forEach(function(m) { if (m.Result === 'W') r.W++; else if (m.Result === 'L') r.L++; else r.D++; }); r.pct = r.n ? Math.round(100 * r.W / r.n) : 0; return r; }
function _opDot(res) { return '<span class="op-dot op-' + res + '" title="' + ({ W: 'Won', L: 'Lost', D: 'Drawn', T: 'Tied' })[res] + '"></span>'; }
function _opCrest(n) { return crestHTML(n, 'op-crest') || '<span class="op-crest op-ini" aria-hidden="true">' + _esc(n.replace(/\s+(CC|C\.C\.)$/i, '').split(/\s+/).slice(0, 2).map(function(w) { return w[0]; }).join('').toUpperCase()) + '</span>'; }
function _opOpen(name, xi) { if (typeof SC !== 'undefined') SC.xi = xi || ''; OP.sel = name; OP.all = false; renderOpponents(); window.scrollTo(0, 0); }
function _opTone(p) { return p >= 50 ? 'good' : p < 35 ? 'bad' : 'mid'; }

function renderOpponents() {
  var list = document.getElementById('op-list-view'), det = document.getElementById('op-detail-view'); if (!list || !det) return;
  if (OP.sel) { list.hidden = true; det.hidden = false; renderOppTeam(); return; }
  list.hidden = false; det.hidden = true;
  var by = {}; _opGames().forEach(function(m) { (by[m.Opponent] = by[m.Opponent] || []).push(m); });
  var rows = Object.keys(by).map(function(n) { var ms = by[n], r = _opRec(ms); r.name = n; r.last = ms[ms.length - 1].Date; r.form = ms.slice(-5).map(resKey); return r; });
  var q = OP.q.trim().toLowerCase(), shown = rows.filter(function(r) { return !q || r.name.toLowerCase().indexOf(q) >= 0; });
  var S = { played: function(a, b) { return b.n - a.n || a.name.localeCompare(b.name); }, best: function(a, b) { return (b.n >= 5) - (a.n >= 5) || b.pct - a.pct || b.n - a.n; }, toughest: function(a, b) { return (b.n >= 5) - (a.n >= 5) || a.pct - b.pct || b.n - a.n; }, recent: function(a, b) { return a.last < b.last ? 1 : a.last > b.last ? -1 : b.n - a.n; }, az: function(a, b) { return a.name.localeCompare(b.name); } };
  shown.sort(S[OP.sort]);
  var chips = [['played', 'Most played'], ['best', 'Best record'], ['toughest', 'Toughest'], ['recent', 'Recent'], ['az', 'A–Z']];
  var el = document.getElementById('op-list'), focus = document.activeElement && document.activeElement.id === 'op-q';
  el.innerHTML = '<div class="op-tools"><div class="fx-seg op-chips">' + chips.map(function(c) { return '<button data-s="' + c[0] + '"' + (OP.sort === c[0] ? ' class="on"' : '') + '>' + c[1] + '</button>'; }).join('') + '</div>' +
    '<input id="op-q" class="op-search" type="search" placeholder="Search ' + rows.length + ' clubs" value="' + _esc(OP.q) + '" aria-label="Search opponents"></div>' +
    '<div class="op-legend"><span><i class="op-k op-good"></i>We win half or more</span><span><i class="op-k op-mid"></i>35–49%</span><span><i class="op-k op-bad"></i>Under 35%</span></div>' +
    (shown.length ? '<div class="op-grid">' + shown.map(function(r) {
      return '<button class="op-tile op-' + _opTone(r.pct) + '" data-o="' + _esc(r.name) + '"><span class="op-tile-top">' + _opCrest(r.name) + '<b class="op-pct">' + r.pct + '%</b></span>' +
        '<span class="op-tile-name">' + _esc(r.name) + '</span><span class="op-tile-sub">' + r.n + ' game' + (r.n === 1 ? '' : 's') + ' · ' + r.W + '-' + r.L + '-' + r.D + '</span>' +
        '<span class="op-sub">' + r.form.map(_opDot).join('') + '<small>last ' + _shortDate(r.last) + '</small></span></button>';
    }).join('') + '</div>' : '<p class="fx-empty">No clubs match.</p>');
  var qi = document.getElementById('op-q');
  qi.oninput = function() { OP.q = this.value; var pos = this.selectionStart; renderOpponents(); var n = document.getElementById('op-q'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} };
  if (focus) qi.focus();
  el.querySelectorAll('.op-chips button').forEach(function(b) { b.onclick = function() { OP.sort = b.dataset.s; renderOpponents(); }; });
  el.querySelectorAll('[data-o]').forEach(function(b) { b.onclick = function() { openOppDetail(b.dataset.o); }; });
}

// margins as numbers, so games can be ranked: runs as they are, wickets worth 12 runs each
function _opMargin(m) { var s = _mcMargin(m), n = parseInt((s.match(/\d+/) || [0])[0], 10); return { txt: s, n: n, v: /run/.test(s) ? n : /wicket/.test(s) ? n * 12 : null }; }
function _opScore(r, w) { return _fxNum(r) ? r + (w < 10 ? '/' + w : '') : '–'; }
function renderOppTeam() {
  var name = OP.sel, ms = _opGames(name), el = document.getElementById('op-detail');
  var back = '<a href="#" class="op-back">‹ All opponents</a>';
  if (!ms.length) {
    var ever = CRICKET_DATA.matches.some(function(m) { return m.Opponent === name; });
    el.innerHTML = back + '<header class="op-mast">' + _opCrest(name) + '<div class="op-mast-t"><small>Scouting report</small><h1>' + _esc(name) + '</h1></div></header><p class="fx-empty">' + (ever ? 'We’ve no games against them ' + _esc(yxIn()) + '. <button type="button" class="wx-chip" onclick="setFilters([], [])">Show every season</button>' : 'We’ve no games against them on record.') + '</p><div id="op-league"></div>'; scoutLeague(name, document.getElementById('op-league')); el.querySelector('.op-back').onclick = function(e) { e.preventDefault(); OP.sel = null; renderOpponents(); }; return; }
  var r = _opRec(ms), first = ms[0].Date, last = ms[ms.length - 1], keys = {}; ms.forEach(function(m) { keys[m.Date + '|' + m.Team] = 1; });
  var avg = function(f) { var v = ms.map(function(m) { return m[f]; }).filter(_fxNum); return v.length ? Math.round(v.reduce(function(a, b) { return a + b; }, 0) / v.length) : null; };
  var lastTxt = (last.Result === 'W' ? 'won' : last.Result === 'L' ? 'lost' : isTie(last) ? 'tied' : 'drawn') + (_mcMargin(last) ? ' ' + _mcMargin(last) : '');
  // ── head to head: their side comes from the opposition scorecards, when those are loaded
  var detail = typeof sdHasDetail === 'function' && sdHasDetail(), ob = detail ? sdRows('opp_batting').filter(function(x) { return x.Opponent === name && keys[x.Date + '|' + x.Team]; }) : [], ow = detail ? sdRows('opp_bowling').filter(function(x) { return x.Opponent === name && keys[x.Date + '|' + x.Team]; }) : [];
  var ub = CRICKET_DATA.batting.filter(function(x) { return keys[x.Date + '|' + x.Team] && _fxNum(x.Runs); }), uw = CRICKET_DATA.bowling.filter(function(x) { return keys[x.Date + '|' + x.Team] && _fxNum(x.Wickets); });
  var top = function(arr, f) { return arr.slice().sort(f)[0]; };
  var hiUs = top(ms.filter(function(m) { return _fxNum(m['Runs Scored']); }), function(a, b) { return b['Runs Scored'] - a['Runs Scored']; }), hiThem = top(ms.filter(function(m) { return _fxNum(m['Runs Conceded']); }), function(a, b) { return b['Runs Conceded'] - a['Runs Conceded']; });
  var biU = top(ub, function(a, b) { return b.Runs - a.Runs; }), biT = top(ob.filter(function(x) { return _fxNum(x.Runs); }), function(a, b) { return b.Runs - a.Runs; });
  var bwU = top(uw, function(a, b) { return b.Wickets - a.Wickets || a.Runs - b.Runs; }), bwT = top(ow.filter(function(x) { return _fxNum(x.Wickets); }), function(a, b) { return b.Wickets - a.Wickets || (a.Runs || 0) - (b.Runs || 0); });
  var h2h = [['Wins', r.W, r.L, r.W, r.L], ['Average score', avg('Runs Scored'), avg('Runs Conceded'), avg('Runs Scored'), avg('Runs Conceded')],
    ['Highest total', hiUs && hiUs['Runs Scored'], hiThem && hiThem['Runs Conceded'], hiUs && hiUs['Runs Scored'], hiThem && hiThem['Runs Conceded'], hiUs && _shortDate(hiUs.Date), hiThem && _shortDate(hiThem.Date)]];
  if (detail && biT) h2h.push(['Best innings', biU ? biU.Runs + (_fxNotOut(biU) ? '*' : '') : '–', biT.Runs + (/not out/i.test(biT.Dismissal || '') ? '*' : ''), biU ? biU.Runs : 0, biT.Runs, biU && biU.Batter, biT.Batter]);
  if (detail && bwT) h2h.push(['Best bowling', bwU ? bwU.Wickets + '-' + bwU.Runs : '–', bwT.Wickets + '-' + (bwT.Runs || 0), bwU ? bwU.Wickets : 0, bwT.Wickets, bwU && bwU.Bowler, bwT.Bowler]);
  if (detail && ob.length) h2h.push(['50+ scores', ub.filter(function(x) { return x.Runs >= 50; }).length, ob.filter(function(x) { return x.Runs >= 50; }).length, ub.filter(function(x) { return x.Runs >= 50; }).length, ob.filter(function(x) { return x.Runs >= 50; }).length]);
  var bar = function(v, t) { return Math.round(100 * (v || 0) / ((t || 0) || 1)); };
  var sb = '<section class="op-sb"><div class="op-sb-head"><div class="op-sb-side op-sb-us"><div><b>Hessle</b><small>' + _esc((typeof teamFilterLabel === 'function' && teamFilterLabel()) || 'all XIs') + '</small></div><img src="logo.png" alt="Hessle CC"></div>' +
    '<div class="op-sb-mid"><small>HEAD TO HEAD</small><b>' + r.n + ' games</b><span>since ' + _shortDate(first) + (r.D ? ' · ' + drawnText(ms) : '') + '</span></div>' +
    '<div class="op-sb-side op-sb-them">' + _opCrest(name) + '<div><b>' + _esc(name) + '</b><small>opponent</small></div></div></div><div class="op-sb-rows">' +
    h2h.map(function(x) { var tot = (+x[3] || 0) + (+x[4] || 0);
      return '<div class="op-sb-row"><div class="op-sb-l"><span class="op-sb-v"><b>' + (x[1] == null ? '–' : x[1]) + '</b>' + (x[5] ? '<small>' + _esc(x[5]) + '</small>' : '') + '</span><span class="op-sb-bar"><i style="width:' + bar(x[3], tot) + '%"></i></span></div>' +
        '<div class="op-sb-lab">' + x[0] + '</div><div class="op-sb-r"><span class="op-sb-bar"><i style="width:' + bar(x[4], tot) + '%"></i></span><span class="op-sb-v"><b>' + (x[2] == null ? '–' : x[2]) + '</b>' + (x[6] ? '<small>' + _esc(x[6]) + '</small>' : '') + '</span></div></div>'; }).join('') +
    '</div></section>';
  // ── win rate by season
  var years = {}; ms.forEach(function(m) { (years[m.Date.slice(0, 4)] = years[m.Date.slice(0, 4)] || []).push(m); });
  var Y = Object.keys(years).sort(), lastY = Y[Y.length - 1], lastW = years[lastY].filter(function(m) { return m.Result === 'W'; }).length;
  var chart = '<div class="op-card op-season"><div class="op-card-h"><h3>Season by season</h3><small>one square a game</small></div>' +
    '<p class="op-sq-key" aria-hidden="true"><span><i class="W"></i>won</span><span><i class="L"></i>lost</span><span><i class="D"></i>drawn or tied</span></p><ol class="op-sq">' +
    Y.map(function(y) { var g = years[y], w = g.filter(function(m) { return m.Result === 'W'; }).length, l = g.filter(function(m) { return m.Result === 'L'; }).length;
      return '<li class="op-sq-row"><span class="op-sq-y">' + y + '</span><span class="op-sq-g" role="img" aria-label="' + y + ': won ' + w + ', lost ' + l + (g.length - w - l ? ', ' + drawnText(g) : '') + '">' +
        g.map(function(m) { return '<i class="' + (m.Result === 'W' || m.Result === 'L' ? m.Result : 'D') + '"></i>'; }).join('') + '</span><small>' + w + ' of ' + g.length + '</small></li>'; }).join('') + '</ol></div>';
  // ── key facts, all worked out from the games
  var facts = [], h = _opRec(ms.filter(function(m) { return m['Home/Away'] === 'Home'; })), a = _opRec(ms.filter(function(m) { return m['Home/Away'] === 'Away'; }));
  if (h.n >= 3 && a.n >= 3 && Math.abs(h.pct - a.pct) >= 8) facts.push('<b>Better ' + (h.pct > a.pct ? 'at home' : 'away') + '.</b> ' + a.pct + '% won at their ground, ' + h.pct + '% at Livingstone Road.');
  else if (h.n && a.n) facts.push('<b>Home or away, much the same.</b> ' + h.pct + '% won at home, ' + a.pct + '% away.');
  var sc = Y.map(function(y) { return years[y].reduce(function(s, m) { return s + (m.Result === 'W' ? 1 : m.Result === 'L' ? -1 : 0); }, 0); }), best = null;
  for (var i = 0; i < Y.length; i++) { var s = 0, g = 0; for (var j = i; j < Y.length; j++) { s += sc[j]; g += years[Y[j]].length; if (j > i && g >= 6 && (!best || s > best.s)) best = { i: i, j: j, s: s, g: g }; } }
  if (best && best.s >= 3) { var bw = 0; for (var k = best.i; k <= best.j; k++) bw += years[Y[k]].filter(function(m) { return m.Result === 'W'; }).length;
    var rest = ms.filter(function(m) { var y = m.Date.slice(0, 4); return y > Y[best.j]; }), rw = rest.filter(function(m) { return m.Result === 'W'; }).length;
    facts.push('<b>The good years.</b> ' + bw + ' wins from ' + best.g + ' in ' + Y[best.i] + '–' + Y[best.j].slice(2) + (rest.length >= 4 ? ', ' + rw + ' from ' + rest.length + ' since.' : '.')); }
  var dec = ms.filter(function(m) { return (m.Result === 'W' || m.Result === 'L') && /^(Bat|Field)$/.test(m['Bat/Field First'] || ''); }), bfw = dec.filter(function(m) { return (m['Bat/Field First'] === 'Bat') === (m.Result === 'W'); }).length;
  if (dec.length >= 6) { var pc = Math.round(100 * bfw / dec.length); facts.push('<b>' + (pc >= 60 ? 'Bat first.' : pc <= 40 ? 'Chase.' : 'The toss makes little difference.') + '</b> The side batting first won ' + bfw + ' of ' + dec.length + '.'); }
  var mg = ms.map(function(m) { return { m: m, g: _opMargin(m) }; }).filter(function(x) { return x.g.v != null; });
  var bigW = mg.filter(function(x) { return x.m.Result === 'W'; }).sort(function(p, q2) { return q2.g.v - p.g.v; })[0], bigL = mg.filter(function(x) { return x.m.Result === 'L'; }).sort(function(p, q2) { return q2.g.v - p.g.v; })[0];
  if (bigW || bigL) facts.push((bigW ? '<b>Biggest win:</b> ' + _opScore(bigW.m['Runs Scored'], bigW.m['Wickets Lost']) + ' v ' + _opScore(bigW.m['Runs Conceded'], bigW.m['Wickets Taken']) + ', ' + _shortDate(bigW.m.Date) + '. ' : '') + (bigL ? '<b>Heaviest defeat:</b> ' + _opScore(bigL.m['Runs Scored'], bigL.m['Wickets Lost']) + ' v ' + _opScore(bigL.m['Runs Conceded'], bigL.m['Wickets Taken']) + ', ' + _shortDate(bigL.m.Date) + '.' : ''));
  var factBox = '<div class="op-card op-facts"><h3>The key facts</h3><ul>' + facts.map(function(f) { return '<li>' + f + '</li>'; }).join('') + '</ul></div>';
  // ── leaders
  var bat = {}, bowl = {};
  ub.forEach(function(x) { if (x.Dismissal === 'DNB') return; var o = bat[x.Batter] = bat[x.Batter] || { runs: 0, inn: 0, out: 0, hs: 0 }; o.runs += x.Runs; o.inn++; if (!_fxNotOut(x)) o.out++; o.hs = Math.max(o.hs, x.Runs); });
  uw.forEach(function(x) { var o = bowl[x.Bowler] = bowl[x.Bowler] || { wk: 0, runs: 0, g: 0 }; o.wk += x.Wickets; o.runs += _fxNum(x.Runs) ? x.Runs : 0; o.g++; });
  var li = function(p, big, unit, sub, link) { return '<div class="op-li"><div>' + (link ? sdLink(p) : '<span class="op-nm">' + _esc(p) + '</span>') + '<small>' + sub + '</small></div><b>' + big + ' <small>' + unit + '</small></b></div>'; };
  var runs = Object.keys(bat).sort(function(x, y) { return bat[y].runs - bat[x].runs; }).slice(0, 4).map(function(p) { var o = bat[p]; return li(p, o.runs, 'runs', o.inn + ' inns · avg ' + (o.out ? (o.runs / o.out).toFixed(1) : '–') + ' · HS ' + o.hs, 1); }).join('');
  var wk = Object.keys(bowl).filter(function(p) { return bowl[p].wk; }).sort(function(x, y) { return bowl[y].wk - bowl[x].wk || bowl[x].runs - bowl[y].runs; }).slice(0, 4).map(function(p) { var o = bowl[p]; return li(p, o.wk, 'wkts', o.g + ' games · avg ' + (o.runs / o.wk).toFixed(1), 1); }).join('');
  var dz = '';
  // the last three seasons we met them (in what's picked), so it's players who might still be there
  var from = String(+last.Date.slice(0, 4) - 2), dzYrs = Y.filter(function(y) { return y >= from; });
  if (detail) {
    var tb = {}, tw = {}, late = function(x) { return x.Date.slice(0, 4) >= from; };
    ob.filter(late).forEach(function(x) { if (!_fxNum(x.Runs)) return; var o = tb[x.Batter] = tb[x.Batter] || { runs: 0, inn: 0, hs: 0 }; o.runs += x.Runs; o.inn++; o.hs = Math.max(o.hs, x.Runs); });
    ow.filter(late).forEach(function(x) { if (!_fxNum(x.Wickets)) return; var o = tw[x.Bowler] = tw[x.Bowler] || { wk: 0, runs: 0, g: 0 }; o.wk += x.Wickets; o.runs += x.Runs || 0; o.g++; });
    var tB = Object.keys(tb).sort(function(x, y) { return tb[y].runs - tb[x].runs; }).slice(0, 2).map(function(p) { return { p: p, s: tb[p].runs, html: li(p, tb[p].runs, 'runs', tb[p].inn + ' inns · HS ' + tb[p].hs) }; });
    var tW = Object.keys(tw).filter(function(p) { return tw[p].wk; }).sort(function(x, y) { return tw[y].wk - tw[x].wk; }).slice(0, 2).map(function(p) { return { html: li(p, tw[p].wk, 'wkts', tw[p].g + ' games · avg ' + (tw[p].runs / tw[p].wk).toFixed(1)) }; });
    dz = tB.concat(tW).map(function(x) { return x.html; }).join('');
  }
  var leaders = '<div class="op-three"><div class="op-card"><h3>Our runs</h3>' + (runs || '<p class="fx-empty">None yet.</p>') + '</div><div class="op-card"><h3>Our wickets</h3>' + (wk || '<p class="fx-empty">None yet.</p>') + '</div>' +
    '<div class="op-card op-danger"><h3>Their danger men <small>against us, ' + dzYrs[0] + (dzYrs.length > 1 ? '–' + dzYrs[dzYrs.length - 1].slice(2) : '') + '</small></h3>' + (dz || '<p class="fx-empty">' + (detail ? 'No scorecards of theirs on record.' : 'Loading their scorecards…') + '</p>') + '</div></div>';
  // ── every meeting
  var mo = {}; (CRICKET_DATA.motm || []).forEach(function(x) { mo[x.Date + '|' + x.Team] = x.MOTM; });
  var rev = ms.slice().reverse(), shown = OP.all ? rev : rev.slice(0, 8);
  var games = '<div class="op-card"><div class="op-card-h"><h3>' + (OP.all ? 'Every meeting' : 'Recent meetings') + '</h3><small>tap a game for its scorecard</small></div><div class="table-wrap"><table class="m-cards op-games"><thead><tr><th>Date</th><th>XI</th><th>Ground</th><th>Result</th><th>Hessle</th><th>' + _esc(name) + '</th><th>Margin</th><th>MoTM</th></tr></thead><tbody>' +
    shown.map(function(m) { return '<tr class="wx-click" data-mc="' + _esc(m.Date + '|' + m.Team + '|' + m.Opponent) + '"><td>' + _shortDate(m.Date) + '</td><td>' + _esc(m.Team) + ' XI</td><td>' + (m['Home/Away'] === 'Home' ? 'Home' : 'Away') + '</td><td><b class="r-' + m.Result + '">' + m.Result + '</b></td><td>' + _opScore(m['Runs Scored'], m['Wickets Lost']) + '</td><td>' + _opScore(m['Runs Conceded'], m['Wickets Taken']) + '</td><td>' + _esc(_mcMargin(m) || '–') + '</td><td>' + (mo[m.Date + '|' + m.Team] ? sdLink(mo[m.Date + '|' + m.Team]) : '–') + '</td></tr>'; }).join('') +
    '</tbody></table></div>' + (rev.length > 8 ? '<button class="wx-chip op-more">' + (OP.all ? 'Show recent only' : 'See all ' + rev.length + ' games') + '</button>' : '') + '</div>';
  el.innerHTML = back +
    '<header class="op-mast">' + _opCrest(name) + '<div class="op-mast-t"><small>Scouting report' + (r.n >= 20 ? ' · a regular rival' : '') + '</small><h1>' + _esc(name) + '</h1></div>' +
    '<div class="op-mast-n"><div class="op-box"><small>Our record, ' + r.n + ' game' + (r.n === 1 ? '' : 's') + '</small><b><span class="up">' + r.W + '</span>–<span class="dn">' + r.L + '</span></b>' + (r.D ? '<small> · ' + r.D + ' drawn</small>' : '') + '</div>' +
    '<div class="op-box"><small>In ' + lastY + '</small><b>' + lastW + ' of ' + years[lastY].length + '</b><small> won</small></div></div>' +
    '<p class="op-mast-l">Last met ' + _shortDate(last.Date) + ' · <b class="r-' + _esc(last.Result) + '">' + _esc(lastTxt) + '</b> · ' + _esc(last.Team) + ' XI, ' + (last['Home/Away'] === 'Home' ? 'home' : 'away') + '</p></header>' +
    '<div id="op-league"></div><h2 class="op-hist">Our history with ' + _esc(name) + '</h2>' + sb + '<div class="op-two">' + chart + factBox + '</div>' + leaders + games +
    '<details class="op-card op-their"><summary>All their players against us</summary><div id="opp-players-content"></div></details>';
  el.querySelector('.op-back').onclick = function(e) { e.preventDefault(); closeOppDetail(); window.scrollTo(0, 0); };
  var more = el.querySelector('.op-more'); if (more) more.onclick = function() { OP.all = !OP.all; renderOppTeam(); };
  scoutLeague(name, document.getElementById('op-league'));
  window._opForce = name;
  var det = el.querySelector('.op-their'); det.ontoggle = function() { if (det.open) { try { renderOppPlayers(); } catch (e) {} } };
  el.onclick = function(e) { var t = e.target.closest('[data-mc]'); if (t && !e.target.closest('a')) { var q = t.dataset.mc.split('|'); openMatchCentre(q[0], q[1], q[2]); } };
}
// links from elsewhere (search, Match Centre, profiles) open the club's page
// the club goes in the address (?page=opponents&opponent=...), so its page can be shared, reloaded and gone back from
openOppDetail = function(name, xi) { var ap = document.querySelector('.page.active'); if (!ap || ap.id !== 'page-opponents') showPage('opponents', null); _opOpen(name, xi); updateURL({ page: 'opponents', opponent: name }); };
closeOppDetail = function() { OP.sel = null; renderOpponents(); updateURL({ page: 'opponents', opponent: null }); };
filterOppSearch = function(q) { OP.q = q || ''; renderOpponents(); };

