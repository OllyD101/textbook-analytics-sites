// ════ Home search, part 2: questions about teams, clubs, games, awards and comparing players ════
var HBX = {};
function _hbNorm(s) { return ' ' + String(s || '').toLowerCase().replace(/[‘’`']/g, '').replace(/[^a-z0-9&* ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' '; }
function _hbIndex() {
  if (HBX.ready) return HBX;
  var D = CRICKET_DATA, ps = {};
  D.batting.forEach(function(r) { ps[r.Batter] = 1; }); D.bowling.forEach(function(r) { ps[r.Bowler] = 1; }); (D.fielding || []).forEach(function(r) { ps[r.Fielder] = 1; });
  NOT_PLAYERS.forEach(function(n) { delete ps[n]; }); delete ps['']; delete ps['undefined'];
  HBX.players = Object.keys(ps).filter(Boolean);
  var sur = {}; HBX.players.forEach(function(p) { var w = p.toLowerCase().split(/\s+/); var s = w[w.length - 1]; (sur[s] = sur[s] || []).push(p); });
  HBX.sur = sur;
  HBX.clubs = Array.from(new Set(D.matches.map(function(m) { return m.Opponent; })));
  var first = {}; HBX.clubs.forEach(function(c) { var k = _hbNorm(c.replace(/\b(CC|Cricket Club)\b/gi, '')).trim(); var f = k.split(' ')[0]; (first[f] = first[f] || []).push(c); });
  HBX.clubFirst = first;
  HBX.ready = true; return HBX;
}
// who and what the question names
function _hbSpot(v) {
  var X = _hbIndex(), t = _hbNorm(v), out = { players: [], club: null, xi: null, years: null, t: t };
  // players: full names first (longest first), then a surname only one player has
  var taken = t;
  X.players.slice().sort(function(a, b) { return b.length - a.length; }).forEach(function(p) { var k = _hbNorm(p); if (taken.indexOf(k) !== -1) { out.players.push(p); taken = taken.replace(k, ' '); } });
  taken.split(' ').forEach(function(w) { if (w.length >= 4 && X.sur[w] && X.sur[w].length === 1 && out.players.indexOf(X.sur[w][0]) === -1 && !X.clubFirst[w]) out.players.push(X.sur[w][0]); });
  // club: the full name, else a first word that only one club has
  var best = null;
  X.clubs.forEach(function(c) { var k = _hbNorm(c.replace(/\b(CC|Cricket Club)\b/gi, '')); if (k.trim() && t.indexOf(k) !== -1 && (!best || k.length > best.k.length)) best = { c: c, k: k }; });
  if (best) out.club = best.c;
  else t.split(' ').some(function(w) { if (w.length >= 4 && X.clubFirst[w] && X.clubFirst[w].length === 1 && !X.sur[w]) { out.club = X.clubFirst[w][0]; return true; } return false; });
  var xm = t.match(/ (1st|2nd|3rd|4th) (?!innings|wicket|wkt)/) || t.match(/ (first|second|third|fourth) (xi|team|11|eleven|string) /);   // "batting first" isn't the 1st XI
  if (xm) out.xi = { first: '1st', second: '2nd', third: '3rd', fourth: '4th' }[xm[1]] || xm[1];
  var season = _hbSeason(), ym = t.match(/ (20\d\d) /g);
  if (/ (this|current) (season|year) /.test(t)) out.years = [season];
  else if (/ (last|previous) (season|year) /.test(t)) out.years = [String(+season - 1)];
  else if (/ since (20\d\d) /.test(t)) { var s = +t.match(/ since (20\d\d) /)[1]; out.years = []; for (var y = s; y <= +season; y++) out.years.push(String(y)); }
  else if (ym) out.years = ym.map(function(x) { return x.trim(); });
  return out;
}
function _hbGames(sp) {
  return getFiltered(CRICKET_DATA.matches).filter(function(m) {
    return (!sp.club || m.Opponent === sp.club) && (!sp.xi || m.Team === sp.xi) && (!sp.years || sp.years.indexOf(m.Date.slice(0, 4)) !== -1);
  }).sort(function(a, b) { return a.Date < b.Date ? 1 : a.Date > b.Date ? -1 : XI_ORDER.indexOf(a.Team) - XI_ORDER.indexOf(b.Team); });
}
function _hbScope(sp) { return [sp.xi ? sp.xi + ' XI' : '', sp.club ? 'v ' + sp.club : '', sp.years ? (sp.years.length > 1 ? sp.years[0] + '–' + sp.years[sp.years.length - 1] : sp.years[0]) : 'all seasons'].filter(Boolean).join(' · '); }
function _hbRes(r) { return '<span class="mt-res mt-res-' + (r === 'W' || r === 'L' ? r : 'D') + ' sm">' + (r === 'W' || r === 'L' ? r : 'D') + '</span>'; }
function _hbGameRow(m, extra) {
  return '<button type="button" class="hb-gr" data-mc="' + _esc(m.Date + '|' + m.Team + '|' + m.Opponent) + '"><span class="hb-gd">' + _shortDate(m.Date) + '<small style="color:' + (MT_XIC[m.Team] || '#a8b3bd') + '">' + _esc(m.Team) + ' XI</small></span>' +
    '<span class="hb-go2">' + (crestHTML(m.Opponent, 'crest-xs') || '<span class="mt-nocrest"></span>') + '<span>' + _esc(String(m.Opponent).replace(/ CC$/, '')) + '</span></span>' +
    '<span class="hb-gs">' + (extra || (m['Runs Scored'] + '/' + m['Wickets Lost'] + ' <i>v</i> ' + m['Runs Conceded'] + '/' + m['Wickets Taken'])) + '</span>' + _hbRes(m.Result) + '</button>';
}
function _hbCard(eye, sub, body, foot) {
  return '<div class="hb-card"><div class="hb-card-h"><span class="hb-eye2">' + eye + '</span>' + (sub ? '<small>' + _esc(sub) + '</small>' : '') + '</div>' + body + (foot ? '<div class="hb-foot">' + foot + '</div>' : '') + '</div>';
}
function _hbBtn(t, act, val) { return '<button type="button" class="hb-chip' + (act === 'full' || act === 'profile' ? ' strong' : '') + '" data-go="' + act + '"' + (val != null ? ' data-v="' + _esc(val) + '"' : '') + '>' + t + ' ' + _hbIco(HB_I.arrow) + '</button>'; }
function _hbRecord(ms) {
  var r = { W: 0, L: 0, D: 0 }; ms.forEach(function(m) { if (m.Result === 'W') r.W++; else if (m.Result === 'L') r.L++; else r.D++; });
  var n = ms.length, p = n ? Math.round(100 * r.W / n) : 0;
  return '<div class="hb-rec"><div><b>' + n + '</b><small>played</small></div><div><b class="w">' + r.W + '</b><small>won</small></div><div><b class="l">' + r.L + '</b><small>lost</small></div><div><b>' + r.D + '</b><small>other</small></div><div><b>' + p + '%</b><small>won</small></div></div>' +
    '<div class="mt-wlbar" style="margin:10px 0 4px"><i style="width:' + (100 * r.W / Math.max(1, n)).toFixed(1) + '%;background:#3fb06a"></i><i style="width:' + (100 * r.D / Math.max(1, n)).toFixed(1) + '%;background:#6e7681"></i><i style="width:' + (100 * r.L / Math.max(1, n)).toFixed(1) + '%;background:#e5484d"></i></div>';
}
// a player's numbers, with the same filters as the rest of the site, optionally against one club or in some seasons
function _hbPStats(p, sp) {
  var ok = function(r) { return (!sp || !sp.club || r.Opponent === sp.club) && (!sp || !sp.xi || r.Team === sp.xi) && (!sp || !sp.years || sp.years.indexOf(r.Date.slice(0, 4)) !== -1); };
  var bat = getFiltered(CRICKET_DATA.batting).filter(function(r) { return r.Batter === p && ok(r) && typeof r.Runs === 'number' && r.Dismissal !== 'DNB'; });
  var bowl = getFiltered(CRICKET_DATA.bowling).filter(function(r) { return r.Bowler === p && ok(r); });
  var s = { inns: bat.length, runs: 0, outs: 0, hs: null, wk: 0, rc: 0, best: null, ct: 0, motm: 0, games: new Set() };
  bat.forEach(function(r) { s.runs += r.Runs; if (!/not out/i.test(r.Dismissal || '')) s.outs++; if (!s.hs || r.Runs > s.hs.Runs) s.hs = r; s.games.add(r.Date + '|' + r.Team); });
  bowl.forEach(function(r) { var w = r.Wickets || 0, rr = r.Runs || 0; s.wk += w; s.rc += rr; if (!s.best || w > (s.best.Wickets || 0) || (w === (s.best.Wickets || 0) && rr < (s.best.Runs || 0))) s.best = r; s.games.add(r.Date + '|' + r.Team); });
  getFiltered(CRICKET_DATA.fielding || []).forEach(function(r) { if (r.Fielder === p && ok(r)) { if (/caught/i.test(r.Dismissal || '')) s.ct++; s.games.add(r.Date + '|' + r.Team); } });
  getFiltered(CRICKET_DATA.keeping || []).forEach(function(r) { if (r.Keeper === p && ok(r)) { if (/caught/i.test(r.Dismissal || '')) s.ct++; s.games.add(r.Date + '|' + r.Team); } });
  getFiltered(CRICKET_DATA.motm || []).forEach(function(r) { if (r.MOTM === p && ok(r)) s.motm++; });
  // games: every game they appear in (batting, bowling, fielding or keeping), as the profile counts them
  var G = fxGames(), mk = {}; CRICKET_DATA.matches.forEach(function(m) { mk[m.Date + '|' + m.Team] = m; });
  var keep = new Set(getFiltered(CRICKET_DATA.matches.concat(CRICKET_DATA.abandoned || [])).map(function(m) { return m.Date + '|' + m.Team; }));
  Object.keys(G).forEach(function(k) { if (!G[k].players.has(p) || !keep.has(k)) return; var m = mk[k]; if (m ? ok(m) : ok({ Date: G[k].date, Team: G[k].team })) s.games.add(k); });
  s.g = s.games.size; s.avg = s.outs ? s.runs / s.outs : null; s.bavg = s.wk ? s.rc / s.wk : null;
  s.hsTxt = s.hs ? s.hs.Runs + (/not out/i.test(s.hs.Dismissal || '') ? '*' : '') : '–';
  s.bestTxt = s.best && s.best.Wickets ? s.best.Wickets + '/' + (s.best.Runs || 0) : '–';
  return s;
}
function _hbPlayerCard(p, sp) {
  var s = _hbPStats(p, sp), scoped = sp && (sp.club || sp.years || sp.xi);
  if (!s.g) return _hbCard('PLAYER', p, '<p class="hb-note">' + _esc(p) + ' has no games ' + (scoped ? _esc(_hbScope(sp)) : 'with these filters') + '.</p>', _hbBtn('Open profile', 'profile', p));
  var tiles = [['Games', s.g], ['Runs', s.runs, s.avg != null ? 'avg ' + s.avg.toFixed(1) : ''], ['High score', s.hsTxt, s.hs && sp && sp.club ? '' : (s.hs ? 'v ' + String(s.hs.Opponent).replace(/ CC$/, '') : '')],
    ['Wickets', s.wk, s.bavg != null ? 'avg ' + s.bavg.toFixed(1) : ''], ['Best', s.bestTxt], ['Catches', s.ct], ['MoTM', s.motm]];
  var body = '<div class="hb-top">' + _hbFace(p, 'lg') + '<div><div class="hb-topv"><span style="font-size:1.25rem">' + _esc(p) + '</span></div><small>' + _esc(scoped ? _hbScope(sp) : 'Career' + (yearFilterLabel() || teamFilterLabel() ? ' (with the filters at the top)' : '')) + '</small></div></div>' +
    '<div class="hb-tiles">' + tiles.map(function(x) { return '<div><small>' + x[0] + '</small><b>' + x[1] + '</b>' + (x[2] ? '<small class="hb-dim">' + _esc(x[2]) + '</small>' : '') + '</div>'; }).join('') + '</div>';
  if (sp && sp.club) {
    var ms = _hbGames({ club: sp.club, xi: sp.xi, years: sp.years }).filter(function(m) { return s.games.has(m.Date + '|' + m.Team); });
    var bat = {}; getFiltered(CRICKET_DATA.batting).forEach(function(r) { if (r.Batter === p && typeof r.Runs === 'number' && r.Dismissal !== 'DNB') bat[r.Date + '|' + r.Team] = r.Runs + (/not out/i.test(r.Dismissal || '') ? '*' : ''); });
    var bw = {}; getFiltered(CRICKET_DATA.bowling).forEach(function(r) { if (r.Bowler === p && typeof r.Wickets === 'number') bw[r.Date + '|' + r.Team] = r.Wickets + '/' + (r.Runs || 0); });
    body += '<div class="hb-sec" style="padding-left:0">THEIR GAMES V ' + _esc(sp.club.toUpperCase()) + '</div>' + ms.slice(0, 5).map(function(m) { var k = m.Date + '|' + m.Team; return _hbGameRow(m, [bat[k], bw[k]].filter(Boolean).join(' · ') || '—'); }).join('');
  }
  return _hbCard('PLAYER', '', body, _hbBtn('Open profile', 'profile', p) + (sp && sp.club ? _hbBtn(sp.club + ' report', 'club', sp.club) : ''));
}
function _hbCompare(a, b, sp) {
  var A = _hbPStats(a, sp), B = _hbPStats(b, sp);
  var rows = [['Games', A.g, B.g, 1], ['Runs', A.runs, B.runs, 1], ['Batting avg', A.avg, B.avg, 1, 1], ['High score', A.hs ? A.hs.Runs : null, B.hs ? B.hs.Runs : null, 1, 0, A.hsTxt, B.hsTxt],
    ['Wickets', A.wk, B.wk, 1], ['Bowling avg', A.bavg, B.bavg, -1, 1], ['Best', A.best ? A.best.Wickets * 1000 - (A.best.Runs || 0) : null, B.best ? B.best.Wickets * 1000 - (B.best.Runs || 0) : null, 1, 0, A.bestTxt, B.bestTxt],
    ['Catches', A.ct, B.ct, 1], ['MoTM', A.motm, B.motm, 1]];
  var f = function(v, dp, txt) { return txt != null ? txt : v == null ? '–' : dp ? v.toFixed(1) : v; };
  var body = '<div class="hb-cmp-h"><span>' + _hbFace(a, 'lg') + '<b>' + _esc(a) + '</b></span><i>v</i><span>' + _hbFace(b, 'lg') + '<b>' + _esc(b) + '</b></span></div>' +
    rows.map(function(r) {
      var x = r[1], y = r[2], wa = x != null && (y == null || (r[3] > 0 ? x > y : x < y)), wb = y != null && (x == null || (r[3] > 0 ? y > x : y < x));
      return '<div class="hb-cmp-r"><b' + (wa ? ' class="win"' : '') + '>' + f(x, r[4], r[5]) + '</b><small>' + r[0] + '</small><b' + (wb ? ' class="win"' : '') + '>' + f(y, r[4], r[6]) + '</b></div>';
    }).join('');
  return _hbCard('HEAD TO HEAD', sp && (sp.club || sp.years || sp.xi) ? _hbScope(sp) : 'career', body, _hbBtn('Compare in full', 'compare', a + '|' + b));
}
function _hbClubCard(sp) {
  var ms = _hbGames(sp); if (!ms.length) return _hbCard('RESULTS', _hbScope(sp), '<p class="hb-note">No games ' + _esc(_hbScope(sp)) + '.</p>');
  var title = sp.club ? 'Hessle v ' + sp.club : (sp.xi ? sp.xi + ' XI' : 'Hessle') + ' results';
  var body = '<div class="hb-top">' + (sp.club ? (crestHTML(sp.club, 'crest-lg') || '') : '<span class="crest crest-lg"><img src="logo.png" alt=""></span>') + '<div><div class="hb-topv"><span style="font-size:1.2rem">' + _esc(title) + '</span></div><small>' + _esc(_hbScope(sp)) + '</small></div></div>' +
    _hbRecord(ms) + '<div class="hb-sec" style="padding-left:0">' + (ms.length > 5 ? 'LATEST 5' : 'THE GAMES') + '</div>' + ms.slice(0, 5).map(function(m) { return _hbGameRow(m); }).join('');
  return _hbCard('RESULTS', '', body, (sp.club ? _hbBtn('Scouting report', 'club', sp.club) : '') + _hbBtn('All matches', 'page', 'matches'));
}
function _hbTotals(kind, sp) {
  var ms = _hbGames(sp).filter(function(m) { return typeof m['Runs Scored'] === 'number'; }), lab;
  var mg = function(m) { return m['Bat/Field First'] === 'Bat' ? m['Runs Scored'] - m['Runs Conceded'] : null; };
  if (kind === 'avg') {   // the team's average score, first and second
    var side = function(f, l) { var g = ms.filter(function(m) { return m['Bat/Field First'] === f; }); return [l, g.length ? Math.round(g.reduce(function(a, m) { return a + m['Runs Scored']; }, 0) / g.length) : '–', g.length]; };
    var only = / (batting|bat|innings?) first | first innings | setting /.test(sp.t) ? 0 : / (batting|bat) second | second innings | chasing /.test(sp.t) ? 1 : -1, S = [side('Bat', 'Batting first'), side('Field', 'Batting second')];
    if (!ms.length) return _hbCard('ANSWER', 'Average team score', '<p class="hb-note">No games ' + _esc(_hbScope(sp)) + '.</p>');
    return _hbCard('ANSWER', 'Average team score · ' + _hbScope(sp), (only < 0 ? S : [S[only]]).map(function(x) { return '<div class="hb-top"><div><div class="hb-topv"><b>' + x[1] + '</b><span>' + x[0] + '</span></div><small class="hb-dim">' + x[2] + ' games</small></div></div>'; }).join(''), _hbBtn('Team trends', 'page', 'trends'));
  }
  if (kind === 'def') { ms = ms.filter(function(m) { return m.Result === 'W' && m['Bat/Field First'] === 'Bat' && m['Runs Scored'] > m['Runs Conceded']; }).sort(function(a, b) { return a['Runs Scored'] - b['Runs Scored']; }); lab = 'Lowest totals defended'; }
  else if (kind === 'chase') { ms = ms.filter(function(m) { return m.Result === 'W' && m['Bat/Field First'] !== 'Bat' && m['Runs Scored'] > m['Runs Conceded']; }).sort(function(a, b) { return b['Runs Scored'] - a['Runs Scored']; }); lab = 'Highest successful chases'; }
  else if (kind === 'hi') { ms.sort(function(a, b) { return b['Runs Scored'] - a['Runs Scored']; }); lab = 'Highest Hessle totals'; }
  else if (kind === 'lo') { ms = ms.filter(function(m) { return m['Wickets Lost'] >= 10; }).sort(function(a, b) { return a['Runs Scored'] - b['Runs Scored']; }); lab = 'Lowest all-out totals'; }
  else if (kind === 'oppHi') { ms = ms.filter(function(m) { return typeof m['Runs Conceded'] === 'number'; }).sort(function(a, b) { return b['Runs Conceded'] - a['Runs Conceded']; }); lab = 'Most runs conceded'; }
  else if (kind === 'win') { ms = ms.filter(function(m) { return m.Result === 'W' && mg(m) > 0; }).sort(function(a, b) { return mg(b) - mg(a); }); lab = 'Biggest wins by runs'; }
  else { ms = ms.filter(function(m) { return m.Result === 'L' && m['Bat/Field First'] !== 'Bat'; }).sort(function(a, b) { return (b['Runs Conceded'] - b['Runs Scored']) - (a['Runs Conceded'] - a['Runs Scored']); }); lab = 'Heaviest defeats by runs'; }
  if (!ms.length) return _hbCard('ANSWER', lab, '<p class="hb-note">No games ' + _esc(_hbScope(sp)) + '.</p>');
  var val = function(m) { return kind === 'hi' || kind === 'lo' || kind === 'def' || kind === 'chase' ? '<b>' + m['Runs Scored'] + '/' + m['Wickets Lost'] + '</b>' : kind === 'oppHi' ? '<b>' + m['Runs Conceded'] + '/' + m['Wickets Taken'] + '</b>' : kind === 'win' ? '<b>' + mg(m) + ' runs</b>' : '<b>' + (m['Runs Conceded'] - m['Runs Scored']) + ' runs</b>'; };
  var m0 = ms[0];
  var body = '<div class="hb-top"><div><small>' + lab + ', ' + _esc(_hbScope(sp)) + '</small><div class="hb-topv"><b>' + val(m0).replace(/<\/?b>/g, '') + '</b><span>' + _esc(m0.Team) + ' XI v ' + _esc(String(m0.Opponent).replace(/ CC$/, '')) + '</span></div><small class="hb-dim">' + _shortDate(m0.Date) + ' · ' + _esc((m0.Result === 'W' ? 'won ' : m0.Result === 'L' ? 'lost ' : '') + (_mcMargin(m0) || '')) + '</small></div></div>' +
    ms.slice(1, 5).map(function(m) { return _hbGameRow(m, val(m)); }).join('');
  return _hbCard('ANSWER', '', body, _hbBtn('Club records', 'page', 'records'));
}
function _hbAwards(kind, sp) {
  if (kind === 'motm') {
    var mm = {}; getFiltered(CRICKET_DATA.motm || []).forEach(function(r) { if (!r.MOTM || NOT_PLAYERS.has(r.MOTM)) return; if (sp.xi && r.Team !== sp.xi) return; if (sp.years && sp.years.indexOf(String(r.Date).slice(0, 4)) === -1) return; if (sp.club && r.Opponent !== sp.club) return; mm[r.MOTM] = (mm[r.MOTM] || 0) + 1; });
    var L = Object.keys(mm).sort(function(a, b) { return mm[b] - mm[a]; }); if (!L.length) return _hbCard('ANSWER', 'Man of the Match', '<p class="hb-note">No awards ' + _esc(_hbScope(sp)) + '.</p>');
    return _hbCard('ANSWER', 'Man of the Match awards · ' + _hbScope(sp), '<div class="hb-top">' + _hbFace(L[0], 'lg gold') + '<div><div class="hb-topv"><b>' + mm[L[0]] + '</b><span>' + _esc(L[0]) + '</span></div><small class="hb-dim">Man of the Match awards</small></div></div>' +
      L.slice(1, 5).map(function(n, i) { return '<div class="hb-li"><span class="hb-rk">' + (i + 2) + '</span>' + _hbFace(n) + '<span class="hb-ln">' + _esc(n) + '</span><b>' + mm[n] + '</b></div>'; }).join(''), _hbBtn('Awards', 'page', 'awards'));
  }
  if (kind === 'pos') {
    var W = getPlayerOfSeasonWins(), yrs = sp.years || [_hbSeason()], rows = [];
    Object.keys(W).forEach(function(n) { W[n].forEach(function(w) { if (yrs.indexOf(String(w.year)) !== -1 && (!sp.xi || w.team === sp.xi)) rows.push({ n: n, y: String(w.year), t: w.team }); }); });
    rows.sort(function(a, b) { return a.y < b.y ? 1 : a.y > b.y ? -1 : XI_ORDER.indexOf(a.t) - XI_ORDER.indexOf(b.t); });
    if (!rows.length) return _hbCard('ANSWER', 'Player of the Season', '<p class="hb-note">No Player of the Season for ' + _esc(yrs.join(', ')) + ' yet.</p>');
    return _hbCard('PLAYER OF THE SEASON', yrs.length === 1 ? yrs[0] : '', rows.slice(0, 6).map(function(r) { return '<button type="button" class="hb-find" data-go="player" data-v="' + _esc(r.n) + '">' + _hbFace(r.n) + '<span>' + _esc(r.n) + '</span><small style="color:' + (MT_XIC[r.t] || '#a8b3bd') + ';font-weight:700">' + r.t + ' XI' + (yrs.length > 1 ? ' · ' + r.y : '') + '</small></button>'; }).join(''), _hbBtn('Season awards', 'page', 'awards'));
  }
  var P = (CRICKET_DATA.potm || []), yrs2 = sp.years || [_hbSeason()], out = [];
  var MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  P.forEach(function(p) { (p.months || []).forEach(function(m) { var y = m.slice(-4); if (yrs2.indexOf(y) !== -1) out.push({ n: p.player, m: m, k: y + ('0' + (MO.indexOf(m.slice(0, 3)) + 1)).slice(-2) }); }); });
  out.sort(function(a, b) { return a.k < b.k ? -1 : 1; });
  if (!out.length) return _hbCard('ANSWER', 'Player of the Month', '<p class="hb-note">No Player of the Month awards for ' + _esc(yrs2.join(', ')) + '.</p>');
  return _hbCard('PLAYER OF THE MONTH', yrs2.length === 1 ? yrs2[0] : '', out.map(function(r) { return '<button type="button" class="hb-find" data-go="player" data-v="' + _esc(r.n) + '">' + _hbFace(r.n) + '<span>' + _esc(r.n) + '</span><small class="hb-dim">' + _esc(r.m) + '</small></button>'; }).join(''), _hbBtn('Awards', 'page', 'awards'));
}
function _hbLast(sp) {
  var ms = _hbGames(sp); if (!ms.length) return '';
  var d = ms[0].Date, wk = function(iso) { var x = new Date(iso + 'T12:00:00'); x.setDate(x.getDate() - ((x.getDay() + 1) % 7)); return x.toISOString().slice(0, 10); }, k = wk(d);
  var g = sp.xi || sp.club ? ms.slice(0, 1) : ms.filter(function(m) { return wk(m.Date) === k; });
  return _hbCard('LATEST', sp.xi || sp.club ? _hbScope(sp) : 'the last weekend', g.map(function(m) { return _hbGameRow(m); }).join('') + '<p class="hb-note">Tap a game for its scorecard.</p>', _hbBtn('All matches', 'page', 'matches'));
}
// fixtures.csv, loaded once and shared (Home's Next up and the search answer)
function hbFixtures(cb) {
  if (HBX.fxAsked && HBX.fx) return setTimeout(function() { cb(HBX.fx); }, 0);
  (HBX.fxWait = HBX.fxWait || []).push(cb);
  if (HBX.fxAsked) return;
  HBX.fxAsked = true;
  fetch('fixtures.csv', { cache: 'no-store' }).then(function(r) { return r.ok ? r.text() : ''; }).then(hbParseFixtures)
    .catch(function() { return []; }).then(function(fx) { HBX.fx = fx; var w = HBX.fxWait; HBX.fxWait = []; w.forEach(function(f) { try { f(fx); } catch (e) {} }); });
}
// the forms pipeline/fixtures.py accepts: DD/MM/YYYY or YYYY-MM-DD, "1st" or "1st XI", H/A or Home/Away; saved from Excel (BOM, quotes)
function hbParseFixtures(t) {
  var cell = function(v) { return String(v || '').replace(/^\uFEFF/, '').replace(/^"|"$/g, '').trim(); };
  return String(t || '').split(/\r?\n/).slice(1).map(function(l) {
    var c = l.split(',').map(cell); if (c.length < 3) return null;
    var d = c[0], m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(d);
    if (m) d = m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    var ha = { h: 'Home', a: 'Away' }[(c[3] || '').toLowerCase()] || c[3] || '';
    return { date: d, xi: c[1].replace(/\s*xi$/i, ''), opp: c[2], ha: ha };
  }).filter(function(f) { return f && /^\d{4}-\d\d-\d\d$/.test(f.date); }).sort(function(a, b) { return a.date < b.date ? -1 : 1; });
}
function hbToday() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }   // the UK day, not UTC
function _hbNext(sp) {
  var paint = function() {
    var el = document.getElementById('hbNext'); if (!el) return;
    var today = hbToday(), fx = (HBX.fx || []).filter(function(f) { return f.date >= today && (!sp.xi || f.xi === sp.xi) && (!sp.club || _crestKey(f.opp) === _crestKey(sp.club)); }).slice(0, 4);
    el.innerHTML = fx.length ? fx.map(_scNextRow).join('')
      : '<p class="hb-note">No fixtures to show yet. They appear here once the league publishes them, usually around January.</p>';
  };
  hbFixtures(paint);
  return _hbCard('NEXT UP', _hbScope(sp).replace(' · all seasons', '').replace('all seasons', ''), '<div id="hbNext"><p class="hb-note">Looking up the fixtures…</p></div>', '<button type="button" class="hb-chip" onclick="openCalendar()">Add fixtures to your calendar</button>');
}
// what the last weekend's awards were: "who was man of the match last week"
function _hbMotmLast(sp) {
  var ms = _hbGames(sp); if (!ms.length) return _hbLast(sp);
  var end = new Date(ms[0].Date + 'T12:00:00'), g = ms.filter(function(m) { return end - new Date(m.Date + 'T12:00:00') < 3 * 864e5; });
  var by = {}; (CRICKET_DATA.motm || []).forEach(function(r) { by[r.Date + '|' + r.Team] = r.MOTM; });
  return _hbCard('MAN OF THE MATCH', 'the last games played, ' + _shortDate(g[g.length - 1].Date) + (g[0].Date !== g[g.length - 1].Date ? ' – ' + _shortDate(g[0].Date) : ''),
    g.map(function(m) { return _hbGameRow(m, '<b>' + _esc(by[m.Date + '|' + m.Team] || 'Not given') + '</b>'); }).join(''), _hbBtn('Awards', 'page', 'awards'));
}
// "where are the 2nd XI in the league"
function _hbLeague(sp) {
  var y = sp.years && sp.years.length === 1 ? sp.years[0] : '', xis = (sp.xi ? [sp.xi] : _lgXIs()), rows = xis.map(function(x) {
    var R = _lgRows(x, y || leagueCurrentYear(x)), h = R.filter(function(r) { return r.isHessle; })[0]; if (!h) return '';
    return '<button type="button" class="hb-find" data-go="page" data-v="league"><span class="hb-ti sm">' + _hbIco(HB_I.arrow) + '</span><span><b>' + _esc(x) + ' XI: ' + _lgOrd(h.pos) + '</b> of ' + R.length + '</span><small class="hb-dim">' + h.pts + ' points</small></button>';
  }).join('');
  return _hbCard('LEAGUE TABLE', y || _lgCur(), rows || '<p class="hb-note">No table for that.</p>', _hbBtn('Open the tables', 'page', 'league'));
}
function _hbPages(t) {
  var P = [[/ fantasy /, 'Fantasy Cricket', 'href:fantasy.html'], [/ (cards?|hammers collection|packs?) /, 'The Hammers Collection (cards)', 'href:cards.html'], [/ (watch|stream|live stream|youtube|video) /, 'Watch', 'watch'],
    [/ (league|leagues|tables?|standings|division) /, 'League tables', 'league'], [/ (alerts?|notifications?|notify|bell|reminders?) /, 'Notifications', 'alerts'],
    [/ (privacy|remove me|my name|data protection|gdpr) /, 'Privacy, and how to be removed', 'href:privacy.html'], [/ (about|methodology|how it works|glossary|help) /, 'About the figures', 'methodology'],
    [/ (rain|weather) /, 'Weather', 'weather'], [/ (compare|comparison) /, 'Compare two players', 'compare'], [/ (install|app|home screen) /, 'Notifications and the app', 'alerts'],
    [/ (fixtures?|calendar) /, 'Add fixtures to your calendar', 'cal'], [/ (team picker|pick a team|best xi) /, 'Team Picker', 'bestxi']];
  return P.filter(function(p) { return p[0].test(t); }).map(function(p) { return '<button type="button" class="hb-find" data-go="' + (p[2].indexOf('href:') === 0 ? 'href' : p[2] === 'cal' || p[2] === 'alerts' ? p[2] : 'page') + '" data-v="' + _esc(p[2].replace('href:', '')) + '"><span class="hb-ti sm">' + _hbIco(HB_I.arrow) + '</span><span>' + _esc(p[1]) + '</span>' + _hbIco(HB_I.arrow) + '</button>'; }).join('');
}
// the router: work out what kind of question it is
function _hbIntent(v, q) {
  var sp = _hbSpot(v), t = sp.t, html = '';
  var stat = q && q.meas && !q.suggest.length && !q.blocked;
  if (sp.players.length >= 2 && / (v|vs|versus|or|and|compared? to|against|compare) /.test(t) && !stat) return _hbCompare(sp.players[0], sp.players[1], { xi: sp.xi, years: sp.years });
  var recent = / (last|latest|this|at the|on) (week|weekend|saturday|sunday|game|games|match|matches) | (saturday|sunday|weekend|yesterday) /.test(t), motm = / (man|player) of the match | motm | mom /.test(t);
  if (motm && recent && !sp.players.length) return _hbMotmLast(sp);
  // no page counts by week or month: say so rather than answer for all time
  if (/ (yesterday|today|tomorrow|(last|this|next) (week|month)|january|february|march|april|june|july|august|september|october) /.test(t) && !recent && !/ (next|upcoming) | of the month | potm | fixtures? /.test(t))
    return _hbCard('NOT SURE', '', '<p class="hb-note">I can look by season, not by week or month, so I haven’t answered rather than guess.</p>', _hbBtn('All matches', 'page', 'matches'));
  if (motm && / (most|who|top|leader|leaders|awards?) /.test(t) && !sp.players.length) return _hbAwards('motm', sp);
  if (/ player of the (season|year) | pots /.test(t)) return _hbAwards('pos', sp);
  if (/ player of the month | potm /.test(t)) return _hbAwards('potm', sp);
  if (/ (highest|biggest|best|top|most) (team )?(total|team score|team innings|score by the team|innings total)s? /.test(t) && !sp.players.length) return _hbTotals('hi', sp);
  if (/ (lowest|smallest|worst) (team )?(total|score)s? /.test(t) && !sp.players.length) return _hbTotals('lo', sp);
  if (/ (most runs conceded|highest total against|their highest) /.test(t)) return _hbTotals('oppHi', sp);
  if (/ (biggest|largest|best|heaviest) (win|victory|wins) /.test(t)) return _hbTotals('win', sp);
  if (/ (biggest|heaviest|worst|largest) (defeat|loss|losses|beating) /.test(t)) return _hbTotals('loss', sp);
  if (/ (next|upcoming) (game|match|fixture|fixtures|games) | fixtures | when do we play /.test(t)) return _hbNext(sp);
  if (!stat && !sp.players.length && !sp.club && / (league|table|standings|division) /.test(t) && / (where|what position|position|how are|standings|table) /.test(t)) return _hbLeague(sp);
  if ((/ (last|latest|most recent|previous) (game|match|result|results|week|weekend) | how did we do /.test(t) || (recent && / (won|win|lost|result|results|score|scores|beat|get on|did we) /.test(t))) && !sp.players.length && !stat) return _hbLast(sp);
  if (stat) return '';   // a stats question: the Stat Query answer handles it
  if (sp.players.length === 1) return _hbPlayerCard(sp.players[0], sp);
  if (sp.club || / (record|results?|wins?|won|lost|losses|win (rate|percentage)|how many games|played|head to head|h2h) /.test(t) && (sp.xi || sp.years || / (we|hessle|club|team) /.test(t) || / (record|results|win rate|win percentage) /.test(t)))
    return _hbClubCard(sp);
  return '';
}


