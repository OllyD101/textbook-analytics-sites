// ════ Hessle Live: today's games on the Watch page (stream, team sheet, scorecard, head-to-head, fantasy) ════
// Rows come from LIVE_SCORES (the live-scores file). Old rows lack newer fields (innings card, sheet, ...): every render tolerates that.
// The tab bodies are hlLive / hlScorecard / hlH2H / hlFantasy, defined in the files that follow; until they exist a tab is empty.
var HL = { team: null, tab: 'live' };
var HL_TABS = [['live', 'Live'], ['scorecard', 'Scorecard'], ['h2h', 'Rivals'], ['scout', 'Scouting'], ['fantasy', 'Fantasy']];
// ?demo=live shows a made-up game (real Hessle players and their real records, invented scores) so the panel can be seen out of season
var HL_DEMO = /[?&]demo=live(&|$)/.test(location.search), HL_DEMO_ROWS = null;
function hlDemoRows() {
  if (HL_DEMO_ROWS) return HL_DEMO_ROWS;
  var D = CRICKET_DATA, now = new Date(), iso = now.toISOString().slice(0, 10), ops = {};
  D.matches.forEach(function(m) { if (m.Team === '1st') ops[m.Opponent] = (ops[m.Opponent] || 0) + 1; });
  var opp = Object.keys(ops).filter(function(o) { return /ferriby/i.test(o); })[0] || Object.keys(ops).sort(function(a, b) { return ops[b] - ops[a]; })[0] || 'Opposition';
  // the eleven who played most for the 1st XI in their last season on the site, most games first
  var G = fxGames(), last = '', count = {};
  Object.keys(G).forEach(function(k) { if (G[k].team === '1st' && G[k].date > last) last = G[k].date; });
  Object.keys(G).forEach(function(k) { if (G[k].team === '1st' && G[k].date.slice(0, 4) === last.slice(0, 4)) G[k].players.forEach(function(p) { count[p] = (count[p] || 0) + 1; }); });
  var xi = Object.keys(count).sort(function(a, b) { return count[b] - count[a]; }).slice(0, 11);
  while (xi.length < 11) xi.push('Player ' + (xi.length + 1));
  // the not-out batter closest to a career milestone gets runs that leave him just short, so the demo shows one
  var near = xi.slice(2, 7).map(function(n) { var c = hlCareer(n, iso), nx = pf2NextMilestone('runs', c.runs); return { n: n, gap: nx - c.runs }; })
    .sort(function(a, b) { return a.gap - b.gap; })[0];
  var nb = near && near.gap > 12 && near.gap < 90 ? near.gap - 9 : 41;
  var batA = near ? near.n : xi[3], bats = xi.filter(function(n) { return n !== batA; });
  var bat = function(n, r, b, f4, s6, out, how) { return { n: n, site: n, r: r, b: b, f4: f4, s6: s6, out: !!out, how: how || '' }; };
  var bwl = function(n, o, m, r, w) { return { n: n, site: null, o: o, m: m, r: r, w: w }; };
  var hb = function(n, o, m, r, w) { return { n: n, site: n, o: o, m: m, r: r, w: w }; };
  var used = 164, runs = 34 + 9 + 22 + nb + 12 + 7;
  HL_DEMO_ROWS = [{
    key: iso.split('-').reverse().join('/') + '|1st', team: '1st', opponent: opp, home: true, max_overs: 40, status: 'live', match_id: 0, demo: true,
    updated: now.toISOString(), result: '', sheet: xi.map(function(n, k) { return { n: n, site: n, wk: k === 4 }; }),
    innings: [
      { side: opp, us: false, runs: 186, wkts: 8, overs: '40.0',
        card: [{ n: 'T Smith', r: 44, b: 51, f4: 6, s6: 0, out: true, how: 'ct ' + bats[1] + ' b ' + bats[6], ho: 'ct', fielder: bats[1], bowler: bats[6] },
               { n: 'R Patel', r: 12, b: 20, f4: 1, s6: 0, out: true, how: 'b ' + bats[7], ho: 'b', bowler: bats[7] },
               { n: 'M Jones', r: 61, b: 70, f4: 7, s6: 1, out: true, how: 'ct ' + bats[3] + ' b ' + bats[8], ho: 'ct', fielder: bats[3], bowler: bats[8] },
               { n: 'D Brown', r: 23, b: 30, f4: 2, s6: 0, out: true, how: 'run out', ho: 'ro', fielder: bats[5] },
               { n: 'K White', r: 18, b: 22, f4: 1, s6: 1, out: false, how: '' }],
        bowling: [hb(bats[7], '8', 1, 31, 2), hb(bats[6], '8', 0, 38, 3), hb(bats[8], '8', 0, 40, 2), hb(bats[9], '8', 1, 35, 0), hb(bats[5], '8', 0, 36, 1)] },
      { side: 'Hessle', us: true, runs: runs, wkts: 3, overs: '27.2',
        card: [bat(bats[0], 34, 40, 5, 0, true, 'ct Jones b Ward'), bat(bats[1], 9, 15, 1, 0, true, 'lbw b Ward'), bat(bats[2], 22, 25, 3, 0, true, 'b Green'),
               bat(batA, nb, nb + 4, Math.round(nb / 8), 1, false), bat(bats[3], 12, 17, 1, 0, false)],
        bowling: [bwl('A Ward', '7', 1, 30, 2), bwl('P Green', '7', 0, 34, 1), bwl('S Hall', '6.2', 0, 31, 0), bwl('J King', '7', 0, 33, 0)] }],
    chase: { target: 187, need: 187 - runs, balls_left: 240 - used, batting: 'Hessle' },
    // WinCast, its worm, the score at each check and the wickets as the pipeline records them
    wc: { us: 38, them: 62, par: 171, proj: null }, wcn: 2496, wcf: 2013,
    wch: [[0, 50], [60, 46], [120, 41], [180, 33], [240, 27], [270, 31], [300, 44], [330, 51], [360, 47], [374, 40], [404, 38]],
    sh: [[240, 0, 186, 8], [270, 1, 22, 1], [300, 1, 41, 1], [330, 1, 58, 2], [360, 1, 79, 2], [374, 1, 91, 3], [404, 1, runs, 3]],
    fow: [{ i: 1, w: 1, r: 14, r0: 9, o: '4.0', n: bats[1] }, { i: 1, w: 2, r: 58, r0: 41, o: '15.0', n: bats[2] }, { i: 1, w: 3, r: 91, r0: 79, o: '22.2', n: bats[0] }] },
  { key: iso.split('-').reverse().join('/') + '|2nd', team: '2nd', opponent: 'Welton', home: false, max_overs: 40, status: 'live', match_id: 0, demo: true,
    updated: now.toISOString(), result: '', sheet: [], wc: { us: 64, them: 36, par: 165, proj: 195 }, wch: [[0, 50], [18, 44], [48, 52], [84, 64]],
    innings: [{ side: 'Hessle', us: true, runs: 74, wkts: 1, overs: '14.0', card: [], bowling: [] }] }];
  return HL_DEMO_ROWS;
}
function hlGames() {
  if (HL_DEMO && typeof CRICKET_DATA !== 'undefined' && CRICKET_DATA && CRICKET_DATA.matches) return hlDemoRows();
  return (typeof LIVE_SCORES !== 'undefined' && LIVE_SCORES ? LIVE_SCORES : []).filter(function(g) { return g && g.team; })
    .sort(function(a, b) { return XI_ORDER.indexOf(a.team) - XI_ORDER.indexOf(b.team); });
}
function hlStreamFor(g) {
  var s = typeof STREAMS !== 'undefined' ? STREAMS.live : null;
  return s && s.live && s.id && g && s.team === g.team ? s : null;
}
// the game's date as YYYY-MM-DD: the live key is "dd/mm/yyyy|team"
function hlDate(g) {
  var d = String((g && g.key) || '').split('|')[0], m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(d);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : '';
}
function hlOrd(n) { var t = n % 100, s = (t >= 11 && t <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'); return n + s; }
// a player's appearance number in this game: the games on the site strictly before its date, plus one
function hlAppearance(site, iso) {
  var n = 0, G = fxGames();
  Object.keys(G).forEach(function(k) { if (G[k].date < iso && G[k].players.has(site)) n++; });
  return n + 1;
}
function hlChosen(games) {
  if (!games.some(function(g) { return g.team === HL.team; })) {
    var on = games.filter(function(g) { return g.status === 'live' || g.status === 'innings break'; });   // a game still going beats a finished one
    HL.team = (on.filter(hlStreamFor)[0] || on[0] || games.filter(hlStreamFor)[0] || games[0]).team;
  }
  return games.filter(function(g) { return g.team === HL.team; })[0];
}
// The scorebug: the batting side's score in a block (red for Hessle), its overs, and the other side's score on the right
function hlScoreLine(g) {
  var inns = g.innings || [], cur = inns[inns.length - 1], prev = inns.length > 1 ? inns[inns.length - 2] : null;
  var ov = hlOv(cur.overs), mx = hlNum(g.max_overs), pov = prev ? hlOv(prev.overs) : '';
  var oUs = prev ? prev.us : !cur.us, oc = hlCrest(oUs ? '' : (g.opponent || (prev && prev.side) || ''), oUs);
  var other = prev ? '<span>' + oc + _esc(prev.side) + '</span><b>' + hlScore(prev) + (pov ? ' <small>(' + pov + ' ov)</small>' : '') + '</b>'
    : '<span>' + oc + _esc(cur.us ? (g.opponent || '') : 'Hessle') + '</span><b class="hl-ytb">Yet to bat</b>';
  return '<div class="hl-bug-main' + (cur.us ? ' us' : '') + '">' + hlCrest(cur.us ? '' : (g.opponent || cur.side), cur.us) + '<span class="hl-t">' + _esc(cur.side) + '</span><b>' + hlScore(cur) + '</b></div>' +
    (ov ? '<div class="hl-bug-ov"><span>Overs</span><b>' + ov + (mx ? '<small>/' + mx + '</small>' : '') + '</b></div>' : '') +
    '<div class="hl-bug-oth">' + other + '</div>';
}
function hlHead(g) {
  var st = { live: 'LIVE', 'innings break': 'Innings break', result: 'Result', 'not started': 'Starts soon' }[g.status] || g.status || '';
  return '<div class="hl-head"><div class="hl-who"><span class="badge badge-' + xiClass(g.team) + '">' + _esc(g.team) + '</span><span class="hl-v">v ' + _esc(g.opponent || '') + ' &middot; ' + (g.home === false ? 'Away' : 'Home') + '</span>' +
    (g.demo ? '<span class="hl-demo">Demo: made-up scores</span>' : '') + '<span class="hl-st' + (g.status === 'live' ? ' on' : '') + '">' + (g.status === 'live' ? '<span class="live-dot" aria-hidden="true"></span>' : '') + _esc(st) + '</span></div>' +
    ((g.innings || []).length ? '<div class="hl-score hl-bug">' + hlScoreLine(g) + '</div>' : '') +
    (g.status === 'live' || g.status === 'innings break' ? hlSummary(g) + hlWinCast(g) : '') + '</div>';
}
// a club's badge beside its name (Hessle's own for us); nothing when the club has none on file
function hlCrest(name, us) {
  if (us) return '<img class="hl-crest" src="logo.png" alt="" width="24" height="24">';
  return typeof crestHTML === 'function' ? crestHTML(name, 'crest-xs hl-crest') : '';
}
// WinCast on the score card: the bar, then how Hessle's chance has moved through the game (the worm)
function hlWinCast(g) {
  if (!g.wc || typeof wcBar !== 'function') return '';
  var opp = g.opponent || 'Opponents', cs = wcPair('Hessle', opp), i0 = (g.innings || [])[0], mx = hlNum(g.max_overs) || 45;
  var split = (g.innings || []).length > 1 && i0 ? oversToBalls(Number(hlOv(i0.overs)) || 0) : mx * 6;
  return '<div class="hl-wc">' + wcBar('Hessle', g.wc.us, opp, g.wc.them, true, false, true, cs[0], cs[1]) +
    (g.wch && g.wch.length > 1 ? wcChart(g.wch, mx, 'Hessle', opp, split, cs[0]) : '') + (g.wcn ? wcNote(g.wcn, g.wcf) : '') + '</div>';
}
function hlXI(g) {
  var sheet = g.sheet || [], iso = hlDate(g);
  var rows = sheet.map(function(p, i) {
    var site = p.site, n = site && iso ? hlAppearance(site, iso) : null, gold = n === 1 || (n && n % 50 === 0);
    var tag = n == null ? '' : '<span class="hl-app' + (gold ? ' gold' : '') + '"><b>' + n + '</b>' + (gold ? '<em>' + (n === 1 ? 'DEBUT' : hlOrd(n).toUpperCase() + ' APPEARANCE') + '</em>' : '') + '</span>';
    return '<li><span class="hl-pos">' + (i + 1) + '</span><span class="hl-nm">' + _esc(site || p.n) + (p.wk ? ' <small>(wk)</small>' : '') + '</span>' + tag + '</li>';
  }).join('');
  return '<section class="hl-xi"><h3>Hessle XI</h3>' + (rows ? '<ol>' + rows + '</ol><p class="hl-note">The number is the player’s appearance for Hessle.</p>' : '<p class="hl-note">The team sheet isn’t in yet.</p>') + '</section>';
}
function hlTabBody(name, g) {
  var f = { live: 'hlLive', scorecard: 'hlScorecard', h2h: 'hlH2H', scout: 'hlScout', fantasy: 'hlFantasy' }[name];
  return typeof window[f] === 'function' ? (window[f](g) || '') : '';
}
function hlPanel(g) {
  var iso = hlDate(g), out = '';
  if (g.status === 'not started') return hlXI(g) + '<section class="hl-body">' + hlTabBody('h2h', g) + '</section>';
  var tabs = HL_TABS, m = null;
  if (g.status === 'innings break' && g.innings && g.innings[0] && hlNum(g.innings[0].runs) != null) out += '<p class="hl-line"><b>' + _esc(g.innings[0].us ? (g.opponent || 'They') : 'Hessle') + ' need ' + (g.innings[0].runs + 1) + ' to win</b></p>';
  if (g.status === 'result') {
    out += '<p class="hl-line"><b>' + _esc(resultWords(g.result) || 'Result') + '</b></p>';
    m = iso ? _mcFind(iso, g.team) : null;
    if (m) return out + '<button type="button" class="hl-mc" onclick="openMatchCentre(' + _esc(JSON.stringify(m.Date)) + ',' + _esc(JSON.stringify(m.Team)) + ',' + _esc(JSON.stringify(m.Opponent)) + ')">Full match centre &rarr;</button>';
    tabs = HL_TABS.slice(1);
  }
  var cur = tabs.some(function(t) { return t[0] === HL.tab; }) ? HL.tab : tabs[0][0];
  return out + '<div class="tabs hl-tabs" role="tablist" aria-label="Game views">' + tabs.map(function(t) {
    return '<button type="button" role="tab" class="tab' + (t[0] === cur ? ' active' : '') + '" aria-selected="' + (t[0] === cur) + '" onclick="hlTab(\'' + t[0] + '\')">' + t[1] + '</button>';
  }).join('') + '</div><section class="hl-body" role="tabpanel">' + hlTabBody(cur, g) + '</section>';
}
// Returns false (and empties #hl) when there is no game today. The stream iframe is only rebuilt when the stream changes, so the
// minute-by-minute refresh never restarts the video.
function hlRender() {
  var el = document.getElementById('hl'); if (!el) return false;
  var games = hlGames();
  if (!games.length) { el.innerHTML = ''; hlPageMode(false); return false; }
  var g = hlChosen(games), s = hlStreamFor(g);
  // phones: the score card, then the stream, then the tabs; laptops: the stream on the left, the score card and tabs on the right
  if (!el.querySelector('.hl-cols')) el.innerHTML = '<section class="hl" aria-label="Hessle Live"><div id="hl-chips"></div><div class="hl-cols"><div id="hl-head" class="hl-card-head"></div><div id="hl-stream" class="hl-stream"></div><div id="hl-panel" class="hl-panel"></div></div></section>';
  document.getElementById('hl-chips').innerHTML = games.length > 1 ? '<div class="hl-chips" role="group" aria-label="Today’s games">' + games.map(hlGameCard.bind(null, g)).join('') + '</div>' : '';
  document.getElementById('hl-head').innerHTML = hlHead(g);
  var box = document.getElementById('hl-stream'), demo = !s && g.demo && g.home !== false;
  // folded only until the video first shows: turning a phone round must never swap a playing stream for the button
  var fold = (s || demo) && !HL.watch && hlPhone() && !box.querySelector('iframe');
  if (s && !fold) HL.watch = true;
  var away = !s && g.home === false && g.status !== 'result';
  var sig = fold ? 'fold|' + (s ? s.id : 'demo') : s ? s.id : demo ? 'demo' : away ? 'away' : '';
  if (box.getAttribute('data-sig') !== sig) {
    box.setAttribute('data-sig', sig);
    box.innerHTML = fold ? '<button type="button" class="hl-watchbtn" onclick="HL.watch=true;hlRender()"><span class="hl-play" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16"><path d="M8 5v14l11-7z" fill="#fff"/></svg></span><span><b>Watch the stream</b><small>' + (s ? (g.home === false ? 'Live · plays here' : 'Live from the Hessle ground · plays here') : 'On a matchday the live stream plays here') + '</small></span></button>'
      : s ? '<div class="live-card">' + _ytFrame(s.id, g.team + ' XI v ' + (g.opponent || ''), false) + '</div>'
      : demo ? '<div class="live-card hl-demo-stream"><p>On a matchday the live stream plays here.</p></div>'
      : away ? '<p class="hl-awaynote">No stream: away games aren’t filmed. Scores update every few minutes.</p>' : '';
  }
  el.querySelector('.hl-cols').classList.toggle('hl-nostream', !s && !demo);
  document.getElementById('hl-panel').innerHTML = hlPanel(g);
  hlPageMode(true);
  return true;
}
function hlTab(name) { HL.tab = name; hlRender(); }
function hlPhone() { return !!(window.matchMedia && matchMedia('(max-width: 768px)').matches); }
// one of today's games: its badge, the XI and state, the batting side's score and Hessle's WinCast chance
function hlGameCard(sel, x) {
  var inns = x.innings || [], cur = inns[inns.length - 1], on = x.team === sel.team;
  var st = { live: 'LIVE', 'innings break': 'Innings break', result: 'Result', 'not started': 'Starts soon' }[x.status] || x.status || '';
  return '<button type="button" class="hl-game' + (on ? ' active' : '') + '" aria-pressed="' + on + '" onclick="hlTeam(' + _esc(JSON.stringify(x.team)) + ')">' +
    '<span class="hl-g-t">' + _esc(x.team) + ' XI · ' + _esc(st) + '</span><span class="hl-g-s">' + (cur ? hlCrest(cur.us ? '' : (x.opponent || ''), cur.us) : hlCrest(x.opponent || '', false)) +
    (cur ? '<b>' + hlScore(cur) + '</b>' : '') + '<span>' + (x.home === false ? 'at ' : 'v ') + _esc(x.opponent || '') + '</span>' +
    (x.wc && (x.status === 'live' || x.status === 'innings break') ? '<em>' + x.wc.us + '%</em>' : '') + '</span></button>';
}
function hlTeam(team) { HL.team = team; hlRender(); }

// ── Live tab: the score line, the batters in, Hessle's bowlers, and what each means for careers and milestones ──
var HL_PC = null, HL_PC_REQ = false, HL_CAREER = { src: null, by: {} };
// Play-Cricket id -> site name, published by the pipeline. Optional: it may not exist yet, and then unknown players just get today's figures.
function hlPcLoad() {
  if (HL_PC_REQ) return;
  HL_PC_REQ = true;
  fetch('./pc-players.json', { cache: 'no-cache' }).then(function(r) { return r.ok ? r.json() : {}; }).catch(function() { return {}; })
    .then(function(m) { HL_PC = m && typeof m === 'object' ? m : {}; hlRender(); });
}
// a Hessle row's site name: the pipeline's, else the id lookup; null when neither knows
function hlSite(row) {
  if (row.site) return row.site;
  if (!row.pid) return null;
  if (HL_PC === null) { hlPcLoad(); return null; }
  return HL_PC[row.pid] || null;
}
// career and season figures from games strictly before iso (today is left out even if it is already in the data)
function hlCareer(site, iso) {
  if (HL_CAREER.src !== CRICKET_DATA.matches) HL_CAREER = { src: CRICKET_DATA.matches, by: {} };
  var ck = site + '|' + (iso || '');
  if (HL_CAREER.by[ck]) return HL_CAREER.by[ck];
  var G = fxGames(), all = new Set(), seas = new Set(), y = (iso || '').slice(0, 4);
  Object.keys(G).forEach(function(k) {
    if (!G[k].players.has(site) || (iso && G[k].date >= iso)) return;
    all.add(k); if (y && G[k].date.slice(0, 4) === y) seas.add(k);
  });
  var a = _pf2Agg(site, all, all), s = _pf2Agg(site, seas, seas);
  return (HL_CAREER.by[ck] = { runs: a.runs, out: a.out, wk: a.wk, rc: a.rc, ct: a.ct, games: a.games, seasonRuns: s.runs, seasonOut: s.out, seasonWk: s.wk, seasonRc: s.rc });
}
// "20 more for 4,000 career runs", or in gold "passes 4,000 career runs"; nothing when the next round number is out of reach today
function hlMilestone(kind, before, today, reach) {
  var next = pf2NextMilestone(kind, before), lbl = _pf2Fmt(next) + ' career ' + kind;
  if (before + today >= next) return '<span class="hl-ms hl-gold">passes ' + lbl + '</span>';
  if (next - (before + today) <= reach) return '<span class="hl-ms">' + _pf2Fmt(next - before - today) + ' more for ' + lbl + '</span>';
  return '';
}
// the opposition's record against Hessle before today, by Play-Cricket id: {games, n} or null when the detail isn't loaded or there is none
function hlOppRecord(kind, pid, iso) {
  var rows = CRICKET_DATA[kind === 'bat' ? 'opp_batting' : 'opp_bowling'];
  if (!pid || !rows || !rows.length) return null;
  var idf = kind === 'bat' ? 'BatterId' : 'BowlerId', games = new Set(), n = 0;
  rows.forEach(function(r) {
    if (String(r[idf]) !== String(pid) || (iso && r.Date >= iso)) return;
    games.add(r.Date + '|' + r.Team);
    var v = kind === 'bat' ? r.Runs : r.Wickets; n += _pf2N(v) ? v : 0;
  });
  return games.size ? { games: games.size, n: n } : null;
}
function hlRunRate(i) { var b = oversToBalls(Number(hlOv(i.overs)) || 0), r = hlNum(i.runs); return b && r != null ? (r / b * 6).toFixed(2) : null; }
// a progress bar: label, a track filled to val/of, and the figures as text (the track is only a picture of the text beside it)
function hlBar(label, val, of, txt, cls) {
  var pct = of > 0 ? Math.max(0, Math.min(100, val / of * 100)) : 0;
  return '<div class="hl-bar' + (cls ? ' ' + cls : '') + '"><span class="hl-bl">' + label + '</span><span class="hl-track" aria-hidden="true"><span style="width:' + pct.toFixed(1) + '%"></span></span><span class="hl-bv">' + txt + '</span></div>';
}
// The top of the Live tab. In a chase: who needs what, runs and balls as two bars (compare them to see who's ahead), and the rates.
// Batting first: the run rate, overs used and where the score is heading at this rate.
function hlSummary(g) {
  var i = (g.innings || [])[(g.innings || []).length - 1];
  if (!i) return '';
  var rr = hlRunRate(i), c = g.chase, runs = hlNum(i.runs) || 0, mx = hlNum(g.max_overs), used = oversToBalls(Number(hlOv(i.overs)) || 0);
  var target = c ? hlNum(c.target) : null, need = c ? hlNum(c.need) : null, left = c ? hlNum(c.balls_left) : null;
  var big = function(n, label) { return '<div><b>' + n + '</b><span>' + label + '</span></div>'; };
  var out = '';
  if (target != null) {
    var side = c.batting || i.side || '';
    if (need != null) out += '<p class="hl-who2">' + _esc(side) + ' need</p><div class="hl-eq">' + big(need, 'runs needed') + (left != null ? '<em>off</em>' + big(left, 'balls left') : '') + '</div>';
    if (need != null && left > 0 && rr) {
      var req = need / left * 6, cur = Number(rr), on = cur >= req, good = i.us ? on : !on, top = Math.max(cur, req) * 1.3;
      out += '<div class="hl-rr">' + hlBar('Scoring at', cur, top, '<b>' + rr + '</b>', i.us ? 'us' : 'them') + hlBar('Needed', req, top, '<b>' + req.toFixed(2) + '</b>', 'need') + '</div>' +
        '<p class="hl-pace ' + (good ? 'good' : 'bad') + '">' + Math.abs(req - cur).toFixed(2) + ' an over ' + (on ? 'ahead of' : 'behind') + ' the rate</p>';
    } else {
      // a timed game has no balls left to count: the target and the run rate say the rest
      out += '<p class="hl-rates">Target <b>' + target + '</b>' + (rr ? '<span class="hl-sep">&middot;</span>Run rate <b>' + rr + '</b>' : '') + '</p>';
    }
  } else if (rr && g.wc && g.wc.proj != null && g.status === 'live') {
    // where the innings is heading (the same projection WinCast uses: wickets in hand count) and what wins half the time here
    out += '<div class="hl-look"><div><span>Heading for</span><b>' + g.wc.proj + '</b><small>at ' + rr + ' an over now</small></div>' +
      (g.wc.par ? '<div><span>Par in this division</span><b>' + g.wc.par + '</b><small>the score that wins half the time</small></div>' : '') + '</div>';
  } else if (rr) {
    var proj = mx && used && g.status === 'live' ? Math.round(runs + Number(rr) * (mx * 6 - used) / 6) : null;
    out += '<div class="hl-eq">' + big(rr, 'run rate') + (proj != null ? '<em>&rarr;</em>' + big(proj, 'on course for') : '') + '</div>';
    if (proj != null) out += '<div class="hl-rr">' + hlBar('Overs', used, mx * 6, '<b>' + _esc(hlOv(i.overs)) + '</b> / ' + mx, i.us ? 'us' : 'them') + '</div>';
  }
  return out ? '<div class="hl-sum">' + out + '</div>' : '';
}
function hlMsBar(kind, before, today, reach) {
  var ms = hlMilestone(kind, before, today, reach);
  if (!ms) return '';
  var next = pf2NextMilestone(kind, before), left = next - before - today, win = Math.max(reach, left, 1);
  var pct = left <= 0 ? 100 : (1 - left / win) * 100;
  return '<div class="hl-msb' + (left <= 0 ? ' done' : '') + '"><span class="hl-track" aria-hidden="true"><span style="width:' + pct.toFixed(1) + '%"></span></span>' + ms + '</div>';
}
// an average to one decimal, as the profile shows it; a dash when there is nothing to divide by
function hlAvg(n, d) { return d > 0 ? (n / d).toFixed(1) : '–'; }
function hlAvgs(season, career) { return '<dl class="hl-avg"><div><dt>Season avg</dt><dd>' + season + '</dd></div><div><dt>Career avg</dt><dd>' + career + '</dd></div></dl>'; }
function hlMeta(bits) { bits = bits.filter(Boolean); return bits.length ? '<p class="hl-meta">' + bits.join(', ') + '</p>' : ''; }
function hlPlural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
function hlBatMeta(b) {
  var r = hlNum(b.r) || 0, balls = hlNum(b.b), f4 = hlNum(b.f4), s6 = hlNum(b.s6);
  return hlMeta([balls ? 'SR ' + Math.round(r / balls * 100) : '', f4 ? hlPlural(f4, 'four', 'fours') : '', s6 ? hlPlural(s6, 'six', 'sixes') : '']);
}
function hlTileTop(name, big, cls) { return '<li class="hl-card ' + cls + '"><span class="hl-nm">' + _esc(name) + '</span><span class="hl-big">' + big + '</span>'; }
// Season and career averages count today: today's runs, and today's innings as a dismissal only if the batter is out
function hlBatterRow(b, site, iso) {
  var r = hlNum(b.r) || 0, balls = hlNum(b.b), out = b.out ? 1 : 0;
  var html = hlTileTop(site || b.n, r + (balls != null ? '<small>(' + balls + ')</small>' : ''), 'us') + hlBatMeta(b);
  if (site) {
    var c = hlCareer(site, iso);
    // a batter who is out can't add more: only a milestone already passed is worth saying
    html += hlAvgs(hlAvg(c.seasonRuns + r, c.seasonOut + out), hlAvg(c.runs + r, c.out + out)) +
      (hlMsBar('runs', c.runs, r, b.out ? 0 : 50) || '<p class="hl-tot">' + _pf2Fmt(c.runs + r) + ' career runs</p>');
  }
  return html + '</li>';
}
function hlBowlerRow(w, site, iso) {
  var wk = hlNum(w.w) || 0, ov = hlOv(w.o), m = hlNum(w.m), runs = hlNum(w.r), balls = ov ? oversToBalls(Number(ov)) : 0;
  var html = hlTileTop(site || w.n, wk + '/' + (runs == null ? '' : runs), 'us') +
    hlMeta([ov ? _esc(ov) + ' ov' : '', m ? hlPlural(m, 'maiden', 'maidens') : '', balls && runs != null ? 'Econ ' + (runs / balls * 6).toFixed(2) : '']);
  if (site) {
    var c = hlCareer(site, iso), rc = runs || 0;
    html += hlAvgs(hlAvg(c.seasonRc + rc, c.seasonWk + wk), hlAvg(c.rc + rc, c.wk + wk)) +
      (hlMsBar('wickets', c.wk, wk, 3) || '<p class="hl-tot">' + _pf2Fmt(c.wk + wk) + ' career wickets</p>');
  }
  return html + '</li>';
}
function hlOppBatter(b, rec) {
  var r = hlNum(b.r) || 0, balls = hlNum(b.b);
  return hlTileTop(b.n, r + (balls != null ? '<small>(' + balls + ')</small>' : ''), 'them') + hlBatMeta(b) +
    (rec ? '<p class="hl-tot">v Hessle: ' + rec.games + ' ' + (rec.games === 1 ? 'game' : 'games') + ', ' + _pf2Fmt(rec.n) + ' runs</p>' : '') + '</li>';
}
// the two batters in: how their runs split, as one bar
function hlPair(bats, site, cls) {
  if (bats.length !== 2) return '';
  var a = hlNum(bats[0].r) || 0, b = hlNum(bats[1].r) || 0, nm = function(x) { var n = String(site(x) || x.n || ''); return _esc(n.split(' ')[0]); };
  return '<div class="hl-pair"><p><span>' + nm(bats[0]) + ' ' + a + '</span><span>Between them ' + (a + b) + '</span><span>' + nm(bats[1]) + ' ' + b + '</span></p>' +
    '<div class="hl-pairbar ' + cls + '" aria-hidden="true"><span style="flex:' + (a || 0.5) + '"></span><span style="flex:' + (b || 0.5) + '"></span></div></div>';
}
// the side's bowlers today, as a table; the best figures in bold; a line on each one's record against Hessle where it is known
function hlBowlTable(bowling, recs) {
  if (!bowling.length) return '';
  var best = bowling.slice().sort(function(x, y) { return (hlNum(y.w) || 0) - (hlNum(x.w) || 0) || (hlNum(x.r) || 0) - (hlNum(y.r) || 0); })[0];
  return '<table class="hl-btab"><thead><tr><th scope="col">Bowler</th><th scope="col">O</th><th scope="col">M</th><th scope="col">R</th><th scope="col">W</th></tr></thead><tbody>' +
    bowling.map(function(w, k) {
      var rec = recs[k];
      return '<tr' + (w === best && (hlNum(w.w) || 0) > 0 ? ' class="best"' : '') + '><th scope="row">' + _esc(w.n) + (rec ? '<small>v Hessle: ' + _pf2Fmt(rec.n) + ' ' + (rec.n === 1 ? 'wicket' : 'wickets') + ' in ' + rec.games + '</small>' : '') + '</th><td>' +
        (_esc(hlOv(w.o)) || '') + '</td><td>' + hlCell(w.m) + '</td><td>' + hlCell(w.r) + '</td><td>' + hlCell(w.w) + '</td></tr>';
    }).join('') + '</tbody></table>';
}
function hlLive(g) {
  var inns = g.innings || [], i = inns[inns.length - 1], iso = hlDate(g), blocks = '';
  if (!i) return '';
  var detail = typeof DETAIL_READY !== 'undefined' && DETAIL_READY;
  var card = i.card || [], bowling = i.bowling || [];
  if (i.us) {
    var bats = card.filter(function(b) { return !b.out; }).slice(0, 2);
    if (bats.length) blocks += '<section class="hl-blk"><h3>At the crease</h3><ul class="hl-rows hl-tiles">' + bats.map(function(b) { return hlBatterRow(b, hlSite(b), iso); }).join('') + '</ul>' + hlPair(bats, hlSite, 'us') + '</section>';
    if (bowling.length) blocks += '<section class="hl-blk"><h3>Their bowlers</h3>' + hlBowlTable(bowling, bowling.map(function(w) { return w.pid && detail ? hlOppRecord('bowl', w.pid, iso) : null; })) + '</section>';
  } else {
    var ib = card.filter(function(b) { return !b.out; }).slice(0, 2);
    if (ib.length) blocks += '<section class="hl-blk"><h3>Their batters</h3><ul class="hl-rows hl-tiles">' + ib.map(function(b) { return hlOppBatter(b, b.pid && detail ? hlOppRecord('bat', b.pid, iso) : null); }).join('') + '</ul>' + hlPair(ib, function() { return null; }, 'them') + '</section>';
    if (bowling.length) blocks += '<section class="hl-blk"><h3>Hessle bowling</h3><ul class="hl-rows hl-tiles">' + bowling.map(function(w) { return hlBowlerRow(w, hlSite(w), iso); }).join('') + '</ul></section>';
  }
  return hlLast5(g) + hlLastWicket(g) + blocks + hlFow(g);
}
// ── The last 5 overs, from the scores seen at each check (sh: [[balls in the game, innings, runs, wickets]]) ──
function hlLast5(g) {
  var inns = g.innings || [], k = inns.length - 1, sh = (g.sh || []).filter(function(h) { return h[1] === k; });
  if (k < 0 || g.status !== 'live' || !sh.length) return '';
  var now = sh[sh.length - 1], back = sh.filter(function(h) { return h[0] <= now[0] - 30; }).pop();
  var start = back || null, i0 = k > 0 ? oversToBalls(Number(hlOv(inns[0].overs)) || 0) : 0;
  if (!start) { if (now[0] - i0 < 30) start = [i0, k, 0, 0]; else return ''; }   // the innings is younger than 5 overs: since it began
  var balls = now[0] - start[0], runs = now[2] - start[2], wk = now[3] - start[3];
  if (balls <= 0) return '';
  var tile = function(v, l, cls) { return '<div class="hl-l5t' + (cls ? ' ' + cls : '') + '"><b>' + v + '</b><span>' + l + '</span></div>'; };
  var since = back ? 'The last ' + (Math.round(balls / 6) === 5 ? '5 overs' : hlOvTxt(balls)) : 'This innings so far';
  return '<section class="hl-blk hl-last5"><h3>' + since + '</h3><div class="hl-l5">' + tile(runs, runs === 1 ? 'run' : 'runs') +
    tile(wk, wk === 1 ? 'wicket' : 'wickets', wk ? 'wk' : '') + tile((runs / balls * 6).toFixed(1), 'an over') + '</div></section>';
}
function hlOvTxt(balls) { var o = Math.floor(balls / 6), b = balls % 6; return (b ? o + '.' + b : o) + ' overs'; }
// the wickets of the innings being played: fow from the pipeline (score when seen), else the card's dismissals in order
function hlWickets(g) {
  var inns = g.innings || [], k = inns.length - 1, i = inns[k]; if (!i) return [];
  var card = i.card || [], byName = {}; card.forEach(function(b) { byName[b.n] = b; });
  var f = (g.fow || []).filter(function(x) { return x.i === k; });
  if (f.length) return f.map(function(x) { return { w: x.w, r: x.r, r0: x.r0, o: x.o, b: byName[x.n] || { n: x.n } }; });
  var outs = card.filter(function(b) { return b.out && !/^retired/i.test(String(b.ho || b.how || '')); });
  return outs.length === 1 ? [{ w: 1, r: null, b: outs[0] }] : [];   // the card's order isn't the order they fell: only a lone wicket is sure
}
function hlLastWicket(g) {
  var ws = hlWickets(g), x = ws[ws.length - 1]; if (!x || g.status !== 'live') return '';
  var b = x.b, i = (g.innings || [])[(g.innings || []).length - 1], nm = (i.us && hlSite(b)) || b.n || '';
  if (!nm) return '';
  return '<section class="hl-blk hl-lastw"><p class="hl-lw-t">Latest wicket' + (x.o ? ' · over ' + _esc(String(Math.ceil(Number(x.o) || 0) || x.o)) : '') + '</p>' +
    '<p class="hl-lw-n"><b>' + _esc(nm) + ' ' + hlCell(b.r) + '</b>' + (hlNum(b.b) != null ? ' <small>(' + b.b + ')</small>' : '') + '</p>' +
    '<p class="hl-lw-h">' + _esc(b.how || '') + (x.r != null ? (b.how ? ' · ' : '') + _esc(i.side) + ' were ' + x.r + '/' + x.w : '') + '</p></section>';
}
function hlFow(g) {
  var ws = hlWickets(g).filter(function(x) { return x.r != null; }); if (!ws.length) return '';
  var i = (g.innings || [])[(g.innings || []).length - 1];
  return '<section class="hl-blk hl-fow"><h3>Fall of wickets</h3><ul>' + ws.map(function(x) {
    var nm = (i.us && hlSite(x.b)) || x.b.n || '';
    return '<li><span><b>' + x.w + '-' + x.r + '</b>' + (x.o ? ' <small>over ' + _esc(String(Math.ceil(Number(x.o) || 0) || x.o)) + '</small>' : '') + '</span><span>' + _esc(nm) + (hlNum(x.b.r) != null ? ' ' + x.b.r : '') + '</span></li>';
  }).join('') + '</ul><p class="hl-note">Scores at the wicket are from the check just after it; Play-Cricket sends the score every few minutes.</p></section>';
}
// ── Scouting tab: the opponent's league season (the scouting report's league cards), kept between refreshes ──
var HL_SCOUT = {};
function hlScout(g) {
  var opp = (g && g.opponent) || '';
  if (HL_SCOUT[opp] != null) return '<div id="hl-scout">' + HL_SCOUT[opp] + '</div>';
  setTimeout(function() {
    var el = document.getElementById('hl-scout'); if (!el || typeof scoutLeague !== 'function') return;
    scoutLeague(opp, el, function(html) { HL_SCOUT[opp] = html || '<p class="hl-note">' + _esc(opp) + ' aren’t in any of the league tables we follow.</p>'; if (!html) el.innerHTML = HL_SCOUT[opp]; }, g.team);
  }, 0);
  return '<div id="hl-scout"><p class="hl-note">Looking up their league season…</p></div>';
}

// ── Scorecard tab: every innings so far, in the match centre's table style ──
// live rows hold numbers or null (older rows lack fours, sixes, overs bowled and maidens): a missing figure shows as a blank cell
function hlNum(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
// overs as the feed gives them ("12.3" or 12.3): anything else (missing, text) is blank
function hlOv(v) { return hlNum(v) != null ? String(v) : typeof v === 'string' && /^\d+(\.\d)?$/.test(v.trim()) ? v.trim() : ''; }
// today's figures: runs (balls) for a batter, wickets/runs (overs) for a bowler; figures that aren't numbers are left out
function hlFig(r, b) { var n = hlNum(b); return '<b>' + hlCell(r) + '</b>' + (n != null ? ' <small>(' + n + ')</small>' : ''); }
function hlBowlFig(w) { var o = hlOv(w.o); return '<b>' + hlCell(w.w) + '/' + hlCell(w.r) + '</b>' + (o ? ' <small>(' + o + ' ov)</small>' : ''); }
function hlCell(v) { var n = hlNum(v); return n == null ? '' : String(n); }
function hlScore(i) { var w = hlNum(i.wkts); return (hlNum(i.runs) == null ? 0 : i.runs) + (w == null || w >= 10 ? '' : '/' + w); }
// Hessle's team-sheet names who have not come in: the card only lists batters who have batted
function hlNotBatted(g, i) {
  var card = i.card || [], sheet = g.sheet || [];
  if (!i.us || !card.length || !sheet.length) return [];
  var pids = {}, names = {};
  card.forEach(function(b) { if (b.pid) pids[b.pid] = 1; names[String(b.n || '').toLowerCase()] = 1; });
  return sheet.filter(function(p) { return !(p.pid && pids[p.pid]) && !names[String(p.n || '').toLowerCase()]; }).map(function(p) { return p.site || p.n; });
}
function hlInnings(g, i, k) {
  var card = i.card || [], bowling = i.bowling || [], runs = hlNum(i.runs) == null ? 0 : i.runs, sum = 0, ov = i.overs == null ? '' : _esc(i.overs) + ' overs';
  var rows = card.map(function(b) {
    var r = hlNum(b.r) == null ? 0 : b.r, how = b.out ? _esc(b.how || 'out') : 'not out';
    sum += r;
    return '<tr><td><b>' + _esc(b.site || b.n) + '</b><small class="mc2-sm">' + how + '</small></td><td class="mc2-how mc2-hm">' + how + '</td><td class="n"><b>' + r + '</b></td><td class="n">' + hlCell(b.b) + '</td><td class="n">' + hlCell(b.f4) + '</td><td class="n">' + hlCell(b.s6) + '</td></tr>';
  }).join('');
  var dnb = hlNotBatted(g, i), done = g.status === 'result' || g.status === 'innings break' || k < (g.innings || []).length - 1 || hlNum(i.wkts) >= 10 || i.declared;
  var bat = card.length ? '<div class="mc2-card mc2-tw"><div class="mc2-th">' + _esc(i.side) + ' batting</div><table class="mc2-t"><thead><tr><th scope="col">Batter</th><th scope="col" class="mc2-hm"></th><th scope="col">R</th><th scope="col">B</th><th scope="col">4s</th><th scope="col">6s</th></tr></thead><tbody>' + rows +
    '<tr class="mc2-ex"><td>Extras</td><td class="mc2-hm"></td><td class="n">' + Math.max(0, runs - sum) + '</td><td colspan="3"></td></tr>' +
    '<tr class="mc2-tot"><td>Total</td><td class="mc2-hm mc2-mut">' + ov + '</td><td class="n">' + hlScore(i) + '</td><td colspan="3"></td></tr></tbody></table>' +
    (dnb.length ? '<div class="mc2-dnb">' + (done ? 'Did not bat' : 'Yet to bat') + ': ' + dnb.map(_esc).join(', ') + '</div>' : '') + '</div>'
    : '<div class="mc2-card mc2-empty">' + _esc(i.side) + ' ' + hlScore(i) + (ov ? ' (' + ov + ')' : '') + '. The batting card isn’t in yet.</div>';
  var bowl = bowling.length ? '<div class="mc2-card mc2-tw"><div class="mc2-th">' + _esc(i.us ? (g.opponent || 'Opposition') : 'Hessle') + ' bowling</div><table class="mc2-t"><thead><tr><th scope="col">Bowler</th><th scope="col">O</th><th scope="col">M</th><th scope="col">R</th><th scope="col">W</th></tr></thead><tbody>' +
    bowling.map(function(w) {
      return '<tr><td><b>' + _esc(w.site || w.n) + '</b></td><td class="n">' + (w.o == null ? '' : _esc(w.o)) + '</td><td class="n">' + hlCell(w.m) + '</td><td class="n">' + hlCell(w.r) + '</td><td class="n"><b>' + hlCell(w.w) + '</b></td></tr>';
    }).join('') + '</tbody></table></div>' : '';
  return '<section class="hl-inn" data-inn="' + (i.us ? 'us' : 'them') + '">' + bat + bowl + '</section>';
}
function hlScorecard(g) {
  var inns = (g && g.innings) || [];
  return inns.length ? inns.map(function(i, k) { return hlInnings(g, i, k); }).join('') : '<p class="hl-note">The scorecard isn’t in yet.</p>';
}

// ── Head-to-head tab: Hessle's record against today's opponent, from the games before today ──
// The live row has the Play-Cricket club name ("Driffield Town CC"); the site's matches use alias-resolved names ("Driffield Town").
// Match on askOppKey, then on "starts with" either way ("sutton on hull" v "sutton"); the busiest site opponent wins a tie.
function hlOppName(opponent) {
  var k = askOppKey(String(opponent || '')), cnt = {}, best = null;
  if (!k) return null;
  CRICKET_DATA.matches.forEach(function(m) { cnt[m.Opponent] = (cnt[m.Opponent] || 0) + 1; });
  var names = Object.keys(cnt);
  var exact = names.filter(function(n) { return askOppKey(n) === k; });
  var loose = names.filter(function(n) { var a = askOppKey(n); return a && (k.indexOf(a + ' ') === 0 || a.indexOf(k + ' ') === 0); });
  (exact.length ? exact : loose).forEach(function(n) { if (!best || cnt[n] > cnt[best]) best = n; });
  return best;
}
function hlWLD(ms) {
  var r = { W: 0, L: 0, D: 0, n: ms.length, d: drawnText(ms) };
  ms.forEach(function(m) { if (m.Result === 'W' || m.Result === 'L' || m.Result === 'D') r[m.Result]++; });
  return r;
}
// iso (optional): only games strictly before it count
function hlH2HData(opponent, team, iso) {
  var name = hlOppName(opponent), before = function(r) { return !iso || r.Date < iso; };
  var out = { thisXI: hlWLD([]), allXIs: hlWLD([]), last: null, topRuns: [], topWk: [], hiScore: null, bestBowl: null, theirBest: [] };
  if (!name) return out;
  var mine = function(r) { return r.Opponent === name && before(r); };
  var ms = CRICKET_DATA.matches.filter(mine).sort(function(a, b) { return a.Date < b.Date ? -1 : a.Date > b.Date ? 1 : 0; });
  out.allXIs = hlWLD(ms);
  out.thisXI = hlWLD(ms.filter(function(m) { return m.Team === team; }));
  out.last = ms.length ? ms[ms.length - 1] : null;
  var top = function(rows, nk, vk, ok) {
    var t = {};
    rows.forEach(function(r) { if (ok(r) && r[nk] && !NOT_PLAYERS.has(r[nk]) && hlNum(r[vk])) t[r[nk]] = (t[r[nk]] || 0) + r[vk]; });
    return Object.keys(t).filter(function(n) { return t[n] > 0; }).map(function(n) { return { name: n, v: t[n] }; }).sort(function(a, b) { return b.v - a.v; }).slice(0, 3);
  };
  out.topRuns = top(CRICKET_DATA.batting || [], 'Batter', 'Runs', mine).map(function(x) { return { name: x.name, runs: x.v }; });
  out.topWk = top(CRICKET_DATA.bowling || [], 'Bowler', 'Wickets', mine).map(function(x) { return { name: x.name, wk: x.v }; });
  (CRICKET_DATA.batting || []).forEach(function(r) {
    if (mine(r) && hlNum(r.Runs) != null && (!out.hiScore || r.Runs > out.hiScore.runs)) out.hiScore = { name: r.Batter, runs: r.Runs, date: r.Date };
  });
  (CRICKET_DATA.bowling || []).forEach(function(r) {
    if (!mine(r) || hlNum(r.Wickets) == null || hlNum(r.Runs) == null) return;
    var b = out.bestBowl;
    if (!b || r.Wickets > b.wk || (r.Wickets === b.wk && r.Runs < b.runs)) out.bestBowl = { name: r.Bowler, wk: r.Wickets, runs: r.Runs, date: r.Date };
  });
  // the opposition's players come with the detail file, which loads after the page: leave them out until it has
  if (typeof DETAIL_READY !== 'undefined' && DETAIL_READY) {
    var tb = top(CRICKET_DATA.opp_batting || [], 'Batter', 'Runs', function(r) { return mine(r) && _did(r); });
    var tw = top(CRICKET_DATA.opp_bowling || [], 'Bowler', 'Wickets', mine);
    out.theirBest = tb.map(function(x) { return { name: x.name, what: x.v + (x.v === 1 ? ' run' : ' runs') }; })
      .concat(tw.map(function(x) { return { name: x.name, what: x.v + (x.v === 1 ? ' wicket' : ' wickets') }; }));
  }
  return out;
}
function hlRecLine(label, r) {
  return '<li><div class="hl-pl"><span class="hl-nm">' + _esc(label) + '</span><span class="hl-today"><b>' + r.W + '</b> won &middot; <b>' + r.L + '</b> lost' + (r.D ? ' &middot; ' + r.d.replace(/\d+/g, '<b>$&</b>') : '') + '</span></div></li>';
}
function hlPlayerList(title, rows, fmt) {
  return rows.length ? '<section class="hl-blk"><h3>' + _esc(title) + '</h3><ul class="hl-rows">' + rows.map(function(x) {
    return '<li><div class="hl-pl"><span class="hl-nm">' + _esc(x.name) + '</span><span class="hl-today">' + fmt(x) + '</span></div></li>';
  }).join('') + '</ul></section>' : '';
}
function hlH2H(g) {
  var opp = (g && g.opponent) || 'them', team = g && g.team, d = hlH2HData(g && g.opponent, team, hlDate(g || {}));
  if (!d.allXIs.n) return '<section class="hl-blk"><h3>Head-to-head</h3><p class="hl-note">First meeting: Hessle haven’t played ' + _esc(opp) + ' before, as far as the site’s records go.</p></section>';
  var last = d.last, out = '<section class="hl-blk"><h3>Head-to-head v ' + _esc(opp) + '</h3><ul class="hl-rows">' +
    (team && d.thisXI.n ? hlRecLine(team + ' XI (' + d.thisXI.n + ')', d.thisXI) : '') + hlRecLine('All XIs (' + d.allXIs.n + ')', d.allXIs) + '</ul>';
  if (last) out += '<p class="hl-note">Last met ' + _esc(_shortDate(last.Date)) + ' (' + _esc(last.Team) + ' XI): ' + ({ W: 'Hessle won', L: 'Hessle lost', D: 'drawn', T: 'tied' }[resKey(last)] || 'no result') +
    (hlNum(last['Runs Scored']) != null && hlNum(last['Runs Conceded']) != null ? ', ' + last['Runs Scored'] + ' v ' + last['Runs Conceded'] : '') + '.</p>';
  out += '</section>' + hlPlayerList('Hessle run-scorers', d.topRuns, function(x) { return '<b>' + hlNum(x.runs) + '</b> runs'; }) +
    hlPlayerList('Hessle wicket-takers', d.topWk, function(x) { return '<b>' + hlNum(x.wk) + '</b> wkts'; });
  var best = [];
  if (d.hiScore) best.push('Highest score <b>' + hlNum(d.hiScore.runs) + '</b> (' + _esc(d.hiScore.name) + ')');
  if (d.bestBowl && d.bestBowl.wk > 0) best.push('Best bowling <b>' + hlNum(d.bestBowl.wk) + '/' + hlNum(d.bestBowl.runs) + '</b> (' + _esc(d.bestBowl.name) + ')');
  if (best.length) out += '<p class="hl-line hl-sum">' + best.join('<span class="hl-sep">&middot;</span>') + '</p>';
  return out + hlPlayerList('Their best v Hessle', d.theirBest, function(x) { return _esc(x.what); });
}

// ── Fantasy tab: what each Hessle player has scored so far, by the fantasy game's own rules (pipeline/fantasy.py POINTS) ──
// No rating bonus (the ratings only exist once the game is on the site). Win and Man of the Match count at the result only.
var FANTASY_POINTS = { run: 1, six: 2, fifty: 10, hundred: 20, duck: -8, wicket: 12, maiden: 4, four_wkts: 8, five_wkts: 16,
  catch: 5, stumping: 8, run_out: 10, three_catches: 4, motm: 10, win: 3 };
var HL_PART_LABEL = { runs: 'runs', sixes: 'sixes', fifty: '50', hundred: '100', duck: 'duck', wickets: 'wickets', maidens: 'maidens', four_wkts: '4-for', five_wkts: '5-for',
  catches: 'catches', stumpings: 'stumpings', run_outs: 'run outs', three_catches: '3 catches', motm: 'Man of the Match', win: 'win' };
function hlNameKey(n) { return String(n || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
// Play-Cricket full names (fielders, bowlers) -> site names, from the Hessle people the card already resolves
function hlNameMap(g) {
  var map = {};
  var put = function(row) { var k = hlNameKey(row.n); if (k && !map[k]) map[k] = hlSite(row) || row.n; };
  (g.sheet || []).forEach(put);
  (g.innings || []).forEach(function(i) { if (i.us) (i.card || []).forEach(put); else (i.bowling || []).forEach(put); });
  return map;
}
// how-out codes that never give a duck: pipeline/transform.py HOW_OUT's Retired, Retired Not Out and Not Out (same normalising as its _code)
var HL_NO_DUCK = { rtd: 1, retired: 1, retiredout: 1, ro_retired: 1, rh: 1, retiredhurt: 1, retirednotout: 1, rtno: 1, no: 1, notout: 1 };
function hlHowCode(s) { return String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z_]/g, ''); }
// did Hessle win? Only when the result text names Hessle as the winner ("Hessle won by 5 wickets", "Walkington won by 8 wickets")
function hlWon(g) {
  var m = /^(.*?)\s+won\b/i.exec(String(g.result || '').trim());
  if (!m) return false;
  return hlNameKey(m[1]).indexOf('hessle') >= 0;
}
function hlFantasyPoints(g) {
  var P = FANTASY_POINTS, map = hlNameMap(g || {}), out = {}, played = {}, result = !!g && g.status === 'result';
  var site = function(n) { var k = hlNameKey(n); return k ? (map[k] || String(n).trim()) : ''; };
  var rec = function(p) { return out[p] || (out[p] = { name: p, pts: 0, parts: {} }); };
  var add = function(p, rule, pts) {
    if (!p || NOT_PLAYERS.has(p)) return;
    rec(p); played[p] = 1;
    if (!pts) return;
    out[p].parts[rule] = (out[p].parts[rule] || 0) + pts; out[p].pts += pts;
  };
  var mark = function(p) { if (p && !NOT_PLAYERS.has(p)) { rec(p); played[p] = 1; } };
  var catches = {}, inns = (g && g.innings) || [], sheet = (g && g.sheet) || [];
  sheet.forEach(function(p) { mark(p.site || p.n); });
  inns.forEach(function(i) {
    if (i.us) {
      (i.card || []).forEach(function(b) {
        var p = b.site || hlSite(b) || b.n, r = hlNum(b.r) == null ? 0 : b.r, s6 = hlNum(b.s6);
        mark(p);
        add(p, 'runs', r * P.run);
        if (s6) add(p, 'sixes', s6 * P.six);
        if (r >= 100) add(p, 'hundred', P.hundred); else if (r >= 50) add(p, 'fifty', P.fifty);
        if (r === 0 && b.out && !HL_NO_DUCK[hlHowCode(b.ho)] && !HL_NO_DUCK[hlHowCode(b.how)] && !/retired/i.test(String(b.how || ''))) add(p, 'duck', P.duck);
      });
    } else {
      (i.bowling || []).forEach(function(w) {
        var p = w.site || hlSite(w) || w.n, wk = hlNum(w.w) || 0, m = hlNum(w.m) || 0;
        mark(p);
        add(p, 'wickets', wk * P.wicket); add(p, 'maidens', m * P.maiden);
        if (wk >= 5) add(p, 'five_wkts', P.five_wkts); else if (wk >= 4) add(p, 'four_wkts', P.four_wkts);
      });
      // Hessle's fielding is on the opposition's card: who took each catch, stumping and run out
      (i.card || []).forEach(function(b) {
        if (!b.out) return;
        var h = String(b.ho || '').toLowerCase().replace(/[^a-z]/g, ''), f = site(b.fielder), bw = site(b.bowler), p = '';
        if (h === 'ctb' || h === 'cb' || h === 'ctandb' || h === 'candb' || h === 'caughtandbowled') { p = bw; if (p) { add(p, 'catches', P.catch); catches[p] = (catches[p] || 0) + 1; } }
        else if (h === 'ct' || h === 'c' || h === 'caught') { p = f; if (p) { add(p, 'catches', P.catch); catches[p] = (catches[p] || 0) + 1; } }
        else if (h === 'st' || h === 'stumped') {
          p = f; if (!p) { var wk = sheet.filter(function(x) { return x.wk; })[0]; p = wk ? (wk.site || site(wk.n)) : ''; }
          if (p) add(p, 'stumpings', P.stumping);
        } else if (h === 'runout' || h === 'ro') { if (f) add(f, 'run_outs', P.run_out); }
      });
    }
  });
  Object.keys(catches).forEach(function(p) { if (catches[p] >= 3) add(p, 'three_catches', P.three_catches); });
  if (result) {
    if (hlWon(g)) Object.keys(played).forEach(function(p) { add(p, 'win', P.win); });
    var iso = hlDate(g), mo = ((CRICKET_DATA.motm || []).filter(function(r) { return r.Date === iso && r.Team === g.team; })[0] || {}).MOTM;
    if (mo && played[mo]) add(mo, 'motm', P.motm);
  }
  return Object.keys(out).map(function(k) { return out[k]; });
}
function hlFantasy(g) {
  var rows = hlFantasyPoints(g || {}).sort(function(a, b) { return b.pts - a.pts || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0); });
  if (!rows.length) return '<section class="hl-blk"><h3>Fantasy points</h3><p class="hl-note">No points yet.</p></section>';
  var li = rows.map(function(r) {
    var bits = Object.keys(r.parts).map(function(k) { return _esc(HL_PART_LABEL[k] || k) + ' ' + (r.parts[k] > 0 ? '+' : '') + hlNum(r.parts[k]); }).join(', ');
    return '<li><div class="hl-pl"><span class="hl-nm">' + _esc(r.name) + '</span><span class="hl-today"><b>' + hlNum(r.pts) + '</b></span></div>' + (bits ? '<div class="hl-sub">' + bits + '</div>' : '') + '</li>';
  }).join('');
  return '<section class="hl-blk"><h3>Fantasy points</h3><ul class="hl-rows">' + li + '</ul>' +
    '<p class="hl-note">' + (g.status === 'result' ? 'Final points before the match rating bonus and Man of the Match, which are added once the game is on the site.' : 'Provisional until the result: the win and Man of the Match points are added then.') + '</p></section>';
}

// While a game is on, Watch is the live game page: its own heading and intro step aside, and the replays get a heading of their own
function hlPageMode(on) {
  var pg = document.getElementById('page-watch'); if (!pg) return;
  pg.classList.toggle('hl-on', !!on);
  var bar = pg.querySelector('.wt-bar'); if (!bar) return;
  var h = pg.querySelector('.wt-replays-h');
  if (on && !h) bar.insertAdjacentHTML('beforebegin', '<h2 class="wt-replays-h">Replays</h2>');
  if (!on && h) h.remove();
}
