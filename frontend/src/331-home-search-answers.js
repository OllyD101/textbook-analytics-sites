// ════ Search: cards shared by the answers (game rows, awards, fixtures) and the pages it can send you to ════
var HBX = {};
function _hbNorm(s) { return ' ' + String(s || '').toLowerCase().replace(/[‘’`']/g, '').replace(/[^a-z0-9&* ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' '; }
function _hbGames(sp) {
  return getFiltered(CRICKET_DATA.matches).filter(function(m) {
    return (!sp.club || m.Opponent === sp.club) && (!sp.xi || m.Team === sp.xi) && (!sp.years || sp.years.indexOf(m.Date.slice(0, 4)) !== -1);
  }).sort(function(a, b) { return a.Date < b.Date ? 1 : a.Date > b.Date ? -1 : XI_ORDER.indexOf(a.Team) - XI_ORDER.indexOf(b.Team); });
}
function _hbScope(sp) { return [sp.xi ? sp.xi + ' XI' : '', sp.club ? 'v ' + sp.club : '', sp.years ? (sp.years.length > 1 ? sp.years[0] + '–' + sp.years[sp.years.length - 1] : sp.years[0]) : 'all seasons'].filter(Boolean).join(' · '); }
function _hbRes(r) { return '<span class="mt-res mt-res-' + (r === 'W' || r === 'L' ? r : 'D') + ' sm">' + (r === 'W' || r === 'L' || r === 'T' ? r : 'D') + '</span>'; }
function _hbGameRow(m, extra) {
  return '<button type="button" class="hb-gr" data-mc="' + _esc(m.Date + '|' + m.Team + '|' + m.Opponent) + '"><span class="hb-gd">' + _shortDate(m.Date) + '<small style="color:' + (MT_XIC[m.Team] || '#a8b3bd') + '">' + _esc(m.Team) + ' XI</small></span>' +
    '<span class="hb-go2">' + (crestHTML(m.Opponent, 'crest-xs') || '<span class="mt-nocrest"></span>') + '<span>' + _esc(String(m.Opponent).replace(/ CC$/, '')) + '</span></span>' +
    '<span class="hb-gs">' + (extra || (m['Runs Scored'] + '/' + m['Wickets Lost'] + ' <i>v</i> ' + m['Runs Conceded'] + '/' + m['Wickets Taken'])) + '</span>' + _hbRes(resKey(m)) + '</button>';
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
    var today = hbToday(), fx = (HBX.fx || []).filter(function(f) { return f.date >= today && (!sp.xi || f.xi === sp.xi) && (!sp.ha || f.ha === sp.ha) && (!sp.club || _crestKey(f.opp) === _crestKey(sp.club)); }).slice(0, 4);
    el.innerHTML = fx.length ? fx.map(_scNextRow).join('')
      : '<p class="hb-note">No fixtures to show yet. They appear here once the league publishes them, usually around January.</p>';
  };
  hbFixtures(paint);
  return _hbCard('NEXT UP', _hbScope(sp).replace(' · all seasons', '').replace('all seasons', ''), '<div id="hbNext"><p class="hb-note">Looking up the fixtures…</p></div>', '<button type="button" class="hb-chip" onclick="openCalendar()">Add fixtures to your calendar</button>');
}
// what the last weekend's awards were: "who was man of the match last week"
function _hbMotmLast(sp) {
  var ms = _hbGames(sp); if (!ms.length) return '';
  var end = new Date(ms[0].Date + 'T12:00:00'), g = ms.filter(function(m) { return end - new Date(m.Date + 'T12:00:00') < 3 * 864e5; });
  var by = {}; (CRICKET_DATA.motm || []).forEach(function(r) { by[r.Date + '|' + r.Team] = r.MOTM; });
  return _hbCard('MAN OF THE MATCH', 'the last games played, ' + _shortDate(g[g.length - 1].Date) + (g[0].Date !== g[g.length - 1].Date ? ' – ' + _shortDate(g[0].Date) : ''),
    g.map(function(m) { return _hbGameRow(m, '<b>' + _esc(by[m.Date + '|' + m.Team] || 'Not given') + '</b>'); }).join(''), _hbBtn('Awards', 'page', 'awards'));
}
function _hbPages(t) {
  var P = [[/ fantasy /, 'Fantasy Cricket', 'href:fantasy.html'], [/ (cards?|hammers collection|packs?) /, 'The Hammers Collection (cards)', 'href:cards.html'], [/ (watch|stream|live|livescores?|youtube|video) | what is the score | whats the score | who is winning /, 'Watch', 'watch'],
    [/ (league|leagues|tables?|standings|division) /, 'League tables', 'league'], [/ (alerts?|notifications?|notify|bell|reminders?) /, 'Notifications', 'alerts'],
    [/ (privacy|remove me|my name|data protection|gdpr) /, 'Privacy, and how to be removed', 'href:privacy.html'], [/ (about|methodology|how it works|glossary|help) /, 'About the figures', 'methodology'],
    [/ (rain|weather) /, 'Weather', 'weather'], [/ (hessle|cap|squad|player) numbers? /, 'Hessle numbers', 'numbers'], [/ claims? to fame /, 'Claims to fame', 'claims'], [/ (work on|nets?|improve|coach|coaching|drills?|training|practice|tips) /, 'Coaching', 'coaching'], [/ (compare|comparison) /, 'Compare two players', 'compare'], [/ (install|app|home screen) /, 'Notifications and the app', 'alerts'],
    [/ (fixtures?|calendar) /, 'Add fixtures to your calendar', 'cal'], [/ (team picker|pick a team|best xi) /, 'Team Picker', 'bestxi'], [/ (squad|squad depth|depth|cover|who can (?:keep|open|bowl)) /, 'Squad Depth', 'squad']];
  return P.filter(function(p) { return p[0].test(t); }).map(function(p) { return '<button type="button" class="hb-find" data-go="' + (p[2].indexOf('href:') === 0 ? 'href' : p[2] === 'cal' || p[2] === 'alerts' ? p[2] : 'page') + '" data-v="' + _esc(p[2].replace('href:', '')) + '"><span class="hb-ti sm">' + _hbIco(HB_I.arrow) + '</span><span>' + _esc(p[1]) + '</span>' + _hbIco(HB_I.arrow) + '</button>'; }).join('');
}
