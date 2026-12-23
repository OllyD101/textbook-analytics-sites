// ════ League live: "If it finished now" — the division's table with today's games added, by the league's points rules ════
// Win 10, tie 5. The losing side gets a bonus: batting second, 4 for 90%+ of the first innings score, 2 for 75–90%;
// bowling second, 4 for taking 8–9 wickets, 2 for 6–7. Weather (abandoned, cancelled): 4 each. Conceded: the other
// side gets 10 if at least two other games in the division were completed that day, else 4; the side conceding 0.
var LG_PTS = { win: 10, tie: 5, wash: 4 };
function _lgBonus(g, loser) {
  var inn = (g.inn || []).filter(function(i) { return i.r != null; }); if (inn.length < 2) return 0;
  if (inn[1].t === loser) { var p = inn[0].r ? inn[1].r / inn[0].r : 0; return p >= 0.9 ? 4 : p >= 0.75 ? 2 : 0; }   // batted second
  var w = inn[1].w || 0; return w >= 8 ? 4 : w >= 6 ? 2 : 0;                                                       // bowled second
}
// {teamId: {pts, k}} for one game, or null when it can't be called yet (not started, first innings still going)
function lgGamePoints(g, others) {
  var T = g.teams, out = {}, G = _lgLiveG(g), set = function(id, pts, k) { out[id] = { pts: pts, k: k }; };
  if (g.status === 'result') {
    var r = lgResult(G, T);
    if (r.con) {
      var done = (others || []).filter(function(o) { if (o.key === g.key || o.status !== 'result') return false; var q = lgResult(_lgLiveG(o), o.teams); return !q.con && (q.kind === 'W' || q.kind === 'L' || /\btie/i.test(o.res)); }).length;
      set(g[r.win], done >= 2 ? LG_PTS.win : LG_PTS.wash, 'W'); set(g[r.con], 0, 'L'); return out;
    }
    if (r.win) { var lose = r.win === 'h' ? 'a' : 'h'; set(g[r.win], LG_PTS.win, 'W'); set(g[lose], _lgBonus(G, g[lose]), 'L'); return out; }
    if (/\btie/i.test(g.res)) { set(g.h, LG_PTS.tie, 'T'); set(g.a, LG_PTS.tie, 'T'); return out; }
    if (r.kind === 'A' || r.kind === 'D') { set(g.h, LG_PTS.wash, 'A'); set(g.a, LG_PTS.wash, 'A'); return out; }
    return null;
  }
  if (g.status === 'live' && g.chase && (g.inn || []).length === 2) {   // as it stands, the side batting first is ahead
    var chasing = g.chase.batting, first = chasing === g.h ? g.a : g.h;
    set(first, LG_PTS.win, 'W'); set(chasing, _lgBonus(G, chasing), 'L'); return out;
  }
  return null;
}
// The table row for a league-file team name: same club and (when the row names one) the same XI; one match or none
function _lgRowFor(rows, name) {
  var k = _crestKey(lgClubOf(name)), x = lgXiOf(name);
  var m = rows.filter(function(r) { var rx = _lgTeamXi(r); return _crestKey(_lgTeamClub(r)) === k && (!rx || !x || rx === x); });
  return m.length === 1 ? m[0] : null;
}
function lgProjected(xi) {
  var y = _lgToday().slice(0, 4), rows = _lgRows(xi, y);
  if (!rows.length) return null;
  var gs = LG_LIVE.filter(function(g) { return g.xi === xi; }), add = {}, any = false;
  var tableAt = Date.parse(String(window._leagueUpdated || '').replace(' UTC', 'Z').replace(' ', 'T')) || 0;
  gs.forEach(function(g) {
    if (g.status === 'result' && tableAt && Date.parse(g.updated) < tableAt) return;   // finished before the table was last fetched: already in it
    var pts = lgGamePoints(g, gs); if (!pts) return;
    var rs = {}; Object.keys(pts).forEach(function(id) { rs[id] = _lgRowFor(rows, g.teams[id]); });
    if (Object.keys(rs).some(function(id) { return !rs[id]; })) return;   // a side not found in the table: leave the game out, never guess
    Object.keys(pts).forEach(function(id) { var r = rs[id]; (add[r.pos + r.team] = add[r.pos + r.team] || []).push(pts[id]); any = true; });
  });
  if (!any) return null;
  var out = rows.map(function(r) { var a = add[r.pos + r.team] || []; return { r: r, old: r.pos, pts: r.pts + a.reduce(function(s, q) { return s + q.pts; }, 0), plus: a.reduce(function(s, q) { return s + q.pts; }, 0), playing: a.length > 0 }; });
  out.sort(function(a, b) { return (b.pts - a.pts) || (a.old - b.old); });
  out.forEach(function(o, i) { o.pos = i + 1; });
  return out;
}
function _lgProjHTML(xi) {
  var p = lgProjected(xi); if (!p) return '';
  return '<section class="lgl-proj" aria-label="If it finished now"><h3>If it finished now</h3><div class="lgl-pt">' + p.map(function(o) {
    var mv = o.old - o.pos, r = o.r;
    return '<div class="lgl-pr' + (r.isHessle ? ' me' : '') + '"><span class="lgl-pp">' + o.pos + '</span>' + _lgCrest(r) + '<span class="lgl-pn">' + _esc(_lgName(r)) + '</span>' +
      '<span class="lgl-pplus">' + (o.playing ? '+' + o.plus : '') + '</span><b>' + o.pts + '</b><span class="lgl-pm ' + (mv > 0 ? 'up' : mv < 0 ? 'down' : '') + '">' + (mv > 0 ? '▲' + mv : mv < 0 ? '▼' + (-mv) : '') + '</span></div>';
  }).join('') + '</div><p>Win 10, tie 5, a losing bonus of up to 4, rained off 4 each. The table before today plus today’s scores as they stand; it changes as they come in.</p></section>';
}
