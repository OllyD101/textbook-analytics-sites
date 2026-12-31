// ════ Streaks & Ever-presents ════
function _skIn(d, t) { return yearInFilter(d.slice(0, 4)) && teamInFilter(t); }
// two games either side of a season that isn't picked aren't in a row
function _skGap(a, b) { var y = +(a.Date || a.d).slice(0, 4), z = +(b.Date || b.d).slice(0, 4); for (y++; y < z; y++) if (!yearInFilter(String(y))) return true; return false; }
function _skWeekend(iso) { var d = _isoDay(iso), back = (d.getDay() + 1) % 7; d.setDate(d.getDate() - back); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function _skRuns(list, test, gaps) {   // longest and current run of items passing test, with where each starts and ends (a, b = positions in list). gaps: a season that isn't picked breaks a run (this page only)
  var best = { n: 0 }, cur = { n: 0 };
  list.forEach(function(x, i) { if (gaps && i && _skGap(list[i - 1], x)) cur = { n: 0 }; if (test(x)) { if (!cur.n) { cur.from = x; cur.a = i; } cur.n++; cur.to = x; cur.b = i; if (cur.n > best.n) best = { n: cur.n, from: cur.from, to: cur.to, a: cur.a, b: cur.b }; } else cur = { n: 0 }; });
  best.list = list; cur.list = list;
  var all = [], run = null;   // every separate run, not just the longest
  list.forEach(function(x, i) { if (gaps && run && _skGap(list[i - 1], x)) { all.push(run); run = null; } if (test(x)) { if (!run) run = { n: 0, from: x, a: i, list: list }; run.n++; run.to = x; run.b = i; } else if (run) { all.push(run); run = null; } });
  if (run) all.push(run);
  return { best: best, cur: cur, all: all };
}
// every streak on the page can be opened to show the games in it
var SK_REG = [];
function _skReg(kind, title, run, who) { SK_REG.push({ kind: kind, title: title, run: run, who: who }); return SK_REG.length - 1; }
function skOpen(i) {
  var s = SK_REG[i]; if (!s) return;
  var items = s.run.list.slice(s.run.a, s.run.b + 1), mo = {}, D = CRICKET_DATA;
  var matchOf = function(d, t) { return D.matches.find(function(m) { return m.Date === d && m.Team === t; }); };
  var row = function(m, extra) { if (!m) return ''; return '<button class="sk-g" data-mc="' + _esc(m.Date + '|' + m.Team + '|' + m.Opponent) + '"><span class="sk-g-d">' + _shortDate(m.Date) + '<small>' + _esc(m.Team) + ' XI · ' + (m['Home/Away'] === 'Home' ? 'home' : 'away') + '</small></span><span class="sk-g-o">' + _esc(m.Opponent) + '<small>' + (extra || _esc(_mcMargin(m) || '')) + '</small></span><b class="r-' + m.Result + '">' + (resKey(m) || '') + '</b></button>'; };
  var body = '';
  if (s.kind === 'club') body = items.map(function(m) { return row(m); }).join('');
  else if (s.kind === 'weeks') {
    var p = s.who, ws = {}; items.forEach(function(x) { ws[x.d] = 1; });
    var seen = {}, games = [];
    var take = function(r) { var w = _skWeekend(r.Date), k = r.Date + '|' + r.Team; if (!ws[w] || seen[k]) return; seen[k] = 1; games.push(matchOf(r.Date, r.Team)); };
    D.batting.forEach(function(r) { if (r.Batter === p) take(r); }); D.bowling.forEach(function(r) { if (r.Bowler === p) take(r); });
    (D.fielding || []).forEach(function(r) { if (r.Fielder === p) take(r); }); (D.keeping || []).forEach(function(r) { if (r.Keeper === p) take(r); });
    games = games.filter(Boolean).sort(function(a, b) { return a.Date < b.Date ? -1 : 1; });
    var bat = {}, bwl = {}; D.batting.forEach(function(r) { if (r.Batter === p) bat[r.Date + '|' + r.Team] = r; }); D.bowling.forEach(function(r) { if (r.Bowler === p) bwl[r.Date + '|' + r.Team] = r; });
    body = games.map(function(m) { var k = m.Date + '|' + m.Team, b = bat[k], w = bwl[k], bits = [];
      if (b && _fxNum(b.Runs) && b.Dismissal !== 'DNB') bits.push(b.Runs + (_fxNotOut(b) ? '*' : '')); if (w && _fxNum(w.Wickets)) bits.push(w.Wickets + '-' + w.Runs); return row(m, bits.join(' · ')); }).join('');
  } else if (s.kind === 'inns') body = items.map(function(r) { return row(matchOf(r.Date, r.Team), '<b>' + r.Runs + (_fxNotOut(r) ? '*' : '') + '</b>' + (_fxNum(r.Balls) ? ' off ' + r.Balls : '')); }).join('');
  else if (s.kind === 'wkts') body = items.map(function(r) { return row(matchOf(r.Date, r.Team), '<b>' + r.Wickets + '-' + r.Runs + '</b>' + (_fxNum(r.Overs) ? ' off ' + r.Overs : '')); }).join('');
  var ov = document.createElement('div'); ov.className = 'sk-modal'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  ov.innerHTML = '<div class="sk-sheet"><div class="sk-sheet-h"><div><b>' + _esc(s.title) + '</b><small>' + s.run.n + ' in a row · ' + _skSpan(s.run) + '</small></div><button class="sk-x" aria-label="Close">✕</button></div><div class="sk-sheet-b">' + body + '</div><p class="fx-note" style="margin:8px 0 0">Tap a game to open its scorecard.</p></div>';
  document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  var close = function() { ov.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', esc); };
  var esc = function(e) { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', esc);
  ov.onclick = function(e) { if (e.target === ov || e.target.closest('.sk-x')) return close(); var g = e.target.closest('[data-mc]'); if (g) { var a = g.dataset.mc.split('|'); close(); openMatchCentre(a[0], a[1], a[2]); } };
  ov.querySelector('.sk-x').focus();
}
function _skSpan(r) { return r.n ? _shortDate(r.from.Date || r.from.d) + (r.n > 1 ? ' – ' + _shortDate(r.to.Date || r.to.d) : '') : ''; }
function renderStreaksPage() {
  var el = document.getElementById('sk-body'); if (!el) return;
  SK_REG = [];
  var D = CRICKET_DATA, latest = _latestMatchDate(), one = selTeams.size === 1 ? filterTeam : '', now = yearInFilter(latest.slice(0, 4));   // now: is this season in what's picked, so a run can still be going
  var xis = _fxXIs().filter(teamInFilter), M = D.matches.filter(function(m) { return /^[WLDT]$/.test(m.Result || '') && _skIn(m.Date, m.Team); }).sort(function(a, b) { return a.Date < b.Date ? -1 : a.Date > b.Date ? 1 : 0; });
  if (!M.length) { el.innerHTML = '<p class="fx-empty">No games with a result ' + _esc(yxIn()) + '.</p>'; return; }
  // club runs, game by game (for one XI) — with all XIs, each XI's own sequence and the best of them
  var seqs = xis.map(function(x) { return M.filter(function(m) { return m.Team === x; }); });
  var kinds = [['Winning run', function(m) { return m.Result === 'W'; }, 'good'], ['Unbeaten run', function(m) { return m.Result !== 'L'; }, 'good'], ['Losing run', function(m) { return m.Result === 'L'; }, 'bad'], ['Without a win', function(m) { return m.Result !== 'W'; }, 'bad']];
  var lead = null, club = kinds.map(function(k) {
    var best = { n: 0 }, curs = [];
    seqs.forEach(function(s) { if (!s.length) return; var r = _skRuns(s, k[1], true); if (r.best.n > best.n) { best = r.best; best.xi = s[0].Team; } if (now && r.cur.n >= 2) curs.push(s[0].Team + ' XI: ' + r.cur.n); });
    if (best.n > 1 && !lead) lead = [best, k[0]];
    return '<button class="sk-tile sk-' + k[2] + '"' + (best.n ? ' data-sk="' + _skReg('club', best.xi + ' XI' + ': ' + k[0].toLowerCase(), best) + '"' : '') + '><div class="wx-tl">' + k[0] + '</div><div class="wx-tv">' + (best.n || '–') + '</div><span class="wx-gm">' + (best.n ? (!one ? best.xi + ' XI · ' : '') + _skSpan(best) : '') + '</span>' + (curs.length ? '<span class="sk-now">Now: ' + curs.join(' · ') + '</span>' : '') + '</button>';
  }).join('');
  // players: weekends in a row, innings in double figures, games with a wicket
  var W = Array.from(new Set(D.matches.filter(function(m) { return _skIn(m.Date, m.Team); }).map(function(m) { return _skWeekend(m.Date); }))).sort();
  var played = {}, add = function(n, d, t) { if (!n || NOT_PLAYERS.has(n) || !_skIn(d, t)) return; (played[n] = played[n] || new Set()).add(_skWeekend(d)); };
  D.batting.forEach(function(r) { add(r.Batter, r.Date, r.Team); }); D.bowling.forEach(function(r) { add(r.Bowler, r.Date, r.Team); });
  (D.fielding || []).forEach(function(r) { add(r.Fielder, r.Date, r.Team); }); (D.keeping || []).forEach(function(r) { add(r.Keeper, r.Date, r.Team); });
  var wk = W.map(function(w) { return { d: w }; });
  var weekRuns = Object.keys(played).map(function(n) { var r = _skRuns(wk, function(x) { return played[n].has(x.d); }, true); return { p: n, best: r.best, cur: r.cur, all: r.all }; });
  var inns = {}, bowls = {};
  D.batting.slice().sort(function(a, b) { return a.Date < b.Date ? -1 : 1; }).forEach(function(r) { if (!_fxNum(r.Runs) || r.Dismissal === 'DNB' || NOT_PLAYERS.has(r.Batter) || !_skIn(r.Date, r.Team)) return; (inns[r.Batter] = inns[r.Batter] || []).push(r); });
  D.bowling.slice().sort(function(a, b) { return a.Date < b.Date ? -1 : 1; }).forEach(function(r) { if (!_fxNum(r.Wickets) || NOT_PLAYERS.has(r.Bowler) || !_skIn(r.Date, r.Team)) return; (bowls[r.Bowler] = bowls[r.Bowler] || []).push(r); });
  var dbl = Object.keys(inns).map(function(n) { var r = _skRuns(inns[n], function(x) { return x.Runs >= 10; }, true); return { p: n, best: r.best, cur: r.cur, all: r.all }; });
  var wkt = Object.keys(bowls).map(function(n) { var r = _skRuns(bowls[n], function(x) { return x.Wickets > 0; }, true); return { p: n, best: r.best, cur: r.cur, all: r.all }; });
  var top = function(arr, kind, title, note) {
    var end = function(r) { return r.to.Date || r.to.d; };
    var b = [];
    arr.forEach(function(x) { (x.all || [x.best]).forEach(function(run) { if (run.n >= 2) b.push({ p: x.p, best: run, cur: x.cur }); }); });
    b.sort(function(a, z) { return z.best.n - a.best.n || (end(a.best) < end(z.best) ? 1 : end(a.best) > end(z.best) ? -1 : 0); });
    b = b.slice(0, 10);
    var c = arr.filter(function(x) { return x.cur.n >= 3 && (x.cur.to.Date || x.cur.to.d) >= _skWeekend(latest).slice(0, 4) + '-01-01'; }).sort(function(a, z) { return z.cur.n - a.cur.n; }).slice(0, 5);
    return '<section class="st-card sk-card"><h3>' + title + ' <small>' + note + '</small></h3><ol class="sk-list">' +
      b.map(function(x) { var live = x.cur.n === x.best.n && x.cur.to === x.best.to && (x.cur.to.Date || x.cur.to.d) >= latest.slice(0, 4); return '<li>' + _stFace(x.p) + '<span class="st-nm"><b>' + sdLink(x.p) + (live ? ' <span class="sk-live">still going</span>' : '') + '</b><small>' + _skSpan(x.best) + '</small></span><button class="sk-n" data-sk="' + _skReg(kind, x.p + ': ' + title.toLowerCase(), x.best, x.p) + '" aria-label="See the ' + x.best.n + ' games">' + x.best.n + '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button></li>'; }).join('') + '</ol>' +
      (c.length ? '<div class="wx-sub">Going now</div><div class="sk-now-list">' + c.map(function(x) { return '<button class="sk-cur" data-sk="' + _skReg(kind, x.p + ': ' + title.toLowerCase() + ' (still going)', x.cur, x.p) + '">' + _esc(x.p) + ' <b>' + x.cur.n + '</b></button>'; }).join('') + '</div>' : '') + '</section>';
  };
  // ever-presents: played every weekend the club (or XI) played in a season
  var bySeason = {}; W.forEach(function(w) { var y = w.slice(0, 4); (bySeason[y] = bySeason[y] || []).push(w); });
  var ever = {}; Object.keys(bySeason).forEach(function(y) { var ws = bySeason[y]; if (ws.length < 8) return; Object.keys(played).forEach(function(n) { var c = ws.filter(function(w) { return played[n].has(w); }).length; if (c === ws.length) (ever[n] = ever[n] || []).push(y); }); });
  var near = {}; Object.keys(bySeason).forEach(function(y) { var ws = bySeason[y]; if (ws.length < 8) return; Object.keys(played).forEach(function(n) { var c = ws.filter(function(w) { return played[n].has(w); }).length; if (c >= ws.length - 1 && c < ws.length) (near[n] = near[n] || []).push(y); }); });
  var seasons = {}; Object.keys(played).forEach(function(n) { seasons[n] = new Set(Array.from(played[n]).map(function(w) { return w.slice(0, 4); })).size; });
  var everList = Object.keys(ever).sort(function(a, b) { return ever[b].length - ever[a].length || a.localeCompare(b); });
  var longServe = Object.keys(seasons).sort(function(a, b) { return seasons[b] - seasons[a] || played[b].size - played[a].size; }).slice(0, 10);
  el.innerHTML = '<section class="st-band"><div class="st-eye">CLUB RUNS · ' + _esc(_stScope()).toUpperCase() + '</div><h2>' + (lead ? lead[0].n + (lead[1] === 'Winning run' ? ' wins' : lead[1] === 'Losing run' ? ' defeats' : lead[1] === 'Unbeaten run' ? ' games unbeaten' : ' games without a win') + (lead[1] === 'Winning run' || lead[1] === 'Losing run' ? ' in a row' : '') : 'No long runs') + '</h2><p>Games in a row for ' + (one ? 'the ' + one + ' XI' : 'any one XI (each XI counted on its own)') + (yearFilterLabel() ? ' in ' + yearFilterLabel() : '') + '.' + (now ? ' “Now” shows runs still going.' : '') + '</p><div class="sk-tiles">' + club + '</div></section>' +
    '<div class="st-sec"><h2>Player streaks</h2></div><div class="sk-grid">' +
    top(weekRuns, 'weeks', 'Weekends in a row', 'played every weekend the club had a game') +
    top(dbl, 'inns', 'Double figures in a row', 'consecutive innings of 10+') +
    top(wkt, 'wkts', 'A wicket in every game', 'consecutive games bowling with 1+ wicket') + '</div>' +
    '<div class="st-sec"><h2>Ever-presents</h2></div><p class="fx-note">Played on every weekend the ' + (teamFilterLabel() || 'club') + ' had a game that season (seasons with 8+ weekends).</p>' +
    '<div class="sk-grid"><section class="st-card sk-card"><h3>Ever-present seasons</h3>' + (everList.length ? '<ol class="sk-list">' + everList.slice(0, 15).map(function(n) { return '<li>' + _stFace(n) + '<span class="st-nm"><b>' + sdLink(n) + '</b><small>' + ever[n].join(', ') + '</small></span><b>' + ever[n].length + '</b></li>'; }).join('') + '</ol>' : '<p class="fx-empty">Nobody has played every weekend of a season.</p>') +
    (Object.keys(near).length ? '<div class="wx-sub">Missed just one</div><div class="sk-now-list">' + Object.keys(near).sort(function(a, b) { return near[b].length - near[a].length; }).slice(0, 12).map(function(n) { return sdLink(n) + ' <small>' + near[n].join(', ') + '</small>'; }).join(' · ') + '</div>' : '') + '</section>' +
    '<section class="st-card sk-card"><h3>Most seasons <small>with at least one game</small></h3><ol class="sk-list">' + longServe.map(function(n) { return '<li>' + _stFace(n) + '<span class="st-nm"><b>' + sdLink(n) + '</b><small>' + played[n].size + ' weekends</small></span><b>' + seasons[n] + '</b></li>'; }).join('') + '</ol></section></div>';
  el.onclick = function(e) { var t = e.target.closest('[data-sk]'); if (t && !e.target.closest('a')) skOpen(+t.dataset.sk); };
}


