// ════ League › a game's scorecard: a sheet from the bottom on phones, a centred panel on laptops ════
var _LGC = { g: null, f: null, i: 0, from: null };
function _lgcDialog() {
  var d = document.getElementById('lgc');
  if (d) return d;
  d = document.createElement('dialog');
  d.id = 'lgc'; d.className = 'lgc'; d.setAttribute('aria-label', 'Scorecard');
  d.addEventListener('click', function(e) { if (e.target === d) lgCloseCard(); });   // a tap outside the sheet
  d.addEventListener('close', function() { var b = _LGC.from, k = _LGC.fromKey; _LGC.from = null; _LGC.fromKey = '';
    if (b && !document.contains(b) && k) b = document.querySelector('.lgr-sc[onclick*="\'' + k + '\'"]');   // a live list redrawn while the sheet was open
    _LGP.cur = null; _LGC.live = null; if (b && document.contains(b)) b.focus(); });
  document.body.appendChild(d);
  return d;
}
function lgOpenCard(id, btn, season, xiIn) {   // xiIn: the division's XI when opened from outside the League page
  _LGC.live = null;
  var y = season || LG.y, xi = xiIn || LG.m;
  lgFile(y, xi).then(function(f) {
    var g = f && f.games.filter(function(q) { return q.id === id; })[0];
    if (!g) return;
    var d0 = document.getElementById('lgc');
    _LGC.g = g; _LGC.f = f; _LGC.i = 0; _LGC.xi = xi;
    var inside = !!(d0 && d0.open && btn && d0.contains(btn));
    if (!inside) _LGC.from = btn || document.activeElement;   // opened from inside the sheet: focus goes back to the first opener
    _LGC.back = inside && _LGP.cur ? _LGP.cur : null;   // opened from a player's card: offer the way back
    var d = _lgcDialog(); d.setAttribute('aria-label', 'Scorecard');   // the sheet is shared (a club's preview names itself)
    _lgcDraw();
    if (!d.open) { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } }
    var s = d.querySelector('.lgc-sheet'); if (s) s.scrollTop = 0;
    var x = d.querySelector('.lgc-x'); if (x) x.focus();
  });
}
function lgCloseCard() { var d = document.getElementById('lgc'); if (d && d.open) d.close(); }
function lgCardInns(i) { _LGC.i = i; _lgcDraw(); }
function _lgcHow(b) {
  var how = String(b[4] || ''), bw = b[5] ? String(b[5]) : '';
  if (!how || lgNotOut(how) || lgNoInnings(how) || /^retired/i.test(how)) return how;
  if (/^b$|^bowled$/i.test(how)) return 'b ' + bw;
  return how + (bw && !/run out/i.test(how) ? ' · b ' + bw : '');
}
function lgProfileName(n) {   // the site's profile name for a Hessle player, or '' (exact, then ignoring case and spaces; never a guess between two)
  var o = [].slice.call(document.querySelectorAll('#profileSelect option')).map(function(x) { return x.value; }).filter(Boolean);
  if (o.indexOf(n) !== -1) return n;
  var k = String(n || '').toLowerCase().replace(/\s+/g, ' ').trim(), m = o.filter(function(x) { return x.toLowerCase().replace(/\s+/g, ' ').trim() === k; });
  return m.length === 1 ? m[0] : '';
}
function lgProfile(n) {
  _LGC.from = null; lgCloseCard(); sdOpenProfile(n);
  var h = document.querySelector('#page-profiles h1, #page-profiles h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }   // focus moves with the page
}
function _lgcName(n, me) {
  var pn = me ? lgProfileName(n) : '';
  return pn ? '<button type="button" class="lgc-prof" data-p="' + _esc(pn) + '" onclick="lgProfile(this.dataset.p)">' + _esc(n) + '</button>' : _esc(n);
}
var _LGC_ME = '<span class="crest lgc-me"><img src="logo.png" alt="Hessle"></span>';
function _lgcDraw() {
  var d = _lgcDialog(), g = _LGC.g, f = _LGC.f, T = f.teams, r = lgResult(g, T), sh = function(id) { return _esc(lgShort(T[id] || '', T)); };
  var hd = sh(g.h), aw = sh(g.a);
  var lv = _LGC.live && _LGC.live.status !== 'result' ? _LGC.live : null;   // a game still being played
  var title = r.win ? sh(g[r.win]) + ' beat ' + sh(g[r.win === 'h' ? 'a' : 'h']) : hd + ' v ' + aw + (lv ? ' ' + _LGL_TAG : '');
  var sub = lv ? lgLiveLine(lv) + (lv.updated ? ' · updated ' + _ago(lv.updated) : '') : r.con ? _esc(lgShort(T[g[r.con]] || '', T)) + ' conceded' : r.win ? (r.margin ? 'Won ' + _esc(r.margin) : 'Won') : _esc(g.res || 'Result to follow');
  var inns = (g.inn || []).filter(function(i) { return i.bat && i.bat.length || i.bowl && i.bowl.length; });
  var i = inns[_LGC.i] || inns[0], other = i ? (i.t === g.h ? g.a : g.h) : '';
  var tot = function(q) { return q.r == null ? '–' : q.r + (q.w != null && q.w < 10 ? '/' + q.w : ' all out') + (q.o ? ' · ' + _esc(q.o) + ' ov' : ''); };
  var tabs = '<div class="lgc-inns" role="group" aria-label="Innings">' + inns.map(function(q, k) {
    return '<button type="button" aria-pressed="' + (q === i) + '" class="' + (q === i ? 'on' : '') + '" onclick="lgCardInns(' + k + ')">' + _lgBadge(T[q.t] || '') + '<span><small>' + sh(q.t) + '</small><b>' + tot(q) + '</b></span></button>';
  }).join('') + '</div>';
  var body = '';
  if (i) {
    var batMe = lgIsHessle(T[i.t] || ''), bowlMe = lgIsHessle(T[other] || '');
    body = '<h3 class="lgc-sh">' + _lgBadge(T[i.t] || '') + sh(i.t) + ' batting</h3><div class="lgc-bat"><div class="lgc-row lgc-hd"><span>Batter</span><span>R</span><span>B</span></div>' +
      i.bat.map(function(b) {
        return '<div class="lgc-row"><span class="lgc-who"><span class="lgc-nm">' + _lgcName(b[0], batMe) + (batMe ? _LGC_ME : '') + '</span><small' + (lv && lgNotOut(b[4]) ? ' class="lgc-in">batting' : '>' + _esc(_lgcHow(b))) + '</small></span><b>' + (b[2] == null ? '' : b[2] + (lgNotOut(b[4]) ? '*' : '')) + '</b><span>' + (b[3] == null ? '' : b[3]) + '</span></div>';
      }).join('') + (i.x != null ? '<div class="lgc-row lgc-x2"><span>Extras</span><b>' + i.x + '</b><span></span></div>' : '') + '</div>' +
      (i.bowl && i.bowl.length ? '<h3 class="lgc-sh">' + _lgBadge(T[other] || '') + sh(other) + ' bowling</h3><div class="lgc-bowl"><div class="lgc-row lgc-hd"><span>Bowler</span><span>O</span><span>M</span><span>R</span><span>W</span></div>' +
        i.bowl.map(function(b) { return '<div class="lgc-row"><span class="lgc-nm">' + _lgcName(b[0], bowlMe) + (bowlMe ? _LGC_ME : '') + '</span><span>' + _esc(b[2]) + '</span><span>' + (b[3] == null ? '' : b[3]) + '</span><span>' + (b[4] == null ? '' : b[4]) + '</span><b>' + (b[5] == null ? '' : b[5]) + '</b></div>'; }).join('') + '</div>' : '');
  }
  var mc = '';
  var hx = lgIsHessle(T[g.h] || '') ? g.h : lgIsHessle(T[g.a] || '') ? g.a : '';
  if (hx) {
    var xi = lgXiOf(T[hx]) || _LGC.xi || LG.m, m = (CRICKET_DATA.matches || []).filter(function(q) { return q.Date === g.d && q.Team === xi; })[0];
    if (m) mc = '<button type="button" class="lgc-mc" onclick="lgCloseCard();openMatchCentre(\'' + m.Date + '\',\'' + m.Team + '\',\'' + _stQ(m.Opponent) + '\')">Open Hessle’s full match centre</button>';
  }
  var div = f.division_name ? ' · ' + _esc(f.division_name) : '';
  var back = _LGC.back ? '<button type="button" class="lgc-back" onclick="lgOpenPlayer(\'' + _LGC.back.id + '\')">' + _stIco('<path d="M15 6l-6 6 6 6"/>', 16) + 'Back to ' + _esc(_LGC.back.name) + '</button>' : '';
  d.innerHTML = '<div class="lgc-sheet">' + back + '<div class="lgc-head"><button type="button" class="lgc-x" aria-label="Close scorecard" onclick="lgCloseCard()">' + _stIco('<path d="M6 6l12 12M18 6 6 18"/>', 18) + '</button>' +
    '<div class="lgc-vs">' + _lgBadge(T[g.h] || '') + '<span>v</span>' + _lgBadge(T[g.a] || '') + '</div><p class="lgc-meta">' + _esc(_lgDay(g.d)) + div + ' · at ' + hd + '</p><h2>' + title + '</h2><p class="lgc-res' + (r.win ? ' won' : '') + '">' + sub + '</p></div>' +
    (_LGC.live && typeof wcLeagueBar === 'function' && (lv || (_LGC.live.wch || []).length > 1) ? (lv ? wcLeagueBar(lv, true) : '') + wcLeagueChart(_LGC.live) + wcNote(_LGC.live.wcn, _LGC.live.wcf) : '') +   // a finished game keeps its WinCast chart
    tabs + '<div class="lgc-body">' + body + mc + '</div></div>';
}
