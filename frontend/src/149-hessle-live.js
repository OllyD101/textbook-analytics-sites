// ════ Hessle Live: today's games on the Watch page (stream, team sheet, scorecard, head-to-head, fantasy) ════
// Rows come from LIVE_SCORES (132-off-season.js). Old rows lack newer fields (innings card, sheet, ...): every render tolerates that.
// The tab bodies are hlLive / hlScorecard / hlH2H / hlFantasy, defined in the files that follow; until they exist a tab is empty.
var HL = { team: null, tab: 'live' };
var HL_TABS = [['live', 'Live'], ['scorecard', 'Scorecard'], ['h2h', 'Head-to-head'], ['fantasy', 'Fantasy']];
function hlGames() {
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
    var s = games.filter(hlStreamFor)[0];
    HL.team = (s || games[0]).team;
  }
  return games.filter(function(g) { return g.team === HL.team; })[0];
}
function hlScoreLine(g) {
  return (g.innings || []).map(function(i) {
    return '<span class="hl-t' + (i.us ? ' us' : '') + '">' + _esc(i.side) + '</span> <b>' + i.runs + (i.wkts >= 10 ? '' : '/' + i.wkts) + '</b> <small>(' + _esc(i.overs) + (g.max_overs ? '/' + g.max_overs : '') + ' ov)</small>';
  }).join('<span class="hl-sep">&middot;</span>');
}
function hlHead(g) {
  var st = { live: 'LIVE', 'innings break': 'Innings break', result: 'Result', 'not started': 'Starts soon' }[g.status] || g.status || '';
  return '<div class="hl-head"><div class="hl-who"><span class="badge badge-' + xiClass(g.team) + '">' + _esc(g.team) + '</span><span class="hl-v">v ' + _esc(g.opponent || '') + ' &middot; ' + (g.home === false ? 'Away' : 'Home') + '</span>' +
    '<span class="hl-st' + (g.status === 'live' ? ' on' : '') + '">' + (g.status === 'live' ? '<span class="live-dot" aria-hidden="true"></span>' : '') + _esc(st) + '</span></div>' +
    ((g.innings || []).length ? '<div class="hl-score">' + hlScoreLine(g) + '</div>' : '') + '</div>';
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
  var f = { live: 'hlLive', scorecard: 'hlScorecard', h2h: 'hlH2H', fantasy: 'hlFantasy' }[name];
  return typeof window[f] === 'function' ? (window[f](g) || '') : '';
}
function hlPanel(g) {
  var iso = hlDate(g), out = '';
  if (g.status === 'not started') return hlXI(g) + '<section class="hl-body">' + hlTabBody('h2h', g) + '</section>';
  var tabs = HL_TABS, m = null;
  if (g.status === 'innings break' && g.innings && g.innings[0]) out += '<p class="hl-line"><b>' + _esc(g.innings[0].us ? (g.opponent || 'They') : 'Hessle') + ' need ' + (g.innings[0].runs + 1) + ' to win</b></p>';
  if (g.status === 'result') {
    out += '<p class="hl-line"><b>' + _esc(g.result || 'Result') + '</b></p>';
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
  if (!games.length) { el.innerHTML = ''; return false; }
  var g = hlChosen(games), s = hlStreamFor(g);
  if (!el.querySelector('.hl-cols')) el.innerHTML = '<section class="hl" aria-label="Hessle Live"><div id="hl-chips"></div><div id="hl-head"></div><div class="hl-cols"><div id="hl-stream" class="hl-stream"></div><div id="hl-panel" class="hl-panel"></div></div></section>';
  document.getElementById('hl-chips').innerHTML = games.length > 1 ? '<div class="tabs hl-chips" role="group" aria-label="Game">' + games.map(function(x) {
    return '<button type="button" class="tab' + (x.team === g.team ? ' active' : '') + '" aria-pressed="' + (x.team === g.team) + '" onclick="hlTeam(' + _esc(JSON.stringify(x.team)) + ')">' + _esc(x.team) + ' XI</button>';
  }).join('') + '</div>' : '';
  document.getElementById('hl-head').innerHTML = hlHead(g);
  var box = document.getElementById('hl-stream'), sig = s ? s.id : '';
  if (box.getAttribute('data-sig') !== sig) {
    box.setAttribute('data-sig', sig);
    box.innerHTML = s ? '<div class="live-card">' + _ytFrame(s.id, g.team + ' XI v ' + (g.opponent || ''), false) + '</div>' : '';
  }
  el.querySelector('.hl-cols').classList.toggle('hl-nostream', !s);
  document.getElementById('hl-panel').innerHTML = hlPanel(g);
  return true;
}
function hlTab(name) { HL.tab = name; hlRender(); }
function hlTeam(team) { HL.team = team; hlRender(); }
