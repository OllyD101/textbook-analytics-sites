// ═══════════════ CLUB NETWORK ═══════════════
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
// the map with one player picked out (from their profile). The map only draws players with enough games: lower that if need be.
function nwOpen(p) {
  var g = (_pf2Cache().games[p] || new Set()).size;
  NW.from = 'all'; if (g < NW.min) NW.min = g >= 15 ? 15 : 10;
  NW.sel = g >= NW.min ? p : null; NW.zoom = 1; NW.scroll = null;
  showPage('network');
  ['from', 'min'].forEach(function(k) { var e = document.getElementById('nw-' + k); if (e) e.value = NW[k]; });
  renderNetwork(); window.scrollTo(0, 0);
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
  var col = function(x) { return XI_COL[x.xi] || 'var(--muted)'; };
  var lines = G.edges.slice().sort(function(a, b) { return a.n - b.n; }).map(function(e) {
    var hot = sel >= 0 && (e.a === sel || e.b === sel);
    return '<line x1="' + L.X[e.a].toFixed(1) + '" y1="' + L.Y[e.a].toFixed(1) + '" x2="' + L.X[e.b].toFixed(1) + '" y2="' + L.Y[e.b].toFixed(1) + '" stroke-width="' + (0.4 + 3.6 * e.n / L.maxE).toFixed(2) + '" class="' + (hot ? 'hot' : sel >= 0 ? 'dim' : '') + '"/>';
  }).join('');
  // names are drawn at 12px or more however far out the picture is, most games first, leaving out any that would sit on another
  var fs = Math.max(13, 12.5 * L.W / ((el.clientWidth || Math.min(L.W, window.innerWidth - 60)) * (NW.zoom || 1))), at = {}, put = [], rad = function(x) { return 3 + 11 * Math.sqrt(x.g / maxG); };
  G.nodes.map(function(x, i) { return i; }).filter(function(i) { return sel < 0 ? G.nodes[i].g >= maxG * 0.45 : i === sel || lab.has(i); }).sort(function(a, b) { return (b === sel) - (a === sel) || G.nodes[b].g - G.nodes[a].g; }).forEach(function(i) {
    var w = G.nodes[i].p.length * fs * 0.58, x = Math.max(w / 2, Math.min(L.W - w / 2, L.X[i])), y = Math.max(fs, L.Y[i] - rad(G.nodes[i]) - 4), box = [x - w / 2, y - fs, x + w / 2, y + 2];
    if (put.some(function(b) { return box[0] < b[2] && b[0] < box[2] && box[1] < b[3] && b[1] < box[3]; })) return; put.push(box); at[i] = [x, y];
  });
  var dots = G.nodes.map(function(x, i) {
    var r = rad(x), cls = sel < 0 ? '' : i === sel ? 'sel' : nb.has(i) ? 'nb' : 'dim';
    return '<g class="nw-n ' + cls + '" data-i="' + i + '"><circle cx="' + L.X[i].toFixed(1) + '" cy="' + L.Y[i].toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + col(x) + '"><title>' + _esc(x.p) + ' · ' + x.g + ' games</title></circle></g>';
  }).join('') + G.nodes.map(function(x, i) { return at[i] ? '<g class="nw-n ' + (sel < 0 ? '' : i === sel ? 'sel' : 'nb') + '" data-i="' + i + '"><text style="font-size:' + fs.toFixed(1) + 'px" x="' + at[i][0].toFixed(1) + '" y="' + at[i][1].toFixed(1) + '">' + _esc(x.p) + '</text></g>' : ''; }).join('');   // names last, so no dot sits on one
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
  var xis = _fxXIs().filter(function(t) { return XI_COL[t]; });
  var key = '<p class="fx-note nw-key">' + xis.map(function(t) { return '<span class="wx-k" style="background:' + XI_COL[t] + '"></span>Mostly ' + t + ' XI'; }).join(' ') + '. Dot size = games. Line thickness = games together. Tap a player.</p>';
  if (sel >= 0) {
    var me = G.nodes[sel], mates = [];
    Object.keys(G.pairs).forEach(function(k) { var ab = k.split('\u0001'); if (ab[0] === me.p) mates.push({ p: ab[1], n: G.pairs[k] }); else if (ab[1] === me.p) mates.push({ p: ab[0], n: G.pairs[k] }); });
    mates.sort(function(a, b) { return b.n - a.n || a.p.localeCompare(b.p); });
    side.innerHTML = '<div class="nw-head">' + _hbFace(me.p, 'lg') + '<div><div class="nw-name">' + sdLink(me.p) + '</div><div class="fx-note">' + me.g + ' games · played with ' + mates.length + ' teammates</div></div></div>' +
      '<h3 class="nw-h">Most games together</h3><ol class="nw-list">' + mates.slice(0, 12).map(function(m) { return '<li>' + _stFace(m.p) + '<a href="#" onclick="NW.sel=' + _esc(JSON.stringify(m.p)) + ';nwDraw();return false">' + _esc(m.p) + '</a><b>' + m.n + '</b></li>'; }).join('') + '</ol>' +
      '<button class="nw-clear" onclick="NW.sel=null;nwDraw()">Show the whole club</button>' + key;
  } else {
    var top = Object.keys(G.pairs).map(function(k) { return { ab: k.split('\u0001'), n: G.pairs[k] }; }).sort(function(a, b) { return b.n - a.n; }).slice(0, 10);
    side.innerHTML = '<h3>Most games together</h3><ol class="nw-list">' + top.map(function(t) { return '<li><span class="sqx-pair">' + _stFace(t.ab[0]) + _stFace(t.ab[1]) + '</span><span>' + sdLink(t.ab[0]) + ' & ' + sdLink(t.ab[1]) + '</span><b>' + t.n + '</b></li>'; }).join('') + '</ol>' +
      '<p class="fx-note">' + G.nodes.length + ' players, ' + G.edges.length + ' lines.</p>' + key;
  }
}


