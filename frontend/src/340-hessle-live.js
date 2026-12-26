// ════ Hessle Live: today's games on the Watch page (stream, team sheet, scorecard, head-to-head, fantasy) ════
// Rows come from LIVE_SCORES (the live-scores file). Old rows lack newer fields (innings card, sheet, ...): every render tolerates that.
// This file has the data; 341-live-scoreboard.js draws the page and 342-live-moments.js the big moments.
var HL = { team: null, tab: 'live', strip: 'mid', other: false, inn: null };
var HL_TABS = [['live', 'Live'], ['scorecard', 'Scorecard'], ['wincast', 'WinCast'], ['h2h', 'Rivals'], ['scout', 'Scouting'], ['fantasy', 'Fantasy']];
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
  var bat = function(n, r, b, f4, s6, out, ho, bowler, fielder) { return { n: n, site: n, r: r, b: b, f4: f4, s6: s6, out: !!out, ho: ho || '', bowler: bowler, fielder: fielder }; };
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
        card: [bat(bats[0], 34, 40, 5, 0, true, 'ct', 'A Ward', 'M Jones'), bat(bats[1], 9, 15, 1, 0, true, 'lbw', 'A Ward'), bat(bats[2], 22, 25, 3, 0, true, 'b', 'P Green'),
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
// a club's badge beside its name (Hessle's own for us); nothing when the club has none on file
function hlCrest(name, us) {
  if (us) return '<img class="hl-crest us" src="logo.png" alt="" width="24" height="24">';
  return typeof crestHTML === 'function' ? crestHTML(name, 'crest-xs hl-crest') : '';
}
// one of today's games: who it is, the batting side's badge and score, and Hessle's WinCast chance (or how it stands)
function hlGameCard(sel, x) {
  var inns = x.innings || [], cur = inns[inns.length - 1], on = x.team === sel.team;
  var st = { 'innings break': 'Break', result: hlWon(x) ? 'Won' : 'Result', 'not started': x.time || 'Today' }[x.status], pc = x.wc && hlNum(x.wc.us) != null ? x.wc.us + '%' : 'Live';
  return '<button type="button" class="hl-game' + (on ? ' active' : '') + '" aria-pressed="' + on + '" onclick="hlTeam(' + _jsArg(x.team) + ')">' +
    '<span class="hl-g-t">' + _esc(x.team) + ' XI ' + (x.home === false ? 'at ' : 'v ') + _esc(hlClub(x.opponent)) + '</span><span class="hl-g-s">' + (cur ? hlCrest(cur.us ? '' : (x.opponent || ''), cur.us) + '<b>' + hlScore(cur) + '</b>' : hlCrest(x.opponent || '', false)) +
    '<em>' + _esc(st || pc) + '</em></span></button>';
}

// ── Players: careers and milestones ──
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
function hlMsBar(kind, before, today, reach) {
  var ms = hlMilestone(kind, before, today, reach);
  if (!ms) return '';
  var next = pf2NextMilestone(kind, before), left = next - before - today, win = Math.max(reach, left, 1);
  var pct = left <= 0 ? 100 : (1 - left / win) * 100;
  return '<div class="hl-msb' + (left <= 0 ? ' done' : '') + '"><span class="hl-track" aria-hidden="true"><span style="width:' + pct.toFixed(1) + '%"></span></span>' + ms + '</div>';
}
// an average to one decimal, as the profile shows it; a dash when there is nothing to divide by
function hlAvg(n, d) { return d > 0 ? (n / d).toFixed(1) : '–'; }
function hlMeta(bits) { bits = bits.filter(Boolean); return bits.length ? '<p class="hl-meta">' + bits.join(', ') + '</p>' : ''; }
function hlPlural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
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
// ── Scouting tab: the opponent’s league season, kept between refreshes ──
var HL_SCOUT = {};

// live rows hold numbers or null (older rows lack fours, sixes, overs bowled and maidens): a missing figure shows as a blank cell
function hlNum(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
// overs as the feed gives them ("12.3" or 12.3): anything else (missing, text) is blank
function hlOv(v) { return hlNum(v) != null ? String(v) : typeof v === 'string' && /^\d+(\.\d)?$/.test(v.trim()) ? v.trim() : ''; }
// the same for reading: "32" rather than "32.0"
function hlOvs(v) { return hlOv(v).replace(/\.0$/, ''); }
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

// ── Fantasy tab: what each Hessle player has scored so far, by the fantasy game's own rules (pipeline/fantasy.py POINTS) ──
// No rating bonus (the ratings only exist once the game is on the site). Win and Man of the Match count at the result only.
var FANTASY_POINTS = { run: 1, six: 2, fifty: 10, hundred: 20, duck: -8, wicket: 12, maiden: 4, four_wkts: 8, five_wkts: 16,
  catch: 5, stumping: 8, run_out: 10, three_catches: 4, motm: 10, win: 3 };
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

// While a game is on, Watch is the live game page: its own heading and intro step aside, and the replays get a heading of their own
function hlPageMode(on) {
  var pg = document.getElementById('page-watch'); if (!pg) return;
  pg.classList.toggle('hl-on', !!on);
  var bar = pg.querySelector('.wt-bar'); if (!bar) return;
  var h = pg.querySelector('.wt-replays-h');
  if (on && !h) bar.insertAdjacentHTML('beforebegin', '<h2 class="wt-replays-h">Replays</h2>');
  if (!on && h) h.remove();
}
