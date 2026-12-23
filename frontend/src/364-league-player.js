// ════ League › a player's card: their batting and bowling in the shown span, and every game they played ════
function _lgpFig(lbl, v, k) { return '<div data-k="' + k + '"><b>' + _esc(String(v)) + '</b><small>' + lbl + '</small></div>'; }
function lgOpenPlayer(id, btn) {
  var files = (_LGP.files || []).slice(), p = lgLeaderStats(files).filter(function(q) { return String(q.id) === String(id); })[0];
  if (!p) return;
  var rows = [];
  files.forEach(function(f) {
    f.games.forEach(function(g) {
      var bat = null, bowl = null, mine = '';
      (g.inn || []).forEach(function(i) {
        (i.bat || []).forEach(function(b) { if (String(b[1]) === String(id) && !lgNoInnings(b[4])) { bat = b; mine = i.t; } });
        (i.bowl || []).forEach(function(b) { if (String(b[1]) === String(id)) { bowl = b; mine = mine || (i.t === g.h ? g.a : g.h); } });
      });
      if (!mine) { (g.inn || []).forEach(function(i) { (i.bat || []).forEach(function(b) { if (String(b[1]) === String(id)) mine = i.t; }); }); }
      if (mine && !g.nosc) rows.push({ g: g, f: f, bat: bat, bowl: bowl, opp: mine === g.h ? g.a : g.h });
    });
  });
  rows.sort(function(a, b) { return a.g.d < b.g.d ? 1 : a.g.d > b.g.d ? -1 : 0; });
  var five = (LG.span || 'season') === 'five';
  var span = five ? 'Last 5 seasons' : LG.y + (files[0] && files[0].division_name ? ' · ' + files[0].division_name : '');
  var bl = p.inns ? '<h3 class="lgc-sh">Batting</h3><div class="lgp-figs lgp-bat">' + _lgpFig('Inns', p.inns, 'inns') + _lgpFig('Runs', p.runs, 'runs') + _lgpFig('HS', p.hs + (p.hsNo ? '*' : ''), 'hs') +
    _lgpFig('Avg', _lgAvg(p.runs, p.outs), 'avg') + _lgpFig('SR', p.rBalls ? (p.rRuns / p.rBalls * 100).toFixed(1) : '–', 'sr') + _lgpFig('50s / 100s', p.f50 + ' / ' + p.h100, 'f50') + '</div>' : '';
  var wl = p.balls ? '<h3 class="lgc-sh">Bowling</h3><div class="lgp-figs lgp-bowl">' + _lgpFig('Overs', _lgOvers(p.balls), 'overs') + _lgpFig('Wkts', p.wkts, 'wkts') + _lgpFig('Best', p.bw >= 0 ? p.bw + '/' + p.br : '–', 'best') +
    _lgpFig('Avg', _lgAvg(p.bRuns, p.wkts), 'avg') + _lgpFig('Econ', (p.bRuns / p.balls * 6).toFixed(2), 'econ') + _lgpFig('5w', p.fivew, 'fivew') + '</div>' : '';
  var gl = '<h3 class="lgc-sh">Games</h3><div class="lgp-games">' + rows.map(function(o) {
    var T = o.f.teams, b = o.bat, w = o.bowl;
    var bt = b ? (b[2] == null ? '–' : _esc(String(b[2])) + (lgNotOut(b[4]) ? '*' : '')) + (b[3] ? ' <small>(' + _esc(String(b[3])) + ')</small>' : '') : '<small>did not bat</small>';
    var wt = w ? _esc(String(w[5] || 0)) + '/' + _esc(String(w[4] || 0)) + ' <small>(' + _esc(String(w[2] || '').replace(/\.0$/, '')) + ')</small>' : '';
    var nc = !lgTotalsOk(o.g) ? '<small class="lgp-nc" title="The batting and extras don’t add up to the total. The game still counts.">card doesn’t add up</small>' : '';
    var dt = new Date(o.g.d + 'T12:00:00'), ds = isNaN(dt) ? o.g.d : dt.toLocaleDateString('en-GB', five ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
    return '<div class="lgp-g" data-d="' + _esc(o.g.d) + '"><span class="lgp-d">' + _esc(ds) + '</span><span class="lgp-o">' + _lgBadge(T[o.opp] || '') + '<span>v ' + _esc(lgShort(T[o.opp] || '', T)) + '</span></span>' +
      '<span class="lgp-b">' + bt + (wt ? '<br>' + wt : '') + nc + '</span>' + (lgHasCard(o.g) ? '<button type="button" class="lgr-sc" onclick="lgOpenCard(' + o.g.id + ',this,\'' + String(o.f.season).replace(/[^0-9]/g, '') + '\',\'' + String(o.f.xi || '').replace(/[^0-9a-z]/gi, '') + '\')">Scorecard</button>' : '<span></span>') + '</div>';
  }).join('') + '</div>';
  var d = _lgcDialog(); d.setAttribute('aria-label', 'Scorecard');
  if (!d.open) _LGC.from = btn || document.activeElement;
  _LGC.live = null;
  _LGP.cur = { id: String(id).replace(/[^0-9a-z]/gi, ''), name: p.name };
  var pn = lgIsHessle(p.team) ? lgProfileName(p.name) : '';
  d.innerHTML = '<div class="lgc-sheet"><div class="lgc-head"><button type="button" class="lgc-x" aria-label="Close" onclick="lgCloseCard()">' + _stIco('<path d="M6 6l12 12M18 6 6 18"/>', 18) + '</button>' +
    '<div class="lgp-top">' + _lgBadge(p.team).replace('lg-cr', 'lg-cr lgp-cr') + '<div><h2>' + _esc(p.name) + '</h2><p class="lgc-meta">' + _esc(lgShort(p.team, {})) + ' · ' + _esc(span) + '</p></div></div>' + (pn ? '<button type="button" class="lgp-prof" data-p="' + _esc(pn) + '" onclick="lgProfile(this.dataset.p)">Open full Hessle profile</button>' : '') + '</div>' + bl + wl + gl + '</div>';
  if (!d.open) { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } }
  var s = d.querySelector('.lgc-sheet'); if (s) s.scrollTop = 0;
  var x = d.querySelector('.lgc-x'); if (x) x.focus();
}
