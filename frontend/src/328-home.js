// ════ Home: search-first hub. Ask a question and the answer appears under the box; or jump straight to a page ════
var HB = { t: null, last: '' };
var HB_EX = ['Most runs this season', 'Best bowling ever', 'Jordan Callis average chasing', 'Most sixes since 2020', 'Highest score v Swanland'];
function _hbSeason() { return CRICKET_DATA.matches.reduce(function(a, m) { return m.Date > a ? m.Date : a; }, '').slice(0, 4); }
function _hbFace(n, cls) {
  var p = photoFor(n);
  return p ? '<span class="hb-face ' + (cls || '') + '"><img src="' + p + '" alt="" loading="lazy"></span>'
    : '<span class="hb-face hb-ini ' + (cls || '') + '">' + _esc(String(n).split(/\s+/).slice(0, 2).map(function(w) { return w[0] || ''; }).join('').toUpperCase()) + '</span>';
}
function _hbIco(d) { return '<svg aria-hidden="true" viewBox="0 0 24 24">' + d + '</svg>'; }
var HB_I = {
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>', flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  fire: '<path d="M12 3s5 4.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 1.5-4s.5 2.5 2.5 2.5c0-4 1-6.5 1-8.5z"/>', users: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-5-6.7"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="M8 4.5c2 4 2 11 0 15M16 4.5c-2 4-2 11 0 15"/>', trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>', cloud: '<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.5 4.5 0 0 0 7 18z"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>', cards: '<rect x="3" y="6" width="12" height="15" rx="2"/><path d="M9 3h10a2 2 0 0 1 2 2v13"/>',
  play: '<path d="M7 5v14l12-7z"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>'
};

// where each XI sits in its league: "1sts 4th · 2nds 2nd". An XI whose table hasn't started is left out.
function _hbPos() {
  return _lgXIs().map(function(x) {
    var y = leagueCurrentYear(x), h = !_lgPre(x, y) && _lgRows(x, y).find(function(r) { return r.isHessle; });
    return h ? x + 's ' + h.pos + sdOrd(h.pos) : '';
  }).filter(Boolean).join(' · ');
}
// facts for the tiles, all worked out from the data
function _hbFacts() {
  var D = CRICKET_DATA, season = _hbSeason(), ms = D.matches.filter(function(m) { return m.Date.slice(0, 4) === season; });
  var f = {};
  // last weekend
  var wk = function(iso) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 1) % 7)); return d.toISOString().slice(0, 10); };
  var all = D.matches.slice().sort(function(a, b) { return a.Date < b.Date ? -1 : 1; }), lw = all.length ? wk(all[all.length - 1].Date) : '';
  f.last = all.filter(function(m) { return wk(m.Date) === lw; }).sort(function(a, b) { return XI_ORDER.indexOf(a.Team) - XI_ORDER.indexOf(b.Team); });
  var w = f.last.filter(function(m) { return m.Result === 'W'; }).length, l = f.last.filter(function(m) { return m.Result === 'L'; }).length;
  f.lastTxt = [w ? w + ' win' + (w > 1 ? 's' : '') : '', l ? l + ' loss' + (l > 1 ? 'es' : '') : ''].filter(Boolean).join(', ') || 'Latest results';
  f.pos = _hbPos();
  // best current winning run
  var best = null;
  XI_ORDER.forEach(function(x) { var g = all.filter(function(m) { return m.Team === x; }), n = 0; for (var i = g.length - 1; i >= 0 && g[i].Result === 'W'; i--) n++; if (n && (!best || n > best.n)) best = { x: x, n: n }; });
  f.streak = best ? best.x + ' XI ' + (season === String(new Date().getFullYear()) ? 'on ' : 'ended on ') + best.n + ' win' + (best.n > 1 ? 's' : '') + ' in a row' : 'Winning and losing runs';
  // leaders this season
  var lead = function(rows, k, v) { var o = {}; rows.forEach(function(r) { if (r.Date.slice(0, 4) !== season || NOT_PLAYERS.has(r[k])) return; o[r[k]] = (o[r[k]] || 0) + (v(r) || 0); }); var e = Object.keys(o).sort(function(a, b) { return o[b] - o[a]; })[0]; return e ? [e, o[e]] : null; };
  var rb = lead(D.batting, 'Batter', function(r) { return typeof r.Runs === 'number' ? r.Runs : 0; }), wb = lead(D.bowling, 'Bowler', function(r) { return r.Wickets; });
  f.bat = rb ? rb[0] + ' leads with ' + rb[1] : 'Leaderboards'; f.bowl = wb ? wb[0] + ' leads with ' + wb[1] : 'Leaderboards';
  // players, seasons, highest score
  f.players = clubPlayers().length; f.first = firstSeason(); f.seasons = new Set(all.map(function(m) { return m.Date.slice(0, 4); })).size; f.games = all.length;
  var hs = D.batting.filter(function(r) { return typeof r.Runs === 'number'; }).sort(function(a, b) { return b.Runs - a.Runs; })[0];
  f.hs = hs ? hs.Runs + (/not out/i.test(hs.Dismissal || '') ? '*' : '') + ' is the highest score' : 'All-time bests';
  f.clubs = new Set(all.map(function(m) { return m.Opponent; })).size;
  var r = { W: 0, L: 0, D: 0 }; ms.forEach(function(m) { if (m.Result === 'W') r.W++; else if (m.Result === 'L') r.L++; else r.D++; });
  f.season = season; f.rec = r.W + '–' + r.L + '–' + r.D;
  return f;
}

function renderHub() {
  var el = document.getElementById('hub'); if (!el) return;
  var f = _hbFacts();
  var groups = [
    ['This season', [['Matches', 'cal', f.lastTxt + ' last time out', "showPage('matches')"], ['League tables', 'flag', f.pos || 'Where each XI finished', "showPage('league')"], ['Streaks', 'fire', f.streak, "showPage('streaks')"]]],
    ['Players', [['Profiles', 'users', 'All ' + f.players + ' since ' + f.first, "showPage('profiles')"], ['Batting', 'ball', f.bat, "showPage('batting')"], ['Bowling', 'ball', f.bowl, "showPage('bowling')"]]],
    ['History', [['Records', 'trophy', f.hs, "showPage('records')"], ['Opponents', 'shield', 'Head-to-head with ' + f.clubs + ' clubs', "showPage('opponents')"], ['Weather', 'cloud', 'Does the toss matter?', "showPage('weather')"]]],
    ['Play', [['Fantasy Cricket', 'star', 'Pick your XI', "location.href='fantasy.html'"], ['Cards', 'cards', 'Collect the squad', "location.href='cards.html'"], ['Watch', 'play', 'Home games, live on YouTube', "showPage('watch')"]]]
  ];
  var tile = function(t, hot) { return '<button type="button" class="hb-tile' + (hot ? ' hot' : '') + '" onclick="' + t[3] + '"><span class="hb-ti">' + _hbIco(HB_I[t[1]]) + '</span><span class="hb-tt"><b>' + _esc(t[0]) + '</b><small>' + _esc(t[2]) + '</small></span>' + _hbIco(HB_I.arrow).replace('<svg', '<svg class="hb-go"') + '</button>'; };
  var mini = function(m) {
    var us = { n: 'Hessle ' + m.Team, s: m['Runs Scored'] + '/' + m['Wickets Lost'], w: m.Result === 'W', c: '<span class="crest crest-xs"><img src="logo.png" alt=""></span>' };
    var th = { n: String(m.Opponent).replace(/ CC$/, ''), s: m['Runs Conceded'] + '/' + m['Wickets Taken'], w: m.Result === 'L', c: crestHTML(m.Opponent, 'crest-xs') || '<span class="mt-nocrest"></span>' };
    var two = m['Bat/Field First'] === 'Bat' ? [us, th] : [th, us];
    return '<button type="button" class="hb-score" data-mc="' + _esc(m.Date + '|' + m.Team + '|' + m.Opponent) + '"><span class="hb-sh"><b style="color:' + (MT_XIC[m.Team] || '#a8b3bd') + '">' + _esc(m.Team.toUpperCase()) + ' XI</b><small>' + _shortDate(m.Date) + '</small></span>' +
      two.map(function(t) { return '<span class="hb-sl' + (t.w ? ' win' : '') + '">' + t.c + '<span>' + _esc(t.n) + '</span><b>' + t.s + '</b></span>'; }).join('') +
      '<span class="hb-sr hb-sr-' + m.Result + '">' + (m.Result === 'W' ? 'Won ' : m.Result === 'L' ? 'Lost ' : '') + _esc(_mcMargin(m) || (isTie(m) ? 'Tied' : m.Result === 'D' ? 'Drawn' : '')) + '</span></button>';
  };
  var keep = document.activeElement && document.activeElement.id === 'hbQ', val = (document.getElementById('hbQ') || {}).value || '';
  el.innerHTML = meStrip() +
    '<section class="hb-hero"><div class="hb-hero-l"><div class="hb-eye">HESSLE CRICKET CLUB · SINCE ' + f.first + '</div><h1>What do you want to know?</h1>' +
      '<form class="hb-form" onsubmit="event.preventDefault();hbGo()" role="search"><label for="hbQ" class="sr-only">Ask a question or find a player</label>' + _hbIco(HB_I.search) +
      '<input id="hbQ" type="search" autocomplete="off" enterkeyhint="search" placeholder="Try “Jordan Callis v Driffield”" value="' + _esc(val) + '">' + SEARCH_X + '</form>' +
      '<div class="hb-chips">' + HB_EX.map(function(x) { return '<button type="button" class="hb-chip" data-ex="' + _esc(x) + '">' + _esc(x) + '</button>'; }).join('') + '</div>' +
      '<div id="hbAns" class="hb-ans" aria-live="polite"></div></div>' +
      '<div class="hb-nums">' + [['Games', f.games], ['Players', f.players], ['W–L–D ’' + String(f.season).slice(2), f.rec], ['Seasons', f.seasons]].map(function(n) { return '<div><small>' + n[0] + '</small><b>' + n[1] + '</b></div>'; }).join('') + '</div></section>' +
    '<div class="hb-groups">' + groups.map(function(g, gi) { return '<div class="hb-group"><h2>' + g[0] + '</h2><div class="hb-row">' + g[1].map(function(t) { return tile(t, gi === 0); }).join('') + '</div></div>'; }).join('') + '</div>' +
    // notifications and the fixtures calendar sit with the latest results, as they did before the home page was redesigned
    '<div id="hb-next"></div>' +
    '<div class="hb-latest-h"><h2>Latest results</h2><span class="hb-acts"><button type="button" class="lr-alerts" onclick="openAlertSettings()">' + _hbIco(HB_I.bell) + 'Alert me</button><button type="button" class="lr-cal" onclick="openCalendar()">' + _hbIco(HB_I.cal) + 'Fixtures calendar</button>' +
      (f.last.length ? '<a href="#" onclick="event.preventDefault();showPage(\'matches\')">All matches</a>' : '') + '</span></div>' +
    (f.last.length ? '<div class="hb-scores">' + f.last.map(mini).join('') + '</div>' : '') + '<p class="hb-stamp"></p>';
  renderDataStamp();
  var q = document.getElementById('hbQ');
  q.addEventListener('input', function() { clearTimeout(HB.t); HB.t = setTimeout(hbAnswer, 220); });
  q.addEventListener('keydown', function(e) { if (e.key === 'Escape') { q.value = ''; hbAnswer(); } });
  el.querySelectorAll('[data-ex]').forEach(function(b) { b.onclick = function() { q.value = b.dataset.ex; hbAnswer(); q.focus(); }; });
  el.querySelectorAll('.hb-score[data-mc]').forEach(function(b) { b.onclick = function() { var a = b.dataset.mc.split('|'); openMatchCentre(a[0], a[1], a.slice(2).join('|')); }; });
  _hbBoxSeen(q);
  scNextUp();
  if (val) hbAnswer();
  if (keep) q.focus();
  if (typeof updateAlertButton === 'function') updateAlertButton();   // shows "Alerts on" once they are
}

// while this box is on screen, the one at the top hides: one search, not two
function _hbBoxSeen(q) {
  if (!window.IntersectionObserver) return;
  if (HB.io) HB.io.disconnect();
  HB.io = new IntersectionObserver(function(es) { document.body.classList.toggle('home-search', es[es.length - 1].isIntersecting); }, { rootMargin: '-60px 0px 0px 0px' });
  HB.io.observe(q);
}
// ── Typos: how many letters apart two words are (a swapped pair counts once), and the names closest to what was typed
function _hbDist(a, b) {
  var p2 = [], p = [], c = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
  for (i = 1; i <= a.length; i++) {
    c = [i];
    for (j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
    }
    p2 = p; p = c;
  }
  return p[b.length];
}
function _hbNear(text, types) {   // every word typed has to be close to a word of the name
  var words = function(t) { return String(t).toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(function(w) { return w.length > 1 && w !== 'cc'; }); };
  var W = words(text).filter(function(w) { return w.length > 2; }); if (!W.length || !W.some(function(w) { return w.length > 3; })) return [];
  if (!_searchIndex) _searchIndex = _buildSearchIndex();
  return _searchIndex.filter(function(x) { return types.indexOf(x.type) !== -1; }).map(function(x) {
    var N = words(x.label), d = 0;
    W.every(function(w) { var m = Math.min.apply(null, N.map(function(n) { return Math.abs(n.length - w.length) > 2 ? 9 : _hbDist(w, n); }).concat(9)); if (m > (w.length > 6 ? 2 : w.length > 3 ? 1 : 0)) { d = -1; return false; } d += m; return true; });
    return { x: x, d: d };
  }).filter(function(o) { return o.d >= 0; }).sort(function(a, b) { return a.d - b.d || (HB.apps && ((HB.apps[b.x.label] || 0) - (HB.apps[a.x.label] || 0))) || a.x.label.length - b.x.label.length; }).slice(0, 4).map(function(o) { return o.x; });
}

// the × in a question box: empties it, takes the answer away and leaves you ready to type
var SEARCH_X = '<button type="button" class="q-x" onclick="searchClear(this)" aria-label="Clear the search"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
function searchClear(b) { var i = b.parentNode.querySelector('input'); i.value = ''; if (typeof QX !== 'undefined') QX.asked = null; if (i.id === 'hbQ') { clearTimeout(HB.t); hbAnswer(); } i.focus(); }
// Enter: the answer is already on screen, so put the keyboard away; a name or a page opens
function hbGo() {
  var b = document.getElementById('hbQ'); if (!b || !b.value.trim()) return;
  clearTimeout(HB.t); hbAnswer(); var first = document.querySelector('#hbAns [data-go]');
  if (document.querySelector('#hbAns > .hb-card:not(.hb-finds)')) { b.blur(); return; }
  if (first) first.click();
}
function hbAnswer() {
  var box = document.getElementById('hbQ'), out = document.getElementById('hbAns'); if (!box || !out) return;
  var v = box.value.trim(); HB.last = v;
  if (!v) { out.innerHTML = ''; out.classList.remove('on'); return; }
  out.classList.add('on');
  var r = qxReply(v); out.innerHTML = r.html; qxWire(out, box, hbAnswer);
  if (r.wait) { var again = function() { var b = document.getElementById('hbQ'); if (b && b.value.trim() === v) hbAnswer(); }; r.wait().then(again, again); }
}
// the buttons in an answer, here or on the Stat Query page
function qxWire(out, box, again) {
  out.querySelectorAll('[data-go]').forEach(function(b) { b.onclick = function(e) { e.stopPropagation(); _hbOpen(b.dataset.go, b.dataset.v); }; });
  out.querySelectorAll('[data-which]').forEach(function(b) { b.onclick = function() { box.value = b.dataset.which; again(); box.focus(); }; });
  out.querySelectorAll('[data-alone]').forEach(function(b) { b.onclick = function() { QX.asked = null; again(); }; });
  out.querySelectorAll('[data-mc]').forEach(function(b) { b.onclick = function() { var a = b.dataset.mc.split('|'); if (a.length > 2) openMatchCentre(a[0], a[1], a.slice(2).join('|')); }; });
}
// "Callis v Driffield" with two Callises: ask which, and fill the whole name in
function _hbWhich(s, v) {
  var re = new RegExp('\\b' + s.replace.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
  return '<div class="hb-card"><div class="hb-card-h"><span class="hb-eye2">' + _esc(s.label) + '</span></div><div class="hb-chipline">' +
    s.options.map(function(o) { return '<button type="button" class="hb-chip" data-which="' + _esc(v.replace(re, o)) + '">' + _esc(o) + '</button>'; }).join('') + '</div></div>';
}
function _hbOpen(kind, v) {
  if (kind === 'player') sdOpenProfile(v);
  else if (kind === 'club') openOppDetail(v);
  else if (kind === 'lgplayer') gsOpenLeaguePlayer(v);
  else if (kind === 'season') { showPage('season'); ssSetY(v); window.scrollTo(0, 0); }
  else if (kind === 'page') { showPage(v); window.scrollTo(0, 0); }
  else if (kind === 'full') { var fv = (document.getElementById(document.getElementById('page-statquery').classList.contains('active') ? 'askBox' : 'hbQ') || {}).value; showPage('statquery'); askInit(); document.getElementById('askBox').value = fv; askRun(); window.scrollTo(0, 0); }
  else if (kind === 'tab') { var tb = v.split('|'); showPage(tb[0]); showTab(tb[0], tb[1], document.querySelector('#page-' + tb[0] + ' .tab[onclick*="\'' + tb[1] + '\'"]')); window.scrollTo(0, 0); }
  else if (kind === 'war') { showPage('methodology'); var w = document.getElementById('meth-war'); if (w) { w.open = true; w.scrollIntoView(); } }
  else if (kind === 'profile') sdOpenProfile(v);
  else if (kind === 'href') location.href = v;
  else if (kind === 'cal') openCalendar();
  else if (kind === 'alerts') openAlertSettings();
  else if (kind === 'compare') { var ab = v.split('|'); sdOpenProfile(ab[0]); setTimeout(function() { PF2.tab = 'compare'; PF2.cmp = ab[1]; pf2Render(); window.scrollTo(0, 0); }, 120); }
}

// names: players, clubs and pages that match what was typed
function _hbFind(v) {
  if (!_searchIndex) _searchIndex = _buildSearchIndex();
  var s = v.toLowerCase(); if (s.length < 2) return '';
  var hit = _searchIndex.filter(function(x) { return x.label.toLowerCase().indexOf(s) !== -1; })
    .sort(function(a, b) { return (a.label.toLowerCase().indexOf(s) === 0 ? 0 : 1) - (b.label.toLowerCase().indexOf(s) === 0 ? 0 : 1) || a.label.length - b.label.length; });
  if (!HB.apps) { HB.apps = {}; CRICKET_DATA.batting.forEach(function(r) { HB.apps[r.Batter] = (HB.apps[r.Batter] || 0) + 1; }); CRICKET_DATA.bowling.forEach(function(r) { HB.apps[r.Bowler] = (HB.apps[r.Bowler] || 0) + 1; }); }
  // a name that starts with what was typed first, then the players with the most games
  hit.sort(function(a, b) { var sa = a.label.toLowerCase().indexOf(s) === 0 || a.label.toLowerCase().indexOf(' ' + s) !== -1 ? 0 : 1, sb = b.label.toLowerCase().indexOf(s) === 0 || b.label.toLowerCase().indexOf(' ' + s) !== -1 ? 0 : 1; return sa - sb || (HB.apps[b.label] || 0) - (HB.apps[a.label] || 0) || a.label.length - b.label.length; });
  if (!hit.length) hit = _hbNear(v, ['Player', 'Opponent', 'Club']);   // nothing spelt that way: the closest names
  var by = function(t) { return hit.filter(function(x) { return x.type === t; }); };
  var pl = by('Player').slice(0, 5), cl = by('Opponent').concat(by('Club')).slice(0, 3), pg = by('Page').slice(0, 3), extra = _hbPages(_hbNorm(v));
  var lp = by('League player').slice(0, 4), ss = by('Season').slice(0, 2);
  if (typeof gsLeagueLoad === 'function' && !(_gsLeague && _gsLeague.ready)) gsLeagueLoad(function() { if (HB.last === v) hbAnswer(); });   // league players arrive a moment later
  if (!pl.length && !cl.length && !pg.length && !extra && !lp.length && !ss.length) return '';
  var sec = function(t, items) { return items.length ? '<div class="hb-sec">' + t + '</div>' + items.join('') : ''; };
  return '<div class="hb-card hb-finds">' +
    sec('PLAYERS', pl.map(function(x) { return '<button type="button" class="hb-find" data-go="player" data-v="' + _esc(x.label) + '">' + _hbFace(x.label) + '<span>' + _esc(x.label) + '</span>' + _hbIco(HB_I.arrow) + '</button>'; })) +
    sec('CLUBS', cl.map(function(x) { return '<button type="button" class="hb-find" data-go="club" data-v="' + _esc(x.label) + '">' + (crestHTML(x.label, 'crest-xs') || '<span class="mt-nocrest"></span>') + '<span>' + _esc(x.label) + '</span>' + _hbIco(HB_I.arrow) + '</button>'; })) +
    sec('IN THE LEAGUE', lp.map(function(x) { return '<button type="button" class="hb-find" data-go="lgplayer" data-v="' + _esc(x.id) + '"><span class="hb-ti sm">' + _hbIco(HB_I.users) + '</span><span>' + _esc(x.label) + ' <small>' + _esc(x.team) + '</small></span>' + _hbIco(HB_I.arrow) + '</button>'; })) +
    sec('SEASONS', ss.map(function(x) { return '<button type="button" class="hb-find" data-go="season" data-v="' + _esc(x.year) + '"><span class="hb-ti sm">' + _hbIco(HB_I.cal) + '</span><span>' + _esc(x.label) + '</span>' + _hbIco(HB_I.arrow) + '</button>'; })) +
    (extra ? '<div class="hb-sec">GO TO</div>' + extra : '') +
    sec('PAGES', pg.map(function(x) { return '<button type="button" class="hb-find" data-go="page" data-v="' + _esc(x.page) + '"><span class="hb-ti sm">' + _hbIco(HB_I.arrow) + '</span><span>' + _esc(x.label) + '</span>' + _hbIco(HB_I.arrow) + '</button>'; })) + '</div>';
}


