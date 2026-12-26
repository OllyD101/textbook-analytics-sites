// ════ Hessle Live, drawn: the scoreboard under the video, its red panel (batter or bowler, chase or total, stand) and the tabs ════
// Everything from the feed goes through _esc, hlNum, hlCell or hlOv before it reaches the page.
function hlLast(g) { return (g.innings || [])[(g.innings || []).length - 1] || null; }
function hlPlaying(g) { return g.status === 'live' || g.status === 'innings break'; }
function hlClub(n) { return String(n || '').replace(/\s+(c\.?c\.?|cricket club)$/i, ''); }
function hlSurname(n) { return String(n || '').trim().split(/\s+/).pop() || ''; }
function hlBalls(o) { return oversToBalls(Number(hlOv(o)) || 0); }
function hlH(t, small) { return '<h3>' + t + (small ? ' <small>' + small + '</small>' : '') + '</h3>'; }
// one line of a list: what it is, its figure on the right, a quieter line below (all three already safe for the page)
function hlRow(a, b, sub) { return '<li><div class="hl-pl"><span class="hl-nm">' + a + '</span><span class="hl-today">' + (b || '') + '</span></div>' + (sub ? '<div class="hl-sub">' + sub + '</div>' : '') + '</li>'; }
function hlList(title, small, rows) { rows = rows.filter(Boolean); return rows.length ? '<section class="hl-blk">' + hlH(title, small) + '<ul class="hl-rows">' + rows.join('') + '</ul></section>' : ''; }
function hlStat(v, label) { return '<div class="hl-stat"><b>' + v + '</b><span>' + label + '</span></div>'; }
// a player's cut-out photo, or the club's badge for someone without one
function hlFace(name) {
  var p = photoFor(name);
  return '<img class="hl-face' + (p ? '' : ' none') + '" src="' + (p || 'logo.png') + '" alt="">';
}

// ── The scoreboard: the score with both badges, and WinCast ──
function hlBoard(g) {
  var i = hlLast(g), opp = hlClub(g.opponent) || 'Opponents', prev = (g.innings || []).length > 1 ? g.innings[g.innings.length - 2] : null;
  var st = { live: 'Live', 'innings break': 'Break', result: 'Result', 'not started': 'Today' }[g.status] || g.status || '';
  var out = '<div class="hl-who"><span class="hl-v">' + _esc(g.team) + ' XI ' + (g.home === false ? 'at ' : 'v ') + _esc(g.opponent || '') + '</span>' +
    (g.demo ? '<span class="hl-demo">Demo: made-up scores</span>' : '') + '<span class="hl-st' + (g.status === 'live' ? ' on' : '') + '">' + _esc(st) + '</span></div>';
  if (!i) return out + '<div class="hl-vs">' + hlCrest('', true) + '<div><b>' + (/^\d{1,2}:\d{2}$/.test(g.time || '') ? _esc(g.time) : 'v') + '</b><span>' + _esc(hlStartsIn(g)) + '</span></div>' + hlCrest(g.opponent || '', false) + '</div>' +
    (g.home === false ? '<p class="hl-vs-n">Away games aren’t filmed. The score shows here.</p>' : '<p class="hl-vs-n">The stream starts just before play</p>');
  var ov = hlOvs(i.overs), mx = hlNum(g.max_overs), runs = hlNum(i.runs), oUs = prev ? prev.us : !i.us;
  var other = prev ? '<b>' + hlScore(prev) + '</b><span>' + (prev.us ? 'Hessle' : _esc(opp)) + '</span>'
    : g.status === 'innings break' && runs != null ? '<b>' + (runs + 1) + '</b><span>to win</span>' : '<b>To bat</b><span>' + (i.us ? _esc(opp) : 'Hessle') + '</span>';
  out += '<div class="hl-score">' + hlCrest(i.us ? '' : (g.opponent || i.side), i.us) + '<b class="hl-big">' + hlScore(i) + '</b>' +
    (ov ? '<span class="hl-ov">' + ov + (mx && g.status === 'live' ? ' of ' + mx : '') + ' overs</span>' : '') + '<div class="hl-oth">' + other + '</div>' + hlCrest(oUs ? '' : (g.opponent || ''), oUs) + '</div>';
  return out + (hlPlaying(g) && g.wc && hlNum(g.wc.us) != null ? hlChance(g) : '');
}
function hlBarHTML(g) {
  var cs = wcPair('Hessle', g.opponent || ''), us = Math.max(0, Math.min(100, Math.round(g.wc.us)));
  return '<div class="hl-wbar" aria-hidden="true"><i style="width:' + us + '%;background:' + cs[0] + '"></i><i style="background:' + cs[1] + '"></i></div>';
}
function hlChance(g) {
  var us = Math.max(0, Math.min(100, Math.round(g.wc.us)));
  return '<div class="hl-win">' + hlBarHTML(g) + '<p><b>Hessle ' + us + '%</b><span>WinCast</span><b><i>' + _esc(hlClub(g.opponent) || 'Opponents') + '</i> ' + (100 - us) + '%</b></p></div>';
}
// "starts in 40 minutes", from the start time Play-Cricket gives (UK time)
function hlStartsIn(g) {
  var t = /^(\d{1,2}):(\d{2})$/.exec(g.time || ''); if (!t) return 'starts today';
  var now = _lgUK().hm.split(':'), m = (+t[1] - +now[0]) * 60 + (+t[2] - +now[1]);
  return m <= 0 ? 'about to start' : m < 60 ? 'starts in ' + hlPlural(m, 'minute', 'minutes') : m < 90 ? 'starts in an hour' : 'starts in ' + Math.round(m / 60) + ' hours';
}

// ── The red panel ──
function hlBig(n, words, right) { return '<div class="hl-bigrow"><b class="hl-huge">' + n + '</b><span>' + words + '</span><div>' + (right || '') + '</div></div>'; }
function hlWith(label, v) { return v == null ? '' : '<p>' + label + ' <b>' + v + '</b></p>'; }
// what's left, in the words people use: "13 overs", "12.4 overs", and balls once it's close
function hlLeft(b) { return b <= 30 ? hlPlural(b, 'ball', 'balls') : hlOvTxt(b); }
function hlNeed(g) {
  var c = g.chase, need = c ? hlNum(c.need) : null, left = c ? hlNum(c.balls_left) : null;
  return need == null ? null : { need: need, left: left, who: _esc(c.batting === 'Hessle' ? 'Hessle' : hlClub(c.batting)), us: c.batting === 'Hessle' };
}
function hlStripTabs(g) { var i = hlLast(g); return [['who', i && i.us ? 'Batter' : 'Bowler'], ['mid', (g.innings || []).length > 1 ? 'Chase' : 'Total'], ['stand', 'Stand']]; }
function hlMid(g) {
  var i = hlLast(g), rr = hlRunRate(i), n = hlNeed(g), one = function(v) { return v == null ? null : Number(v).toFixed(1); };
  if (n) return hlBig(n.need, (n.us ? 'to win' : n.who + ' need') + (n.left != null ? (n.us ? ' from<br>' : '<br>from ') + hlLeft(n.left) : ''),
    (n.left > 0 ? hlWith('Need', one(n.need / n.left * 6)) : '') + hlWith('Going at', one(rr)));
  if ((g.innings || []).length > 1) return hlBig(hlScore(i), 'after<br>' + (hlOvs(i.overs) || '0') + ' overs', hlWith('Going at', one(rr)));
  var mx = hlNum(g.max_overs), used = hlBalls(i.overs), wc = g.wc || {};
  var proj = hlNum(wc.proj) != null ? wc.proj : mx && used >= 30 && rr ? Math.round((hlNum(i.runs) || 0) + Number(rr) * (mx * 6 - used) / 6) : null;
  return proj == null ? hlBig(hlScore(i), 'so far', hlWith('Going at', one(rr))) : hlBig(proj, 'heading for,<br>at this rate', hlWith('Par here', hlNum(wc.par)) + hlWith('Going at', one(rr)));
}
// season average with today in it, and the best (or most) against today's opponent before today
function hlVs(g, site) {
  var name = hlOppName(g.opponent), iso = hlDate(g), out = { best: null, wk: 0 };
  if (!name) return out;
  var mine = function(r) { return r.Opponent === name && (!iso || r.Date < iso); };
  (CRICKET_DATA.batting || []).forEach(function(r) { if (r.Batter === site && mine(r) && hlNum(r.Runs) != null && _did(r) && (out.best == null || r.Runs > out.best)) out.best = r.Runs; });
  (CRICKET_DATA.bowling || []).forEach(function(r) { if (r.Bowler === site && mine(r)) out.wk += hlNum(r.Wickets) || 0; });
  return out;
}
function hlIn(i) { return (i.card || []).filter(function(b) { return !b.out; }).slice(0, 2); }
function hlBatterPanel(g) {
  var i = hlLast(g), bats = hlIn(i).sort(function(a, b) { return (hlNum(b.r) || 0) - (hlNum(a.r) || 0); }), b = bats[HL.other && bats[1] ? 1 : 0];
  if (!b) return hlBig(hlScore(i), 'the batting card<br>isn’t in yet');
  var site = hlSite(b), r = hlNum(b.r) || 0, balls = hlNum(b.b), iso = hlDate(g), st = [];
  if (site) {
    var c = hlCareer(site, iso), out = b.out ? 1 : 0, v = hlVs(g, site), opp = _esc(hlClub(g.opponent));
    if (c.seasonOut + out > 0) st.push(hlStat(hlAvg(c.seasonRuns + r, c.seasonOut + out), iso.slice(0, 4) + ' average'));
    if (v.best != null) st.push(hlStat(v.best, 'best v ' + opp));
    if (st.length < 2 && c.out + out > 0) st.push(hlStat(hlAvg(c.runs + r, c.out + out), 'career average'));
  }
  if (st.length < 2 && balls) st.push(hlStat(Math.round(r / balls * 100), 'runs per 100 balls'));
  if (st.length < 2 && hlNum(b.f4) != null) st.push(hlStat(b.f4, 'fours'));
  return hlFace(site) + '<div class="hl-ptxt"><p class="hl-pname">' + _esc(site || b.n) + ' ' + r + (balls != null ? ' <span>(' + balls + ')</span>' : '') + '</p><div class="hl-stats">' + st.slice(0, 2).join('') + '</div>' +
    (bats[1] ? '<button type="button" class="hl-swap" onclick="HL.other=!HL.other;hlRender()" aria-label="Show ' + _esc(hlSite(bats[HL.other ? 0 : 1]) || bats[HL.other ? 0 : 1].n) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h15l-4-4M20 15H5l4 4"/></svg></button>' : '') + '</div>';
}
// whoever bowled most recently as far as the checks can tell (HL.bowler, from 342-live-moments.js); else the best figures so far
function hlBowlerPanel(g) {
  var i = hlLast(g), ws = (i.bowling || []).slice().sort(function(a, b) { return (hlNum(b.w) || 0) - (hlNum(a.w) || 0) || (hlNum(a.r) || 0) - (hlNum(b.r) || 0); });
  var now = ws.filter(function(w) { return HL.bowler && HL.bowler[g.key] === w.n; })[0], w = now || ws[0];
  if (!w) return hlBig(hlScore(i), 'the bowling card<br>isn’t in yet');
  var site = hlSite(w), v = site ? hlVs(g, site) : { wk: 0 }, ov = hlOvs(w.o), runs = hlNum(w.r), b = hlBalls(w.o);
  return hlFace(site) + '<div class="hl-ptxt"><p class="hl-pname">' + _esc(site || w.n) + ' <span>' + (now ? 'bowling' : 'best so far') + '</span></p><div class="hl-stats">' +
    hlStat((hlNum(w.w) || 0) + '-' + hlCell(w.r), ov ? 'from ' + ov + ' overs' : 'today') +
    (v.wk ? hlStat(v.wk, 'wickets v ' + _esc(hlClub(g.opponent))) : b && runs != null ? hlStat((runs / b * 6).toFixed(1), 'an over') : '') + '</div></div>';
}
// the runs since the last wicket; null when the score at that wicket isn't known
function hlStandRuns(g) {
  var i = hlLast(g), ws = hlWickets(g), w = hlNum(i.wkts) || 0, x = ws[ws.length - 1];
  if (!w) return hlNum(i.runs);
  return x && x.w === w && hlNum(x.r) != null && hlNum(i.runs) != null ? Math.max(0, i.runs - x.r) : null;
}
function hlStandPanel(g) {
  var i = hlLast(g), bats = hlIn(i), n = hlStandRuns(g), nm = function(b) { return (i.us && hlSite(b)) || b.n; };
  if (n == null || (hlNum(i.wkts) || 0) >= 10) return hlBig(hlScore(i), 'no stand to<br>show yet');
  var what = hlOrd((hlNum(i.wkts) || 0) + 1) + ' wicket', names = bats.map(function(b) { return _esc(hlSurname(nm(b))) + ' on ' + (hlNum(b.r) || 0); });
  if (!i.us || !bats.length) return hlBig(n, 'together,<br>' + what, bats.map(function(b) { return hlWith(_esc(hlSurname(nm(b))), hlNum(b.r) || 0); }).join(''));
  return '<div class="hl-faces">' + bats.map(function(b) { return hlFace(hlSite(b)); }).join('') + '</div><div class="hl-ptxt two"><b class="hl-huge">' + n + '</b><p>together, ' + what + '<span>' + names.join(', ') + '</span></p></div>';
}
function hlRed(inner, cls) { return '<div class="hl-red' + (cls ? ' ' + cls : '') + '">' + inner + '</div>'; }
function hlStrip(g) {
  var i = hlLast(g);
  if (!i) return hlRed('<div class="hl-ask"><div><b>Don’t miss a wicket</b><span>Wickets, fifties and the result</span></div><button type="button" onclick="openAlertSettings(' + _jsArg(g.team) + ')">Alert me</button></div>', 'low');
  if (g.status === 'innings break') {
    var runs = hlNum(i.runs), mx = hlNum(g.max_overs);
    return runs == null ? '' : hlRed(hlBig(runs + 1, (i.us ? _esc(hlClub(g.opponent) || 'They') + ' need' : 'to win') + (mx ? (i.us ? '<br>from ' : ' from<br>') + mx + ' overs' : ''), mx ? hlWith('Need', ((runs + 1) / mx).toFixed(1)) + '<p>an over</p>' : ''));
  }
  if (g.status === 'result') return hlResultCard(g);
  var ts = hlStripTabs(g), f = { who: i.us ? hlBatterPanel : hlBowlerPanel, mid: hlMid, stand: hlStandPanel }[HL.strip] || hlMid;
  return '<div class="hl-ptabs" role="tablist" aria-label="What the panel shows">' + ts.map(function(t) {
    return '<button type="button" role="tab" aria-selected="' + (t[0] === HL.strip) + '" onclick="hlStripTo(\'' + t[0] + '\')">' + t[1] + '</button>'; }).join('') + '</div>' + hlRed(f(g));
}
function hlStripTo(k) { HL.strip = k; hlRender(); }

// ── Full time: who won and by how much, the Man of the Match once the game is on the site, and the replay ──
// Play-Cricket often says only "Hessle won": the margin comes from the two scores, when they agree with that
function hlMargin(g) {
  var a = (g.innings || [])[0], b = (g.innings || [])[1], txt = resultWords(g.result), us = hlWon(g);
  if (!a || !b || g.innings.length > 2 || !/^\S.* won$/i.test(txt) || hlNum(a.runs) == null || hlNum(b.runs) == null) return txt;
  var second = b.runs > a.runs, winUs = second ? b.us : a.us;
  if (a.runs === b.runs || !!winUs !== us) return txt;
  var w = 10 - (hlNum(b.wkts) || 0);
  return txt + ' by ' + (second ? hlPlural(w, 'wicket', 'wickets') : hlPlural(a.runs - b.runs, 'run', 'runs'));
}
function hlResultCard(g) {
  var iso = hlDate(g), m = iso ? _mcFind(iso, g.team) : null, mo = ((CRICKET_DATA.motm || []).filter(function(r) { return r.Date === iso && r.Team === g.team; })[0] || {}).MOTM;
  var won = hlWon(g), words = _esc(hlMargin(g) || 'Result'), did = [], vid = iso && streamFor(iso, g.team);
  if (mo && !NOT_PLAYERS.has(mo)) {
    (hlFantasyPoints(g).filter(function(p) { return p.name === mo; })).forEach(function(p) { did = hlDeeds(p.parts).slice(0, 2); });
    var nm = mo.trim().split(/\s+/), last = nm.pop();
  }
  var card = last ? hlBigCard({ top: words, name: _esc(nm.join(' ')) + '<br>' + _esc(last), long: last.length > 9, sub: 'Man of the Match' + (did.length ? '<br>' + did.join(', ') : ''), face: mo })
    : hlBigCard({ top: _esc(hlOther(g)), name: words, long: true, sub: hlSpare(g), crest: won ? '' : (g.opponent || ''), us: won, dark: !won });
  return card + '<div class="hl-acts"><button type="button" class="on hl-mc" onclick="' + (m ? 'openMatchCentre(' + _jsArg(m.Date) + ',' + _jsArg(m.Team) + ',' + _jsArg(m.Opponent) + ')' : 'hlTab(\'scorecard\')') + '">Full scorecard</button>' +
    (vid ? '<button type="button" onclick="openStream(' + _jsArg(vid.id) + ',' + _jsArg(_streamLabel(vid)) + ')">Watch it back</button>' : '') + '</div>';
}
function hlOther(g) { return (g.innings || []).map(function(i) { return (i.us ? 'Hessle ' : hlClub(i.side) + ' ') + hlScore(i); }).join(', '); }
function hlSpare(g) {
  var b = (g.innings || [])[1], mx = hlNum(g.max_overs), a = (g.innings || [])[0];
  var left = b && mx && hlNum(b.runs) > hlNum(a.runs) ? mx * 6 - hlBalls(b.overs) : 0;
  return left > 0 ? hlLeft(left) + ' to spare' : '';
}
// the big card, for the result and for the moments: {top, name, sub} already safe; face = a player, else a badge; dark when it goes against us
function hlBigCard(c) {
  return '<div class="hl-card' + (c.dark ? ' dark' : ' hl-red') + '">' + (c.ghost ? '<i class="hl-ghost" aria-hidden="true">' + c.ghost + '</i>' : '') +
    (c.face && photoFor(c.face) ? hlFace(c.face) : '<span class="hl-cardcrest">' + hlCrest(c.crest || '', c.face || c.us) + '</span>') +
    '<p class="hl-ctop">' + (c.top || '') + '</p><div><b' + (c.long ? ' class="long"' : '') + '>' + c.name + '</b>' + (c.sub ? '<p>' + c.sub + '</p>' : '') + '</div></div>';
}
// the score in one line: under a big moment, and under the video when the page is scrolled
function hlSlim(g, card) {
  var i = hlLast(g); if (!i) return '';
  var n = hlNeed(g), ov = hlOvs(i.overs), o = (g.innings || [])[0];
  var say = g.status === 'result' ? (card && o && o !== i ? (o.us ? 'Hessle' : _esc(hlClub(o.side))) + ' ' + hlScore(o) : _esc(hlMargin(g))) : n ? (n.us ? '' : n.who + ' need ') + n.need + (n.us ? ' to win' : '') + (n.left != null ? ' from ' + (n.left <= 30 ? hlPlural(n.left, 'ball', 'balls') : hlOvTxt(n.left)) : '')
    : g.status === 'innings break' ? 'Innings break' : (i.us ? 'Hessle' : _esc(hlClub(i.side))) + ' batting';
  return '<b>' + hlScore(i) + '</b>' + (ov ? '<span>' + ov + ' overs</span>' : '') + '<em>' + say + '</em>';
}

// ── The tabs ──
function hlTabsFor(g) {
  if (g.status === 'not started') return [['team', 'Team'], ['h2h', 'Rivals'], ['scout', 'Scouting']];
  return HL_TABS.filter(function(t) { return !(t[0] === 'live' && g.status === 'result') && !(t[0] === 'wincast' && !(g.wch && g.wch.length > 1)); });
}
function hlTabBody(name, g) { return ({ team: hlTeamTab, live: hlLive, scorecard: hlScorecard, wincast: hlWinCastTab, h2h: hlH2H, scout: hlScout, fantasy: hlFantasy }[name])(g) || ''; }
function hlPanel(g) {
  var tabs = hlTabsFor(g), cur = tabs.some(function(t) { return t[0] === HL.tab; }) ? HL.tab : tabs[0][0];
  return '<div class="hl-tabs" role="tablist" aria-label="Game views">' + tabs.map(function(t) {
    return '<button type="button" role="tab" class="tab' + (t[0] === cur ? ' active' : '') + '" aria-selected="' + (t[0] === cur) + '" onclick="hlTab(\'' + t[0] + '\')">' + t[1] + '</button>';
  }).join('') + '</div><section class="hl-body" role="tabpanel">' + hlTabBody(cur, g) + '</section>';
}
function hlTab(name) { HL.tab = name; hlRender(); }
function hlTeam(team) { HL.team = team; HL.other = false; HL.inn = null; hlMomentsClear(); hlRender(); }

function hlTeamTab(g) {
  var iso = hlDate(g), rows = (g.sheet || []).map(function(p) {
    var site = p.site, n = site && iso ? hlAppearance(site, iso) : null, gold = n === 1 || (n && n % 50 === 0);
    var tag = n == null ? '' : '<span class="hl-app' + (gold ? ' gold' : '') + '">' + (n === 1 ? 'Debut' : hlOrd(n) + ' game') + '</span>';
    return '<li>' + _mcAv(site || p.n) + '<span class="hl-nm">' + _esc(site || p.n) + (p.wk ? ' <small>(wk)</small>' : '') + '</span>' + tag + '</li>';
  }).join('');
  return '<section class="hl-blk hl-xi">' + hlH('Hessle', 'today’s XI') + (rows ? '<ol>' + rows + '</ol>' : '<p class="hl-note">The team sheet isn’t in yet.</p>') + '</section>';
}

// Live: who's in, the bowling, the last wicket and how the innings has gone
function hlHow(b) {
  var h = hlHowCode(b.ho).replace(/_/g, ''), f = _esc(hlSurname(b.fielder)), w = _esc(hlSurname(b.bowler));
  if (/^(ctb|cb|ctandb|candb|caughtandbowled)$/.test(h) || (/^(ct|c|caught)$/.test(h) && f && f === w)) return 'Caught and bowled ' + w;
  if (/^(ct|c|caught)$/.test(h) && w) return 'Caught' + (f ? ' ' + f : '') + ', bowled ' + w;
  if (/^(b|bowled)$/.test(h) && w) return 'Bowled ' + w;
  if (h === 'lbw' && w) return 'Lbw ' + w;
  if (/^(st|stumped)$/.test(h) && w) return 'Stumped' + (f ? ' ' + f : '') + ', bowled ' + w;
  if (/^(ro|runout)$/.test(h)) return 'Run out' + (f ? ' by ' + f : '');
  return _esc(b.how || '');
}
function hlCardFor(b, site, iso, vs) {
  var r = hlNum(b.r) || 0, balls = hlNum(b.b), f4 = hlNum(b.f4), s6 = hlNum(b.s6);
  return '<li class="hl-in"><span class="hl-nm">' + _esc(site || b.n) + '</span><b>' + r + (balls != null ? ' <small>(' + balls + ')</small>' : '') + '</b>' +
    hlMeta([f4 ? hlPlural(f4, 'four', 'fours') : '', s6 ? hlPlural(s6, 'six', 'sixes') : '']) + (site ? hlMsBar('runs', hlCareer(site, iso).runs, r, 50) : '') +
    (vs ? '<p class="hl-meta">' + _pf2Fmt(vs.n) + ' runs in ' + hlPlural(vs.games, 'game', 'games') + ' v Hessle</p>' : '') + '</li>';
}
function hlBowlRow(w, site, iso, vs) {
  var ov = hlOvs(w.o), m = hlNum(w.m), wk = hlNum(w.w) || 0;
  return hlRow(_esc(site || w.n), '<b>' + wk + '-' + hlCell(w.r) + '</b>', [ov ? ov + ' overs' : '', m ? hlPlural(m, 'maiden', 'maidens') : '', vs ? _pf2Fmt(vs.n) + ' ' + (vs.n === 1 ? 'wicket' : 'wickets') + ' in ' + hlPlural(vs.games, 'game', 'games') + ' v Hessle' : ''].filter(Boolean).join(', ') +
    (site ? hlMsBar('wickets', hlCareer(site, iso).wk, wk, 3) : ''));
}
function hlLive(g) {
  var i = hlLast(g), iso = hlDate(g); if (!i) return '';
  var detail = typeof DETAIL_READY !== 'undefined' && DETAIL_READY, vs = function(kind, x) { return x.pid && detail ? hlOppRecord(kind, x.pid, iso) : null; };
  var ws = hlWickets(g), x = ws[ws.length - 1], l5 = hlLast5(g), out = '';
  if (g.status === 'innings break') {
    var top = (i.card || []).slice().sort(function(a, b) { return (hlNum(b.r) || 0) - (hlNum(a.r) || 0); }).slice(0, 2), bw = (i.bowling || []).filter(function(w) { return hlNum(w.w); }).sort(function(a, b) { return b.w - a.w || (hlNum(a.r) || 0) - (hlNum(b.r) || 0); }).slice(0, 2);
    out = hlList('First innings', '', top.map(function(b) { return hlRow(_esc((i.us && hlSite(b)) || b.n), '<b>' + (hlNum(b.r) || 0) + '</b>' + (hlNum(b.b) != null ? ' (' + b.b + ')' : ''), b.out ? hlHow(b) : 'Not out'); })
      .concat(bw.map(function(w) { return hlBowlRow(w, i.us ? null : hlSite(w), iso, null); })));
  } else {
    var bats = hlIn(i);
    if (bats.length) out += '<section class="hl-blk">' + hlH('At the crease') + '<ul class="hl-two">' + bats.map(function(b) { return hlCardFor(b, i.us ? hlSite(b) : null, iso, i.us ? null : vs('bat', b)); }).join('') + '</ul></section>';
    out += hlList(l5.title, '', l5.rows) + hlList('Bowling', '', (i.bowling || []).map(function(w) { return hlBowlRow(w, i.us ? null : hlSite(w), iso, i.us ? vs('bowl', w) : null); }));
    if (x && x.b.n) out += hlList('Last wicket', '', [hlRow(_esc((i.us && hlSite(x.b)) || x.b.n), '<b>' + hlCell(x.b.r) + '</b>' + (hlNum(x.b.b) != null ? ' (' + x.b.b + ')' : ''),
      [hlHow(x.b), x.r != null ? (i.us ? 'Hessle' : _esc(hlClub(i.side))) + ' were ' + x.r + '/' + x.w : ''].filter(Boolean).join('. '))]);
  }
  out += hlList('Fall of wickets', '', ws.filter(function(q) { return q.r != null; }).reverse().map(function(q) {
    return hlRow(q.r + '/' + q.w, _esc((i.us && hlSite(q.b)) || q.b.n || '') + (hlNum(q.b.r) != null ? ' ' + q.b.r : ''), q.o ? 'over ' + _esc(String(Math.ceil(Number(q.o) || 0) || q.o)) : ''); }));
  return out + (g.updated ? '<p class="hl-note">Updated ' + _esc(_ago(g.updated)) + '. Scores are checked about once a minute.</p>' : '');
}
// the last 5 overs, from the scores seen at each check (sh: [[balls in the game, innings, runs, wickets]])
function hlLast5(g) {
  var inns = g.innings || [], k = inns.length - 1, sh = (g.sh || []).filter(function(h) { return h[1] === k; }), none = { title: '', rows: [] };
  if (k < 0 || g.status !== 'live' || !sh.length) return none;
  var now = sh[sh.length - 1], back = sh.filter(function(h) { return h[0] <= now[0] - 30; }).pop(), start = back, i0 = k > 0 ? hlBalls(inns[0].overs) : 0;
  if (!start) { if (now[0] - i0 < 30) start = [i0, k, 0, 0]; else return none; }   // the innings is younger than 5 overs: since it began
  var balls = now[0] - start[0], runs = now[2] - start[2], wk = now[3] - start[3];
  if (balls <= 0) return none;
  return { title: back ? 'The last ' + (Math.round(balls / 6) === 5 ? '5 overs' : hlOvTxt(balls)) : 'This innings so far', runs: runs, wk: wk,
    rows: [hlRow(hlPlural(runs, 'run', 'runs') + ', ' + hlPlural(wk, 'wicket', 'wickets'), (runs / balls * 6).toFixed(1) + ' an over')] };
}

// Scorecard: one innings at a time, the latest first
function hlInnings(g, i, k, show) {
  var card = i.card || [], bowling = i.bowling || [], runs = hlNum(i.runs) == null ? 0 : i.runs, sum = 0, ov = hlOvs(i.overs) ? hlOvs(i.overs) + ' overs' : '';
  var td = function(v) { return '<td class="n">' + hlCell(v) + '</td>'; }, th = function(a) { return '<thead><tr><th scope="col"></th>' + a.map(function(x) { return '<th scope="col">' + x + '</th>'; }).join('') + '</tr></thead>'; };
  var rows = card.map(function(b) {
    var r = hlNum(b.r) == null ? 0 : b.r; sum += r;
    return '<tr><td><b>' + _esc(b.site || b.n) + '</b><small>' + (b.out ? hlHow(b) || 'Out' : 'Not out') + '</small></td><td class="n"><b>' + r + '</b></td>' + td(b.b) + td(b.f4) + td(b.s6) + '</tr>';
  }).join('');
  var dnb = hlNotBatted(g, i), done = g.status === 'result' || g.status === 'innings break' || k < (g.innings || []).length - 1 || hlNum(i.wkts) >= 10 || i.declared;
  var bat = card.length ? '<table class="hl-t">' + th(['Runs', 'Balls', '4s', '6s']) + '<tbody>' + rows + '<tr class="ex"><td>Extras</td><td class="n">' + Math.max(0, runs - sum) + '</td><td colspan="3"></td></tr>' +
    '<tr class="tot"><td><b>Total</b><small>' + ov + '</small></td><td class="n" colspan="2"><b>' + hlScore(i) + '</b></td><td colspan="2"></td></tr></tbody></table>' + (dnb.length ? '<p class="hl-dnb">' + (done ? 'Did not bat' : 'Yet to bat') + ': ' + dnb.map(_esc).join(', ') + '</p>' : '')
    : '<p class="hl-note">' + _esc(i.side) + ' ' + hlScore(i) + (ov ? ' (' + ov + ')' : '') + '. The batting card isn’t in yet.</p>';
  var bowl = bowling.length ? hlH((i.us ? _esc(hlClub(g.opponent) || 'Opposition') : 'Hessle') + ' bowling') + '<table class="hl-t">' + th(['O', 'M', 'R', 'W']) + '<tbody>' + bowling.map(function(w) {
    return '<tr><td><b>' + _esc(w.site || w.n) + '</b></td><td class="n">' + hlOv(w.o) + '</td>' + td(w.m) + td(w.r) + '<td class="n"><b>' + hlCell(w.w) + '</b></td></tr>'; }).join('') + '</tbody></table>' : '';
  return '<section class="hl-inn hl-blk"' + (show ? '' : ' hidden') + '>' + bat + bowl + '</section>';
}
function hlScorecard(g) {
  var inns = (g && g.innings) || [], sel = HL.inn != null && inns[HL.inn] ? HL.inn : inns.length - 1;
  if (!inns.length) return '<p class="hl-note">The scorecard isn’t in yet.</p>';
  return (inns.length > 1 ? '<div class="hl-pick" role="group" aria-label="Innings">' + inns.map(function(i, k) {
    return '<button type="button" aria-pressed="' + (k === sel) + '" onclick="HL.inn=' + k + ';hlRender()">' + (i.us ? 'Hessle' : _esc(hlClub(i.side))) + ' ' + hlScore(i) + '</button>'; }).reverse().join('') + '</div>' : '') +
    inns.map(function(i, k) { return hlInnings(g, i, k, k === sel); }).join('');
}

// WinCast: how the chance has moved, and what moved it most (each wicket, and the stands between them)
function hlSwings(g) {
  var h = g.wch || [], inns = g.innings || [], out = [], off = inns.length > 1 ? hlBalls(inns[0].overs) : 0;
  var at = function(b) { var v = null; h.forEach(function(p) { if (p[0] <= b) v = p[1]; }); return v; }, before = function(b) { var v = null; h.forEach(function(p) { if (p[0] < b) v = p[1]; }); return v; };
  inns.forEach(function(i, k) {
    var base = k ? off : 0, from = base, r0 = 0, end = base + hlBalls(i.overs), names = {}, over = function(b) { return Math.max(1, Math.ceil((b - base) / 6)); };
    (i.card || []).forEach(function(b) { names[b.n] = (i.us && hlSite(b)) || b.n; });
    var stand = function(to, runs, w) {
      var a = at(from), b = before(to); if (to === end && k === inns.length - 1) b = at(to);
      if (a == null || b == null || runs == null || runs < 15) return;
      out.push({ d: b - a, what: (i.us ? 'Hessle' : _esc(hlClub(i.side))) + ' add ' + runs + ' for the ' + hlOrd(w) + ' wicket', when: 'Overs ' + over(from + 1) + ' to ' + over(to) });
    };
    var fow = (g.fow || []).filter(function(f) { return f.i === k; });
    fow.forEach(function(f) {
      var b = base + hlBalls(f.o); if (hlNum(f.r) == null || b <= from) return;
      stand(b, hlNum(f.r0) != null ? f.r0 - r0 : null, f.w);
      if (before(b) != null && at(b) != null) out.push({ d: at(b) - before(b), what: _esc(names[f.n] || f.n || 'A wicket') + ' out', when: 'Over ' + over(b) });
      from = b; r0 = f.r;
    });
    if (hlNum(i.runs) != null && end > from) stand(end, i.runs - r0, (hlNum(i.wkts) || 0) + 1);
  });
  return out.filter(function(s) { return Math.abs(s.d) >= 3; }).sort(function(a, b) { return Math.abs(b.d) - Math.abs(a.d); }).slice(0, 5);
}
function hlWinCastTab(g) {
  var i0 = (g.innings || [])[0], mx = hlNum(g.max_overs) || 45, split = (g.innings || []).length > 1 && i0 ? hlBalls(i0.overs) : 0;
  return '<section class="hl-blk">' + hlH('Through the game') + wcChart(g.wch, mx, 'Hessle', hlClub(g.opponent) || 'Opponents', split, wcPair('Hessle', g.opponent || '')[0]) + '</section>' +
    hlList('Biggest swings', '', hlSwings(g).map(function(s) { return hlRow(s.what, '<b class="' + (s.d > 0 ? 'up' : 'dn') + '">' + (s.d > 0 ? '+' : '−') + Math.abs(s.d) + '</b>', s.when); })) +
    '<section class="hl-blk">' + hlH('How it works') + (g.wcn ? wcNote(g.wcn, g.wcf) : '<p class="hl-note">Each side’s chance of winning, from league games that were in the same position.</p>') + '</section>';
}

// Rivals: Hessle's record against today's opponent, from the games before today
function hlToday(g) {   // everyone in today's game, by the names the records use
  var us = {}, them = {};
  (g.sheet || []).forEach(function(p) { var s = hlSite(p); if (s) us[s] = 1; });
  (g.innings || []).forEach(function(i) {
    (i.card || []).forEach(function(b) { if (i.us) { var s = hlSite(b); if (s) us[s] = 1; } else if (b.n) them[b.n] = 1; });
    (i.bowling || []).forEach(function(w) { if (!i.us) { var s = hlSite(w); if (s) us[s] = 1; } else if (w.n) them[w.n] = 1; });
  });
  return { us: us, them: them };
}
function hlOurRecords(name, iso, who) {
  var t = {}, mine = function(r) { return r.Opponent === name && (!iso || r.Date < iso); }, of = function(n) { return t[n] || (t[n] = { n: n, r: 0, hs: 0, w: 0, bw: 0, br: 0 }); };
  (CRICKET_DATA.batting || []).forEach(function(r) { if (who[r.Batter] && mine(r) && hlNum(r.Runs)) { var x = of(r.Batter); x.r += r.Runs; x.hs = Math.max(x.hs, r.Runs); } });
  (CRICKET_DATA.bowling || []).forEach(function(r) { if (who[r.Bowler] && mine(r) && hlNum(r.Wickets)) { var x = of(r.Bowler); x.w += r.Wickets; if (r.Wickets > x.bw || (r.Wickets === x.bw && r.Runs < x.br)) { x.bw = r.Wickets; x.br = r.Runs; } } });
  return Object.keys(t).map(function(k) { return t[k]; }).sort(function(a, b) { return (b.r + b.w * 20) - (a.r + a.w * 20); }).slice(0, 6);
}
function hlH2H(g) {
  var opp = (g && g.opponent) || 'them', o = _esc(hlClub(opp)), team = g && g.team, iso = hlDate(g || {}), d = hlH2HData(g && g.opponent, team, iso);
  if (!d.allXIs.n) return '<section class="hl-blk">' + hlH('Head-to-head') + '<p class="hl-note">First meeting: Hessle haven’t played ' + _esc(opp) + ' before, as far as the site’s records go.</p></section>';
  var one = d.thisXI.n ? d.thisXI : d.allXIs, last = d.last, now = hlToday(g), date = function(x) { return _esc(_shortDate(x)); };
  var all = d.allXIs, out = '<section class="hl-blk">' + hlH('Head-to-head', d.thisXI.n ? _esc(team) + ' XI, before today' : 'all XIs, before today') + '<div class="hl-wld">' + hlStat(one.W, 'Hessle won') + hlStat(one.D, 'drawn') + hlStat(one.L, o + ' won') + '</div>' +
    (d.thisXI.n ? '<p class="hl-note">All XIs (' + all.n + ' games): won ' + all.W + ', lost ' + all.L + (all.d ? ', ' + all.d : '') + '</p>' : '') + '</section>';
  if (last) out += hlList('Last meeting', '', [hlRow(({ W: 'Won', L: 'Lost', D: 'Drawn', T: 'Tied' }[resKey(last)] || 'No result') + (hlNum(last['Runs Scored']) != null && hlNum(last['Runs Conceded']) != null ? ', ' + last['Runs Scored'] + ' v ' + last['Runs Conceded'] : ''), date(last.Date), _esc(last.Team) + ' XI')]);
  out += hlList(g.status === 'result' ? 'Played today' : 'Playing today', 'their record v ' + o, hlOurRecords(hlOppName(opp), iso, now.us).map(function(x) {
    return hlRow(_esc(x.n), [x.r ? '<b>' + _pf2Fmt(x.r) + '</b> ' + (x.r === 1 ? 'run' : 'runs') : '', x.w ? '<b>' + x.w + '</b> ' + (x.w === 1 ? 'wicket' : 'wickets') : ''].filter(Boolean).join(', '), 'Best ' + [x.r ? x.hs : '', x.w ? x.bw + '-' + hlCell(x.br) : ''].filter(function(q) { return q !== ''; }).join(' and ')); }));
  out += hlList('Records v ' + o, '', [d.hiScore ? hlRow(_esc(d.hiScore.name), '<b>' + hlNum(d.hiScore.runs) + '</b>', 'Highest score, ' + date(d.hiScore.date)) : '',
    d.bestBowl && d.bestBowl.wk > 0 ? hlRow(_esc(d.bestBowl.name), '<b>' + hlNum(d.bestBowl.wk) + '-' + hlNum(d.bestBowl.runs) + '</b>', 'Best bowling, ' + date(d.bestBowl.date)) : '',
    d.topRuns[0] ? hlRow(_esc(d.topRuns[0].name), '<b>' + _pf2Fmt(d.topRuns[0].runs) + '</b>', 'Most runs') : '', d.topWk[0] ? hlRow(_esc(d.topWk[0].name), '<b>' + d.topWk[0].wk + '</b>', 'Most wickets') : '']);
  return out + hlList('Their best against us', '', d.theirBest.map(function(x) { return hlRow(_esc(x.name), _esc(x.what), now.them[x.name] ? 'Playing today' : ''); }));
}

// Scouting: the scouting report's league card for their side, with what each of their players has done today beside them
function hlScout(g) {
  var opp = (g && g.opponent) || '';
  setTimeout(function() { hlScoutToday(g); }, 0);
  if (HL_SCOUT[opp] != null) return '<div id="hl-scout">' + HL_SCOUT[opp] + '</div>';
  setTimeout(function() {
    var el = document.getElementById('hl-scout'); if (!el || typeof scoutLeague !== 'function') return;
    scoutLeague(opp, el, function(html) { HL_SCOUT[opp] = html || '<p class="hl-note">' + _esc(opp) + ' aren’t in any of the league tables we follow.</p>'; if (!html) el.innerHTML = HL_SCOUT[opp]; hlScoutToday(g); }, g.team);
  }, 0);
  return '<div id="hl-scout"><p class="hl-note">Looking up their league season…</p></div>';
}
function hlScoutToday(g) {
  var el = document.getElementById('hl-scout'), did = {}; if (!el) return;
  (g.innings || []).forEach(function(i) {
    if (i.us) (i.bowling || []).forEach(function(w) { did[hlNameKey(w.n)] = [did[hlNameKey(w.n)], 'today ' + (hlNum(w.w) || 0) + '-' + hlCell(w.r)].filter(Boolean).join(', '); });
    else (i.card || []).forEach(function(b) { did[hlNameKey(b.n)] = [did[hlNameKey(b.n)], b.out ? 'out today for ' + (hlNum(b.r) || 0) : (hlNum(b.r) || 0) + ' not out today'].filter(Boolean).join(', '); });
  });
  [].forEach.call(el.querySelectorAll('.sc-p'), function(p) {
    var t = did[hlNameKey((p.querySelector('b') || {}).textContent)], old = p.querySelector('.hl-did'); if (old) old.remove();
    if (t) { var s = document.createElement('small'); s.className = 'hl-did'; s.textContent = t.charAt(0).toUpperCase() + t.slice(1); p.appendChild(s); }
  });
}

// Fantasy: your own team's points if you're signed in, then every player's
function hlDeeds(parts) {   // what the points were for, in words
  var P = FANTASY_POINTS, n = function(k, per, one, many) { return parts[k] ? hlPlural(Math.round(parts[k] / per), one, many) : ''; };
  return [n('runs', P.run, 'run', 'runs'), parts.duck ? 'out for a duck' : '', n('wickets', P.wicket, 'wicket', 'wickets'), n('maidens', P.maiden, 'maiden', 'maidens'), n('catches', P.catch, 'catch', 'catches'),
    n('stumpings', P.stumping, 'stumping', 'stumpings'), n('run_outs', P.run_out, 'run out', 'run outs')].filter(Boolean);
}
// the sign-in Fantasy keeps in this browser: {id, token}, or null when signed out or it has run out (only Fantasy itself renews it)
function hlSignedIn() {
  try {
    var s = JSON.parse(localStorage.getItem('sb-' + new URL(SITE_CONFIG.supabaseUrl).hostname.split('.')[0] + '-auth-token'));
    return s && s.user && s.user.id && s.access_token && s.expires_at * 1000 > Date.now() ? { id: s.user.id, token: s.access_token } : null;
  } catch (e) { return null; }
}
var HL_MINE = { iso: '', team: null };
function hlMineLoad(iso) {
  var u = hlSignedIn(); if (!u || !iso || HL_MINE.iso === iso) return;
  HL_MINE = { iso: iso, team: null };
  // the team for this weekend, or the last one saved: it carries over
  fetch(SITE_CONFIG.supabaseUrl + '/rest/v1/fantasy_entries?select=players,captain,vice,chip&user_id=eq.' + encodeURIComponent(u.id) + '&gw=lte.' + iso + '&order=gw.desc&limit=1', { headers: { apikey: SITE_CONFIG.supabaseKey, Authorization: 'Bearer ' + u.token }, cache: 'no-store' })
    .then(function(r) { return r.ok ? r.json() : []; }).catch(function() { return []; }).then(function(rows) { if (rows && rows[0] && Array.isArray(rows[0].players)) { HL_MINE.team = rows[0]; hlRender(); } });
}
function hlMineCard(g) {
  hlMineLoad(hlDate(g));
  var t = HL_MINE.iso === hlDate(g) && HL_MINE.team;
  if (!t) return '<a class="hl-mine hl-red" href="fantasy.html"><span><b>Your own team</b>' + (hlSignedIn() ? 'Pick a team to follow its points here' : 'Sign in to Fantasy to see its points here') + '</span></a>';
  var pts = {}; hlGames().forEach(function(x) { hlFantasyPoints(x).forEach(function(p) { pts[p.name] = (pts[p.name] || 0) + p.pts; }); });
  var on = t.players.filter(function(p) { return pts[p] != null; }), c = pts[t.captain] != null ? t.captain : pts[t.vice] != null ? t.vice : null, sum = 0;
  on.forEach(function(p) { sum += pts[p] * (p === c ? (t.chip === 'triple' ? 3 : 2) : 1); });
  return '<div class="hl-mine hl-red"><span>Your team today<b>' + on.length + ' of your 11 ' + (on.length === 1 ? 'is' : 'are') + ' playing' + (c ? '<br>' + _esc(hlSurname(c)) + ' is captain' : '') + '</b></span><strong>' + sum + '</strong></div>';
}
function hlFantasy(g) {
  var rows = hlFantasyPoints(g || {}).sort(function(a, b) { return b.pts - a.pts || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0); });
  if (!rows.length) return '<section class="hl-blk">' + hlH('Points today') + '<p class="hl-note">No points yet.</p></section>';
  return hlMineCard(g) + hlList('Points today', _esc(g.team || '') + ' XI', rows.map(function(r) {
    var d = hlDeeds(r.parts).join(', '); return hlRow(_esc(r.name), '<b class="hl-pts">' + (r.pts < 0 ? '−' + -r.pts : hlNum(r.pts)) + '</b>', d.charAt(0).toUpperCase() + d.slice(1)); })) +
    '<p class="hl-note">' + (g.status === 'result' ? 'Final points before the match rating bonus and Man of the Match, which are added once the game is on the site.' : 'The win and Man of the Match points are added at the end.') + '</p>';
}

// ── Laptops: the stand and the last few overs, wide, under the video ──
function hlWide(g) {
  var i = hlLast(g); if (!i || g.status !== 'live' || hlStandRuns(g) == null) return '';
  var l5 = hlLast5(g), rr = hlRunRate(i);
  return hlRed(hlStandPanel(g) + '<div class="hl-stats">' + (l5.runs != null ? hlStat(l5.runs + (l5.wk ? '-' + l5.wk : ''), l5.title.toLowerCase()) : '') + (rr ? hlStat(rr, 'runs an over') : '') + '</div>');
}

// ── Putting it on the page ──
// Only what has changed is redrawn, so the minute-by-minute refresh keeps your place, and a button keeps the keyboard's focus.
function hlPut(id, html) {
  var el = document.getElementById(id); if (!el || el._h === html) return;
  var a = document.activeElement, keep = a && el.contains(a) ? a.getAttribute('onclick') : null, row = el.querySelector('.hl-tabs'), x = row ? row.scrollLeft : 0;
  el.innerHTML = html; el._h = html;
  if (keep) [].some.call(el.querySelectorAll('button'), function(b) { if (b.getAttribute('onclick') === keep) { b.focus({ preventScroll: true }); return true; } });
  row = el.querySelector('.hl-tabs'); if (!row) return;
  row.scrollLeft = x;
  var on = row.querySelector('.active'), l = on ? on.offsetLeft - row.offsetLeft : 0;
  if (on && (l < row.scrollLeft || l + on.offsetWidth + 24 > row.scrollLeft + row.clientWidth)) row.scrollLeft = l - (row.clientWidth - on.offsetWidth) / 2;
}
// Returns false (and empties #hl) when there is no game today. The stream is only rebuilt when it changes, so a refresh never restarts the video.
function hlRender() {
  var el = document.getElementById('hl'); if (!el) return false;
  var games = hlGames();
  if (!games.length) { el.innerHTML = ''; hlPageMode(false); return false; }
  hlWatchMoments(games);
  var g = hlChosen(games), s = hlStreamFor(g), demo = !s && g.demo && g.home !== false;
  if (!el.querySelector('.hl-cols')) el.innerHTML = '<section class="hl" aria-label="Hessle Live"><div id="hl-chips"></div><div class="hl-cols"><div class="hl-left"><div id="hl-stream" class="hl-stream"></div><div id="hl-slim" class="hl-slim" aria-hidden="true"></div><div id="hl-wide"></div></div><div id="hl-head"></div><div id="hl-panel" class="hl-panel"></div></div></section>';
  hlPut('hl-chips', games.length > 1 ? '<div class="hl-chips" role="group" aria-label="Today’s games">' + games.map(hlGameCard.bind(null, g)).join('') + '</div>' : '');
  var box = document.getElementById('hl-stream'), sig = s ? s.id : demo ? 'demo' : '';
  if (box.getAttribute('data-sig') !== sig) {
    box.setAttribute('data-sig', sig);
    box.innerHTML = s ? '<div class="live-card">' + _ytFrame(s.id, g.team + ' XI v ' + (g.opponent || ''), false) + '</div>' : demo ? '<div class="live-card hl-demo-stream"><p>On a matchday the live stream plays here.</p></div>' : '';
  }
  el.querySelector('.hl-cols').classList.toggle('hl-nostream', !s && !demo);
  hlPut('hl-slim', '<div>' + hlSlim(g) + '</div>' + (hlPlaying(g) && g.wc && hlNum(g.wc.us) != null ? hlBarHTML(g) : ''));
  hlPut('hl-wide', s || demo ? hlWide(g) : '');
  hlPut('hl-head', hlMomentHTML(g) || hlBoard(g) + hlStrip(g));
  hlPut('hl-panel', hlPanel(g));
  hlPageMode(true); hlPin();
  return true;
}
// Phones: the video stays at the top as you read down, and once the scoreboard has gone past, the score in one line sits under it
function hlPin() {
  var head = document.getElementById('hl-head'), slim = document.getElementById('hl-slim'); if (!head || !slim) return;
  slim.classList.toggle('on', head.getBoundingClientRect().bottom < slim.parentNode.getBoundingClientRect().bottom + 8);
}
window.addEventListener('scroll', function() { var p = document.getElementById('page-watch'); if (p && p.classList.contains('hl-on') && p.classList.contains('active')) hlPin(); }, { passive: true });
