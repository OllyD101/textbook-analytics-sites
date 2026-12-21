// ════ League › Results: every game in the division, newest first, grouped by date, with a filter by club ════
function _lgMsg(body, txt, retry) {
  body.innerHTML = '<div class="lgx-empty"><p>' + _esc(txt) + '</p>' + (retry ? '<button type="button" class="btn-secondary" onclick="renderLg()">Try again</button>' : '') + '</div>';
}
// Shared by Results and Leaders: draws the file for the chosen season and XI, or says why there isn't one
function _lgWithFile(body, req, y, xi, draw) {
  body.innerHTML = '<div class="lgx-empty"><p>Loading…</p></div>';
  lgLoadIndex().then(function(idx) {
    if (req !== LG.req) return;
    if (!idx) return _lgMsg(body, "League results haven't been fetched yet.");
    var ss = lgSeasonsWithFiles(idx, xi);
    if (ss.indexOf(String(y)) === -1) {
      var first = ss[ss.length - 1];
      return _lgMsg(body, first && String(y) < first ? 'League results start in ' + first + '.' : 'League results for ' + y + " haven't been fetched yet.");
    }
    return lgFile(y, xi).then(function(f) {
      if (req !== LG.req) return;
      if (!f) return _lgMsg(body, "Couldn't load the " + y + ' results.', true);
      draw(f, idx);
    });
  });
}
function _lgDay(d) {
  var t = new Date(d + 'T12:00:00');
  return isNaN(t) ? d : t.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}
function lgSetClub(k) { LG.club = k; renderLg(); }
function _lgResults(body, req) {
  _lgWithFile(body, req, LG.y, LG.m, function(f) {
    var ids = Object.keys(f.teams), clubs = {};
    ids.forEach(function(id) { var c = lgClubOf(f.teams[id]), k = _crestKey(c); if (!clubs[k]) clubs[k] = { k: k, n: lgIsHessle(f.teams[id]) ? 'Hessle' : lgShort(c, {}), t: f.teams[id], me: lgIsHessle(f.teams[id]) }; });
    var list = Object.keys(clubs).map(function(k) { return clubs[k]; }).sort(function(a, b) { return (b.me - a.me) || a.n.localeCompare(b.n); });
    if (LG.club && !clubs[LG.club]) LG.club = '';
    var chip = function(k, label, badge) { return '<button type="button" class="' + (LG.club === k ? 'on' : '') + '" aria-pressed="' + (LG.club === k) + '" onclick="lgSetClub(\'' + k + '\')">' + (badge || '') + '<span>' + _esc(label) + '</span></button>'; };
    var chips = '<div class="lgr-clubs hs" role="group" aria-label="Club">' + chip('', 'All clubs') + list.map(function(c) { return chip(c.k, c.n, _lgBadge(c.t)); }).join('') + '</div>';
    var gs = lgSortGames(f.games, f.teams).filter(function(g) {
      return !LG.club || [g.h, g.a].some(function(id) { return _crestKey(lgClubOf(f.teams[id])) === LG.club; });
    });
    var html = '', day = '';
    gs.forEach(function(g) {
      if (g.d !== day) { day = g.d; html += '<h3 class="lgr-day">' + _esc(_lgDay(g.d)) + '</h3>'; }
      html += _lgGameCard(g, f);
    });
    body.innerHTML = chips + (html || '<div class="lgx-empty"><p>No games for this club yet.</p></div>');
  });
}
