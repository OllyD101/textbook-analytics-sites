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
  // league positions
  var tables = { '1st': typeof LEAGUE_TABLE !== 'undefined' ? LEAGUE_TABLE : null, '2nd': typeof LEAGUE_TABLE_2ND !== 'undefined' ? LEAGUE_TABLE_2ND : null };
  if (typeof LEAGUE_TABLES !== 'undefined') Object.keys(LEAGUE_TABLES).forEach(function(k) { tables[k] = LEAGUE_TABLES[k]; });
  f.pos = XI_ORDER.map(function(x) { var t = tables[x], h = t && t.find && t.find(function(r) { return r.isHessle; }); return h ? x + ' ' + h.pos + sdOrd(h.pos) : ''; }).filter(Boolean).join(' · ');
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
      '<span class="hb-sr hb-sr-' + m.Result + '">' + (m.Result === 'W' ? 'Won ' : m.Result === 'L' ? 'Lost ' : '') + _esc(_mcMargin(m) || (m.Result === 'D' ? 'Drawn' : '')) + '</span></button>';
  };
  var keep = document.activeElement && document.activeElement.id === 'hbQ', val = (document.getElementById('hbQ') || {}).value || '';
  el.innerHTML =
    '<section class="hb-hero"><div class="hb-hero-l"><div class="hb-eye">HESSLE CRICKET CLUB · SINCE ' + f.first + '</div><h1>What do you want to know?</h1>' +
      '<form class="hb-form" onsubmit="event.preventDefault();hbGo()" role="search"><label for="hbQ" class="sr-only">Ask a question or find a player</label>' + _hbIco(HB_I.search) +
      '<input id="hbQ" type="search" autocomplete="off" enterkeyhint="search" placeholder="Try “Jordan Callis v Driffield”" value="' + _esc(val) + '"></form>' +
      '<div class="hb-chips">' + HB_EX.map(function(x) { return '<button type="button" class="hb-chip" data-ex="' + _esc(x) + '">' + _esc(x) + '</button>'; }).join('') + '</div>' +
      '<div id="hbAns" class="hb-ans" aria-live="polite"></div></div>' +
      '<div class="hb-nums">' + [['Games', f.games], ['Players', f.players], ['W–L–D ’' + String(f.season).slice(2), f.rec], ['Seasons', f.seasons]].map(function(n) { return '<div><small>' + n[0] + '</small><b>' + n[1] + '</b></div>'; }).join('') + '</div></section>' +
    '<div class="hb-groups">' + groups.map(function(g, gi) { return '<div class="hb-group"><h2>' + g[0] + '</h2><div class="hb-row">' + g[1].map(function(t) { return tile(t, gi === 0); }).join('') + '</div></div>'; }).join('') + '</div>' +
    // notifications and the fixtures calendar sit with the latest results, as they did before the home page was redesigned
    '<div id="hb-next"></div>' +
    '<div class="hb-latest-h"><h2>Latest results</h2><span class="hb-acts"><button type="button" class="lr-alerts" onclick="openAlertSettings()">' + _hbIco(HB_I.bell) + 'Alert me</button><button type="button" class="lr-cal" onclick="openCalendar()">' + _hbIco(HB_I.cal) + 'Fixtures calendar</button>' +
      (f.last.length ? '<a href="#" onclick="event.preventDefault();showPage(\'matches\')">All matches</a>' : '') + '</span></div>' +
    (f.last.length ? '<div class="hb-scores">' + f.last.map(mini).join('') + '</div>' : '');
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

// Enter: open the full answer (Stat Query) or the top search match
function hbGo() {
  var v = document.getElementById('hbQ').value.trim(); if (!v) return;
  var first = document.querySelector('#hbAns [data-go]');
  var q = null; try { q = askParse(v); } catch (e) {}
  var here = ''; try { here = q && !q.blocked && !q.suggest.length ? _hbIntent(v, q) : ''; } catch (e) {}
  if (q && ((q.meas && here) || q.means || q.teamq || q.cant)) hbAnswer();   // answered here: Stat Query would answer something else
  else if (q && q.meas) { showPage('statquery'); askInit(); document.getElementById('askBox').value = v; askRun(); window.scrollTo(0, 0); }
  else if (first) first.click();
}

function hbAnswer() {
  var box = document.getElementById('hbQ'), out = document.getElementById('hbAns'); if (!box || !out) return;
  var v = box.value.trim(); HB.last = v;
  if (!v) { out.innerHTML = ''; out.classList.remove('on'); return; }
  out.classList.add('on');
  var q = null; try { q = askParse(v); } catch (e) {}
  var html = '', intent = '';
  var which = q && q.suggest ? q.suggest.filter(function(x) { return /^Which /.test(x.label) && x.replace; })[0] : null;
  // a question with a part it couldn't use: say which part, and give no answer rather than a wrong one
  var missed = q && q.meas ? [].concat(q.unknown || [], q.dropped || []) : [];
  if (q && (q.means || q.cant)) html = '<div class="hb-card"><div class="hb-card-h"><span class="hb-eye2">' + (q.means ? 'WHAT IT MEANS' : 'NOT RECORDED') + '</span></div><p class="hb-note">' + _esc(q.means || q.cant) + '</p>' + (q.means ? '<div class="hb-foot">' + _hbBtn('How the figures work', 'page', 'methodology') + '</div>' : '') + '</div>';
  else if (q && q.teamq) intent = _hbTotals(q.teamq, _hbSpot(v));
  else if (which) html = _hbWhich(which, v);
  else if (q && q.meas && (missed.length || q.blocked)) html = _hbMissed(q, missed);
  else { try { intent = _hbIntent(v, q); } catch (e) { console.warn('hub intent', e); } }
  if (html) {}
  else if (intent) html = intent;
  else if (q && q.meas && !q.suggest.length && !q.blocked) html = _hbStatAnswer(q, v);
  else if (q && q.meas) html = '<div class="hb-card"><div class="hb-card-h"><span class="hb-eye2">ALMOST THERE</span></div><p class="hb-note">I’m not sure which you mean. <button type="button" class="hb-chip" onclick="hbGo()">Open the question page</button></p>' + (askHelpHtml(q) || '') + '</div>';
  var finds = (intent && /data-go="profile"|HEAD TO HEAD|LEAGUE TABLE/.test(intent)) || (q && (q.means || q.cant)) || which || missed.length ? '' : _hbFind(v);
  if (finds) html += finds;
  if (!html) html = '<div class="hb-card"><p class="hb-note">Nothing found for “' + _esc(v) + '”. Try a player’s name, a club, or a question like “most wickets in 2025”.</p></div>';
  out.innerHTML = html;
  out.querySelectorAll('[data-go]').forEach(function(b) { b.onclick = function() { _hbOpen(b.dataset.go, b.dataset.v); }; });
  out.querySelectorAll('[data-which]').forEach(function(b) { b.onclick = function() { box.value = b.dataset.which; hbAnswer(); box.focus(); }; });
  out.querySelectorAll('[data-mc]').forEach(function(b) { b.onclick = function() { var a = b.dataset.mc.split('|'); openMatchCentre(a[0], a[1], a.slice(2).join('|')); }; });
}
// "Callis v Driffield" with two Callises: ask which, and fill the whole name in
function _hbWhich(s, v) {
  var re = new RegExp('\\b' + s.replace.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
  return '<div class="hb-card"><div class="hb-card-h"><span class="hb-eye2">' + _esc(s.label) + '</span></div><div class="hb-chipline">' +
    s.options.map(function(o) { return '<button type="button" class="hb-chip" data-which="' + _esc(v.replace(re, o)) + '">' + _esc(o) + '</button>'; }).join('') + '</div></div>';
}
// a stats question with a part we couldn't use ("in May", "for the 4th XI", "v Atlantis", "1990")
function _hbMissed(q, missed) {
  var notes = (q.notes || []).filter(function(n) { return /no data|don\u2019t know|can\u2019t/.test(n); });
  var v = document.getElementById('hbQ').value, near = [];
  missed.forEach(function(w) { _hbNear(w, ['Player', 'Opponent', 'Club']).forEach(function(x) { near.push({ l: x.label, to: v.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), function() { return x.label; }) }); }); });
  return '<div class="hb-card"><div class="hb-card-h"><span class="hb-eye2">NOT SURE</span></div>' +
    (near.length ? '<p class="hb-note">Did you mean:</p><div class="hb-chipline">' + near.slice(0, 4).map(function(n) { return '<button type="button" class="hb-chip" data-which="' + _esc(n.to) + '">' + _esc(n.l) + '</button>'; }).join('') + '</div>' : '') +
    (missed.length ? '<p class="hb-note">I didn\u2019t understand: ' + missed.map(function(w) { return '<b>' + _esc(w) + '</b>'; }).join(', ') + '. So I haven\u2019t answered, rather than guess.</p>' : '') +
    notes.map(function(n) { return '<p class="hb-note">' + _esc(n) + '</p>'; }).join('') +
    '<p class="hb-note">Try it without that part, or open it in Stat Query to change it.</p><div class="hb-foot"><button type="button" class="hb-chip strong" data-go="full">Open in Stat Query ' + _hbIco(HB_I.arrow) + '</button></div></div>';
}
function _hbOpen(kind, v) {
  if (kind === 'player') sdOpenProfile(v);
  else if (kind === 'club') openOppDetail(v);
  else if (kind === 'lgplayer') gsOpenLeaguePlayer(v);
  else if (kind === 'season') { showPage('season'); ssSetY(v); window.scrollTo(0, 0); }
  else if (kind === 'page') { showPage(v); window.scrollTo(0, 0); }
  else if (kind === 'full') hbGo();
  else if (kind === 'profile') sdOpenProfile(v);
  else if (kind === 'href') location.href = v;
  else if (kind === 'cal') openCalendar();
  else if (kind === 'alerts') openAlertSettings();
  else if (kind === 'compare') { var ab = v.split('|'); sdOpenProfile(ab[0]); setTimeout(function() { PF2.tab = 'compare'; PF2.cmp = ab[1]; pf2Render(); window.scrollTo(0, 0); }, 120); }
}

// a stats question: run it through Stat Query out of sight, then show the top of the table here
function _hbStatAnswer(q, v) {
  try { askApply(q); runStatQuery(); } catch (e) { return ''; }
  var sel = q.view === 'list' ? '#tblStatQueryList tbody tr' : '#tblStatQuery tbody tr';
  var rows = Array.prototype.filter.call(document.querySelectorAll(sel), function(r) { return r.cells.length > 2; });
  if (!rows.length && q.view !== 'list' && q.meas.needsMin && !q.min) { [5, 3, 1].some(function(n) { document.getElementById('sq-min').value = n; runStatQuery(); rows = Array.prototype.filter.call(document.querySelectorAll(sel), function(r) { return r.cells.length > 2; }); return rows.length; }); }
  var cell = function(r, i) { return r.cells[i] ? r.cells[i].textContent.trim() : ''; };
  var chips = '<div class="hb-chipline">' + (typeof askChips === 'function' ? askChips(q) : '') + '</div>';
  var scope = (yearFilterLabel() || teamFilterLabel()) ? '<p class="hb-note">The Years and Team filters at the top also apply (' + _esc([yearFilterLabel(), teamFilterLabel()].filter(Boolean).join(' · ')) + ').</p>' : '';
  var foot = '<div class="hb-foot"><button type="button" class="hb-chip strong" data-go="full">See the full answer ' + _hbIco(HB_I.arrow) + '</button></div>';
  if (window._SQ_LOADING) {   // stands come with the scorecards, which Home doesn't load until they're asked for
    _loadDetailData().then(function() { var b = document.getElementById('hbQ'); if (b && b.value.trim() === v) hbAnswer(); });
    return '<div class="hb-card"><div class="hb-card-h"><span class="hb-eye2">ANSWER</span></div>' + chips + '<p class="hb-note">Loading the scorecards…</p></div>';
  }
  if (!rows.length && q.category === 'partnerships' && !(CRICKET_DATA.partnerships || []).length)
    return '<div class="hb-card">' + chips + '<p class="hb-note">Couldn’t load the scorecards, so I can’t answer that yet. Check your signal, then <button type="button" class="hb-chip" onclick="DETAIL_READY=false;hbAnswer()">try again</button></p></div>';
  if (!rows.length) return '<div class="hb-card">' + '<div class="hb-card-h"><span class="hb-eye2">ANSWER</span></div>' + chips + '<p class="hb-note">No results for that. Try fewer conditions or a wider range of seasons.</p>' + scope + '</div>';
  var label = q.meas.label.replace(/^Total /, '');
  if (q.view === 'list') {
    return '<div class="hb-card"><div class="hb-card-h"><span class="hb-eye2">ANSWER</span><small>' + _esc(label) + '</small></div>' + chips +
      '<p class="hb-big"><b>' + rows.length + (rows.length === 100 ? '+' : '') + '</b> ' + (q.category === 'bowling' ? 'spells' : q.category === 'fielding' ? 'records' : 'innings') + ' found</p>' + scope + foot + '</div>';
  }
  var head = (document.querySelector('#sq-thead th:nth-child(4)') || {}).textContent || '';
  if (q.player && q.groupby !== 'season' && q.groupby !== 'opponent') {
    return '<div class="hb-card"><div class="hb-card-h"><span class="hb-eye2">ANSWER</span></div>' + chips +
      '<div class="hb-top">' + _hbFace(q.player, 'lg') + '<div><small>' + _esc(label) + '</small><div class="hb-topv"><b>' + _esc(cell(rows[0], 2)) + '</b><span>' + _esc(q.player) + '</span></div>' +
      (cell(rows[0], 3) ? '<small class="hb-dim">' + _esc(cell(rows[0], 3)) + ' ' + _esc(head.toLowerCase()) + '</small>' : '') + '</div></div>' + scope + foot + '</div>';
  }
  var isName = q.groupby !== 'season' && q.groupby !== 'opponent';
  var r0 = rows[0], name0 = cell(r0, 1);
  return '<div class="hb-card"><div class="hb-card-h"><span class="hb-eye2">ANSWER</span><small>' + _esc(label) + '</small></div>' + chips +
    '<div class="hb-top">' + (isName ? _hbFace(name0, 'lg gold') : '') + '<div><div class="hb-topv"><b>' + _esc(cell(r0, 2)) + '</b><span>' + _esc(name0) + '</span></div>' +
    (cell(r0, 3) ? '<small class="hb-dim">' + _esc(cell(r0, 3)) + ' ' + _esc(head.toLowerCase()) + '</small>' : '') + '</div></div>' +
    rows.slice(1, 5).map(function(r, i) { var n = cell(r, 1); return '<div class="hb-li"><span class="hb-rk">' + (i + 2) + '</span>' + (isName ? _hbFace(n) : '') + '<span class="hb-ln">' + _esc(n) + '</span><b>' + _esc(cell(r, 2)) + '</b></div>'; }).join('') +
    scope + foot + '</div>';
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


