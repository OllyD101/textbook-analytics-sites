// ════ Player profile: five tabs (Profile, Matches, Stats, Career, Compare) ════
var PF2 = { tab: 'profile', period: 'career', cmp: null, mSeason: 'all', mXI: 'all', mRes: 'all', mShown: 20 };
var _PF2C = null;
function _pf2N(v) { return typeof v === 'number' && !isNaN(v); }
function _pf2Fmt(n) { return Number(n).toLocaleString('en-GB'); }
function _pf2Pill(r, cls) { if (!_pf2N(r)) return '<span class="pf2-pill pf2-pill-na">–</span>'; var c = ratingCol(r); return '<span class="pf2-pill ' + (cls || '') + '" style="background:' + c[0] + ';color:' + c[1] + '">' + r.toFixed(1) + '</span>'; }
function _pf2Res(r) { return '<span class="pf2-res pf2-res-' + (r || 'D') + '">' + (r || '–') + '</span>'; }

// the next round number above v: runs every 250 (every 500 from 1,000), wickets every 25 (every 50 from 100), catches every 25
function pf2NextMilestone(kind, v) {
  var st = kind === 'runs' ? (v >= 1000 ? 500 : 250) : kind === 'wickets' ? (v >= 100 ? 50 : 25) : 25;
  return (Math.floor(v / st) + 1) * st;
}

// everyone's career numbers, worked out once, for ranks and percentiles
function _pf2Cache() {
  if (_PF2C && _PF2C.src === CRICKET_DATA.matches) return _PF2C;
  var G = fxGames(), games = {};
  Object.keys(G).forEach(function(k) { G[k].players.forEach(function(p) { (games[p] = games[p] || new Set()).add(k); }); });
  var all = {};
  Object.keys(games).forEach(function(p) { all[p] = _pf2Agg(p, null, games[p]); });
  var R = allRatings(), rt = {}; R.forEach(function(x) { (rt[x.name] = rt[x.name] || []).push(x); });
  Object.keys(all).forEach(function(p) { var a = rt[p] || []; all[p].rated = a.length; all[p].rating = a.length ? a.reduce(function(s, x) { return s + x.r; }, 0) / a.length : null; all[p].rated8 = a.filter(function(x) { return x.r >= 8; }).length; });
  var clubR = R.length ? R.reduce(function(s, x) { return s + x.r; }, 0) / R.length : null;
  _PF2C = { src: CRICKET_DATA.matches, games: games, all: all, ratings: rt, clubR: clubR };
  return _PF2C;
}
// one player's numbers over a set of games (keys 'date|team'); keys null = every game
function _pf2Agg(p, keys, myGames) {
  var inK = function(r) { return !keys || keys.has(r.Date + '|' + r.Team); };
  var a = { games: 0, inn: 0, runs: 0, out: 0, hs: 0, hsNo: false, h100: 0, h50: 0, f4: 0, s6: 0, ducks: 0, wk: 0, rc: 0, balls: 0, w5: 0, w3: 0, md: 0, bestW: -1, bestR: 0, ct: 0, st: 0, ro: 0, motm: 0, pos: {}, how: {}, keys: new Set() };
  CRICKET_DATA.batting.forEach(function(r) {
    if (r.Batter !== p || !inK(r)) return; a.keys.add(r.Date + '|' + r.Team);
    if (!_pf2N(r.Runs) || r.Dismissal === 'DNB') return;
    var no = wasNotOut(r);
    a.inn++; a.runs += r.Runs; if (!no) a.out++;
    if (r.Runs > a.hs || (r.Runs === a.hs && no)) { a.hs = r.Runs; a.hsNo = no; }
    if (r.Runs >= 100) a.h100++; else if (r.Runs >= 50) a.h50++;
    a.f4 += _pf2N(r['4s']) ? r['4s'] : 0; a.s6 += _pf2N(r['6s']) ? r['6s'] : 0;
    if (r.Runs === 0 && !no) a.ducks++;
    if (_pf2N(r.Pos)) a.pos[r.Pos] = (a.pos[r.Pos] || 0) + 1;
    if (!no) { var h = r.Dismissal || 'Other'; a.how[h] = (a.how[h] || 0) + 1; }
  });
  CRICKET_DATA.bowling.forEach(function(r) {
    if (r.Bowler !== p || !inK(r)) return; a.keys.add(r.Date + '|' + r.Team);
    if (!_pf2N(r.Wickets)) return;
    var rc = _pf2N(r.Runs) ? r.Runs : 0;
    a.wk += r.Wickets; a.rc += rc; a.balls += oversToBalls(r.Overs || 0); a.md += _pf2N(r.Maidens) ? r.Maidens : 0;
    if (r.Wickets >= 5) a.w5++; if (r.Wickets >= 3) a.w3++;
    if (r.Wickets > a.bestW || (r.Wickets === a.bestW && rc < a.bestR)) { a.bestW = r.Wickets; a.bestR = rc; }
  });
  (CRICKET_DATA.fielding || []).forEach(function(r) { if (r.Fielder !== p || !inK(r)) return; a.keys.add(r.Date + '|' + r.Team); var d = (r.Dismissal || '').toLowerCase(); if (d === 'caught') a.ct++; else if (d === 'run out') a.ro++; });
  (CRICKET_DATA.keeping || []).forEach(function(r) { if (r.Keeper !== p || !inK(r)) return; a.keys.add(r.Date + '|' + r.Team); var d = (r.Dismissal || '').toLowerCase(); if (d === 'caught') a.ct++; else if (d === 'stumping' || d === 'stumped') a.st++; });
  (CRICKET_DATA.motm || []).forEach(function(r) { if (r.MOTM === p && (!keys || keys.has(r.Date + '|' + r.Team))) a.motm++; });
  a.games = myGames ? (keys ? Array.from(myGames).filter(function(k) { return keys.has(k); }).length : myGames.size) : a.keys.size;
  a.avg = a.out ? a.runs / a.out : null; a.bavg = a.wk ? a.rc / a.wk : null; a.econ = a.balls >= 30 ? a.rc / a.balls * 6 : null;
  return a;
}
// rank (1 = best) of a player for one measure among players who pass a qualifier
function _pf2Rank(p, val, qual, low) {
  var C = _pf2Cache(), list = Object.keys(C.all).filter(function(n) { var v = val(C.all[n]); return v != null && (!qual || qual(C.all[n])); });
  if (list.indexOf(p) < 0) return null;
  list.sort(function(a, b) { var x = val(C.all[a]), y = val(C.all[b]); return low ? x - y : y - x; });
  var v = val(C.all[p]), r = 1; list.forEach(function(n) { if (low ? val(C.all[n]) < v : val(C.all[n]) > v) r++; });
  return { r: r, of: list.length };
}
function _pf2Pct(p, val, qual, low) {
  var C = _pf2Cache(), me = C.all[p]; if (!me || val(me) == null) return null;
  var vals = Object.keys(C.all).filter(function(n) { return C.all[n].games >= 20 && (!qual || qual(C.all[n])) && val(C.all[n]) != null; }).map(function(n) { return val(C.all[n]); });
  if (vals.length < 5) return null; var v = val(me);
  return Math.round(100 * vals.filter(function(x) { return low ? x > v : x < v; }).length / vals.length);
}
var PF2_TRAITS = [
  ['Batting', function(a) { return a.inn >= 10 ? a.avg : null; }, null, false],
  ['Runs', function(a) { return a.games ? a.runs / a.games : null; }, null, false],
  ['Wickets', function(a) { return a.games ? a.wk / a.games : null; }, null, false],
  ['Bowl avg', function(a) { return a.wk >= 10 ? a.bavg : null; }, null, true],
  ['Economy', function(a) { return a.balls >= 120 ? a.econ : null; }, null, true],
  ['Catching', function(a) { return a.games ? (a.ct + a.st) / a.games : null; }, null, false],
  ['MoTM', function(a) { return a.games ? a.motm / a.games : null; }, null, false]
];
function _pf2Traits(p) { return PF2_TRAITS.map(function(t) { return _pf2Pct(p, t[1], t[2], t[3]); }); }
function _pf2Radar(sets, size) {
  size = size || 300; var c = size / 2, R = size / 2 - 46, n = PF2_TRAITS.length, g = '', labs = '';
  var pt = function(i, f) { var a = 2 * Math.PI * i / n; return [(c + R * f * Math.sin(a)).toFixed(1), (c - R * f * Math.cos(a)).toFixed(1)]; };
  [0.25, 0.5, 0.75, 1].forEach(function(f) { g += '<polygon points="' + PF2_TRAITS.map(function(_, i) { return pt(i, f).join(','); }).join(' ') + '" fill="none" stroke="#30363d"/>'; });
  PF2_TRAITS.forEach(function(t, i) { var e = pt(i, 1), l = pt(i, 1.22), s = Math.sin(2 * Math.PI * i / n);
    g += '<line x1="' + c + '" y1="' + c + '" x2="' + e[0] + '" y2="' + e[1] + '" stroke="#30363d"/>';
    var vals = sets.map(function(st) { return st.v[i] == null ? '–' : st.v[i]; }).join(' · ');
    labs += '<text x="' + l[0] + '" y="' + l[1] + '" text-anchor="' + (Math.abs(s) < 0.3 ? 'middle' : s > 0 ? 'start' : 'end') + '" class="pf2-rl">' + t[0] + '</text><text x="' + l[0] + '" y="' + (+l[1] + 13) + '" text-anchor="' + (Math.abs(s) < 0.3 ? 'middle' : s > 0 ? 'start' : 'end') + '" class="pf2-rv">' + vals + '</text>'; });
  var polys = sets.map(function(st) { return '<polygon points="' + st.v.map(function(v, i) { return pt(i, (v || 0) / 100).join(','); }).join(' ') + '" fill="' + st.fill + '" stroke="' + st.col + '" stroke-width="2"/>'; }).join('');
  return '<svg class="pf2-radar" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="Percentiles against club players">' + g + polys + labs + '</svg>';
}
function _pf2Card(title, inner, right) { return '<section class="pf2-card"><div class="pf2-card-h"><h3>' + title + '</h3>' + (right || '') + '</div>' + inner + '</section>'; }
function _pf2Role(a) {
  if (a.st >= 5 && a.st + a.ct >= a.games * 0.5) return 'Wicketkeeper';
  var wpg = a.wk / Math.max(1, a.games);
  if (wpg >= 0.7 && a.avg != null && a.avg >= 18 && a.inn >= 10) return 'All-rounder';
  if (wpg >= 0.7) return 'Bowler';
  return 'Batter';
}
function _pf2MainXI(p) { var c = {}; (_pf2Cache().games[p] || new Set()).forEach(function(k) { var t = k.split('|')[1]; c[t] = (c[t] || 0) + 1; }); return Object.keys(c).sort(function(a, b) { return c[b] - c[a]; })[0] || ''; }
function _pf2Pos(a) { var k = Object.keys(a.pos).sort(function(x, y) { return a.pos[y] - a.pos[x]; })[0]; return k ? 'Bats No. ' + k : ''; }
function _pf2MatchOf(k) { var p = k.split('|'); return CRICKET_DATA.matches.find(function(m) { return m.Date === p[0] && m.Team === p[1]; }); }

// ── Player picker: a searchable grid of everyone, shown until a player is chosen
var PF2G = { q: '', scope: null, pick: '' };
function _pf2Ini(n) { return String(n).split(/\s+/).map(function(w) { return w[0]; }).join('').slice(0, 2).toUpperCase(); }
function _pf2Grid(C, el, sel) {
  var names = Object.keys(C.all), year = '', lab = yxLabel(), n1 = function(n) { return lab ? Array.from(C.games[n]).filter(_pf2InPick).length : C.all[n].games; };
  if (PF2G.pick !== lab) { PF2G.pick = lab; PF2G.scope = lab ? 'season' : null; }
  names.forEach(function(n) { C.games[n].forEach(function(k) { if (k.slice(0, 4) > year) year = k.slice(0, 4); }); });
  var recent = names.filter(function(n) { return Array.from(C.games[n]).some(function(k) { return lab ? _pf2InPick(k) : k.slice(0, 4) === year; }); });
  if (PF2G.scope === null) PF2G.scope = recent.length >= 6 ? 'season' : 'all';
  el.innerHTML = '<div class="pf2g">' + (PF2G.miss ? '<p class="pf2g-miss" role="status">There’s no player called “' + _esc(PF2G.miss) + '” in our records. Search for them here, or pick from the list.</p>' : '') + '<div class="pf2g-bar">' +
    '<input type="search" class="pf2g-q" placeholder="Search ' + names.length + ' players" aria-label="Search players" value="' + _esc(PF2G.q) + '" autocomplete="off">' +
    '<div class="pf2-seg" role="group" aria-label="Which players">' +
    '<button type="button" data-sc="season"' + (PF2G.scope === 'season' ? ' class="on"' : '') + '>' + (lab ? _esc(lab) : 'Played in ' + year) + ' (' + recent.length + ')</button>' +
    '<button type="button" data-sc="all"' + (PF2G.scope === 'all' ? ' class="on"' : '') + '>Everyone (' + names.length + ')</button></div></div>' +
    '<div class="pf2g-grid" id="pf2g-grid"></div></div>';
  function fill() {
    var q = PF2G.q.trim().toLowerCase(), pool = PF2G.scope === 'season' && !q ? recent : names;
    var sub = lab && PF2G.scope === 'season' && !q, cnt = sub ? n1 : function(n) { return C.all[n].games; };
    var list = pool.filter(function(n) { return !q || n.toLowerCase().indexOf(q) !== -1; })
      .sort(function(a, b) { return cnt(b) - cnt(a) || C.all[b].games - C.all[a].games || (a < b ? -1 : 1); });
    var rt = function(n) { var r = sub ? (C.ratings[n] || []).filter(function(x) { return _pf2InPick(x.m.Date + '|' + x.m.Team); }) : null; return r ? (r.length ? r.reduce(function(s, x) { return s + x.r; }, 0) / r.length : null) : C.all[n].rating; };
    var g = document.getElementById('pf2g-grid'); if (!g) return;
    g.innerHTML = list.length ? list.map(function(n) {
      var a = C.all[n], ph = photoFor(n);
      return '<button type="button" class="pf2g-card" data-p="' + _esc(n) + '">' +
        (ph ? '<img class="pf2g-av" src="' + ph + '" alt="" loading="lazy">' : '<span class="pf2g-av pf2g-ini" aria-hidden="true">' + _esc(_pf2Ini(n)) + '</span>') +
        '<span class="pf2g-name">' + _esc(n) + '</span><span class="pf2g-sub">' + cnt(n) + (cnt(n) === 1 ? ' game' : ' games') + (rt(n) != null ? ' · ' + rt(n).toFixed(1) : '') + '</span></button>';
    }).join('') : '<p class="pf2g-none">No player matches \u201c' + _esc(PF2G.q) + '\u201d.</p>';
    g.querySelectorAll('[data-p]').forEach(function(b) { b.onclick = function() { sel.value = b.dataset.p; pf2Render(); window.scrollTo(0, 0); }; });
  }
  fill();
  el.querySelector('.pf2g-q').oninput = function() { PF2G.q = this.value; fill(); };
  el.querySelectorAll('[data-sc]').forEach(function(b) { b.onclick = function() { PF2G.scope = b.dataset.sc; pf2Render(); }; });
}

function pf2Render() {
  var sel = document.getElementById('profileSelect'), el = document.getElementById('profile-content'); if (!sel || !el) return;
  var p = sel.value, C = _pf2Cache();
  try { updateURL({ page: 'profiles', player: p || null, ptab: p && PF2.tab !== 'profile' ? PF2.tab : null, with: p && PF2.tab === 'compare' && PF2.player === p ? PF2.cmp : null }); } catch (e) {}
  if (!p || !C.all[p]) { _pf2Grid(C, el, sel); return; }
  PF2G.miss = '';
  var pick = rsKeySafe(); if (PF2.pick !== pick) { PF2.pick = pick; PF2.period = _pf2Picked(p) ? 'season' : 'career'; }   // a year or XI picked above opens Matches and Stats on it
  if (PF2.player !== p) { PF2.player = p; PF2.cmp = null; PF2.mSeason = 'all'; PF2.mXI = 'all'; PF2.mRes = 'all'; PF2.mShown = 20; }
  var a = C.all[p], photo = photoFor(p), rk = _pf2Rank(p, function(x) { return x.rated >= 20 ? x.rating : null; });
  var tabs = [['profile', 'Profile'], ['matches', 'Matches'], ['stats', 'Stats'], ['career', 'Career'], ['compare', 'Compare']];
  var first = Array.from(C.games[p]).sort()[0], last = Array.from(C.games[p]).sort().pop();
  var chips = [_pf2Role(a), _pf2Pos(a), _pf2Fmt(a.games) + ' games', first.slice(0, 4) + (last.slice(0, 4) !== first.slice(0, 4) ? '–' + last.slice(0, 4) : '')].filter(Boolean);
  var periodSeg = (PF2.tab === 'stats' || PF2.tab === 'matches') ? '<div class="pf2-seg" role="group" aria-label="Period">' + [['career', 'Career'], ['season', _esc(_pf2SeasonKeys(p).label)], ['last10', 'Last 10']].map(function(x) { return '<button data-period="' + x[0] + '"' + (PF2.period === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>' : '';
  var html = '<section class="pf2-hero"><div class="pf2-hero-in">' +
    (photo ? '<img class="pf2-photo" src="' + photo + '" alt="' + _esc(p) + '">' : '<span class="pf2-photo pf2-ini">' + _esc(p.split(/\s+/).map(function(w) { return w[0]; }).join('').slice(0, 2).toUpperCase()) + '</span>') +
    '<div class="pf2-id"><div class="pf2-club"><img src="logo.png" alt="">Hessle CC · ' + _esc(_pf2MainXI(p)) + ' XI</div><h2>' + _esc(p) + '</h2><div class="pf2-chips">' + chips.map(function(c) { return '<span>' + _esc(c) + '</span>'; }).join('') + '</div>' + meProfileBtn(p) + '</div>' +
    '<div class="pf2-hero-r">' + periodSeg + (periodSeg ? '' : '<button type="button" class="pf2-no" onclick="hnOpen()"><small>Hessle number</small><b>' + hnNumbers().by[p].n + '</b><small>First game ' + _shortDate(first.slice(0, 10)) + '</small></button>') + '<div class="pf2-rt">' + _pf2Pill(a.rating, 'pf2-pill-xl') + '<small>' + (a.rating != null ? 'avg rating out of 10' + (rk ? '</small><small>#' + rk.r + ' of ' + rk.of + ' with 20+ games' : '') : 'no ratings') + '</small></div>' +
    '<button class="pf2-share" onclick="shareProfileCard(' + _esc(JSON.stringify(p)) + ')" aria-label="Share profile"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M5 11v9h14v-9"/></svg></button></div></div></section>' +
    '<nav class="pf2-tabs">' + tabs.map(function(t) { return '<button data-tab="' + t[0] + '"' + (PF2.tab === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</nav><div class="pf2-body">';
  html += PF2.tab === 'matches' ? _pf2Matches(p) : PF2.tab === 'stats' ? _pf2Stats(p) : PF2.tab === 'career' ? _pf2Career(p) : PF2.tab === 'compare' ? _pf2Compare(p) : _pf2Profile(p);
  el.innerHTML = '<div class="pf2">' + (yxLabel() && !_pf2Picked(p) ? '<p class="tr-note" style="margin:0 0 12px">' + _esc(p) + ' didn’t play ' + _esc(yxIn()) + ', so this shows everything.</p>' : '') + html + '</div></div>';
  el.querySelectorAll('[data-tab]').forEach(function(b) { b.onclick = function() { PF2.tab = b.dataset.tab; pf2Render(); }; });
  el.querySelectorAll('[data-period]').forEach(function(b) { b.onclick = function() { PF2.period = b.dataset.period; PF2.mShown = 20; pf2Render(); }; });
  el.querySelectorAll('[data-pf2]').forEach(function(s) { s.onchange = function() { PF2[s.dataset.pf2] = s.value; PF2.mShown = 20; pf2Render(); }; });
  var pm = el.querySelector('.pf2-more'); if (pm) pm.onclick = function() { PF2.mShown += 20; pf2Render(); };
  el.querySelectorAll('[data-mc]').forEach(function(r) { r.onclick = function(e) { if (e.target.closest('a,button,select')) return; var q = r.dataset.mc.split('|'); openMatchCentre(q[0], q[1], q[2]); }; });
  el.querySelectorAll('[data-cmp]').forEach(function(b) { b.onclick = function() { PF2.cmp = b.dataset.cmp; PF2.tab = 'compare'; pf2Render(); window.scrollTo(0, 0); }; });
  el.querySelectorAll('[data-stand]').forEach(function(b) { b.onclick = function() { var q = b.dataset.stand.split('|'); openMatchCentre(q[0], q[1], q.slice(2).join('|')); }; });
  el.querySelectorAll('[data-p]').forEach(function(b) { b.onclick = function() { sel.value = b.dataset.p; PF2.tab = 'profile'; pf2Render(); window.scrollTo(0, 0); }; });
}
// the games of his that fit the year and XI picked above; null when nothing's picked, or he didn't play in it
function _pf2Picked(p) {
  if (!selYears.size && !selTeams.size) return null;
  var k = Array.from(_pf2Cache().games[p] || []).filter(_pf2InPick); return k.length ? k.sort() : null;
}
function _pf2InPick(k) { return yearInFilter(k.slice(0, 4)) && teamInFilter(k.split('|')[1]); }
// his latest season, or what's picked
function _pf2SeasonKeys(p) {
  var pk = _pf2Picked(p); if (pk) return { keys: new Set(pk), label: yxLabel(), picked: true };
  var all = Array.from(_pf2Cache().games[p]).sort(), y = all[all.length - 1].slice(0, 4);
  return { keys: new Set(all.filter(function(k) { return k.slice(0, 4) === y; })), label: y };
}
function _pf2Scope(p) {
  var all = Array.from(_pf2Cache().games[p]).sort();
  if (PF2.period === 'season') return _pf2SeasonKeys(p);
  if (PF2.period === 'last10') return { keys: new Set(all.slice(-10)), label: 'last 10 games' };
  return { keys: null, label: 'career' };
}
function _pf2MyRatings(p) { return (_pf2Cache().ratings[p] || []).slice().sort(function(a, b) { return a.m.Date < b.m.Date ? -1 : a.m.Date > b.m.Date ? 1 : 0; }); }
function _pf2Line(x) { return String(x.line || '').replace(/&middot;/g, '·').replace(/<[^>]+>/g, ''); }

// ── Profile tab
function _pf2Profile(p) {
  var C = _pf2Cache(), a = C.all[p], sc = _pf2SeasonKeys(p), sk = sc.keys, s = _pf2Agg(p, sk, C.games[p]), mine = _pf2MyRatings(p).filter(function(x) { return !sc.picked || sk.has(x.m.Date + '|' + x.m.Team); });
  var won = Array.from(sk).filter(function(k) { var m = _pf2MatchOf(k); return m && m.Result === 'W'; }).length;
  var rs = _pf2MyRatings(p).filter(function(x) { return sk.has(x.m.Date + '|' + x.m.Team); }), ry = rs.length ? rs.reduce(function(t, x) { return t + x.r; }, 0) / rs.length : null;
  var tiles = [['Games', s.games], ['Won', won], ['Runs', _pf2Fmt(s.runs)], ['Bat avg', s.avg != null ? s.avg.toFixed(1) : '–'], [s.wk ? 'Wickets' : 'Catches', s.wk ? s.wk : s.ct], ['Avg rating', ry != null ? ry.toFixed(1) : '–']];
  var season = '<div class="pf2-tiles">' + tiles.map(function(t) { return '<div><small>' + t[0] + '</small><b>' + t[1] + '</b></div>'; }).join('') + '</div>';
  var recent = mine.slice(-5).reverse().map(function(x) { var m = x.m;
    return '<div class="pf2-mrow" data-mc="' + _esc(m.Date + '|' + m.Team + '|' + m.Opponent) + '"><span class="pf2-d">' + _shortDate(m.Date) + '</span><span class="pf2-mid"><b>' + _esc(m.Opponent) + '</b><small>' + _esc(_pf2Line(x)) + '</small></span>' + _pf2Res(m.Result) + _pf2Pill(x.r) + '</div>'; }).join('');
  // next milestones: the next round number for each
  var step = function(v, st) { return (Math.floor(v / st) + 1) * st; };
  var ms = [['Runs', a.runs, pf2NextMilestone('runs', a.runs)], ['Wickets', a.wk, pf2NextMilestone('wickets', a.wk)], ['Games', a.games, step(a.games, 50)], ['Catches', a.ct, pf2NextMilestone('catches', a.ct)], ['Man of the Match', a.motm, step(a.motm, a.motm >= 10 ? 10 : 5)]]
    .filter(function(m) { return m[1] > 0; }).sort(function(x, z) { return (x[2] - x[1]) / x[2] - (z[2] - z[1]) / z[2]; }).slice(0, 5);
  var miles = ms.map(function(m) { return '<div class="pf2-ms"><div><span><b>' + m[0] + '</b> <small>' + _pf2Fmt(m[1]) + ' of ' + _pf2Fmt(m[2]) + '</small></span><em>' + _pf2Fmt(m[2] - m[1]) + ' to go</em></div><i><u style="width:' + Math.round(100 * m[1] / m[2]) + '%"></u></i></div>'; }).join('');
  var pots = (getPlayerOfSeasonWins()[p] || []).length, potm = ((CRICKET_DATA.potm || []).find(function(r) { return r.player === p; }) || { months: [] }).months.length;
  var troph = '<div class="pf2-troph">' + [[a.motm, 'Man of the Match'], [potm, 'Player of the Month'], [pots, 'Player of the Season']].map(function(t) { return '<div><b>' + t[0] + '</b><small>' + t[1] + '</small></div>'; }).join('') + '</div>';
  var R = [['Runs', function(x) { return x.runs || null; }, a.runs], ['Wickets', function(x) { return x.wk || null; }, a.wk], ['Man of the Match', function(x) { return x.motm || null; }, a.motm], ['Catches', function(x) { return x.ct || null; }, a.ct], ['Games', function(x) { return x.games; }, a.games]];
  var ranks = R.map(function(r) { var k = _pf2Rank(p, r[1]); return k && r[2] ? { k: k, l: r[0], v: r[2] } : null; }).filter(Boolean).sort(function(x, z) { return x.k.r - z.k.r; }).map(function(x) { return '<div class="pf2-rank"><span class="' + (x.k.r === 1 ? 'gold' : '') + '">#' + x.k.r + '</span><b>' + x.l + '</b><em>' + _pf2Fmt(x.v) + '</em></div>'; }).join('');
  var tr = _pf2Traits(p), radar = a.games >= 20 ? _pf2Radar([{ v: tr, col: '#e5484d', fill: 'rgba(229,72,77,0.28)' }]) + '<p class="pf2-note">Percentile against club players with 20+ games</p>' : '<p class="pf2-note">Needs 20 games for a comparison with the club.</p>';
  return cfStrip(p) + '<div class="pf2-cols"><div class="pf2-col">' + woMini(p) + _pf2Card(sc.picked ? _esc(sc.label) : 'Season ' + sc.label, season) + _pf2Card(sc.picked ? 'Last matches' : 'Recent matches', recent || '<p class="pf2-note">No rated games yet.</p>', '<button class="pf2-link" data-tab="matches">All matches</button>') + _pf2Card('Next milestones', miles) + '</div>' +
    '<div class="pf2-col">' + _pf2Card('Trophies', troph) + _pf2Card('Player traits', radar) + _pf2Card('Club rankings', ranks, '<small>all time</small>') + '</div></div>' + _pf2PartnersHtml(p);
}

// ── Matches tab
function _pf2Matches(p) {
  var C = _pf2Cache(), sc = _pf2Scope(p), rows = _pf2MyRatings(p).filter(function(x) { return !sc.keys || sc.keys.has(x.m.Date + '|' + x.m.Team); });
  var seasons = Array.from(new Set(rows.map(function(x) { return x.m.Date.slice(0, 4); }))).sort().reverse(), xis = Array.from(new Set(rows.map(function(x) { return x.m.Team; })));
  rows = rows.filter(function(x) { return (PF2.mSeason === 'all' || x.m.Date.slice(0, 4) === PF2.mSeason) && (PF2.mXI === 'all' || x.m.Team === PF2.mXI) && (PF2.mRes === 'all' || x.m.Result === PF2.mRes); });
  var opt = function(k, list, allL) { return '<select data-pf2="' + k + '" aria-label="' + allL + '"><option value="all">' + allL + '</option>' + list.map(function(v) { return '<option value="' + _esc(v[0]) + '"' + (PF2[k] === v[0] ? ' selected' : '') + '>' + _esc(v[1]) + '</option>'; }).join('') + '</select>'; };
  var filt = '<div class="pf2-filters">' + opt('mSeason', seasons.map(function(y) { return [y, y]; }), 'All seasons') + opt('mXI', xis.map(function(x) { return [x, x + ' XI']; }), 'All XIs') + opt('mRes', [['W', 'Won'], ['L', 'Lost'], ['D', 'Drawn']], 'All results') + '</div>';
  if (!rows.length) return filt + '<p class="pf2-note">No games match.</p>';
  var w = rows.filter(function(x) { return x.m.Result === 'W'; }).length, l = rows.filter(function(x) { return x.m.Result === 'L'; }).length, avg = rows.reduce(function(t, x) { return t + x.r; }, 0) / rows.length, best = Math.max.apply(null, rows.map(function(x) { return x.r; }));
  var summ = '<div class="pf2-summ">' + [['Rated games', rows.length], ['Won / lost', w + ' / ' + l], ['Avg rating', avg.toFixed(1)], ['Best rating', best.toFixed(1)], ['Rated 8+', rows.filter(function(x) { return x.r >= 8; }).length]].map(function(t) { return '<div><small>' + t[0] + '</small><b>' + t[1] + '</b></div>'; }).join('') +
    '<div class="pf2-spark-box"><small>Rating, game by game' + (rows.length > 40 ? ' (last 40)' : '') + '</small><div class="pf2-spark">' + rows.slice(-40).map(function(x) { return '<i title="' + _esc(_shortDate(x.m.Date) + ' v ' + x.m.Opponent + ': ' + x.r.toFixed(1)) + '" style="height:' + Math.max(4, Math.round((x.r - 3) / 7 * 100)) + '%;background:' + ratingCol(x.r)[0] + '"></i>'; }).join('') + '</div></div></div>';
  var split = function(line) { var b = '', bw = '', f = []; line.split('·').map(function(s) { return s.trim(); }).forEach(function(s) { if (/^\d+\*? \(\d+\)$|^\d+\*?$/.test(s) && !b) b = s; else if (/^\d+\/\d+$/.test(s)) bw = s; else if (s) f.push(s); }); return [b || '–', bw || '–', f.join(', ') || '–']; };
  var left = rows.length - PF2.mShown;
  var body = rows.slice().reverse().slice(0, PF2.mShown).map(function(x) { var m = x.m, s = split(_pf2Line(x));
    return '<tr class="wx-click" data-mc="' + _esc(m.Date + '|' + m.Team + '|' + m.Opponent) + '"><td>' + _shortDate(m.Date) + '</td><td><b>' + _esc(m.Opponent) + '</b><small class="pf2-sub">' + _esc(m.Team) + ' XI · ' + (m['Home/Away'] === 'Home' ? 'Home' : 'Away') + '</small></td><td>' + _pf2Res(m.Result) + ' <small class="pf2-sub-i">' + _esc(_mcMargin(m) || '') + '</small></td><td class="num">' + _esc(s[0]) + '</td><td class="num">' + _esc(s[1]) + '</td><td>' + _esc(s[2]) + '</td><td class="num">' + _pf2Pill(x.r) + '</td></tr>'; }).join('');
  return filt + summ + _pf2Card('Every game' + (sc.keys ? ' · ' + sc.label : ''), '<div class="table-wrap"><table class="m-cards pf2-games"><thead><tr><th>Date</th><th>Opponent</th><th>Result</th><th class="num">Batting</th><th class="num">Bowling</th><th>Fielding</th><th class="num">Rating</th></tr></thead><tbody>' + body + '</tbody></table></div>' + (left > 0 ? '<button type="button" class="show-more-btn pf2-more">Show ' + Math.min(20, left) + ' more of ' + left + '</button>' : ''), '<small>tap a game for its scorecard</small>');
}

// ── Stats tab
function _pf2Stats(p) {
  var C = _pf2Cache(), sc = _pf2Scope(p), a = sc.keys ? _pf2Agg(p, sc.keys, C.games[p]) : C.all[p], career = !sc.keys;
  var row = function(label, val, rank, pct) {
    var chip = career && rank ? '<span class="pf2-rk' + (rank.r === 1 ? ' gold' : '') + '">#' + rank.r + (rank.of < 60 ? ' of ' + rank.of : '') + '</span>' : '<span></span>';
    var bar = career && pct != null ? '<span class="pf2-pbar"><i style="width:' + pct + '%;background:' + (pct >= 90 ? '#7cc24b' : '#e6edf3') + '"></i></span><small class="pf2-top">top ' + Math.max(1, 100 - pct) + '%</small>' : '<span></span><span></span>';
    return '<div class="pf2-srow"><span>' + label + '</span><b>' + val + '</b>' + chip + bar + '</div>'; };
  var Rk = function(f, q, low) { return _pf2Rank(p, f, q, low); }, Pc = function(f, q, low) { return _pf2Pct(p, f, q, low); };
  var bat = row('Innings', a.inn) + row('Runs', _pf2Fmt(a.runs), Rk(function(x) { return x.runs || null; }), Pc(function(x) { return x.runs; })) +
    row('Average', a.avg != null ? a.avg.toFixed(1) : '–', Rk(function(x) { return x.inn >= 20 ? x.avg : null; }), Pc(function(x) { return x.inn >= 20 ? x.avg : null; })) +
    row('Highest', a.inn ? a.hs + (a.hsNo ? '*' : '') : '–', Rk(function(x) { return x.inn ? x.hs : null; })) + row('Hundreds', a.h100, a.h100 ? Rk(function(x) { return x.h100 || null; }) : null) +
    row('Fifties', a.h50, a.h50 ? Rk(function(x) { return x.h50 || null; }) : null) + row('Sixes', a.s6, a.s6 ? Rk(function(x) { return x.s6 || null; }) : null, a.s6 ? Pc(function(x) { return x.s6; }) : null) +
    row('Fours', a.f4, a.f4 ? Rk(function(x) { return x.f4 || null; }) : null) + row('Ducks', a.ducks);
  var bowl = a.balls ? row('Wickets', a.wk, a.wk ? Rk(function(x) { return x.wk || null; }) : null, Pc(function(x) { return x.wk; })) +
    row('Average', a.bavg != null ? a.bavg.toFixed(1) : '–', Rk(function(x) { return x.wk >= 20 ? x.bavg : null; }, null, true), Pc(function(x) { return x.wk >= 20 ? x.bavg : null; }, null, true)) +
    row('Economy', a.econ != null ? a.econ.toFixed(2) : '–', null, Pc(function(x) { return x.balls >= 120 ? x.econ : null; }, null, true)) + row('Overs', Math.floor(a.balls / 6) + (a.balls % 6 ? '.' + a.balls % 6 : '')) +
    row('Best', a.bestW >= 0 ? a.bestW + '-' + a.bestR : '–') + row('Five-fors', a.w5, a.w5 ? Rk(function(x) { return x.w5 || null; }) : null) + row('3+ wickets', a.w3, a.w3 ? Rk(function(x) { return x.w3 || null; }) : null) + row('Maidens', a.md, a.md ? Rk(function(x) { return x.md || null; }) : null) : '<p class="pf2-note">Hasn’t bowled' + (career ? '' : ' in this period') + '.</p>';
  var rs = _pf2MyRatings(p).filter(function(x) { return !sc.keys || sc.keys.has(x.m.Date + '|' + x.m.Team); }), ra = rs.length ? rs.reduce(function(t, x) { return t + x.r; }, 0) / rs.length : null;
  var gk = sc.keys || C.games[p], gw = 0, gn = 0; gk.forEach(function(k) { var m = _pf2MatchOf(k); if (m && /^[WLDT]$/.test(m.Result || '')) { gn++; if (m.Result === 'W') gw++; } });
  var fld = row('Catches', a.ct, a.ct ? Rk(function(x) { return x.ct || null; }) : null, Pc(function(x) { return x.ct / Math.max(1, x.games); })) + (a.st ? row('Stumpings', a.st, Rk(function(x) { return x.st || null; })) : '') + row('Run outs', a.ro) +
    row('Man of the Match', a.motm, a.motm ? Rk(function(x) { return x.motm || null; }) : null, Pc(function(x) { return x.motm / Math.max(1, x.games); })) +
    row('Avg match rating', ra != null ? ra.toFixed(1) : '–', Rk(function(x) { return x.rated >= 20 ? x.rating : null; }), Pc(function(x) { return x.rated >= 20 ? x.rating : null; })) +
    row('Games rated 8+', rs.filter(function(x) { return x.r >= 8; }).length + ' of ' + rs.length) + row('Team win % with him', gn ? Math.round(100 * gw / gn) + '%' : '–');
  // splits within the period
  var mk = function(f) { var s = new Set(); gk.forEach(function(k) { var m = _pf2MatchOf(k); if (m && f(m)) s.add(k); }); return _pf2Agg(p, s, C.games[p]); };
  var sp = [['Home', 'Away', function(m) { return m['Home/Away'] === 'Home'; }, function(m) { return m['Home/Away'] === 'Away'; }], ['Batting first', 'Chasing', function(m) { return m['Bat/Field First'] === 'Bat'; }, function(m) { return m['Bat/Field First'] === 'Field'; }], ['In wins', 'In defeats', function(m) { return m.Result === 'W'; }, function(m) { return m.Result === 'L'; }]];
  var cell = function(l, s) { return '<div><small>' + l + '</small><b>' + (s.avg != null ? s.avg.toFixed(1) : '–') + '</b> <em>avg' + (s.wk ? ' · ' + s.wk + ' wkts @ ' + s.bavg.toFixed(1) : '') + '</em></div>'; };
  var splits = sp.map(function(s) { return '<div class="pf2-split">' + cell(s[0], mk(s[2])) + cell(s[1], mk(s[3])) + '</div>'; }).join('');
  var posK = Object.keys(a.pos).sort(function(x, y) { return a.pos[y] - a.pos[x]; }).slice(0, 5), pmax = posK.length ? a.pos[posK[0]] : 1;
  var pos = posK.map(function(k) { return '<div class="pf2-pos"><span>No. ' + k + '</span><i><u style="width:' + Math.round(100 * a.pos[k] / pmax) + '%"></u></i><em>' + a.pos[k] + ' inns</em></div>'; }).join('');
  return '<div class="pf2-cols"><div class="pf2-col">' + _pf2Card('Batting', bat, career ? '<small>rank among all club players</small>' : '<small>' + _esc(sc.label) + '</small>') + _pf2Card('Bowling', bowl) + _pf2Card('Fielding &amp; impact', fld) + (career ? '<p class="pf2-note"># is his place among everyone who has done it. Top % is against players with 20 or more games, and uses the rate per game for catches and Man of the Match.</p>' : '') + '</div>' +
    '<div class="pf2-col">' + _pf2Card('Splits', splits) + (pos ? _pf2Card('Where he bats', pos) : '') + (a.out ? _pf2Card('How he gets out', _pf2Donut(a.how)) : '') + '</div></div>' + _pf2Gaps(gk);
}
// games this player is down as playing whose runs and wickets aren't counted: abandoned, or no scorecard
function _pf2Gaps(keys) {
  var ab = {}, n = 0; (CRICKET_DATA.abandoned || []).forEach(function(m) { ab[m.Date + '|' + m.Team] = 1; });
  keys.forEach(function(k) { if (ab[k]) n++; });
  return n ? '<p class="gap-note">' + (n === 1 ? 'One game here was' : n + ' games here were') + ' abandoned: ' + (n === 1 ? 'it counts as a game' : 'they count as games') + ' played, but the runs and wickets in ' + (n === 1 ? 'it' : 'them') + ' don’t count.' + gapLink() + '</p>' : '';
}
function _pf2Donut(how) {
  var cols = { Caught: '#e6edf3', Bowled: '#c8202f', LBW: '#8b949e', 'Run Out': '#5b93e8', Stumped: '#3fb06a' }, parts = Object.keys(how).sort(function(a, b) { return how[b] - how[a]; }), tot = parts.reduce(function(s, k) { return s + how[k]; }, 0);
  var r = 52, Cc = 2 * Math.PI * r, off = 0, segs = parts.map(function(k) { var L = Cc * how[k] / tot, s = '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="' + (cols[k] || '#e3b341') + '" stroke-width="20" stroke-dasharray="' + Math.max(0, L - 2).toFixed(1) + ' ' + (Cc - L + 2).toFixed(1) + '" stroke-dashoffset="' + (-off).toFixed(1) + '" transform="rotate(-90 70 70)"/>'; off += L; return s; }).join('');
  return '<div class="pf2-donut"><svg viewBox="0 0 140 140" role="img" aria-label="How he gets out">' + segs + '<text x="70" y="72" text-anchor="middle" class="pf2-dn">' + tot + '</text><text x="70" y="88" text-anchor="middle" class="pf2-dl">dismissals</text></svg><div>' + parts.map(function(k) { return '<div><span><i style="background:' + (cols[k] || '#e3b341') + '"></i>' + _esc(k) + '</span><b>' + how[k] + '</b></div>'; }).join('') + '</div></div>';
}

// ── Career tab
// who they've shared the most games with, and the way in to the club network
function _pf2MatesCard(p) {
  var C = _pf2Cache(), mine = C.games[p], M = Object.keys(C.games).filter(function(n) { return n !== p; }).map(function(n) { var t = 0; C.games[n].forEach(function(k) { if (mine.has(k)) t++; }); return { n: n, t: t }; })
    .filter(function(m) { return m.t; }).sort(function(a, b) { return b.t - a.t || (a.n < b.n ? -1 : 1); });
  if (!M.length) return '';
  return _pf2Card('Played with most', '<div class="pf2-mates">' + M.slice(0, 5).map(function(m) { return '<button type="button" data-mate="' + _esc(m.n) + '" onclick="sdOpenProfile(this.dataset.mate)">' + _hbFace(m.n) + '<span>' + _esc(m.n) + '</span><b>' + m.t + ' game' + (m.t === 1 ? '' : 's') + '</b></button>'; }).join('') +
    '<button type="button" class="pf2-mates-all" data-me="' + _esc(p) + '" onclick="nwOpen(this.dataset.me)">See the whole club</button></div>', '<small>' + M.length + ' teammates</small>');
}
function _pf2Career(p) {
  var C = _pf2Cache(), keys = Array.from(C.games[p]).sort(), years = Array.from(new Set(keys.map(function(k) { return k.slice(0, 4); }))).sort();
  var rt = _pf2MyRatings(p), potm = ((CRICKET_DATA.potm || []).find(function(r) { return r.player === p; }) || { months: [] }).months, pots = getPlayerOfSeasonWins()[p] || [];
  var seasons = years.map(function(y) { var s = _pf2Agg(p, new Set(keys.filter(function(k) { return k.slice(0, 4) === y; })), C.games[p]), r = rt.filter(function(x) { return x.m.Date.slice(0, 4) === y; });
    var bi = CRICKET_DATA.batting.filter(function(x) { return x.Batter === p && x.Date.slice(0, 4) === y && _pf2N(x.Runs) && x.Dismissal !== 'DNB'; }).sort(function(a, b) { return b.Runs - a.Runs; })[0];
    return { y: y, s: s, r: r.length ? r.reduce(function(t, x) { return t + x.r; }, 0) / r.length : null, bi: bi, pm: potm.filter(function(m) { return m.slice(-4) === y; }).map(function(m) { return m.slice(0, 3); }), ps: pots.filter(function(x) { return x.year === y; }) }; });
  // milestones, in the order they happened
  var ev = [], runs = 0, wk = 0, g = 0, nextR = 1000, nextW = 50, first50 = false, first100 = false;
  var bat = {}, bowl = {}; CRICKET_DATA.batting.forEach(function(x) { if (x.Batter === p) bat[x.Date + '|' + x.Team] = x; }); CRICKET_DATA.bowling.forEach(function(x) { if (x.Bowler === p) bowl[x.Date + '|' + x.Team] = x; });
  keys.forEach(function(k, i) { var b = bat[k], w = bowl[k], d = k.split('|')[0], m = _pf2MatchOf(k), o = m ? m.Opponent : '';
    if (i === 0) ev.push([d, 'Debut', 'v ' + o]);
    if (b && _pf2N(b.Runs)) { runs += b.Runs; if (b.Runs >= 100 && !first100) { first100 = true; ev.push([d, 'First hundred', b.Runs + (/not out/i.test(b.Dismissal || '') ? '*' : '') + ' v ' + o]); } else if (b.Runs >= 50 && !first50) { first50 = true; ev.push([d, 'First fifty', b.Runs + ' v ' + o]); } }
    if (w && _pf2N(w.Wickets)) wk += w.Wickets;
    while (runs >= nextR) { ev.push([d, _pf2Fmt(nextR) + ' runs', '']); nextR += 1000; }
    while (wk >= nextW) { ev.push([d, nextW + (nextW === 50 ? 'th' : 'th') + ' wicket', '']); nextW = nextW < 100 ? 100 : nextW + 100; }
    g++; if (g === 100 || g === 200 || g === 300) ev.push([d, g + 'th game', '']); });
  var best = function(f) { return seasons.slice().sort(function(a, b) { return f(b) - f(a); })[0]; };
  var bR = best(function(x) { return x.s.runs; }), bW = best(function(x) { return x.s.wk; }), bT = best(function(x) { return x.r || 0; });
  var tl = '<div class="pf2-tl">' + ev.map(function(e) { return '<div><i></i><b>' + e[0].slice(0, 4) + '</b><span>' + _esc(e[1]) + '</span>' + (e[2] ? '<small>' + _esc(e[2]) + '</small>' : '') + '</div>'; }).join('') + '</div>';
  // rating by season (inline chart)
  var rs = seasons.filter(function(x) { return x.r != null; }), W = window.innerWidth < 700 ? Math.max(260, window.innerWidth - 60) : 640, H = 190, pad = W < 640 ? 18 : 28, chart = '';   // drawn at the size it shows, so its lettering stays readable
  if (rs.length >= 2) {
    var gapN = Math.ceil(27 / ((W - 2 * pad) / (rs.length - 1))), lab = function(i) { return (rs.length - 1 - i) % gapN === 0; };   // no room for every season: every second or third, counting back from the latest
    var X = function(i) { return pad + i * (W - 2 * pad) / (rs.length - 1); }, Y = function(r) { return H - 38 - (Math.max(5, Math.min(9.5, r)) - 5) / 4.5 * (H - 64); };
    chart = '<svg class="pf2-line" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Average rating by season">' + (C.clubR ? '<line x1="' + pad + '" x2="' + (W - pad) + '" y1="' + Y(C.clubR).toFixed(1) + '" y2="' + Y(C.clubR).toFixed(1) + '" stroke="#6e7681" stroke-dasharray="4 4"/><text x="' + (W - pad) + '" y="' + (Y(C.clubR) + 14).toFixed(1) + '" text-anchor="end" class="pf2-dl">club average ' + C.clubR.toFixed(1) + '</text>' : '') +
      '<polyline points="' + rs.map(function(x, i) { return X(i).toFixed(1) + ',' + Y(x.r).toFixed(1); }).join(' ') + '" fill="none" stroke="#e6edf3" stroke-width="2"/>' +
      rs.map(function(x, i) { return '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(x.r).toFixed(1) + '" r="4.5" fill="' + ratingCol(x.r)[0] + '" stroke="#161b22" stroke-width="2"/>' + (!lab(i) ? '' : '<text x="' + X(i).toFixed(1) + '" y="' + (Y(x.r) + (i && i < rs.length - 1 && rs[i - 1].r > x.r && rs[i + 1].r > x.r ? 19 : -10)).toFixed(1) + '" text-anchor="middle" class="pf2-cv">' + x.r.toFixed(1) + '</text><text x="' + X(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" class="pf2-dl">’' + x.y.slice(2) + '</text>'); }).join('') + '</svg>';
  }
  var glance = [['Seasons', years.length + ' (' + years[0] + (years.length > 1 ? '–' + years[years.length - 1] : '') + ')'], ['Best season, runs', _pf2Fmt(bR.s.runs) + ' in ' + bR.y], bW.s.wk ? ['Best season, wickets', bW.s.wk + ' in ' + bW.y] : null, bT.r ? ['Best season, rating', bT.r.toFixed(1) + ' in ' + bT.y] : null, ['XIs played for', Array.from(new Set(keys.map(function(k) { return k.split('|')[1]; }))).sort(function(a, b) { return XI_ORDER.indexOf(a) - XI_ORDER.indexOf(b); }).join(', ')]].filter(Boolean);
  var tbl = '<div class="table-wrap"><table class="pf2-tbl m-cards"><thead><tr><th>Season</th><th class="num">Games</th><th class="num">Runs</th><th class="num">Avg</th><th>Best innings</th><th class="num">Wkts</th><th class="num">Avg</th><th>Best bowling</th><th>Awards</th><th class="num">Rating</th></tr></thead><tbody>' +
    seasons.slice().reverse().map(function(x) { var s = x.s, aw = (x.pm.length ? 'Player of the Month: ' + x.pm.join(', ') : '') + (x.ps.length ? (x.pm.length ? ' · ' : '') + 'Player of the Season' : '');
      return '<tr><td><b>' + x.y + '</b></td><td class="num">' + s.games + '</td><td class="num">' + _pf2Fmt(s.runs) + '</td><td class="num">' + (s.avg != null ? s.avg.toFixed(1) : '–') + '</td><td>' + (x.bi ? x.bi.Runs + (/not out/i.test(x.bi.Dismissal || '') ? '*' : '') + ' v ' + _esc(x.bi.Opponent) : '–') + '</td><td class="num">' + s.wk + '</td><td class="num">' + (s.bavg != null ? s.bavg.toFixed(1) : '–') + '</td><td>' + (s.bestW > 0 ? s.bestW + '-' + s.bestR : '–') + '</td><td class="pf2-aw">' + aw + '</td><td class="num">' + _pf2Pill(x.r) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  return _pf2Card('Milestones', tl) + '<div class="pf2-cols pf2-cols-w"><div class="pf2-col">' + _pf2Card('Average rating by season', chart || '<p class="pf2-note">Not enough rated seasons yet.</p>') + '</div><div class="pf2-col">' + _pf2Card('Career at a glance', glance.map(function(g2) { return '<div class="pf2-kv"><span>' + g2[0] + '</span><b>' + _esc(g2[1]) + '</b></div>'; }).join('')) + _pf2MatesCard(p) + '</div></div>' + _pf2Card('Season by season', tbl);
}

// ── Together: how two players do when they play together, and their partnerships
// Games respect the Years and Team filters at the top of the site. Their stands come from games with full scorecards,
// so they wait for data-detail.json.
function pf2Together(p, q) {
  var C = _pf2Cache(), ok = function(k) { return yearInFilter(k.slice(0, 4)) && teamInFilter(k.split('|')[1]); };
  var P = Array.from(C.games[p] || []).filter(ok), Q = Array.from(C.games[q] || []).filter(ok), Ps = new Set(P), Qs = new Set(Q);
  var both = P.filter(function(k) { return Qs.has(k); }), pOnly = P.filter(function(k) { return !Qs.has(k); }), qOnly = Q.filter(function(k) { return !Ps.has(k); });
  var wl = function(keys) { var o = { games: keys.length, w: 0, l: 0 }; keys.forEach(function(k) { var m = _pf2MatchOf(k); if (m && m.Result === 'W') o.w++; else if (m && m.Result === 'L') o.l++; }); return o; };
  var B = new Set(both);
  var T = { both: wl(both), pOnly: wl(pOnly), qOnly: wl(qOnly),
    pWith: _pf2Agg(p, B, C.games[p]), pWithout: _pf2Agg(p, new Set(pOnly), C.games[p]), qWith: _pf2Agg(q, B, C.games[q]), qWithout: _pf2Agg(q, new Set(qOnly), C.games[q]), stands: null };
  if (DETAIL_READY && typeof sqPartnershipRows === 'function') {
    var pair = [p, q].sort().join(' & '), rows = getFiltered(sqPartnershipRows()).filter(function(r) { return r.Pair === pair; });
    var runs = rows.reduce(function(s2, r) { return s2 + (r.Runs || 0); }, 0), done = rows.filter(function(r) { return !r.Unbroken; }).length;
    var top = rows.slice().sort(function(a, b) { return (b.Runs || 0) - (a.Runs || 0) || (b.Unbroken ? 1 : 0) - (a.Unbroken ? 1 : 0) || (a.Date < b.Date ? 1 : -1); }).slice(0, 5);
    T.stands = { n: rows.length, runs: runs, completed: done, avg: done ? runs / done : null, best: top.length ? (top[0].Runs || 0) : null, bestUnbroken: !!(top[0] && top[0].Unbroken), top: top };
  }
  return T;
}
function _pf2Ord(n) { n = +n; return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'); }
function _pf2TogetherHtml(p, q) {
  var T = pf2Together(p, q), MIN = 5, small = false;
  var pct = function(o) { var d = o.w + o.l; return d ? Math.round(100 * o.w / d) + '%' : '–'; };
  var tile = function(label, o) { return '<div class="pf2-tg-tile"><small>' + _esc(label) + '</small><b>' + pct(o) + '</b><span>' + o.w + '–' + o.l + ' in ' + o.games + ' game' + (o.games === 1 ? '' : 's') + '</span></div>'; };
  var win = '<div class="pf2-tg-tiles">' + tile('Both play', T.both) + tile(p + ' without ' + q, T.pOnly) + tile(q + ' without ' + p, T.qOnly) + '</div>' +
    '<p class="pf2-note">Win % counts games with a result.</p>';
  var cell = function(a, key) { if (a.games < MIN) { small = true; return '–'; } return a[key] == null ? '–' : a[key].toFixed(1); };
  var row = function(label, w, wo, key) { return '<tr><th scope="row">' + _esc(label) + '</th><td>' + cell(w, key) + '</td><td>' + cell(wo, key) + '</td></tr>'; };
  var ww = '<table class="pf2-tg-ww"><thead><tr><th></th><th scope="col">Together</th><th scope="col">Apart</th></tr></thead><tbody>' +
    row(p + ' batting avg', T.pWith, T.pWithout, 'avg') + row(q + ' batting avg', T.qWith, T.qWithout, 'avg') +
    row(p + ' bowling avg', T.pWith, T.pWithout, 'bavg') + row(q + ' bowling avg', T.qWith, T.qWithout, 'bavg') + '</tbody></table>' +
    (small ? '<p class="pf2-note">Needs 5+ games each way.</p>' : '');
  var S = T.stands, ps;
  if (!S) { if (typeof _loadDetailData === 'function') _loadDetailData(); ps = '<p class="pf2-note">Loading scorecards\u2026</p>'; }
  else if (!S.n) ps = '<p class="pf2-note">Never batted together in a game with a full scorecard.</p>';
  else {
    var stat = function(l, v) { return '<div><b>' + v + '</b><small>' + l + '</small></div>'; };
    ps = '<div class="pf2-tg-stats">' + stat('stands', S.n) + stat('runs together', _pf2Fmt(S.runs)) + stat('average stand', S.avg == null ? '–' : S.avg.toFixed(1)) + stat('best stand', S.best + (S.bestUnbroken ? '*' : '')) + '</div>' +
      '<div class="pf2-tg-list">' + S.top.map(function(r) {
        return '<button type="button" class="pf2-stand" data-stand="' + _esc(r.Date + '|' + r.Team + '|' + r.Opponent) + '"><span>' + _shortDate(r.Date) + ' · ' + _esc(r.Team) + ' XI</span><span>v ' + _esc(String(r.Opponent).replace(/ CC$/, '')) + '</span><span>' + _pf2Ord(r.Wicket) + ' wkt</span><b>' + (r.Runs || 0) + (r.Unbroken ? '*' : '') + '</b></button>';
      }).join('') + '</div>';
  }
  ps += '<p class="pf2-note">From games with full scorecards (mostly 2017 onwards).</p>';
  return '<div class="pf2-together">' + _pf2Card('Win % together and apart', win) + '<div class="pf2-cols pf2-cols-even"><div class="pf2-col">' + _pf2Card('With and without each other', ww) + '</div><div class="pf2-col">' + _pf2Card('Their partnerships', ps) + '</div></div></div>';
}

// ── Partners: who a player bats best with (from full scorecards) and who the club wins most with alongside him.
// partners is null until the scorecards have loaded.
function pf2Partners(p) {
  var C = _pf2Cache(), ok = function(k) { return yearInFilter(k.slice(0, 4)) && teamInFilter(k.split('|')[1]); };
  var mine = new Set(Array.from(C.games[p] || []).filter(ok)), res = {};
  mine.forEach(function(k) { var m = _pf2MatchOf(k); res[k] = m ? m.Result : ''; });
  var bestWith = [];
  Object.keys(C.games).forEach(function(o) {
    if (o === p || NOT_PLAYERS.has(o)) return;
    var g = 0, w = 0, l = 0; C.games[o].forEach(function(k) { if (!mine.has(k)) return; g++; if (res[k] === 'W') w++; else if (res[k] === 'L') l++; });
    if (g >= 10 && w + l) bestWith.push({ n: o, games: g, w: w, l: l, pct: w / (w + l) });
  });
  bestWith.sort(function(a, b) { return b.pct - a.pct || b.games - a.games; });
  var partners = null;
  if (DETAIL_READY && typeof sqPartnershipRows === 'function') {
    var t = {};
    getFiltered(sqPartnershipRows()).forEach(function(r) {
      if (r.Batter1 !== p && r.Batter2 !== p) return;
      var o = r.Batter1 === p ? r.Batter2 : r.Batter1, a = t[o] = t[o] || { n: o, stands: 0, runs: 0, done: 0 };
      a.stands++; a.runs += r.Runs || 0; if (!r.Unbroken) a.done++;
    });
    partners = Object.keys(t).map(function(o) { var a = t[o]; return { n: o, stands: a.stands, runs: a.runs, avg: a.done ? a.runs / a.done : null }; })
      .filter(function(a) { return a.stands >= 3; }).sort(function(a, b) { return b.runs - a.runs || b.stands - a.stands; }).slice(0, 5);
  }
  return { partners: partners, bestWith: bestWith.slice(0, 5) };
}
function _pf2PartnersHtml(p) {
  var P = pf2Partners(p), loading = P.partners === null;
  if (loading && typeof _loadDetailData === 'function') _loadDetailData();
  if (!loading && !P.partners.length && !P.bestWith.length) return '';
  var who = function(n) { return '<button type="button" class="pf2-pt-n" data-cmp="' + _esc(n) + '">' + (typeof _hbFace === 'function' ? _hbFace(n) : '') + '<span>' + _esc(n) + '</span></button>'; };
  var a = '<h4>Best partners</h4>' + (loading ? '<p class="pf2-note">Loading scorecards\u2026</p>' : P.partners.length ? P.partners.map(function(x) {
      return '<div class="pf2-pt">' + who(x.n) + '<b>' + _pf2Fmt(x.runs) + '</b><small>' + x.stands + ' stands · avg ' + (x.avg == null ? '–' : x.avg.toFixed(1)) + '</small></div>'; }).join('')
    : '<p class="pf2-note">No one with 3+ stands yet.</p>') + '<p class="pf2-note">From games with full scorecards (mostly 2017 onwards).</p>';
  var b = '<h4>Best with</h4>' + (P.bestWith.length ? P.bestWith.map(function(x) {
      return '<div class="pf2-pt">' + who(x.n) + '<b>' + Math.round(100 * x.pct) + '%</b><small>' + x.w + '–' + x.l + ' in ' + x.games + ' games</small></div>'; }).join('')
    : '<p class="pf2-note">No one with 10+ games together yet.</p>') + '<p class="pf2-note">Club win % when both play, 10+ games together.</p>';
  return '<div class="pf2-partners">' + _pf2Card('Partners', '<div class="pf2-cols pf2-cols-even"><div class="pf2-col">' + a + '</div><div class="pf2-col">' + b + '</div></div>') + '</div>';
}

// ── Compare tab
function _pf2Compare(p) {
  var C = _pf2Cache(), mine = C.games[p];
  var mates = Object.keys(C.all).filter(function(n) { return n !== p && C.all[n].games >= 10; }).map(function(n) { var t = 0; C.games[n].forEach(function(k) { if (mine.has(k)) t++; }); return { n: n, t: t }; });
  if (!PF2.cmp || !C.all[PF2.cmp] || PF2.cmp === p) PF2.cmp = (mates.slice().sort(function(a, b) { return b.t - a.t; })[0] || {}).n;
  var q = PF2.cmp; if (!q) return '<p class="pf2-note">No one to compare with yet.</p>';
  var A = C.all[p], B = C.all[q], tog = Array.from(mine).filter(function(k) { return C.games[q].has(k); }), tw = 0, tl = 0, td = 0;
  tog.forEach(function(k) { var m = _pf2MatchOf(k); if (!m) return; if (m.Result === 'W') tw++; else if (m.Result === 'L') tl++; else td++; });
  var face = function(n, col) { var ph = photoFor(n); return '<span class="pf2-face" style="border-color:' + col + '">' + (ph ? '<img src="' + ph + '" alt="">' : '<b>' + _esc(n.split(/\s+/).map(function(w) { return w[0]; }).join('').slice(0, 2)) + '</b>') + '</span>'; };
  var pick = '<select data-pf2="cmp" aria-label="Compare with">' + mates.sort(function(a, b) { return a.n.localeCompare(b.n); }).map(function(m) { return '<option value="' + _esc(m.n) + '"' + (m.n === q ? ' selected' : '') + '>' + _esc(m.n) + '</option>'; }).join('') + '</select>';
  var head = '<section class="pf2-card pf2-cmp-head"><div class="pf2-cmp-p">' + face(p, '#e5484d') + '<div><b>' + _esc(p) + '</b><small>' + _pf2Role(A) + ' · ' + A.games + ' games</small></div></div>' +
    '<div class="pf2-cmp-mid"><small>played together</small><b>' + tog.length + '</b><small>' + tw + ' won · ' + tl + ' lost' + (td ? ' · ' + drawnText(tog.map(_pf2MatchOf).filter(Boolean)) : '') + '</small></div>' +
    '<div class="pf2-cmp-p pf2-cmp-r">' + face(q, '#5b93e8') + '<div><b>' + _esc(q) + '</b><small>' + _pf2Role(B) + ' · ' + B.games + ' games</small>' + pick + '</div></div></section>';
  var f1 = function(v) { return v == null ? '–' : v.toFixed(1); };
  var line = function(l, x, y, xs, ys, low) {
    var good = x == null || y == null || x === y ? 0 : ((low ? x < y : x > y) ? 1 : 2), m = Math.max(Math.abs(x || 0), Math.abs(y || 0)) || 1;
    var wa = low ? (x && y ? Math.round(100 * Math.min(x, y) / x) : 0) : Math.round(100 * (x || 0) / m), wb = low ? (x && y ? Math.round(100 * Math.min(x, y) / y) : 0) : Math.round(100 * (y || 0) / m);
    return '<div class="pf2-cmp-row"><div><b class="' + (good === 1 ? 'win' : '') + '">' + xs + '</b><small>' + l + '</small><b class="' + (good === 2 ? 'win' : '') + '">' + ys + '</b></div><div class="pf2-cmp-bars"><i><u style="width:' + wa + '%"></u></i><i><u style="width:' + wb + '%"></u></i></div></div>'; };
  var hs = function(a) { return a.inn ? a.hs + (a.hsNo ? '*' : '') : '–'; };
  var bat = line('Games', A.games, B.games, A.games, B.games) + line('Runs', A.runs, B.runs, _pf2Fmt(A.runs), _pf2Fmt(B.runs)) + line('Average', A.avg, B.avg, f1(A.avg), f1(B.avg)) + line('Highest', A.hs, B.hs, hs(A), hs(B)) + line('Hundreds', A.h100, B.h100, A.h100, B.h100) + line('Fifties', A.h50, B.h50, A.h50, B.h50) + line('Sixes', A.s6, B.s6, A.s6, B.s6);
  var bowl = line('Wickets', A.wk, B.wk, A.wk, B.wk) + line('Average', A.bavg, B.bavg, f1(A.bavg), f1(B.bavg), true) + line('Economy', A.econ, B.econ, A.econ != null ? A.econ.toFixed(2) : '–', B.econ != null ? B.econ.toFixed(2) : '–', true) + line('Five-fors', A.w5, B.w5, A.w5, B.w5);
  var fld = line('Catches', A.ct, B.ct, A.ct, B.ct) + line('Man of the Match', A.motm, B.motm, A.motm, B.motm) + line('Avg rating', A.rating, B.rating, f1(A.rating), f1(B.rating));
  var radar = _pf2Radar([{ v: _pf2Traits(q), col: '#5b93e8', fill: 'rgba(91,147,232,0.25)' }, { v: _pf2Traits(p), col: '#e5484d', fill: 'rgba(229,72,77,0.25)' }]) +
    '<div class="pf2-leg"><span><i style="background:#e5484d"></i>' + _esc(p) + '</span><span><i style="background:#5b93e8"></i>' + _esc(q) + '</span></div><p class="pf2-note">Percentile against club players with 20+ games (' + _esc(p.split(' ')[0]) + ' first)</p>';
  return head + _pf2TogetherHtml(p, q) + '<div class="pf2-cols pf2-cols-even"><div class="pf2-col">' + _pf2Card('Batting', bat) + _pf2Card('Bowling', bowl) + _pf2Card('Fielding &amp; impact', fld) + '</div><div class="pf2-col">' + _pf2Card('Traits', radar) + '</div></div>';
}

// the new profile replaces the old one (and the add-ons that used to hang off it)
renderProfile = pf2Render;


