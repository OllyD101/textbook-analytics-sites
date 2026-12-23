// ════ League › Results: every game in the division, newest first, grouped by date, with a filter by club ════
function _lgMsg(body, txt, retry) {
  body.innerHTML = '<div class="lgx-empty"><p>' + _esc(txt) + '</p>' + (retry ? '<button type="button" class="btn-secondary" onclick="renderLg()">Try again</button>' : '') + '</div>';
}
// Shared by Results and Leaders: draws the file for the chosen season and XI, or says why there isn't one
function _lgWithFile(body, req, y, xi, draw) {
  if (_lgPre(xi, y)) return _lgMsg(body, typeof lgLiveGames === 'function' && lgLiveGames(xi).length ? 'The first ' + y + ' results show here once today’s games finish.' : 'No ' + y + ' games played yet.');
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
    // 20 games at a time: a division's season is about 130, which was 23 screens on a phone. LG.of says whose count it is.
    var of = [LG.y, LG.m, LG.club].join('|'); if (LG.of !== of) { LG.of = of; LG.shown = 20; }
    var list20 = function() {
      var html = '', day = '', left = gs.length - LG.shown;
      gs.slice(0, LG.shown).forEach(function(g) {
        if (g.d !== day) { day = g.d; html += '<h3 class="lgr-day">' + _esc(_lgDay(g.d)) + '</h3>'; }
        html += _lgGameCard(g, f);
      });
      return html + (left > 0 ? '<button type="button" class="show-more-btn lgr-more">Show ' + Math.min(20, left) + ' more of ' + left + '</button>' : '');
    };
    var h2h = LG.club && LG.club !== 'hessle' && ids.some(function(id) { return lgIsHessle(f.teams[id]); }) ? '<div class="lgr-h2h" id="lgr-h2h"></div>' : '';
    body.innerHTML = chips + h2h + '<div class="lgr-list">' + (list20() || '<div class="lgx-empty"><p>No games for this club yet.</p></div>') + '</div>';
    body.querySelector('.lgr-list').addEventListener('click', function(e) { if (e.target.closest('.lgr-more')) { LG.shown += 20; this.innerHTML = list20(); } });
    if (h2h) _lgH2HStrip(req, LG.y, LG.m, LG.club, clubs[LG.club]);
    var cr = body.querySelector('.lgr-clubs'), con = cr && cr.querySelector('.on');   // the chosen club's chip in view
    if (con) cr.scrollLeft = Math.max(0, con.offsetLeft - cr.offsetLeft - 8);
  });
}

// Hessle (this XI) against one club: this season's results as boxes, and a tally over the last five seasons
function _lgH2HStrip(req, y, xi, club, c) {
  lgLoadIndex().then(function(idx) {
    var ss = lgSeasonsWithFiles(idx, xi).filter(function(s) { return s <= String(y); }).slice(0, 5);
    return Promise.all(ss.map(function(s) { return lgFile(s, xi); }));
  }).then(function(fs) {
    var el = document.getElementById('lgr-h2h'); if (req !== LG.req || !el) return;
    var t = { W: 0, L: 0, D: 0, A: 0 }, now = [];
    (fs || []).filter(Boolean).forEach(function(q) {
      lgSortGames(q.games).reverse().forEach(function(g) {
        var hs = ['h', 'a'].filter(function(s) { return lgIsHessle(q.teams[g[s]]); })[0]; if (!hs) return;
        if (_crestKey(lgClubOf(q.teams[g[hs === 'h' ? 'a' : 'h']])) !== club) return;
        var k = lgKindFor(lgResult(g, q.teams), hs); if (!k) return;
        t[k]++; if (String(q.season) === String(y)) now.push(k);
      });
    });
    var parts = [];
    if (t.W) parts.push('won ' + t.W); if (t.L) parts.push('lost ' + t.L); if (t.D) parts.push('drawn or tied ' + t.D); if (t.A) parts.push(t.A + ' abandoned');
    el.innerHTML = '<div class="lgr-h2h-in">' + _lgBadge('Hessle CC') + '<b>Hessle v ' + _esc(c ? c.n : '') + '</b>' + (c ? _lgBadge(c.t) : '') + '</div>' +
      '<div class="lgr-h2h-row"><small>' + _esc(String(y)) + '</small>' + (now.length ? _lgFormBoxes(now) : '<small>no games</small>') + '</div>' +
      '<p>Last 5 seasons: ' + (parts.length ? parts.join(', ') : 'no games') + '</p>';
  });
}
