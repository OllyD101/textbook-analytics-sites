// ════ League files (docs/league/<season>-<xi>.json, written by pipeline/league_games.py): loading and reading ════
// A file: {season, xi, division_name, teams: {id: "Club – Team"}, games: [{id, d, h, a, res, inn: [{t, r, w, o, x, bat, bowl}], nosc?}]}
var _lgIdx = null, _lgIdxNow = null, _lgFiles = {};   // _lgIdxNow: the index once it has loaded, for code that can't wait
function _lgGet(name) {
  return fetch('league/' + name, { cache: 'no-cache' }).then(function(r) { return r.ok ? r.json() : null; }).catch(function() { return null; });
}
function lgLoadIndex() {
  if (!_lgIdx) _lgIdx = _lgGet('index.json').then(function(j) { if (!j || !j.files) { _lgIdx = null; return null; } _lgIdxNow = j; return j; });
  return _lgIdx;
}
function lgFile(season, xi) {
  var k = season + '-' + xi;
  if (!_lgFiles[k]) _lgFiles[k] = _lgGet(k + '.json').then(function(j) { if (!j || !j.games) { delete _lgFiles[k]; return null; } return j; });
  return _lgFiles[k];
}
// The league's own name for a division ("Division 1 Holderness"), from the league files' index; '' when not known (yet)
function lgIndexDiv(season, xi) {
  var f = ((_lgIdxNow && _lgIdxNow.files) || []).filter(function(f) { return String(f.season) === String(season) && f.xi === xi; })[0];
  return (f && f.division_name) || '';
}
function lgSeasonsWithFiles(idx, xi) {
  return ((idx && idx.files) || []).filter(function(f) { return f.xi === xi; }).map(function(f) { return String(f.season); })
    .sort().reverse();
}
var _LG_DASH = ' – ';
function lgClubOf(n) { n = String(n || ''); var i = n.lastIndexOf(_LG_DASH); return i === -1 ? n : n.slice(0, i); }
function lgXiOf(n) { n = String(n || ''); var i = n.lastIndexOf(_LG_DASH); if (i === -1) return ''; var m = /\b(\d+)(?:st|nd|rd|th)\b/i.exec(n.slice(i + 3)); return m ? m[1] + ({ 1: 'st', 2: 'nd', 3: 'rd' }[m[1]] || 'th') : ''; }
// which of a club's teams a name is: '3rd', 'sunday' ('Beverley Town CC – 3rd XI', a table row's xi '3rd XI'); '' when not given
function lgTeamLabel(n) { n = String(n || ''); var i = n.lastIndexOf(_LG_DASH), t = (i === -1 ? n : n.slice(i + 3)).replace(/\s*xi\s*$/i, '').trim().toLowerCase(); return i === -1 && !/\bxi\s*$/i.test(n) ? '' : t; }
function lgRowLabel(r) { return r && r.xi ? lgTeamLabel(r.xi) : ''; }
function lgIsHessle(n) { return _crestKey(lgClubOf(n)) === 'hessle'; }
// Play-Cricket's result text: "<club> - <team> - Won", "<club> - <team> won by …", "<club> - <team> - Conceded" (that side gave the game
// up), "Match tied", "Match drawn", "Abandoned", "Cancelled". Unreadable text gives nothing, never a guess.
function _lgNorm(t) { return String(t || '').toLowerCase().replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim(); }
function _lgSideIn(txt, g, teams) {
  var t = String(txt || ''), whole = _lgNorm(t);
  var exact = ['h', 'a'].filter(function(s) { return _lgNorm(teams[g[s]]) === whole; });
  if (exact.length === 1) return exact[0];
  var k = _crestKey(t.replace(/\s+-\s+(?:\d+(?:st|nd|rd|th)|[a-z]+)\s+xi\b.*$/i, '')),   // '- 2nd XI', and older results' '- An XI' or '- Sunday XI'
      xm = /\b(\d+(?:st|nd|rd|th))\s+xi\b/i.exec(t), x = xm ? xm[1].toLowerCase() : '';
  var hit = ['h', 'a'].filter(function(s) { var n = teams[g[s]] || ''; return _crestKey(lgClubOf(n)) === k && (!x || !lgXiOf(n) || lgXiOf(n) === x); });
  return hit.length === 1 ? hit[0] : null;
}
// "by 83 runs" / "by 4 wickets" from the scores, only when they show the win
function _lgMargin(g, s) {
  var inn = (g.inn || []).filter(function(i) { return i.r != null; }), o = s === 'h' ? 'a' : 'h';
  if (inn.length !== 2) return '';
  var w = inn.filter(function(i) { return i.t === g[s]; })[0], l = inn.filter(function(i) { return i.t === g[o]; })[0];
  if (!w || !l || w.r <= l.r) return '';
  if (inn[0] === w) { var d = w.r - l.r; return 'by ' + d + ' run' + (d === 1 ? '' : 's'); }
  if (w.w == null || w.w >= 10) return '';
  var k = 10 - w.w; return 'by ' + k + ' wicket' + (k === 1 ? '' : 's');
}
function lgResult(g, teams) {
  var res = String(g.res || ''), none = { win: null, kind: null, margin: '', con: null };
  teams = teams || {};
  var m = /^(.*?)\s*(?:-\s*)?\bwon\b\s*(.*)$/i.exec(res);
  if (m) {
    var s = _lgSideIn(m[1], g, teams);
    if (!s) return none;
    return { win: s, kind: s === 'h' ? 'W' : 'L', margin: /^by\b/i.test(m[2]) ? m[2].trim() : _lgMargin(g, s), con: null };
  }
  var c = /^(.*?)\s*(?:-\s*)?\bconceded\b/i.exec(res);
  if (c && c[1]) {
    var cs = _lgSideIn(c[1], g, teams);
    if (cs) { var ws = cs === 'h' ? 'a' : 'h'; return { win: ws, kind: ws === 'h' ? 'W' : 'L', margin: '', con: cs }; }
  }
  if (/\b(tied|tie|drawn|draw)\b/i.test(res)) return { win: null, kind: 'D', margin: '', con: null };
  if (/\b(abandoned|cancelled|canceled|no result|conceded)\b/i.test(res)) return { win: null, kind: 'A', margin: '', con: null };
  return none;
}
// The letter for one side ('h' or 'a') of a game, or null
function lgKindFor(r, side) {
  if (!r.kind) return null;
  if (r.kind === 'D' || r.kind === 'A') return r.kind;
  return r.win === side ? 'W' : 'L';
}
function lgTotalsOk(g) {
  return (g.inn || []).every(function(i) {
    if (!i.bat || !i.bat.length || i.r == null) return true;
    return i.bat.reduce(function(a, b) { return a + (b[2] || 0); }, 0) + (i.x || 0) === i.r;
  });
}
// The team's side in a game ('h'/'a'), by club key and XI
// With no XI given, a club with more than one side in the division matches none (never another side's results)
function lgSideOf(g, teams, club, xi) {
  var k = _crestKey(club), same = function(n) { return _crestKey(lgClubOf(n)) === k; };
  if (!xi && Object.keys(teams).filter(function(id) { return same(teams[id]); }).length > 1) return null;
  return ['h', 'a'].filter(function(s) { var n = teams[g[s]] || ''; return same(n) && (!xi || !lgXiOf(n) || lgXiOf(n) === xi); })[0] || null;
}
// "not out", "retired hurt", "retired" (but not "retired out")
function lgNotOut(how) { return /not out|^ret(?:ire)?d?\b(?!\s*out)/i.test(String(how || '').trim()); }
function lgNoInnings(how) { return /did not bat|^absent/i.test(String(how || '').trim()); }
function lgForm(file, club, xi) {
  if (!file) return [];
  return file.games.slice().sort(function(a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : a.id - b.id; }).map(function(g) {
    var s = lgSideOf(g, file.teams, club, xi); return s ? lgKindFor(lgResult(g, file.teams), s) : null;
  }).filter(Boolean).slice(-5);
}
