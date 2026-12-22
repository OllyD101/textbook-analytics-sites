// ════ Fingerprints, Weather and the Club Network ════
// Everything here is drawn from CRICKET_DATA (and docs/weather.json for the weather page).

// ── shared: who played in which game (batting card incl. DNB, bowling, fielding, keeping)
var _FX = { games: null };
function fxGames() {
  if (_FX.games) return _FX.games;
  var g = {};
  function add(r, name) {
    if (!name || NOT_PLAYERS.has(name) || !r.Date || !r.Team) return;
    var k = r.Date + '|' + r.Team;
    (g[k] = g[k] || { date: r.Date, team: r.Team, players: new Set() }).players.add(name);
  }
  (CRICKET_DATA.batting || []).forEach(function(r) { add(r, r.Batter); });
  (CRICKET_DATA.bowling || []).forEach(function(r) { add(r, r.Bowler); });
  (CRICKET_DATA.fielding || []).forEach(function(r) { add(r, r.Fielder); });
  (CRICKET_DATA.keeping || []).forEach(function(r) { add(r, r.Keeper); });
  // old team sheets with no scores, and abandoned games: an appearance, with no figures
  (CRICKET_DATA.appearances || []).forEach(function(r) { add(r, r.Player); });
  _FX.games = g;
  return g;
}
function _fxNum(v) { return typeof v === 'number' && !isNaN(v); }
function _fxNotOut(r) { return /not out/i.test(r.Dismissal || ''); }
function _fxXIs() { var s = new Set(); (CRICKET_DATA.matches || []).forEach(function(m) { if (m.Team) s.add(m.Team); }); return XI_ORDER.filter(function(x) { return s.has(x); }).concat(Array.from(s).filter(function(x) { return XI_ORDER.indexOf(x) < 0; })); }
function _fxSeasons() { var s = new Set(); (CRICKET_DATA.matches || []).forEach(function(m) { if (m.Date) s.add(m.Date.slice(0, 4)); }); return Array.from(s).sort().reverse(); }
function _fxOpts(list, sel, all) { return (all ? '<option value="all">' + all + '</option>' : '') + list.map(function(v) { var x = typeof v === 'object' ? v : { v: v, l: v }; return '<option value="' + _esc(x.v) + '"' + (String(x.v) === String(sel) ? ' selected' : '') + '>' + _esc(x.l) + '</option>'; }).join(''); }
var _FX_XI_COL = { '1st': 'var(--club-blue)', '2nd': 'var(--club-red)', '3rd': 'var(--club-green)' };

// ═══════════════ 1. PLAYER FINGERPRINTS ═══════════════
// Each ring is a season (first season innermost). Around the ring runs the season, April at the top, clockwise to September.
// Ridges push out where the player scored runs that day and pull in where he took wickets.
// every player's rows, gathered in one pass over the data (it used to be one pass per player)
var _FP_IDX = null;
function _fpIndex() {
  var d = CRICKET_DATA, key = d && [d.batting.length, d.bowling.length, (d.fielding || []).length, (d.keeping || []).length].join('|');
  if (_FP_IDX && _FP_IDX.d === d && _FP_IDX.key === key) return _FP_IDX.by;
  var by = {}, get = function(p) { return by[p] = by[p] || { bat: [], bowl: [], fld: [] }; };
  (d.batting || []).forEach(function(r) { if (r.Batter && r.Date) get(r.Batter).bat.push(r); });
  (d.bowling || []).forEach(function(r) { if (r.Bowler && r.Date) get(r.Bowler).bowl.push(r); });
  (d.fielding || []).forEach(function(r) { if (r.Fielder && r.Date) get(r.Fielder).fld.push(r); });
  (d.keeping || []).forEach(function(r) { if (r.Keeper && r.Date) get(r.Keeper).fld.push(r); });
  _FP_IDX = { d: d, key: key, by: by };
  return by;
}
function fpData(player) {
  var bySeason = {}, mine = _fpIndex()[player] || { bat: [], bowl: [], fld: [] };
  function s(d) { var y = d.slice(0, 4); return bySeason[y] = bySeason[y] || { year: y, events: [], games: new Set(), runs: 0, wkts: 0 }; }
  mine.bat.forEach(function(r) { var o = s(r.Date); o.games.add(r.Date + r.Team); if (_fxNum(r.Runs)) { o.runs += r.Runs; if (r.Runs > 0) o.events.push({ d: r.Date, run: r.Runs }); } });
  mine.bowl.forEach(function(r) { var o = s(r.Date); o.games.add(r.Date + r.Team); if (_fxNum(r.Wickets) && r.Wickets > 0) { o.wkts += r.Wickets; o.events.push({ d: r.Date, wk: r.Wickets }); } });
  mine.fld.forEach(function(r) { s(r.Date).games.add(r.Date + r.Team); });
  return Object.keys(bySeason).sort().map(function(y) { return bySeason[y]; });
}
function _fpAngle(iso) {   // 1 April at the top, 30 September back round
  var y = +iso.slice(0, 4), t = Date.UTC(y, +iso.slice(5, 7) - 1, +iso.slice(8, 10)), a = Date.UTC(y, 3, 1), b = Date.UTC(y, 8, 30);
  var f = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return -Math.PI / 2 + f * Math.PI * 2 * 0.94;   // leave a small gap at the top, between seasons
}
function fpSVG(player, size, opts) {
  opts = opts || {};
  var seasons = fpData(player); if (!seasons.length) return '';
  var C = 100, inner = 14, outer = 88, n = seasons.length, step = Math.min(n < 4 ? 22 : 11, (outer - inner) / Math.max(1, n));
  var N = 220, paths = '';
  seasons.forEach(function(se, i) {
    var r0 = inner + step * (i + 0.5), amp = step * 1.25, pts = [];
    var total = se.runs + se.wkts * 20, bat = total ? se.runs / total : 0.5;
    // each game's angle and bump worked out once, not again for each of the 221 points round the ring
    var ev = se.events.map(function(e) { return { a: _fpAngle(e.d), h: e.run ? amp * Math.min(1, e.run / 80) : -amp * 0.75 * Math.min(1, e.wk / 5) }; });
    for (var k = 0; k <= N; k++) {
      var th = -Math.PI / 2 + (k / N) * Math.PI * 2, r = r0;
      for (var j = 0; j < ev.length; j++) {
        var d = th - ev[j].a; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;   // the same as atan2(sin, cos): wrapped to -pi..pi
        if (d > 0.3 || d < -0.3) continue;   // past 6.6 widths the bump is under a millionth: skip it
        r += ev[j].h * Math.exp(-(d * d) / (2 * 0.045 * 0.045));
      }
      pts.push((C + r * Math.cos(th)).toFixed(1) + ' ' + (C + r * Math.sin(th)).toFixed(1));
    }
    // colour runs from bowling red to batting blue through purple
    var col = 'hsl(' + Math.round(355 - bat * 140) + ',' + (opts.mono ? 0 : 68) + '%,' + (opts.mono ? 70 : 60) + '%)';
    var sw = Math.max(0.8, Math.min(2.6, 0.6 + se.games.size / 8));
    paths += '<path d="M' + pts.join('L') + 'Z" fill="none" stroke="' + col + '" stroke-width="' + sw.toFixed(2) + '" stroke-linejoin="round"><title>' + se.year + ': ' + se.games.size + ' games, ' + se.runs + ' runs, ' + se.wkts + ' wickets</title></path>';
  });
  return '<svg class="fp-svg" viewBox="0 0 200 200" width="' + size + '" height="' + size + '" role="img" aria-label="' + _esc(player) + ' fingerprint">' + paths + '</svg>';
}

var FP = { min: 30, sort: 'games', q: '' };
function renderFingerprints() {
  var el = document.getElementById('fp-grid'); if (!el) return;
  var games = fxGames(), count = {};
  Object.keys(games).forEach(function(k) { games[k].players.forEach(function(p) { count[p] = (count[p] || 0) + 1; }); });
  var list = Object.keys(count).filter(function(p) { return count[p] >= FP.min && (!FP.q || p.toLowerCase().indexOf(FP.q) >= 0); });
  var runs = {}, wk = {};
  (CRICKET_DATA.batting || []).forEach(function(r) { if (_fxNum(r.Runs)) runs[r.Batter] = (runs[r.Batter] || 0) + r.Runs; });
  (CRICKET_DATA.bowling || []).forEach(function(r) { if (_fxNum(r.Wickets)) wk[r.Bowler] = (wk[r.Bowler] || 0) + r.Wickets; });
  var by = { games: count, runs: runs, wickets: wk };
  list.sort(function(a, b) { return FP.sort === 'name' ? a.localeCompare(b) : ((by[FP.sort][b] || 0) - (by[FP.sort][a] || 0)) || a.localeCompare(b); });
  document.getElementById('fp-count').textContent = list.length + ' players';
  el.innerHTML = list.length ? list.map(function(p) {
    return '<button class="fp-tile" onclick="sdOpenProfile(' + _esc(JSON.stringify(p)) + ')">' + fpSVG(p, 150) + '<span class="fp-name">' + _esc(p) + '</span><span class="fp-meta">' + count[p] + ' games · ' + (runs[p] || 0) + ' runs · ' + (wk[p] || 0) + ' wkts</span></button>';
  }).join('') : '<p class="fx-empty">No players match.</p>';
}

// ═══════════════ 2. WEATHER ═══════════════
var WX = { data: null, loading: false, venue: 'all', xi: 'all', from: 'all', err: '' };
var WX_HOME = [53.718, -0.438];
var WX_GROUNDS = {"NCCE": [53.775, -0.36], "Cottingham CC": [53.781, -0.414], "Sutton": [53.783, -0.3], "Beverley Town": [53.842, -0.43], "Welton CC": [53.733, -0.553], "Driffield Town": [54.006, -0.443], "Hull Zingari": [53.765, -0.375], "Patrington CC": [53.684, -0.012], "South Holderness": [53.745, -0.215], "Kirkella CC": [53.753, -0.468], "North Ferriby": [53.721, -0.507], "Brandesburton CC": [53.912, -0.3], "Gilberdyke": [53.749, -0.735], "Middleton & ND": [53.928, -0.567], "Humbleton": [53.789, -0.145], "Hornsea CC": [53.911, -0.168], "Walkington": [53.817, -0.497], "Newport CC": [53.76, -0.7], "Skirlaugh": [53.84, -0.27], "Pelican CC": [53.75, -0.33], "Drax CC": [53.733, -0.988], "Hutton Cranswick": [53.956, -0.437], "Eastrington CC": [53.774, -0.787], "Carlton Towers CC": [53.708, -1.032], "Cherry Burton CC": [53.861, -0.502], "Dalton Holme": [53.893, -0.537], "Swanland": [53.741, -0.494], "Hull Strikers CC": [53.76, -0.35], "Goole Town CC": [53.703, -0.877], "North Dalton CC": [53.957, -0.583], "Old Hymerians CC": [53.766, -0.38], "Airmyn CC": [53.722, -0.9], "South Cave & Brantingham CC": [53.77, -0.598], "Hull CC": [53.77, -0.38], "Hill Top CC": [53.75, -0.4], "Roos CC": [53.751, -0.04], "Bransholme": [53.795, -0.325], "Londesborough Park CC": [53.89, -0.68], "East Halton CC": [53.66, -0.3], "Hensall CC": [53.7, -1.11], "Middleton on the Wolds CC": [53.931, -0.564], "Newland CC, Yorks": [53.775, -0.365], "Skidby CC": [53.79, -0.465], "Pocklington CC": [53.93, -0.778], "Filey CC": [54.21, -0.289], "Nafferton CC": [54.017, -0.388], "Fenner CC": [53.745, -0.27], "Leven CC": [53.89, -0.312], "North Cave CC": [53.784, -0.647]};
var WX_FALLBACK = [53.76, -0.36];
function wxLoad() {
  if (WX.data || WX.loading) return;
  WX.loading = true;
  fetch('weather.json', { cache: 'no-cache' }).then(function(r) { if (!r.ok) throw 0; return r.json(); })
    .then(function(j) { WX.data = j.games || {}; return wxTopUp(); })
    .catch(function() { WX.data = WX.data || {}; return wxTopUp(); })
    .then(function() { WX.loading = false; renderWeather(); });
}
// Anything missing from weather.json (or all of it, before the first nightly run) is looked up in the browser and kept for next time.
function wxTopUp() {
  var cache = {}; try { cache = JSON.parse(localStorage.getItem('hessle-wx') || '{}'); } catch (e) {}
  Object.keys(cache).forEach(function(k) { if (!WX.data[k]) WX.data[k] = cache[k]; });
  var cutoff = new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10), need = {};
  (CRICKET_DATA.matches || []).forEach(function(m) {
    var k = m.Date + '|' + m.Team; if (!m.Date || WX.data[k] || m.Date > cutoff || m.Date < '2011') return;
    var home = m['Home/Away'] === 'Home', at = home ? 'Hessle' : m.Opponent, ll = home ? WX_HOME : (WX_GROUNDS[m.Opponent] || WX_FALLBACK);
    var gk = ll.join(',') + '|' + m.Date.slice(0, 4);
    (need[gk] = need[gk] || { ll: ll, y: m.Date.slice(0, 4), at: at, games: [] }).games.push({ k: k, d: m.Date });
  });
  var jobs = Object.keys(need); if (!jobs.length) return Promise.resolve();
  WX.err = 'Looking up ' + jobs.length + ' ground-seasons from Open-Meteo…'; renderWeather();
  var i = 0, done = 0, failed = 0;
  function one(j) {
    var ds = j.games.map(function(g) { return g.d; }).sort(), ctl = window.AbortController ? new AbortController() : null, tm = ctl && setTimeout(function() { ctl.abort(); }, 20000);
    var u = 'https://archive-api.open-meteo.com/v1/archive?latitude=' + j.ll[0] + '&longitude=' + j.ll[1] + '&start_date=' + ds[0] + '&end_date=' + ds[ds.length - 1] +
      '&daily=temperature_2m_max,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max&timezone=Europe%2FLondon';
    return fetch(u, ctl ? { signal: ctl.signal } : {}).then(function(r) { return r.json(); }).then(function(x) {
      var D = x.daily || {}, idx = {}; (D.time || []).forEach(function(t, n) { idx[t] = n; });
      j.games.forEach(function(g) { var n = idx[g.d]; if (n == null || D.temperature_2m_max[n] == null) return; WX.data[g.k] = cache[g.k] = { t: D.temperature_2m_max[n], r: D.precipitation_sum[n], w: D.wind_speed_10m_max[n], g: D.wind_gusts_10m_max[n], at: j.at }; });
    }).catch(function() { failed++; }).then(function() {
      clearTimeout(tm); done++;
      var b = document.getElementById('wx-body'); if (b && !b.querySelector('.wx-tiles')) b.innerHTML = '<p class="fx-empty">Fetching the weather for every game: ' + done + ' of ' + jobs.length + ' grounds and seasons…</p>';
    });
  }
  function lane() { if (i >= jobs.length) return Promise.resolve(); return one(need[jobs[i++]]).then(lane); }
  return Promise.all([lane(), lane(), lane(), lane(), lane(), lane()]).then(function() {
    try { localStorage.setItem('hessle-wx', JSON.stringify(cache)); } catch (e) {}
    WX.err = failed ? 'The weather for some games could not be fetched just now.' : '';
  });
}
var WX_BUCKETS = {
  t: { label: 'Temperature', unit: '°C (day’s high)', cuts: [[-99, 12, 'Under 12°'], [12, 16, '12–15°'], [16, 20, '16–19°'], [20, 24, '20–23°'], [24, 99, '24° and up']] },
  r: { label: 'Rain', unit: 'mm that day', cuts: [[-1, 0.1, 'Dry'], [0.1, 2, 'Showers (under 2mm)'], [2, 999, 'Wet (2mm+)']] },
  w: { label: 'Wind', unit: 'km/h (strongest of the day)', cuts: [[0, 15, 'Calm (under 15)'], [15, 25, 'Breezy (15–24)'], [25, 35, 'Windy (25–34)'], [35, 999, 'Blowing a gale (35+)']] }
};
function _wxBucket(f, v) { var c = WX_BUCKETS[f].cuts; for (var i = 0; i < c.length; i++) if (v >= c[i][0] && v < c[i][1]) return i; return -1; }
function _wxGames() {
  return (CRICKET_DATA.matches || []).filter(function(m) {
    return /^[WLDT]$/.test(m.Result || '') && WX.data[m.Date + '|' + m.Team] && (WX.venue === 'all' || m['Home/Away'] === WX.venue) && (WX.xi === 'all' || m.Team === WX.xi) && (WX.from === 'all' || m.Date.slice(0, 4) >= WX.from);
  }).map(function(m) { return { m: m, w: WX.data[m.Date + '|' + m.Team] }; });
}
var WX_TABS = [['overview', 'Overview'], ['toss', 'Toss'], ['games', 'Every game'], ['build', 'Build conditions'], ['player', 'Player'], ['table', 'All games']];
WX.tab = 'overview'; WX.metric = 'win'; WX.sx = 't'; WX.sy = 'for';
WX.cond = { t: [null, 14], r: [null, null], w: [null, null] }; WX.minInn = 5; WX.minWk = 5;
WX.bs = { k: 'diff', d: -1 }; WX.ws = { k: 'diff', d: -1 }; WX.gs = { k: 'date', d: -1 }; WX.player = '';
var WX_VARS = { t: { l: 'Temperature', u: '°C', f: function(v) { return Math.round(v) + '°'; } }, r: { l: 'Rain', u: 'mm', f: function(v) { return v.toFixed(1) + 'mm'; } }, w: { l: 'Wind', u: 'km/h', f: function(v) { return Math.round(v) + ' km/h'; } }, g: { l: 'Gusts', u: 'km/h', f: function(v) { return Math.round(v) + ' km/h'; } } };
var WX_PRESETS = [['Cold', { t: [null, 14], r: [null, null], w: [null, null] }], ['Heat', { t: [22, null], r: [null, null], w: [null, null] }], ['Windy', { t: [null, null], r: [null, null], w: [30, null] }],
  ['After rain', { t: [null, null], r: [1, null], w: [null, null] }], ['Perfect day', { t: [18, null], r: [null, 0.1], w: [null, 20] }]];
function _wxIn(w, c) { return ['t', 'r', 'w'].every(function(k) { var v = w[k], lo = c[k][0], hi = c[k][1]; return (lo == null || v >= lo) && (hi == null || v < hi); }); }
function _wxSort(arr, s, val) { return arr.sort(function(a, b) { var x = val(a, s.k), y = val(b, s.k); if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * s.d; }); }
function _wxTh(id, cols, s) { return '<tr>' + cols.map(function(c) { return '<th class="wx-th' + (c[2] ? ' num' : '') + '" data-t="' + id + '" data-k="' + c[0] + '">' + c[1] + (s.k === c[0] ? (s.d < 0 ? ' ▾' : ' ▴') : '') + '</th>'; }).join('') + '</tr>'; }
function _wxOvers(o) { var n = Math.floor(o), b = Math.round((o - n) * 10); return n * 6 + b; }

// batting and bowling records for one player list over a set of games ({ key: weather })
function _wxRecords(keys) {
  var bat = {}, bowl = {};
  (CRICKET_DATA.batting || []).forEach(function(r) {
    if (!keys[r.Date + '|' + r.Team] || !_fxNum(r.Runs) || r.Dismissal === 'DNB' || NOT_PLAYERS.has(r.Batter)) return;
    var o = bat[r.Batter] = bat[r.Batter] || { runs: 0, inn: 0, out: 0, balls: 0, bf: 0, hs: 0 };
    o.runs += r.Runs; o.inn++; if (!_fxNotOut(r)) o.out++; if (realBalls(r)) { o.balls += r.Balls; o.bf += r.Runs; } o.hs = Math.max(o.hs, r.Runs);
  });
  (CRICKET_DATA.bowling || []).forEach(function(r) {
    if (!keys[r.Date + '|' + r.Team] || !_fxNum(r.Wickets) || NOT_PLAYERS.has(r.Bowler)) return;
    var o = bowl[r.Bowler] = bowl[r.Bowler] || { runs: 0, wk: 0, g: 0, balls: 0 };
    o.runs += _fxNum(r.Runs) ? r.Runs : 0; o.wk += r.Wickets; o.g++; o.balls += _fxNum(r.Overs) ? _wxOvers(r.Overs) : 0;
  });
  return { bat: bat, bowl: bowl };
}

function renderWeather() {
  var el = document.getElementById('wx-body'); if (!el) return;
  var f = document.getElementById('wx-filters');
  if (f && !f.dataset.built) {
    f.dataset.built = 1;
    f.innerHTML = '<div class="fx-seg" id="wx-venue">' + [['all', 'Home & away'], ['Home', 'Home'], ['Away', 'Away']].map(function(v) { return '<button data-v="' + v[0] + '"' + (WX.venue === v[0] ? ' class="on"' : '') + '>' + v[1] + '</button>'; }).join('') + '</div>' +
      '<select id="wx-xi" aria-label="Team">' + _fxOpts(_fxXIs().map(function(x) { return { v: x, l: x + ' XI' }; }), WX.xi, 'All XIs') + '</select>' +
      '<select id="wx-from" aria-label="From season">' + _fxOpts(_fxSeasons().slice().reverse().map(function(y) { return { v: y, l: 'Since ' + y }; }), WX.from, 'All seasons') + '</select>';
    f.querySelectorAll('#wx-venue button').forEach(function(b) { b.onclick = function() { WX.venue = b.dataset.v; f.querySelectorAll('#wx-venue button').forEach(function(x) { x.classList.toggle('on', x === b); }); renderWeather(); }; });
    document.getElementById('wx-xi').onchange = function() { WX.xi = this.value; renderWeather(); };
    document.getElementById('wx-from').onchange = function() { WX.from = this.value; renderWeather(); };
  }
  if (!WX.data) { el.innerHTML = '<p class="fx-empty">Loading the weather…</p>'; wxLoad(); return; }
  var G = _wxGames();
  if (!G.length) { el.innerHTML = '<p class="fx-empty">' + (WX.err || 'No weather yet for these games. It fills in after the nightly update runs.') + '</p>'; return; }
  var tabs = '<div class="fx-seg wx-tabs">' + WX_TABS.map(function(t) { return '<button data-tab="' + t[0] + '"' + (WX.tab === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div>';
  var body = WX.tab === 'toss' ? wxToss(G) : WX.tab === 'games' ? wxScatter(G) : WX.tab === 'build' ? wxBuild(G) : WX.tab === 'player' ? wxPlayer(G) : WX.tab === 'table' ? wxTable(G) : wxOverview(G);
  el.innerHTML = (WX.err ? '<p class="fx-note">' + _esc(WX.err) + '</p>' : '') + tabs + body;
  document.querySelectorAll('#wx-venue button').forEach(function(b) { b.classList.toggle('on', b.dataset.v === WX.venue); });
  el.querySelectorAll('.wx-tabs button').forEach(function(b) { b.onclick = function() { WX.tab = b.dataset.tab; renderWeather(); }; });
  el.querySelectorAll('[data-wx]').forEach(function(c) {   // every control: data-wx="path" sets WX[path] and redraws
    var ev = c.tagName === 'BUTTON' ? 'onclick' : 'onchange';
    c[ev] = function() {
      var p = c.dataset.wx, v = c.tagName === 'BUTTON' ? c.dataset.v : c.value;
      if (p === 'preset') WX.cond = JSON.parse(JSON.stringify(WX_PRESETS[+v][1]));
      else if (p.indexOf('cond.') === 0) { var q = p.split('.'); WX.cond[q[1]][+q[2]] = v === '' ? null : +v; }
      else if (p.indexOf('fc.') === 0) { var k2 = p.slice(3); WX.fc[k2] = k2 === 'r' ? v : (v === '' ? 0 : +v); }
      else WX[p] = /^(minInn|minWk|gN)$/.test(p) ? +v : v;
      renderWeather();
    };
  });
  el.querySelectorAll('.wx-th').forEach(function(th) { th.onclick = function() { var s = WX[th.dataset.t]; if (s.k === th.dataset.k) s.d = -s.d; else { s.k = th.dataset.k; s.d = -1; } renderWeather(); }; });
  el.querySelectorAll('[data-mc]').forEach(function(r) { r.onclick = function(e) { if (e.target.closest('a')) return; var a = r.dataset.mc.split('|'); openMatchCentre(a[0], a[1], a[2]); }; });
  var dots = el.querySelector('.wx-sc svg');
  if (dots) dots.onclick = function(e) { var d = e.target.closest('[data-mc]'); if (d) { var a = d.dataset.mc.split('|'); openMatchCentre(a[0], a[1], a[2]); } };
}

function wxOverview(G) {
  var W = G.filter(function(x) { return x.m.Result === 'W'; }).length;
  var pick = function(fn) { return G.slice().sort(fn)[0]; };
  var cold = pick(function(a, b) { return a.w.t - b.w.t; }), hot = pick(function(a, b) { return b.w.t - a.w.t; }), wet = pick(function(a, b) { return b.w.r - a.w.r; }), gale = pick(function(a, b) { return b.w.w - a.w.w; });
  var gm = function(x) { return '<span class="wx-gm">' + _shortDate(x.m.Date) + ' · ' + _esc(x.m.Team) + ' XI ' + (x.m['Home/Away'] === 'Home' ? 'v ' : 'at ') + _esc(x.m.Opponent) + ' · <b class="r-' + x.m.Result + '">' + x.m.Result + '</b></span>'; };
  var tile = function(lbl, val, x) { return '<div class="wx-tile" data-mc="' + _esc(x.m.Date + '|' + x.m.Team + '|' + x.m.Opponent) + '"><div class="wx-tl">' + lbl + '</div><div class="wx-tv">' + val + '</div>' + gm(x) + '</div>'; };
  var html = '<div class="wx-tiles">' +
    '<div class="wx-tile wx-lead"><div class="wx-tl">Games with weather</div><div class="wx-tv">' + G.length + '</div><span class="wx-gm">Won ' + Math.round(100 * W / G.length) + '% overall</span></div>' +
    tile('Coldest', Math.round(cold.w.t) + '°', cold) + tile('Hottest', Math.round(hot.w.t) + '°', hot) + tile('Wettest', wet.w.r.toFixed(1) + 'mm', wet) + tile('Windiest', Math.round(gale.w.w) + ' km/h', gale) + '</div>';
  html += '<div class="fx-seg wx-metric">' + [['win', 'Win %'], ['for', 'Avg score'], ['against', 'Avg conceded'], ['wk', 'Avg wickets taken']].map(function(v) { return '<button data-wx="metric" data-v="' + v[0] + '"' + (WX.metric === v[0] ? ' class="on"' : '') + '>' + v[1] + '</button>'; }).join('') + '</div>';
  html += '<div class="wx-charts">' + Object.keys(WX_BUCKETS).map(function(k) {
    var B = WX_BUCKETS[k], rows = B.cuts.map(function() { return { n: 0, W: 0, L: 0, D: 0, f: 0, fn: 0, a: 0, an: 0, wk: 0, wn: 0 }; });
    G.forEach(function(x) {
      var i = _wxBucket(k, x.w[k]); if (i < 0) return; var r = rows[i], m = x.m; r.n++;
      if (m.Result === 'W') r.W++; else if (m.Result === 'L') r.L++; else r.D++;
      if (_fxNum(m['Runs Scored'])) { r.f += m['Runs Scored']; r.fn++; } if (_fxNum(m['Runs Conceded'])) { r.a += m['Runs Conceded']; r.an++; } if (_fxNum(m['Wickets Taken'])) { r.wk += m['Wickets Taken']; r.wn++; }
    });
    var val = function(r) { return WX.metric === 'for' ? (r.fn ? r.f / r.fn : null) : WX.metric === 'against' ? (r.an ? r.a / r.an : null) : WX.metric === 'wk' ? (r.wn ? r.wk / r.wn : null) : null; };
    var max = Math.max.apply(null, rows.map(function(r) { return val(r) || 0; }).concat([1]));
    return '<div class="profile-card wx-chart"><div class="profile-section-title" style="margin-top:0">' + B.label + ' <small>' + B.unit + '</small></div>' + rows.map(function(r, i) {
      var bar, txt;
      if (WX.metric === 'win') {
        bar = '<span class="wx-w" style="width:' + (r.n ? 100 * r.W / r.n : 0) + '%"></span><span class="wx-d" style="width:' + (r.n ? 100 * r.D / r.n : 0) + '%"></span><span class="wx-l" style="width:' + (r.n ? 100 * r.L / r.n : 0) + '%"></span>';
        txt = r.n ? '<b>' + Math.round(100 * r.W / r.n) + '%</b> <small>' + r.W + '-' + r.L + (r.D ? '-' + r.D : '') + '</small>' : '<small>no games</small>';
      } else {
        var v = val(r); bar = '<span class="wx-v" style="width:' + (v ? 100 * v / max : 0) + '%"></span>';
        txt = v != null ? '<b>' + (WX.metric === 'wk' ? v.toFixed(1) : Math.round(v)) + '</b> <small>' + r.n + ' games</small>' : '<small>no games</small>';
      }
      return '<div class="wx-row"><div class="wx-rl">' + B.cuts[i][2] + '</div><div class="wx-bar">' + bar + '</div><div class="wx-rv">' + txt + '</div></div>';
    }).join('') + '</div>';
  }).join('') + '</div>';
  html += WX.metric === 'win' ? '<p class="fx-note wx-legend"><span class="wx-k wx-w"></span>Won <span class="wx-k wx-d"></span>Drawn / tied / no result <span class="wx-k wx-l"></span>Lost. Figures after the % are won-lost(-drawn).</p>' : '<p class="fx-note">Averages per game across the games in each band.</p>';
  return html + '<p class="fx-note">Want more? <b>Every game</b> plots them all, <b>Build conditions</b> ranks every player in the weather you pick, and <b>Player</b> shows one player across all weathers.</p>';
}

// ── the toss: does the side batting first or chasing do better in these conditions?
WX.fc = { t: 16, r: 'dry', w: 20 };
function _wxTossStats(arr) {
  var s = { n: 0, bfw: 0, hb: { w: 0, l: 0, d: 0 }, hf: { w: 0, l: 0, d: 0 }, fi: 0, fin: 0 };
  arr.forEach(function(x) {
    var m = x.m, bat = m['Bat/Field First'] === 'Bat', res = m.Result; if (!/^(Bat|Field)$/.test(m['Bat/Field First'] || '')) return;
    var side = bat ? s.hb : s.hf; if (res === 'W') side.w++; else if (res === 'L') side.l++; else side.d++;
    if (res === 'W' || res === 'L') { s.n++; if ((bat && res === 'W') || (!bat && res === 'L')) s.bfw++; }
    var f = bat ? m['Runs Scored'] : m['Runs Conceded']; if (_fxNum(f)) { s.fi += f; s.fin++; }
  });
  s.pct = s.n ? 100 * s.bfw / s.n : null;
  s.verdict = s.n < 10 ? ['few', 'Too few games'] : s.pct >= 60 ? ['bat', 'Bat first'] : s.pct <= 40 ? ['field', 'Field first'] : ['even', 'No clear edge'];
  return s;
}
function _wxRec(o) { var n = o.w + o.l + o.d; return n ? o.w + '-' + o.l + (o.d ? '-' + o.d : '') + ' <small>(' + Math.round(100 * o.w / n) + '%)</small>' : '–'; }
function _wxVerdict(s) { return '<span class="wx-vd wx-vd-' + s.verdict[0] + '">' + s.verdict[1] + '</span>'; }
function wxToss(G) {
  var all = _wxTossStats(G), where = WX.venue === 'Home' ? 'at Livingstone Road' : WX.venue === 'Away' ? 'at away grounds' : 'home and away';
  var html = '<div class="fx-filters">' + (WX.venue !== 'Home' ? '<button class="wx-chip" data-wx="venue" data-v="Home">Livingstone Road only</button>' : '<button class="wx-chip" data-wx="venue" data-v="all">Show home and away</button>') + '<span class="fx-note" style="margin:0">Showing games ' + where + '. Results only (draws and no results left out).</span></div>';
  html += '<div class="wx-tiles wx-cmp">' +
    '<div class="wx-tile wx-lead"><div class="wx-tl">Side batting first won</div><div class="wx-tv">' + (all.pct == null ? '–' : Math.round(all.pct) + '%') + '</div><span class="wx-gm">of ' + all.n + ' decided games</span></div>' +
    '<div class="wx-tile"><div class="wx-tl">Hessle batting first</div><div class="wx-tv wx-sm">' + _wxRec(all.hb) + '</div><span class="wx-gm">won-lost(-drawn)</span></div>' +
    '<div class="wx-tile"><div class="wx-tl">Hessle fielding first</div><div class="wx-tv wx-sm">' + _wxRec(all.hf) + '</div><span class="wx-gm">won-lost(-drawn)</span></div>' +
    '<div class="wx-tile"><div class="wx-tl">Avg first-innings score</div><div class="wx-tv">' + (all.fin ? Math.round(all.fi / all.fin) : '–') + '</div><span class="wx-gm">by either side</span></div></div>';
  // call the toss from a forecast
  var rc = { dry: [0, 0.1], showers: [0.1, 2], wet: [2, 999] }, R = rc[WX.fc.r] || rc.dry, tol = [[3, 8], [5, 12]], sim = [], used;
  for (var i = 0; i < tol.length; i++) { used = tol[i]; sim = G.filter(function(x) { return Math.abs(x.w.t - WX.fc.t) <= used[0] && Math.abs(x.w.w - WX.fc.w) <= used[1] && x.w.r >= R[0] && x.w.r < R[1]; }); if (_wxTossStats(sim).n >= 10) break; }
  var ss = _wxTossStats(sim);
  html += '<div class="profile-card wx-call"><div class="profile-section-title" style="margin-top:0">Call the toss <small>put in the forecast</small></div>' +
    '<div class="wx-ranges"><label class="wx-rg">High of <input type="number" data-wx="fc.t" value="' + WX.fc.t + '"> °C</label>' +
    '<label class="wx-rg">Rain <select data-wx="fc.r">' + _fxOpts([{ v: 'dry', l: 'Dry' }, { v: 'showers', l: 'Showers' }, { v: 'wet', l: 'Wet (2mm+)' }], WX.fc.r) + '</select></label>' +
    '<label class="wx-rg">Wind about <input type="number" data-wx="fc.w" value="' + WX.fc.w + '"> km/h</label></div>' +
    '<div class="wx-call-out">' + (ss.n ? '<div class="wx-call-v">' + _wxVerdict(ss) + '</div><div class="wx-call-txt">In <b>' + sim.length + '</b> similar games ' + where + ' (within ' + used[0] + '° and ' + used[1] + ' km/h, same rain), the side batting first won <b>' + Math.round(ss.pct) + '%</b> of ' + ss.n + ' decided games. Hessle batting first: ' + _wxRec(ss.hb) + '. Fielding first: ' + _wxRec(ss.hf) + '. Average first innings: <b>' + (ss.fin ? Math.round(ss.fi / ss.fin) : '–') + '</b>.</div>' : '<div class="fx-empty">No similar games. Try a wider forecast or home and away.</div>') + '</div>' +
    (sim.length ? '<details class="wx-sim"><summary>See the ' + sim.length + ' games</summary><div class="table-wrap wx-tw"><table class="m-cards"><thead><tr><th>Date</th><th>Game</th><th class="num">Temp</th><th class="num">Rain</th><th class="num">Wind</th><th>Hessle</th><th class="num">1st inns</th><th>Result</th></tr></thead><tbody>' +
      sim.slice().sort(function(a, b) { return a.m.Date < b.m.Date ? 1 : -1; }).map(function(x) { var m = x.m, bat = m['Bat/Field First'] === 'Bat', f = bat ? m['Runs Scored'] : m['Runs Conceded'];
        return '<tr class="wx-click" data-mc="' + _esc(m.Date + '|' + m.Team + '|' + m.Opponent) + '"><td>' + _shortDate(m.Date) + '</td><td>' + _esc(m.Team) + ' XI ' + (m['Home/Away'] === 'Home' ? 'v ' : 'at ') + _esc(m.Opponent) + '</td><td class="num">' + Math.round(x.w.t) + '°</td><td class="num">' + x.w.r.toFixed(1) + '</td><td class="num">' + Math.round(x.w.w) + '</td><td>' + (bat ? 'Batted first' : 'Fielded first') + '</td><td class="num">' + (_fxNum(f) ? f : '–') + '</td><td><b class="r-' + m.Result + '">' + m.Result + '</b></td></tr>'; }).join('') +
      '</tbody></table></div></details>' : '') + '</div>';
  // by band
  html += '<div class="wx-charts wx-pl">' + Object.keys(WX_BUCKETS).map(function(k) {
    var B = WX_BUCKETS[k];
    return '<div class="profile-card wx-chart"><div class="profile-section-title" style="margin-top:0">' + B.label + ' <small>' + B.unit + '</small></div><div class="table-wrap"><table class="wx-mini"><thead><tr><th></th><th class="num">Bat 1st won</th><th class="num">Hessle bat 1st</th><th class="num">Hessle field 1st</th><th class="num">1st inns</th><th>Call</th></tr></thead><tbody>' +
      B.cuts.map(function(c, i) { var s = _wxTossStats(G.filter(function(x) { return _wxBucket(k, x.w[k]) === i; }));
        return '<tr' + (s.n ? '' : ' class="wx-none"') + '><td>' + c[2] + '</td><td class="num"><b>' + (s.pct == null ? '–' : Math.round(s.pct) + '%') + '</b> <small>of ' + s.n + '</small></td><td class="num">' + _wxRec(s.hb) + '</td><td class="num">' + _wxRec(s.hf) + '</td><td class="num">' + (s.fin ? Math.round(s.fi / s.fin) : '–') + '</td><td>' + _wxVerdict(s) + '</td></tr>'; }).join('') +
      '</tbody></table></div></div>';
  }).join('') + '</div>';
  return html + '<p class="fx-note">“Bat 1st won” counts whichever side batted first, so it shows what the conditions favour, not just how Hessle did. The call needs 10+ decided games: <b>Bat first</b> when the side batting first won 60%+ of them, <b>Field first</b> at 40% or less, otherwise no clear edge. These are past results, not a guarantee: the toss is one factor among the pitch, the teams and the format.</p>';
}

function wxScatter(G) {
  var ys = { for: ['Hessle score', function(m) { return m['Runs Scored']; }], against: ['Opposition score', function(m) { return m['Runs Conceded']; }], wk: ['Wickets taken', function(m) { return m['Wickets Taken']; }], lost: ['Wickets lost', function(m) { return m['Wickets Lost']; }] };
  var Y = ys[WX.sy], pts = G.filter(function(x) { return _fxNum(Y[1](x.m)) && _fxNum(x.w[WX.sx]); });
  var ctl = '<div class="fx-filters wx-ctl"><label>Across <select data-wx="sx">' + _fxOpts(Object.keys(WX_VARS).map(function(k) { return { v: k, l: WX_VARS[k].l }; }), WX.sx) + '</select></label>' +
    '<label>Up <select data-wx="sy">' + _fxOpts(Object.keys(ys).map(function(k) { return { v: k, l: ys[k][0] }; }), WX.sy) + '</select></label></div>';
  if (!pts.length) return ctl + '<p class="fx-empty">No games to plot.</p>';
  var W = 900, H = 440, L = 48, R = 16, T = 14, B = 40;
  var xs = pts.map(function(p) { return p.w[WX.sx]; }), yv = pts.map(function(p) { return Y[1](p.m); });
  var x0 = Math.floor(Math.min.apply(null, xs)), x1 = Math.ceil(Math.max.apply(null, xs)), y0 = 0, y1 = Math.ceil(Math.max.apply(null, yv) / 50) * 50 || 10;
  if (x1 === x0) x1 = x0 + 1;
  var sx = function(v) { return L + (v - x0) / (x1 - x0) * (W - L - R); }, sy = function(v) { return H - B - (v - y0) / (y1 - y0) * (H - T - B); };
  var ticks = function(a, b, n) { var raw = (b - a) / n, mg = Math.pow(10, Math.floor(Math.log10(raw || 1))), st = Math.max(1, [1, 2, 5, 10].map(function(k) { return k * mg; }).find(function(s) { return s >= raw; })), out = []; for (var v = Math.ceil(a / st) * st; v <= b; v += st) out.push(v); return out; };
  var grid = ticks(y0, y1, 5).map(function(v) { return '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + sy(v) + '" y2="' + sy(v) + '" class="g"/><text x="' + (L - 6) + '" y="' + (sy(v) + 4) + '" text-anchor="end">' + v + '</text>'; }).join('') +
    ticks(x0, x1, 8).map(function(v) { return '<text x="' + sx(v) + '" y="' + (H - B + 18) + '" text-anchor="middle">' + v + '</text>'; }).join('');
  // a simple trend: average y in equal-width slices of x
  var n = 6, sl = [], line = '';
  for (var i = 0; i < n; i++) { var a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n, inn = pts.filter(function(p) { var v = p.w[WX.sx]; return v >= a && (i === n - 1 ? v <= b : v < b); }); if (inn.length >= 5) sl.push([(a + b) / 2, inn.reduce(function(s, p) { return s + Y[1](p.m); }, 0) / inn.length]); }
  if (sl.length > 1) line = '<polyline class="wx-trend" points="' + sl.map(function(p) { return sx(p[0]).toFixed(1) + ',' + sy(p[1]).toFixed(1); }).join(' ') + '"/>';
  var dots = pts.map(function(p) { var m = p.m; return '<circle data-mc="' + _esc(m.Date + '|' + m.Team + '|' + m.Opponent) + '" class="r' + m.Result + '" cx="' + sx(p.w[WX.sx]).toFixed(1) + '" cy="' + sy(Y[1](m)).toFixed(1) + '" r="4.5"><title>' + _esc(_shortDate(m.Date) + ' · ' + m.Team + ' XI v ' + m.Opponent + ' · ' + m.Result + '\n' + WX_VARS[WX.sx].l + ' ' + WX_VARS[WX.sx].f(p.w[WX.sx]) + ' · ' + Y[0] + ' ' + Y[1](m)) + '</title></circle>'; }).join('');
  return ctl + '<div class="wx-sc profile-card"><svg viewBox="0 0 ' + W + ' ' + H + '">' + grid + '<text x="' + ((W + L) / 2) + '" y="' + (H - 4) + '" text-anchor="middle" class="ax">' + WX_VARS[WX.sx].l + ' (' + WX_VARS[WX.sx].u + ')</text>' + line + dots + '</svg></div>' +
    '<p class="fx-note wx-legend"><span class="wx-k wx-w"></span>Won <span class="wx-k wx-d"></span>Drawn / tied <span class="wx-k wx-l"></span>Lost. The line is the average in each slice of the range (where 5+ games). Hover for the game; click to open it. ' + pts.length + ' games.</p>';
}

function _wxRange(k, lbl, u) { var c = WX.cond[k]; return '<label class="wx-rg">' + lbl + ' <input type="number" step="any" data-wx="cond.' + k + '.0" value="' + (c[0] == null ? '' : c[0]) + '" placeholder="any"> to <input type="number" step="any" data-wx="cond.' + k + '.1" value="' + (c[1] == null ? '' : c[1]) + '" placeholder="any"> ' + u + '</label>'; }
function wxBuild(G) {
  var inK = {}, outK = {}, inG = [];
  G.forEach(function(x) { var k = x.m.Date + '|' + x.m.Team; if (_wxIn(x.w, WX.cond)) { inK[k] = 1; inG.push(x); } else outK[k] = 1; });
  var html = '<div class="profile-card wx-builder"><div class="wx-presets">' + WX_PRESETS.map(function(p, i) { return '<button class="wx-chip' + (JSON.stringify(p[1]) === JSON.stringify(WX.cond) ? ' on' : '') + '" data-wx="preset" data-v="' + i + '">' + p[0] + '</button>'; }).join('') + '</div>' +
    '<div class="wx-ranges">' + _wxRange('t', 'Temperature', '°C') + _wxRange('r', 'Rain', 'mm') + _wxRange('w', 'Wind', 'km/h') + '</div><p class="fx-note" style="margin:4px 0 0">Lower limit included, upper not. Blank = any.</p></div>';
  if (!inG.length) return html + '<p class="fx-empty">No games in those conditions.</p>';
  var rec = function(arr) { var w = 0, l = 0, d = 0; arr.forEach(function(x) { if (x.m.Result === 'W') w++; else if (x.m.Result === 'L') l++; else d++; }); return { w: w, l: l, d: d, n: arr.length }; };
  var a = rec(inG), b = rec(G.filter(function(x) { return outK[x.m.Date + '|' + x.m.Team]; }));
  var avg = function(arr, f) { var v = arr.map(function(x) { return x.m[f]; }).filter(_fxNum); return v.length ? Math.round(v.reduce(function(s, x) { return s + x; }, 0) / v.length) : '–'; };
  var outG = G.filter(function(x) { return outK[x.m.Date + '|' + x.m.Team]; });
  html += '<div class="wx-tiles wx-cmp">' +
    '<div class="wx-tile wx-lead"><div class="wx-tl">Games in these conditions</div><div class="wx-tv">' + a.n + '</div><span class="wx-gm">' + b.n + ' games otherwise</span></div>' +
    '<div class="wx-tile"><div class="wx-tl">Win %</div><div class="wx-tv">' + Math.round(100 * a.w / a.n) + '%</div><span class="wx-gm">' + a.w + '-' + a.l + (a.d ? '-' + a.d : '') + ' · otherwise ' + (b.n ? Math.round(100 * b.w / b.n) + '%' : '–') + '</span></div>' +
    '<div class="wx-tile"><div class="wx-tl">Avg score</div><div class="wx-tv">' + avg(inG, 'Runs Scored') + '</div><span class="wx-gm">otherwise ' + avg(outG, 'Runs Scored') + '</span></div>' +
    '<div class="wx-tile"><div class="wx-tl">Avg conceded</div><div class="wx-tv">' + avg(inG, 'Runs Conceded') + '</div><span class="wx-gm">otherwise ' + avg(outG, 'Runs Conceded') + '</span></div></div>';
  var I = _wxRecords(inK), O = _wxRecords(outK);
  var bat = Object.keys(I.bat).map(function(p) { var o = I.bat[p], x = O.bat[p]; var av = o.out ? o.runs / o.out : null, ov = x && x.out ? x.runs / x.out : null; return { p: p, inn: o.inn, runs: o.runs, hs: o.hs, avg: av, sr: o.balls ? 100 * o.bf / o.balls : null, oavg: ov, diff: av != null && ov != null ? av - ov : null }; }).filter(function(r) { return r.inn >= WX.minInn; });
  var bowl = Object.keys(I.bowl).map(function(p) { var o = I.bowl[p], x = O.bowl[p]; var av = o.wk ? o.runs / o.wk : null, ov = x && x.wk ? x.runs / x.wk : null; return { p: p, g: o.g, wk: o.wk, avg: av, econ: o.balls ? 6 * o.runs / o.balls : null, sr: o.wk && o.balls ? o.balls / o.wk : null, oavg: ov, diff: av != null && ov != null ? ov - av : null }; }).filter(function(r) { return r.wk >= WX.minWk; });
  var f1 = function(v) { return v == null ? '–' : v.toFixed(1); }, sg = function(v) { return v == null ? '–' : '<span class="' + (v > 0 ? 'up' : v < 0 ? 'dn' : '') + '">' + (v > 0 ? '+' : '') + v.toFixed(1) + '</span>'; };
  _wxSort(bat, WX.bs, function(r, k) { return k === 'p' ? r.p : r[k]; }); _wxSort(bowl, WX.ws, function(r, k) { return k === 'p' ? r.p : r[k]; });
  html += '<div class="wx-two"><div><h2 class="fx-h2">Batting <select data-wx="minInn">' + _fxOpts([1, 3, 5, 10, 20].map(function(v) { return { v: v, l: v + '+ innings' }; }), WX.minInn) + '</select></h2>' +
    '<div class="table-card"><div class="table-wrap wx-tw"><table><thead>' + _wxTh('bs', [['p', 'Player'], ['inn', 'Inns', 1], ['runs', 'Runs', 1], ['hs', 'HS', 1], ['avg', 'Avg', 1], ['sr', 'SR', 1], ['oavg', 'Avg otherwise', 1], ['diff', '+/−', 1]], WX.bs) + '</thead><tbody>' +
    (bat.length ? bat.map(function(r) { return '<tr><td>' + sdLink(r.p) + '</td><td class="num">' + r.inn + '</td><td class="num">' + r.runs + '</td><td class="num">' + r.hs + '</td><td class="num"><b>' + f1(r.avg) + '</b></td><td class="num">' + f1(r.sr) + '</td><td class="num">' + f1(r.oavg) + '</td><td class="num">' + sg(r.diff) + '</td></tr>'; }).join('') : '<tr><td colspan="8" class="fx-empty">Nobody with enough innings.</td></tr>') + '</tbody></table></div></div></div>' +
    '<div><h2 class="fx-h2">Bowling <select data-wx="minWk">' + _fxOpts([1, 3, 5, 10, 20].map(function(v) { return { v: v, l: v + '+ wickets' }; }), WX.minWk) + '</select></h2>' +
    '<div class="table-card"><div class="table-wrap wx-tw"><table><thead>' + _wxTh('ws', [['p', 'Player'], ['g', 'Games', 1], ['wk', 'Wkts', 1], ['avg', 'Avg', 1], ['econ', 'Econ', 1], ['sr', 'SR', 1], ['oavg', 'Avg otherwise', 1], ['diff', '+/−', 1]], WX.ws) + '</thead><tbody>' +
    (bowl.length ? bowl.map(function(r) { return '<tr><td>' + sdLink(r.p) + '</td><td class="num">' + r.g + '</td><td class="num">' + r.wk + '</td><td class="num"><b>' + f1(r.avg) + '</b></td><td class="num">' + f1(r.econ) + '</td><td class="num">' + f1(r.sr) + '</td><td class="num">' + f1(r.oavg) + '</td><td class="num">' + sg(r.diff) + '</td></tr>'; }).join('') : '<tr><td colspan="8" class="fx-empty">Nobody with enough wickets.</td></tr>') + '</tbody></table></div></div></div></div>' +
    '<p class="fx-note">“Otherwise” is the same player in every other game with weather (same filters). +/− is how much better he is in these conditions: higher batting average, lower bowling average. Click a column to sort.</p>';
  return html;
}

function wxPlayer(G) {
  var keys = {}; G.forEach(function(x) { keys[x.m.Date + '|' + x.m.Team] = x; });
  var names = new Set(); (CRICKET_DATA.batting || []).forEach(function(r) { if (keys[r.Date + '|' + r.Team] && !NOT_PLAYERS.has(r.Batter)) names.add(r.Batter); }); (CRICKET_DATA.bowling || []).forEach(function(r) { if (keys[r.Date + '|' + r.Team] && !NOT_PLAYERS.has(r.Bowler)) names.add(r.Bowler); });
  names = Array.from(names).sort();
  if (!WX.player || names.indexOf(WX.player) < 0) { var c = {}; (CRICKET_DATA.batting || []).forEach(function(r) { if (keys[r.Date + '|' + r.Team]) c[r.Batter] = (c[r.Batter] || 0) + 1; }); WX.player = names.slice().sort(function(a, b) { return (c[b] || 0) - (c[a] || 0); })[0] || ''; }
  var P = WX.player, html = '<div class="fx-filters"><select data-wx="player" class="wx-psel">' + _fxOpts(names, P) + '</select><span class="fx-note" style="margin:0">' + sdLink(P) + '’s profile</span></div>';
  var games = {};
  (CRICKET_DATA.batting || []).forEach(function(r) { var k = r.Date + '|' + r.Team; if (r.Batter === P && keys[k]) (games[k] = games[k] || { x: keys[k] }).bat = r; });
  (CRICKET_DATA.bowling || []).forEach(function(r) { var k = r.Date + '|' + r.Team; if (r.Bowler === P && keys[k]) (games[k] = games[k] || { x: keys[k] }).bowl = r; });
  var list = Object.keys(games).map(function(k) { return games[k]; });
  if (!list.length) return html + '<p class="fx-empty">No games with weather for this player.</p>';
  html += '<div class="wx-charts wx-pl">' + Object.keys(WX_BUCKETS).map(function(k) {
    var B = WX_BUCKETS[k], rows = B.cuts.map(function() { return { g: 0, inn: 0, runs: 0, out: 0, wk: 0, br: 0 }; });
    list.forEach(function(g) {
      var i = _wxBucket(k, g.x.w[k]); if (i < 0) return; var r = rows[i]; r.g++;
      if (g.bat && _fxNum(g.bat.Runs) && g.bat.Dismissal !== 'DNB') { r.inn++; r.runs += g.bat.Runs; if (!_fxNotOut(g.bat)) r.out++; }
      if (g.bowl && _fxNum(g.bowl.Wickets)) { r.wk += g.bowl.Wickets; r.br += _fxNum(g.bowl.Runs) ? g.bowl.Runs : 0; }
    });
    return '<div class="profile-card wx-chart"><div class="profile-section-title" style="margin-top:0">' + B.label + '</div><div class="table-wrap"><table class="wx-mini"><thead><tr><th></th><th class="num">G</th><th class="num">Runs</th><th class="num">Bat avg</th><th class="num">Wkts</th><th class="num">Bowl avg</th></tr></thead><tbody>' +
      rows.map(function(r, i) { return '<tr' + (r.g ? '' : ' class="wx-none"') + '><td>' + B.cuts[i][2] + '</td><td class="num">' + r.g + '</td><td class="num">' + (r.inn ? r.runs : '–') + '</td><td class="num"><b>' + (r.out ? (r.runs / r.out).toFixed(1) : '–') + '</b></td><td class="num">' + (r.wk || '–') + '</td><td class="num"><b>' + (r.wk ? (r.br / r.wk).toFixed(1) : '–') + '</b></td></tr>'; }).join('') + '</tbody></table></div></div>';
  }).join('') + '</div>';
  list.sort(function(a, b) { return a.x.m.Date < b.x.m.Date ? 1 : -1; });
  html += '<h2 class="fx-h2">' + _esc(P) + '’s games <small class="fx-note">' + list.length + '</small></h2><div class="table-card"><div class="table-wrap wx-tw"><table class="m-cards"><thead><tr><th>Date</th><th>Game</th><th class="num">Temp</th><th class="num">Rain</th><th class="num">Wind</th><th class="num">Batting</th><th class="num">Bowling</th><th>Result</th></tr></thead><tbody>' +
    list.map(function(g) { var m = g.x.m, w = g.x.w, bt = g.bat, bw = g.bowl;
      return '<tr class="wx-click" data-mc="' + _esc(m.Date + '|' + m.Team + '|' + m.Opponent) + '"><td>' + _shortDate(m.Date) + '</td><td>' + _esc(m.Team) + ' XI ' + (m['Home/Away'] === 'Home' ? 'v ' : 'at ') + _esc(m.Opponent) + '</td><td class="num">' + Math.round(w.t) + '°</td><td class="num">' + w.r.toFixed(1) + '</td><td class="num">' + Math.round(w.w) + '</td>' +
        '<td class="num">' + (bt && _fxNum(bt.Runs) && bt.Dismissal !== 'DNB' ? bt.Runs + (_fxNotOut(bt) ? '*' : '') + (_fxNum(bt.Balls) ? ' <small>(' + bt.Balls + ')</small>' : '') : '–') + '</td><td class="num">' + (bw && _fxNum(bw.Wickets) ? bw.Wickets + '-' + bw.Runs : '–') + '</td><td><b class="r-' + m.Result + '">' + m.Result + '</b></td></tr>'; }).join('') +
    '</tbody></table></div></div><p class="fx-note">Rain in mm, wind in km/h. Click a game to open it.</p>';
  return html;
}

function wxTable(G) {
  var rows = G.map(function(x) { var m = x.m, w = x.w; return { x: x, date: m.Date, xi: m.Team, opp: m.Opponent, ha: m['Home/Away'], t: w.t, r: w.r, w: w.w, g: w.g, for: m['Runs Scored'], against: m['Runs Conceded'], res: m.Result }; });
  _wxSort(rows, WX.gs, function(r, k) { return r[k]; });
  var total = rows.length; WX.gN = WX.gN || 100; rows = rows.slice(0, WX.gN);
  return '<div class="table-card"><div class="table-wrap wx-tw wx-tall"><table class="m-cards"><thead>' + _wxTh('gs', [['date', 'Date'], ['xi', 'XI'], ['opp', 'Opponent'], ['ha', 'H/A'], ['t', 'Temp °C', 1], ['r', 'Rain mm', 1], ['w', 'Wind km/h', 1], ['g', 'Gusts km/h', 1], ['for', 'Scored', 1], ['against', 'Conceded', 1], ['res', 'Result']], WX.gs) + '</thead><tbody>' +
    rows.map(function(r) { return '<tr class="wx-click" data-mc="' + _esc(r.date + '|' + r.xi + '|' + r.opp) + '"><td>' + _shortDate(r.date) + '</td><td>' + _esc(r.xi) + '</td><td>' + _esc(r.opp) + '</td><td>' + (r.ha === 'Home' ? 'H' : 'A') + '</td><td class="num">' + r.t.toFixed(1) + '</td><td class="num">' + r.r.toFixed(1) + '</td><td class="num">' + Math.round(r.w) + '</td><td class="num">' + (_fxNum(r.g) ? Math.round(r.g) : '–') + '</td><td class="num">' + (_fxNum(r.for) ? r.for : '–') + '</td><td class="num">' + (_fxNum(r.against) ? r.against : '–') + '</td><td><b class="r-' + r.res + '">' + r.res + '</b></td></tr>'; }).join('') +
    '</tbody></table></div></div>' + (total > rows.length ? '<button class="wx-chip wx-more" data-wx="gN" data-v="' + (WX.gN + 100) + '">Show more (' + (total - rows.length) + ' left)</button>' : '') + '<p class="fx-note">' + total + ' games. Click a heading to sort, or a game to open it.</p>';
}

// ═══════════════ 3. CLUB NETWORK ═══════════════
// Players are dots, sized by games. A line joins two players who have played together; thicker = more games together.
var NW = { from: 'all', min: 25, pair: 10, sel: null, layout: null, key: '', zoom: 1, scroll: null };
function nwBuild() {
  var games = fxGames(), count = {}, pairs = {}, xi = {};
  Object.keys(games).forEach(function(k) {
    var g = games[k]; if (NW.from !== 'all' && g.date.slice(0, 4) < NW.from) return;
    var ps = Array.from(g.players);
    ps.forEach(function(p) { count[p] = (count[p] || 0) + 1; (xi[p] = xi[p] || {})[g.team] = (xi[p][g.team] || 0) + 1; });
    for (var i = 0; i < ps.length; i++) for (var j = i + 1; j < ps.length; j++) { var a = ps[i] < ps[j] ? ps[i] : ps[j], b = ps[i] < ps[j] ? ps[j] : ps[i], k2 = a + '\u0001' + b; pairs[k2] = (pairs[k2] || 0) + 1; }
  });
  var nodes = Object.keys(count).filter(function(p) { return count[p] >= NW.min; });
  var idx = {}; nodes.forEach(function(p, i) { idx[p] = i; });
  var edges = []; Object.keys(pairs).forEach(function(k) { var ab = k.split('\u0001'); if (pairs[k] >= NW.pair && idx[ab[0]] != null && idx[ab[1]] != null) edges.push({ a: idx[ab[0]], b: idx[ab[1]], n: pairs[k] }); });
  var main = function(p) { var o = xi[p], best = null; Object.keys(o).forEach(function(t) { if (!best || o[t] > o[best]) best = t; }); return best; };
  return { nodes: nodes.map(function(p) { return { p: p, g: count[p], xi: main(p) }; }), edges: edges, pairs: pairs };
}
function nwLayout(G) {
  // a small seeded force layout (same picture every visit)
  var n = G.nodes.length, W = 1000, H = 760, seed = 7, rnd = function() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  var X = G.nodes.map(function() { return W / 2 + (rnd() - 0.5) * W * 0.8; }), Y = G.nodes.map(function() { return H / 2 + (rnd() - 0.5) * H * 0.8; });
  var maxE = G.edges.reduce(function(m, e) { return Math.max(m, e.n); }, 1), k = Math.sqrt(W * H / Math.max(1, n)) * 1.05;
  for (var it = 0; it < 320; it++) {
    var dx = new Float64Array(n), dy = new Float64Array(n), temp = 40 * (1 - it / 320) + 1;
    for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) {
      var ex = X[i] - X[j], ey = Y[i] - Y[j], d2 = ex * ex + ey * ey + 0.01, f = k * k / d2;
      dx[i] += ex * f; dy[i] += ey * f; dx[j] -= ex * f; dy[j] -= ey * f;
    }
    G.edges.forEach(function(e) {
      var ex = X[e.a] - X[e.b], ey = Y[e.a] - Y[e.b], d = Math.sqrt(ex * ex + ey * ey) + 0.01, f = d * d / k * (0.25 + 0.75 * e.n / maxE) / d;
      dx[e.a] -= ex * f; dy[e.a] -= ey * f; dx[e.b] += ex * f; dy[e.b] += ey * f;
    });
    for (i = 0; i < n; i++) {
      dx[i] += (W / 2 - X[i]) * 0.012; dy[i] += (H / 2 - Y[i]) * 0.015;
      var l = Math.sqrt(dx[i] * dx[i] + dy[i] * dy[i]) || 1, s = Math.min(l, temp) / l;
      X[i] = Math.max(30, Math.min(W - 30, X[i] + dx[i] * s)); Y[i] = Math.max(30, Math.min(H - 30, Y[i] + dy[i] * s));
    }
  }
  return { X: X, Y: Y, W: W, H: H, maxE: maxE };
}
function renderNetwork() {
  var f = document.getElementById('nw-filters'); if (!f) return;
  if (!f.dataset.built) {
    f.dataset.built = 1;
    f.innerHTML = '<select id="nw-from" aria-label="From season">' + _fxOpts(_fxSeasons().slice().reverse().map(function(y) { return { v: y, l: 'Since ' + y }; }), NW.from, 'All seasons') + '</select>' +
      '<select id="nw-min" aria-label="Minimum games">' + _fxOpts([10, 15, 25, 40, 60, 100].map(function(v) { return { v: v, l: v + '+ games' }; }), NW.min) + '</select>' +
      '<select id="nw-pair" aria-label="Lines between players">' + _fxOpts([3, 5, 10, 20, 40].map(function(v) { return { v: v, l: 'Lines: ' + v + '+ together' }; }), NW.pair) + '</select>' +
      '<input id="nw-find" type="search" aria-label="Find a player" placeholder="Find a player" list="nw-names" autocomplete="off"><datalist id="nw-names"></datalist>';
    ['from', 'min', 'pair'].forEach(function(k) { document.getElementById('nw-' + k).onchange = function() { NW[k] = k === 'from' ? this.value : +this.value; NW.sel = null; renderNetwork(); }; });
    document.getElementById('nw-find').onchange = function() { var v = this.value; if (NW.G && NW.G.nodes.some(function(x) { return x.p === v; })) { NW.sel = v; nwDraw(); } };
  }
  var key = NW.from + '|' + NW.min + '|' + NW.pair;
  if (NW.key !== key) {
    NW.G = nwBuild(); NW.L = nwLayout(NW.G); NW.key = key;
    document.getElementById('nw-names').innerHTML = NW.G.nodes.map(function(x) { return '<option value="' + _esc(x.p) + '">'; }).join('');
  }
  nwDraw();
}
function nwDraw() {
  var G = NW.G, L = NW.L, el = document.getElementById('nw-svg'), side = document.getElementById('nw-side');
  if (!G.nodes.length) { el.innerHTML = '<p class="fx-empty">No players with that many games.</p>'; side.innerHTML = ''; return; }
  var sel = NW.sel != null ? G.nodes.findIndex(function(x) { return x.p === NW.sel; }) : -1, nb = new Set();
  if (sel >= 0) G.edges.forEach(function(e) { if (e.a === sel) nb.add(e.b); if (e.b === sel) nb.add(e.a); });
  var lab = new Set(); if (sel >= 0) G.edges.filter(function(e) { return e.a === sel || e.b === sel; }).sort(function(a, b) { return b.n - a.n; }).slice(0, 10).forEach(function(e) { lab.add(e.a === sel ? e.b : e.a); });
  var maxG = G.nodes.reduce(function(m, x) { return Math.max(m, x.g); }, 1);
  var col = function(x) { return _FX_XI_COL[x.xi] || 'var(--muted)'; };
  var lines = G.edges.slice().sort(function(a, b) { return a.n - b.n; }).map(function(e) {
    var hot = sel >= 0 && (e.a === sel || e.b === sel);
    return '<line x1="' + L.X[e.a].toFixed(1) + '" y1="' + L.Y[e.a].toFixed(1) + '" x2="' + L.X[e.b].toFixed(1) + '" y2="' + L.Y[e.b].toFixed(1) + '" stroke-width="' + (0.4 + 3.6 * e.n / L.maxE).toFixed(2) + '" class="' + (hot ? 'hot' : sel >= 0 ? 'dim' : '') + '"/>';
  }).join('');
  var dots = G.nodes.map(function(x, i) {
    var r = 3 + 11 * Math.sqrt(x.g / maxG), cls = sel < 0 ? '' : i === sel ? 'sel' : nb.has(i) ? 'nb' : 'dim';
    var lbl = (sel < 0 ? x.g >= maxG * 0.45 : (i === sel || lab.has(i))) ? '<text x="' + L.X[i].toFixed(1) + '" y="' + (L.Y[i] - r - 4).toFixed(1) + '">' + _esc(x.p) + '</text>' : '';
    return '<g class="nw-n ' + cls + '" data-i="' + i + '"><circle cx="' + L.X[i].toFixed(1) + '" cy="' + L.Y[i].toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + col(x) + '"><title>' + _esc(x.p) + ' · ' + x.g + ' games</title></circle>' + lbl + '</g>';
  }).join('');
  var full = el.classList.contains('nw-full'), z = NW.zoom || 1;
  el.innerHTML = '<div class="nw-tools"><button data-nz="-1" aria-label="Zoom out">−</button><button data-nz="1" aria-label="Zoom in">+</button><button class="nw-fs">' + (full ? 'Close' : 'Full screen') + '</button></div>' +
    '<div class="nw-cap">' + (sel >= 0 ? _esc(G.nodes[sel].p) + ' · tap a dot' : 'Tap a player') + '</div>' +
    '<div class="nw-scroll"><svg style="width:' + (z * 100) + '%" viewBox="0 0 ' + L.W + ' ' + L.H + '" preserveAspectRatio="xMidYMid meet"><g class="nw-e">' + lines + '</g>' + dots + '</svg></div>';
  var sc = el.querySelector('.nw-scroll');
  if (NW.scroll) { sc.scrollLeft = NW.scroll[0]; sc.scrollTop = NW.scroll[1]; }
  sc.onscroll = function() { NW.scroll = [sc.scrollLeft, sc.scrollTop]; };
  el.querySelectorAll('[data-nz]').forEach(function(b) { b.onclick = function() { var cx = (sc.scrollLeft + sc.clientWidth / 2) / sc.scrollWidth, cy = (sc.scrollTop + sc.clientHeight / 2) / sc.scrollHeight;
    NW.zoom = Math.max(1, Math.min(5, (NW.zoom || 1) + (+b.dataset.nz) * 0.75)); NW.scroll = null; nwDraw(); var s2 = el.querySelector('.nw-scroll'); s2.scrollLeft = cx * s2.scrollWidth - s2.clientWidth / 2; s2.scrollTop = cy * s2.scrollHeight - s2.clientHeight / 2; }; });
  el.querySelector('.nw-fs').onclick = function() {
    var on = !el.classList.contains('nw-full'); el.classList.toggle('nw-full', on); document.body.style.overflow = on ? 'hidden' : '';
    NW.zoom = on && window.innerWidth < 700 ? 2.5 : 1; NW.scroll = null; nwDraw();
    var s2 = el.querySelector('.nw-scroll'), i2 = NW.sel != null ? G.nodes.findIndex(function(x) { return x.p === NW.sel; }) : -1;
    var fx = i2 >= 0 ? L.X[i2] / L.W : 0.5, fy = i2 >= 0 ? L.Y[i2] / L.H : 0.5; s2.scrollLeft = fx * s2.scrollWidth - s2.clientWidth / 2; s2.scrollTop = fy * s2.scrollHeight - s2.clientHeight / 2;
  };
  el.querySelector('svg').onclick = function(ev) { var g = ev.target.closest('.nw-n'); NW.sel = g ? G.nodes[+g.dataset.i].p : null; nwDraw(); };
  // side panel: the selected player's teammates, or the club's most-played pairs
  var xis = _fxXIs().filter(function(t) { return _FX_XI_COL[t]; });
  var key = '<p class="fx-note nw-key">' + xis.map(function(t) { return '<span class="wx-k" style="background:' + _FX_XI_COL[t] + '"></span>Mostly ' + t + ' XI'; }).join(' ') + '. Dot size = games. Line thickness = games together. Tap a player.</p>';
  if (sel >= 0) {
    var me = G.nodes[sel], mates = [];
    Object.keys(G.pairs).forEach(function(k) { var ab = k.split('\u0001'); if (ab[0] === me.p) mates.push({ p: ab[1], n: G.pairs[k] }); else if (ab[1] === me.p) mates.push({ p: ab[0], n: G.pairs[k] }); });
    mates.sort(function(a, b) { return b.n - a.n || a.p.localeCompare(b.p); });
    side.innerHTML = '<div class="nw-head">' + fpSVG(me.p, 64) + '<div><div class="nw-name">' + sdLink(me.p) + '</div><div class="fx-note">' + me.g + ' games · played with ' + mates.length + ' teammates</div></div></div>' +
      '<div class="wx-sub">Most games together</div><ol class="nw-list">' + mates.slice(0, 12).map(function(m) { return '<li><a href="#" onclick="NW.sel=' + _esc(JSON.stringify(m.p)) + ';nwDraw();return false">' + _esc(m.p) + '</a><b>' + m.n + '</b></li>'; }).join('') + '</ol>' +
      '<button class="nw-clear" onclick="NW.sel=null;nwDraw()">Show the whole club</button>' + key;
  } else {
    var top = Object.keys(G.pairs).map(function(k) { return { ab: k.split('\u0001'), n: G.pairs[k] }; }).sort(function(a, b) { return b.n - a.n; }).slice(0, 10);
    side.innerHTML = '<div class="wx-sub" style="margin-top:0">Most games together</div><ol class="nw-list">' + top.map(function(t) { return '<li><span>' + sdLink(t.ab[0]) + ' & ' + sdLink(t.ab[1]) + '</span><b>' + t.n + '</b></li>'; }).join('') + '</ol>' +
      '<p class="fx-note">' + G.nodes.length + ' players, ' + G.edges.length + ' lines.</p>' + key;
  }
}


