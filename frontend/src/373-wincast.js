// Each club's main colour (and a second one for when two clubs clash), picked from its badge. Hessle is the site's red.
var CREST_COLOURS = {
  'ajax': ['#d22b2b', '#e0c040'], 'barton': ['#e0b84a', '#8a5a9a'], 'beverley-town': ['#4fa3d1', '#8a6ab0'], 'brandesburton': ['#e0952e', '#b0b0b0'],
  'carlton-towers': ['#3c62c0', '#e0b040'], 'cherry-burton': ['#c0392b', '#b0b070'], 'cottingham': ['#3f9a63', '#f0d070'], 'dalton-holme': ['#1e90f0', '#b0b0b0'],
  'drax': ['#d03535', '#e0b040'], 'driffield-town': ['#4a68b8', '#e2a94a'], 'eastrington': ['#9aa0a6', '#d0d0d0'], 'gilberdyke': ['#1f9d55', '#e0c040'],
  'goole-town': ['#4a78c0', '#b08050'], 'hensall': ['#2f9a6e', '#d0b090'], 'hornsea': ['#4f8a5a', '#d0d0d0'], 'hull-strikers': ['#f0e020', '#d0d0d0'],
  'hull-zingari': ['#9a4fb0', '#e0c040'], 'humbleton': ['#5a5ac0', '#9aa0a6'], 'hutton-cranswick': ['#f0e020', '#1e90f0'], 'kirkella': ['#3f9a63', '#d0b050'],
  'londesborough-park': ['#4f9a8a', '#d0d0d0'], 'middleton-nd': ['#4a5fe0', '#d0b050'], 'ncce': ['#e0405f', '#d0d0d0'], 'newport': ['#b52445', '#f0d010'],
  'north-ferriby': ['#d05050', '#d0d0d0'], 'old-hymerians': ['#c0b070', '#5a7ad0'], 'patrington': ['#a0a040', '#d0d0d0'], 'pelican': ['#4a5fb0', '#d0a030'],
  'skirlaugh': ['#4a6fd0', '#f0b050'], 'snainton': ['#5f9f5f', '#d0d0d0'], 'south-cave': ['#f0b020', '#d0d0d0'], 'south-holderness': ['#9aa0a6', '#d0d0d0'],
  'stamford-bridge': ['#3f9a63', '#e0952e'], 'sutton': ['#5a5fd0', '#e0952e'], 'swanland': ['#8aaa5a', '#e0d0a0'], 'travelling-exiles': ['#e04a7a', '#40b0e0'],
  'walkington': ['#4a7ab0', '#d0d0d0'], 'welton': ['#b52445', '#e0c040'], 'woodhouse-grange': ['#5a5fa0', '#d0d0d0'], 'yapham': ['#d02a2a', '#d0d0d0']
};
var WC_HESSLE = '#e5484d', WC_NONE = '#8b949e';
function _wcCols(name) {
  if (lgIsHessle(name) || _crestKey(lgClubOf(name)) === 'hessle') return [WC_HESSLE, '#f0f0f0'];
  var f = typeof crestFor === 'function' ? crestFor(lgClubOf(name)) : null;
  return (f && CREST_COLOURS[f]) || [WC_NONE, '#d0d0d0'];
}
function clubColour(name) { return _wcCols(name)[0]; }
function _wcRGB(h) { var n = parseInt(String(h).slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
// The two sides' colours; when they're too alike, the second side uses its other colour (or grey)
function wcPair(nameL, nameR) {
  var a = _wcCols(nameL), b = _wcCols(nameR), d = function(x, y) { var p = _wcRGB(x), q = _wcRGB(y); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]); };
  var alt = function(keep, other) { return d(keep, other[1]) >= 120 ? other[1] : (d(keep, WC_NONE) >= 120 ? WC_NONE : '#f0f0f0'); };
  if (d(a[0], b[0]) >= 120) return [a[0], b[0]];
  return b[0] === WC_HESSLE ? [alt(b[0], a), b[0]] : [a[0], alt(a[0], b)];   // Hessle always keeps its red
}
// ════ WinCast: each side's chance of winning a live game (worked out by pipeline/wincast.py from the league's own
// completed games). A two-colour bar on live cards; on a live scorecard, the bar plus how the chance has moved. ════
function wcBar(nameL, pL, nameR, pR, meL, meR, big, colL, colR) {
  pL = Math.max(0, Math.min(100, Math.round(pL))); pR = 100 - pL;
  var cs = colL ? [colL, colR] : wcPair(nameL, nameR);
  return '<div class="wcb' + (big ? ' big' : '') + '" role="img" aria-label="WinCast: ' + _esc(nameL) + ' ' + pL + '%, ' + _esc(nameR) + ' ' + pR + '%">' +
    '<div class="wcb-l" aria-hidden="true"><span class="wcb-t">WinCast</span><span class="wcb-n">' + _esc(nameL) + ' <b>' + pL + '%</b></span><span class="wcb-n r"><b>' + pR + '%</b> ' + _esc(nameR) + '</span></div>' +
    '<div class="wcb-bar" aria-hidden="true"><i class="wcb-a" style="width:' + pL + '%;background:' + cs[0] + '"></i><i class="wcb-b" style="width:' + pR + '%;background:' + cs[1] + '"></i></div></div>';
}
// A league live game's bar, sides in the card's order (batting first on the left)
function wcLeagueBar(g, big) {
  if (!g || !g.wc || (g.status !== 'live' && g.status !== 'innings break')) return '';
  var first = (g.inn || [])[0], L = first && first.t === g.a ? g.a : g.h, R = L === g.h ? g.a : g.h, T = g.teams;
  if (g.wc[L] == null) return '';
  var cs = wcPair(T[L] || '', T[R] || '');
  return wcBar(lgShort(T[L] || '', T), g.wc[L], lgShort(T[R] || '', T), g.wc[R], lgIsHessle(T[L] || ''), lgIsHessle(T[R] || ''), big, cs[0], cs[1]);
}
// How the chance has moved through the game: the home side's line from 100 (top) to 0, over the game's balls
function wcChart(wch, overs, top, bottom, split, col) {
  if (!wch || wch.length < 2) return '';
  var W = 320, H = 110, max = Math.max((overs || 45) * 12, wch[wch.length - 1][0]);
  var pts = wch.map(function(p) { return (p[0] / max * W).toFixed(1) + ',' + ((100 - p[1]) / 100 * H).toFixed(1); }).join(' ');
  return '<figure class="wcc"><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="WinCast through the game: ' + _esc(top) + ' ' + wch[wch.length - 1][1] + '% now">' +
    '<line x1="0" y1="' + H / 2 + '" x2="' + W + '" y2="' + H / 2 + '" class="wcc-mid"/>' + (split ? '<line x1="' + (split / max * W).toFixed(1) + '" y1="0" x2="' + (split / max * W).toFixed(1) + '" y2="' + H + '" class="wcc-inn"/>' : '') +
    '<polyline points="' + pts + '" class="wcc-line"' + (col ? ' style="stroke:' + col + '"' : '') + '/></svg><figcaption><span class="t">' + _esc(top) + ' ahead</span><span class="b">' + _esc(bottom) + ' ahead</span></figcaption></figure>';
}
// The chart in the bar's terms: the side batting first (the bar's left, blue) from 100 down to 0
function wcLeagueChart(g) {
  if (!g || !g.wch) return '';
  var first = (g.inn || [])[0], L = first && first.t === g.a ? g.a : g.h, R = L === g.h ? g.a : g.h, T = g.teams;
  var i0 = (g.inn || [])[0], split = (g.inn || []).length > 1 && i0 ? _lgBalls(i0.o) : (g.max_overs || 45) * 6;   // where the chase began
  return wcChart(g.wch.map(function(p) { return [p[0], L === g.h ? p[1] : 100 - p[1]]; }), g.max_overs, lgShort(T[L] || '', T), lgShort(T[R] || '', T), split, wcPair(T[L] || '', T[R] || '')[0]);
}
function wcNote(n, from) { return n ? '<p class="wc-note">WinCast: each side’s chance of winning, from ' + Number(n).toLocaleString('en-GB') + ' league games' + (from ? ' since ' + _esc(String(from)) : '') + ', recent seasons counting most. It moves with each score update.</p>' : ''; }
