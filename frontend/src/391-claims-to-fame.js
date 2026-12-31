// ════ Claims to fame: the best thing about each player's record. First at the club for something if there is one, else a place in
// the top five, else his best day. cfAll() works it all out in one go and keeps it; only good things are counted. ════
var CF = { c: null, open: {}, q: '' };
function _cfOpp(o) { o = String(o || '').replace(/ CC\b.*$/, ''); return o && !/^unknown/i.test(o) ? ' against ' + o : ''; }
var CF_NTH = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'];
// each kind of record: name, better if lower, how to show it
function _cfSums() {
  var S = {}, at = function(scope, p) { var s = S[scope] = S[scope] || {}; return s[p] = s[p] || { r: 0, o: 0, hs: -1, hsNo: false, f50: 0, f100: 0, s6: 0, f4: 0, no: 0, w: 0, rc: 0, b: 0, md: 0, w5: 0, bw: -1, br: 0, ct: 0, ro: 0, st: 0, g: 0, mm: 0 }; };
  var op = function(r) { return _cfOpp(r.Opponent).slice(9); };
  var scopes = function(r, side) { var y = r.Date.slice(0, 4); return ['all', 'xi|' + r.Team, 'ha|' + r['Home/Away'], 'y|' + y, 'yx|' + y + '|' + r.Team].concat(op(r) ? ['o|' + op(r)] : []).concat(side && r.Innings ? [side + '|' + r.Innings] : []); };
  CRICKET_DATA.batting.forEach(function(r) {
    if (NOT_PLAYERS.has(r.Batter) || r.Dismissal === 'DNB' || !_pf2N(r.Runs)) return; var no = wasNotOut(r);
    scopes(r, 'bi').concat(r.Pos ? ['pos|' + r.Pos] : []).forEach(function(k) { var a = at(k, r.Batter); a.r += r.Runs; if (!no) a.o++; else a.no++; if (r.Runs > a.hs || (r.Runs === a.hs && no)) { a.hs = r.Runs; a.hsNo = no; } if (r.Runs >= 100) a.f100++; else if (r.Runs >= 50) a.f50++; a.s6 += +r['6s'] || 0; a.f4 += +r['4s'] || 0; });
  });
  CRICKET_DATA.bowling.forEach(function(r) {
    if (NOT_PLAYERS.has(r.Bowler) || !_pf2N(r.Wickets)) return; var b = oversToBalls(r.Overs || 0), c = +r.Runs || 0;
    scopes(r, 'wi').forEach(function(k) { var a = at(k, r.Bowler); a.w += r.Wickets; a.rc += c; a.b += b; a.md += +r.Maidens || 0; if (r.Wickets >= 5) a.w5++; if (r.Wickets > a.bw || (r.Wickets === a.bw && c < a.br)) { a.bw = r.Wickets; a.br = c; } });
  });
  getSqFieldingRows().forEach(function(r) {
    if (!r.Fielder || NOT_PLAYERS.has(r.Fielder)) return; var d = (r.Dismissal || '').toLowerCase(), f = d === 'caught' ? 'ct' : d === 'run out' ? 'ro' : /^stump/.test(d) ? 'st' : ''; if (!f) return;
    scopes(r).forEach(function(k) { at(k, r.Fielder)[f]++; });
  });
  var G = fxGames(); Object.keys(G).forEach(function(k) { var g = G[k], y = g.date.slice(0, 4); g.players.forEach(function(p) { ['all', 'xi|' + g.team, 'y|' + y].forEach(function(s) { at(s, p).g++; }); }); });
  (CRICKET_DATA.motm || []).forEach(function(r) { if (r.MOTM && !NOT_PLAYERS.has(r.MOTM)) at('all', r.MOTM).mm++; });
  return S;
}
// where a record is held, in words, and how much it's worth (1 the whole club, 2 a place in the side, 3 one season or opponent, 4 one XI in one season)
function _cfWhere(k) {
  var p = k.split('|');
  if (k === 'all') return [1, ''];
  if (p[0] === 'pos') return [2, ' at number ' + p[1]];
  if (p[0] === 'xi') return [2, ' for the ' + p[1] + ' XI'];
  if (p[0] === 'ha') return [2, p[1] === 'Home' ? ' at home' : ' away from home'];
  if (p[0] === 'bi') return [2, +p[1] === 1 ? ' batting first' : ' in a chase'];
  if (p[0] === 'wi') return [2, +p[1] === 1 ? ' bowling first' : ' defending a score'];
  if (p[0] === 'y') return [3, ' in ' + p[1]];
  if (p[0] === 'o') return [3, ' against ' + p[1]];
  return [4, ' for the ' + p[2] + ' XI in ' + p[1]];
}
function _cfRecords() {
  var S = _cfSums(), out = [], int = function(v) { return _pf2Fmt(v); }, one = function(v) { return v.toFixed(1); };
  var rec = function(scope, name, val, o) {   // everyone with a figure, best first
    o = o || {}; var w = _cfWhere(scope), L = [];
    Object.keys(S[scope]).forEach(function(p) { var v = val(S[scope][p]); if (v != null && (o.low || v >= (o.min || 1))) L.push({ p: p, v: v, show: (o.show || int)(v, S[scope][p]) }); });
    if (!L.length) return;
    L.sort(function(a, b) { return o.low ? a.v - b.v : b.v - a.v; });
    out.push({ tier: w[0], sort: o.sort || 5, title: name + w[1], L: L });
  };
  Object.keys(S).forEach(function(k) {
    var t = k.split('|')[0], all = t === 'all', side = t === 'xi' || t === 'ha', q = all ? 20 : t === 'pos' ? 8 : 12, big = all || side || t === 'bi' || t === 'pos', wbig = all || side || t === 'wi';
    if (t !== 'wi') {
      rec(k, 'Most runs', function(a) { return a.r || null; }, { min: t === 'pos' ? 30 : 50, sort: 1 });
      if (big) rec(k, 'Best batting average', function(a) { return a.o >= q ? a.r / a.o : null; }, { show: one, sort: 2 });
      if (t !== 'bi') rec(k, 'Highest score', function(a) { return a.hs >= 0 ? a.hs + (a.hsNo ? 0.5 : 0) : null; }, { min: t === 'pos' ? 15 : 30, show: function(v, a) { return a.hs + (a.hsNo ? '*' : ''); }, sort: 4 });
    }
    if (t !== 'pos' && t !== 'bi') {
      rec(k, 'Most wickets', function(a) { return a.w || null; }, { min: 5, sort: 1 });
      if (wbig) rec(k, 'Best bowling average', function(a) { return a.w >= (all ? 30 : 15) ? a.rc / a.w : null; }, { low: true, show: one, sort: 2 });
      if (t !== 'wi') rec(k, 'Best bowling figures', function(a) { return a.bw >= 3 ? a.bw - a.br / 1000 : null; }, { show: function(v, a) { return a.bw + '/' + a.br; }, sort: 4 });
    }
    if (t !== 'pos' && t !== 'bi' && t !== 'wi') rec(k, 'Most catches', function(a) { return a.ct || null; }, { min: 3, sort: 3 });
    if (all || t === 'xi' || t === 'y') rec(k, 'Most games', function(a) { return a.g || null; }, { min: 8, sort: 3 });
    if (all || t === 'xi') {
      rec(k, 'Most sixes', function(a) { return a.s6 || null; }, { min: 5, sort: 4 }); rec(k, 'Most run outs in the field', function(a) { return a.ro || null; }, { min: 3, sort: 4 }); rec(k, 'Most stumpings', function(a) { return a.st || null; }, { min: 3, sort: 4 });
      rec(k, 'Fewest runs an over', function(a) { return a.b >= 600 ? 6 * a.rc / a.b : null; }, { low: true, show: function(v) { return v.toFixed(2); }, sort: 5 });
    }
    if (all) {
      rec(k, 'Most Man of the Match awards', function(a) { return a.mm || null; }, { min: 2, sort: 2 }); rec(k, 'Most fours', function(a) { return a.f4 || null; }, { min: 20 }); rec(k, 'Most fifties', function(a) { return a.f50 || null; }, { min: 2 }); rec(k, 'Most hundreds', function(a) { return a.f100 || null; }, { min: 2 });
      rec(k, 'Most five-wicket hauls', function(a) { return a.w5 || null; }, { min: 2 }); rec(k, 'Most maidens', function(a) { return a.md || null; }, { min: 20 }); rec(k, 'Most times not out', function(a) { return a.no || null; }, { min: 10 });
      rec(k, 'Fewest balls for each wicket', function(a) { return a.w >= 30 ? a.b / a.w : null; }, { low: true, show: one });
    }
  });
  if (DETAIL_READY && typeof sqPartnershipRows === 'function') {   // the biggest stand for each wicket belongs to both batters
    var W = {}; sqPartnershipRows().forEach(function(r) { if (!r.Wicket || !_pf2N(r.Runs)) return; (W[r.Wicket] = W[r.Wicket] || []).push(r); });
    Object.keys(W).forEach(function(w) {
      var L = []; W[w].sort(function(a, b) { return b.Runs - a.Runs; }).slice(0, 12).forEach(function(r) { var two = r.Pair.split(' & '); two.forEach(function(p, i) { if (!NOT_PLAYERS.has(p)) L.push({ p: p, v: r.Runs, show: r.Runs + (r.Unbroken ? '*' : ''), k: r.Date + r.Pair, mate: two[1 - i] }); }); });
      out.push({ tier: 2, sort: 4, title: 'Biggest stand for the ' + CF_NTH[w] + ' wicket', L: L, pair: true });
    });
  }
  return out;
}
// a player's best day with the bat or the ball, for anyone who isn't in a top five yet
function _cfDay(p) {
  var best = null, take = function(s, x) { if (!best || s > best.s) best = Object.assign({ s: s }, x); };
  CRICKET_DATA.batting.forEach(function(r) { if (r.Batter === p && r.Dismissal !== 'DNB' && r.Runs > 0) take(r.Runs + (wasNotOut(r) ? 0.5 : 0), { r: r, show: r.Runs + (wasNotOut(r) ? '*' : ''), t: r.Runs + (wasNotOut(r) ? ' not out' : r.Runs === 1 ? ' run' : ' runs') }); });
  CRICKET_DATA.bowling.forEach(function(r) { if (r.Bowler === p && r.Wickets > 0) take(r.Wickets * 20 - (+r.Runs || 0) / 5, { r: r, show: r.Wickets + '/' + r.Runs, t: r.Wickets + ' for ' + r.Runs }); });
  getSqFieldingRows().forEach(function(r) { if (r.Fielder === p && /^(caught|stump|run out)/i.test(r.Dismissal || '')) take(0.4, { r: r, show: '1', t: /^caught/i.test(r.Dismissal) ? 'A catch' : /^run/i.test(r.Dismissal) ? 'A run out' : 'A stumping' }); });
  if (best) return { kind: 'day', show: best.show, title: best.t + _cfOpp(best.r.Opponent), sub: best.r.Team + ' XI, ' + _shortDate(best.r.Date) };
  var x = hnNumbers().by[p]; return { kind: 'day', show: 'No. ' + x.n, title: 'Played for the ' + x.xi + ' XI' + _cfOpp(x.opp), sub: _shortDate(x.date) };
}
function cfAll() {
  if (CF.c && CF.c.src === CRICKET_DATA.matches && CF.c.det === DETAIL_READY) return CF.c;
  var by = {}, add = function(p, x) { (by[p] = by[p] || []).push(x); };
  _cfRecords().forEach(function(R) {
    var L = R.L, key = function(x) { return R.pair ? x.k : x.p; };
    L.slice(0, 14).forEach(function(x) {
      var above = new Set(), level = new Set(), next = null;
      L.forEach(function(y) { if (y.v === x.v) level.add(key(y)); });
      L.some(function(y) { if (y.v === x.v) return true; above.add(key(y)); return false; });
      if (above.size >= 5) return;
      if (!above.size && level.size === 1) {
        if (L.length < 2) return; next = L.filter(function(y) { return key(y) !== key(x); })[0]; if (!next) return;
        add(x.p, { kind: 'first', tier: R.tier, sort: R.sort, title: R.title, show: x.show, sub: R.pair ? 'with ' + x.mate : 'next best: ' + next.p + ', ' + next.show });
      } else if (R.tier < 4 && L.length >= 10) add(x.p, { kind: 'top', tier: R.tier, sort: R.sort, rank: above.size + 1, joint: level.size > 1, title: R.title, show: x.show, sub: (level.size > 1 ? 'joint ' : '') + CF_NTH[above.size + 1] + ' at the club' });
    });
  });
  var out = {}, n = { first: 0, top: 0, day: 0 };
  hnNumbers().list.forEach(function(x) {
    var L = by[x.p] || [], f = L.filter(function(c) { return c.kind === 'first'; }).sort(function(a, b) { return a.tier - b.tier || a.sort - b.sort; });
    if (!f.length) f = L.sort(function(a, b) { return a.rank - b.rank || a.tier - b.tier || a.sort - b.sort; });
    var seen = {}; f = f.filter(function(c) { return !seen[c.title] && (seen[c.title] = 1); });
    if (!f.length) f = [_cfDay(x.p)];
    out[x.p] = f; n[f[0].kind]++;
  });
  return (CF.c = { src: CRICKET_DATA.matches, det: DETAIL_READY, by: out, n: n });
}
var CF_SHARE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M5 11v9h14v-9"/></svg>';
function _cfHead(c) { return c.kind === 'day' ? 'Best day' : 'Claim to fame'; }
function cfStrip(p) {   // on a profile
  var c = (cfAll().by[p] || [])[0]; if (!c) return '';
  return '<section class="cf-strip"><button type="button" class="cf-in" data-n="' + _esc(p) + '" onclick="cfOpen(this.dataset.n)"><b>' + _esc(c.show) + '</b><span><small class="cf-k">' + _cfHead(c) + '</small><strong>' + _esc(c.title) + '</strong><small>' + _esc(_cfCap(c.sub)) + '</small></span></button>' +
    '<button type="button" class="pf2-share" data-n="' + _esc(p) + '" onclick="cfShare(this.dataset.n)" aria-label="Share ' + _cfHead(c).toLowerCase() + '">' + CF_SHARE + '</button></section>';
}
function _cfCap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function cfOpen(p) { showPage('claims'); updateURL({ page: 'claims', who: p || null }); renderClaims(); window.scrollTo(0, 0); }
function _cfSince(c) { return c.kind === 'day' ? c.sub : c.kind === 'top' ? _cfCap(c.sub) + ' since ' + firstSeason() : c.tier <= 2 ? 'First at Hessle since ' + firstSeason() : 'First at the club'; }
function _cfOne(p) {
  var L = cfAll().by[p], c = L[0], ph = photoFor(p), first = p.split(' ')[0];
  return '<section class="cf-card' + (ph ? '' : ' noph') + '"><div class="cf-top"><img src="logo.png" alt=""><span>Hessle CC No. ' + hnNumbers().by[p].n + '</span></div><h2>' + _esc(p) + '</h2>' + (ph ? '<img class="cf-ph" src="' + ph + '" alt="' + _esc(p) + '">' : '') +
    '<div class="cf-big"><b' + (c.show.length > 3 ? ' class="s"' : '') + '>' + _esc(c.show) + '</b><strong>' + _esc(c.title) + '</strong><small>' + _esc(_cfSince(c)) + '</small></div></section>' +
    '<button type="button" class="cf-go" data-n="' + _esc(p) + '" onclick="cfShare(this.dataset.n)">' + CF_SHARE + 'Share picture</button>' +
    (c.kind === 'day' ? '' : '<section class="st-card"><h3>' + (c.kind === 'first' ? 'Everything ' + (isMe(p) ? 'you’re' : _esc(first) + '’s') + ' first for' : 'In the top five') + (L.length > 10 ? ' <small>the best 10 of ' + L.length + '</small>' : '') + '</h3>' + L.slice(0, 10).map(function(x) { return '<div class="cf-li"><b>' + _esc(x.show) + '</b><span><strong>' + _esc(x.title) + '</strong><small>' + _esc(_cfCap(x.sub)) + '</small></span></div>'; }).join('') + '</section>') +
    '<button type="button" class="w-more" data-n="' + _esc(p) + '" onclick="sdOpenProfile(this.dataset.n)">' + (isMe(p) ? 'Your' : _esc(first) + '’s') + ' profile</button><button type="button" class="w-more" onclick="cfOpen()">See everyone’s</button>';
}
function _cfRow(p) { var c = cfAll().by[p][0]; return '<button type="button" class="hn-r cf-r' + meCls(p) + '" data-n="' + _esc(p) + '">' + _hbFace(p, c.kind === 'first' ? 'gold' : '') + '<span class="hn-t"><small>' + _esc(p) + meTag(p) + '</small><b>' + _esc(c.title) + '</b></span><span class="cf-v ' + c.kind + '"><b>' + _esc(c.show) + '</b>' + (c.kind === 'top' ? '<small>' + _esc(c.sub.replace(' at the club', '')) + '</small>' : '') + '</span></button>'; }
function _cfList() {
  var A = cfAll(), host = document.getElementById('cf-list'); if (!host) return;
  var q = CF.q.trim().toLowerCase(), P = _pf2Cache().all, names = Object.keys(A.by).sort(function(a, b) { var x = A.by[a][0], y = A.by[b][0]; return (x.tier || 9) - (y.tier || 9) || (P[b] || {}).games - (P[a] || {}).games || (a < b ? -1 : 1); });
  var sec = function(kind, title, n0) {
    var L = names.filter(function(p) { return A.by[p][0].kind === kind; }), open = CF.open[kind]; if (!L.length) return '';
    return '<section class="st-card"><h3>' + title + ' <small>' + L.length + ' player' + (L.length === 1 ? '' : 's') + '</small></h3>' + (open ? L : L.slice(0, n0)).map(_cfRow).join('') + (L.length > n0 ? '<button type="button" class="w-more" data-k="' + kind + '">' + (open ? 'Show fewer' : 'Show all ' + L.length) + '</button>' : '') + '</section>';
  };
  if (q) { var hit = names.filter(function(p) { return p.toLowerCase().indexOf(q) !== -1; }); host.innerHTML = '<section class="st-card"><h3>Found <small>' + hit.length + ' player' + (hit.length === 1 ? '' : 's') + '</small></h3>' + (hit.slice(0, 40).map(_cfRow).join('') || '<p class="fx-note">No player matches that.</p>') + '</section>'; }
  else host.innerHTML = sec('first', 'First at the club', 8) + sec('top', 'In the top five', 5) + sec('day', 'Best day', 5);
  host.querySelectorAll('[data-n]').forEach(function(b) { b.onclick = function() { cfOpen(b.dataset.n); }; });
  host.querySelectorAll('[data-k]').forEach(function(b) { b.onclick = function() { CF.open[b.dataset.k] = !CF.open[b.dataset.k]; _cfList(); }; });
}
function renderClaims() {
  var el = document.getElementById('cf'); if (!el || !hnNumbers().list.length) return;
  var who = getURLParam('who') || '', A = cfAll(); CF.shown = who;
  if (who && A.by[who]) { el.className = 'cf-single'; el.innerHTML = _cfOne(who); return; }
  el.className = ''; var me = meName();
  el.innerHTML = '<section class="wi-red cf-find"><h2>' + (me ? 'Yours: ' + _esc(A.by[me][0].title) : 'What’s yours?') + '</h2><p>' + A.n.first + ' players are first at the club for something.</p>' + (me ? '<button type="button" class="cf-go" onclick="cfOpen(meName())">See your card</button>' : '') +
    '<label class="sr-only" for="cfQ">Find a player</label><input id="cfQ" class="wi-q" type="search" autocomplete="off" placeholder="Find a player" value="' + _esc(CF.q) + '"></section><div id="cf-list"></div>';
  document.getElementById('cfQ').oninput = function() { CF.q = this.value; _cfList(); };
  _cfList();
}
// opened from a menu it's the list; from a link or Back it's whichever was in the address
onPageShown(function(name) { if (name !== 'claims') updateURL({ who: null }); else if (CF.shown !== (getURLParam('who') || '')) renderClaims(); });
// the picture: his photo, the number and what it's for
async function makeClaimCard(p) {
  try { await document.fonts.load('700 100px "Barlow Condensed"'); await document.fonts.load('800 40px Inter'); } catch (e) {}
  var x = cfAll().by[p][0], c = document.createElement('canvas'); c.width = 1080; c.height = 1350; var ctx = c.getContext('2d'), logo = await _logoImg(), src = photoFor(p);
  var ph = src && await new Promise(function(ok) { var i = new Image(); i.onload = function() { ok(i); }; i.onerror = function() { ok(null); }; i.src = src; });
  var g = ctx.createLinearGradient(0, 0, 500, 1350); g.addColorStop(0, '#8e1524'); g.addColorStop(0.55, '#45101a'); g.addColorStop(1, '#1b1216'); ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1350);
  ctx.strokeStyle = 'rgba(255,255,255,.035)'; ctx.lineWidth = 5; for (var s = -1350; s < 1080; s += 40) { ctx.beginPath(); ctx.moveTo(s, 1350); ctx.lineTo(s + 1350, 0); ctx.stroke(); }
  if (ph) { var h = 960, w = ph.width * h / ph.height; ctx.drawImage(ph, 1080 - w - 40, 1350 - h, w, h); }
  if (logo) ctx.drawImage(logo, 70, 64, logo.width * 96 / logo.height, 96);
  ctx.fillStyle = '#ffd7da'; ctx.font = '600 36px Inter, sans-serif'; ctx.fillText('Hessle CC No. ' + hnNumbers().by[p].n, logo ? 170 : 70, 126);
  ctx.fillStyle = '#fff'; _fit(ctx, p, 940, '800 {s}px Inter, sans-serif', 88); ctx.fillText(p, 70, 270);
  var max = ph ? 500 : 940, y = 850; _fit(ctx, x.show, max, '700 {s}px "Barlow Condensed", sans-serif', 380); ctx.fillText(x.show, 62, y);
  ctx.font = '800 58px Inter, sans-serif'; y += 95; y = _cfWrap(ctx, x.title, 70, y, max, 68);
  ctx.fillStyle = '#f3d3d6'; ctx.font = '500 36px Inter, sans-serif'; y = _cfWrap(ctx, _cfSince(x), 70, y + 10, max, 46);
  ctx.fillText(location.host.replace(/^www\./, ''), 70, 1290);
  return c;
}
function _cfWrap(ctx, text, x, y, max, lh) { var line = ''; text.split(' ').forEach(function(w) { var t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > max && line) { ctx.fillText(line, x, y); y += lh; line = w; } else line = t; }); if (line) { ctx.fillText(line, x, y); y += lh; } return y; }
async function cfShare(p) {
  var c = await makeClaimCard(p), x = cfAll().by[p][0], u = new URL(location.href); u.search = ''; u.searchParams.set('page', 'claims'); u.searchParams.set('who', p);
  _showCard(c, 'hessle-claim-' + p.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.png', p + ': ' + x.title + ' (' + x.show + ')', u.toString());
}
PAGE_RENDERERS.claims = ['renderClaims'];
