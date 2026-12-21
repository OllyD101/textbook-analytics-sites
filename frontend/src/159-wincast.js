// ════ WinCast: each side's chance of winning a live game (worked out by pipeline/wincast.py from the league's own
// completed games). A two-colour bar on live cards; on a live scorecard, the bar plus how the chance has moved. ════
function wcBar(nameL, pL, nameR, pR, meL, meR, big) {
  pL = Math.max(0, Math.min(100, Math.round(pL))); pR = 100 - pL;
  return '<div class="wcb' + (big ? ' big' : '') + '" role="img" aria-label="WinCast: ' + _esc(nameL) + ' ' + pL + '%, ' + _esc(nameR) + ' ' + pR + '%">' +
    '<div class="wcb-l" aria-hidden="true"><span class="wcb-t">WinCast</span><span class="wcb-n">' + _esc(nameL) + ' <b>' + pL + '%</b></span><span class="wcb-n r"><b>' + pR + '%</b> ' + _esc(nameR) + '</span></div>' +
    '<div class="wcb-bar" aria-hidden="true"><i class="wcb-a' + (meL ? ' me' : '') + '" style="width:' + pL + '%"></i><i class="wcb-b' + (meR ? ' me' : '') + '" style="width:' + pR + '%"></i></div></div>';
}
// A league live game's bar, sides in the card's order (batting first on the left)
function wcLeagueBar(g, big) {
  if (!g || !g.wc || (g.status !== 'live' && g.status !== 'innings break')) return '';
  var first = (g.inn || [])[0], L = first && first.t === g.a ? g.a : g.h, R = L === g.h ? g.a : g.h, T = g.teams;
  if (g.wc[L] == null) return '';
  return wcBar(lgShort(T[L] || '', T), g.wc[L], lgShort(T[R] || '', T), g.wc[R], lgIsHessle(T[L] || ''), lgIsHessle(T[R] || ''), big);
}
// How the chance has moved through the game: the home side's line from 100 (top) to 0, over the game's balls
function wcChart(wch, overs, top, bottom, split) {
  if (!wch || wch.length < 2) return '';
  var W = 320, H = 110, max = Math.max((overs || 45) * 12, wch[wch.length - 1][0]);
  var pts = wch.map(function(p) { return (p[0] / max * W).toFixed(1) + ',' + ((100 - p[1]) / 100 * H).toFixed(1); }).join(' ');
  return '<figure class="wcc"><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="WinCast through the game: ' + _esc(top) + ' ' + wch[wch.length - 1][1] + '% now">' +
    '<line x1="0" y1="' + H / 2 + '" x2="' + W + '" y2="' + H / 2 + '" class="wcc-mid"/>' + (split ? '<line x1="' + (split / max * W).toFixed(1) + '" y1="0" x2="' + (split / max * W).toFixed(1) + '" y2="' + H + '" class="wcc-inn"/>' : '') +
    '<polyline points="' + pts + '" class="wcc-line"/></svg><figcaption><span class="t">' + _esc(top) + ' ahead</span><span class="b">' + _esc(bottom) + ' ahead</span></figcaption></figure>';
}
// The chart in the bar's terms: the side batting first (the bar's left, blue) from 100 down to 0
function wcLeagueChart(g) {
  if (!g || !g.wch) return '';
  var first = (g.inn || [])[0], L = first && first.t === g.a ? g.a : g.h, R = L === g.h ? g.a : g.h, T = g.teams;
  var i0 = (g.inn || [])[0], split = (g.inn || []).length > 1 && i0 ? _lgBalls(i0.o) : (g.max_overs || 45) * 6;   // where the chase began
  return wcChart(g.wch.map(function(p) { return [p[0], L === g.h ? p[1] : 100 - p[1]]; }), g.max_overs, lgShort(T[L] || '', T), lgShort(T[R] || '', T), split);
}
function wcNote(n) { return n ? '<p class="wc-note">WinCast: each side’s chance of winning, from ' + Number(n).toLocaleString('en-GB') + ' league games since 2022. It moves with each score update.</p>' : ''; }
