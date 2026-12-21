// ════ League files (docs/league/<season>-<xi>.json, written by pipeline/league_games.py): loading and reading ════
// A file: {season, xi, division_name, teams: {id: "Club – Team"}, games: [{id, d, h, a, res, inn: [{t, r, w, o, x, bat, bowl}], nosc?}]}
var _lgIdx = null, _lgFiles = {};
function _lgGet(name) {
  return fetch('league/' + name, { cache: 'no-cache' }).then(function(r) { return r.ok ? r.json() : null; }).catch(function() { return null; });
}
function lgLoadIndex() {
  if (!_lgIdx) _lgIdx = _lgGet('index.json').then(function(j) { if (!j || !j.files) { _lgIdx = null; return null; } return j; });
  return _lgIdx;
}
function lgFile(season, xi) {
  var k = season + '-' + xi;
  if (!_lgFiles[k]) _lgFiles[k] = _lgGet(k + '.json').then(function(j) { if (!j || !j.games) { delete _lgFiles[k]; return null; } return j; });
  return _lgFiles[k];
}
function lgSeasonsWithFiles(idx, xi) {
  return ((idx && idx.files) || []).filter(function(f) { return f.xi === xi; }).map(function(f) { return String(f.season); })
    .sort().reverse();
}
var _LG_DASH = ' – ';
function lgClubOf(n) { n = String(n || ''); var i = n.lastIndexOf(_LG_DASH); return i === -1 ? n : n.slice(0, i); }
function lgXiOf(n) { n = String(n || ''); var i = n.lastIndexOf(_LG_DASH); if (i === -1) return ''; var m = /\b(\d+)(?:st|nd|rd|th)\b/i.exec(n.slice(i + 3)); return m ? m[1] + ({ 1: 'st', 2: 'nd', 3: 'rd' }[m[1]] || 'th') : ''; }
function lgIsHessle(n) { return _crestKey(lgClubOf(n)) === 'hessle'; }
// Play-Cricket's result text: "<club> - <team> won by …", "<club> - <team> - Won by …", "Match tied", "Match drawn", "Abandoned", "Cancelled",
// "<club> conceded". Unreadable text gives nothing, never a guess.
function _lgSideIn(txt, g, teams) {
  var t = String(txt || ''), k = _crestKey(t.replace(/\s+-\s+\d+(?:st|nd|rd|th)\s+xi\b.*$/i, '')), xm = /\b(\d+(?:st|nd|rd|th))\s+xi\b/i.exec(t), x = xm ? xm[1].toLowerCase() : '';
  var hit = ['h', 'a'].filter(function(s) { var n = teams[g[s]] || ''; return _crestKey(lgClubOf(n)) === k && (!x || !lgXiOf(n) || lgXiOf(n) === x); });
  return hit.length === 1 ? hit[0] : null;
}
function lgResult(g, teams) {
  var res = String(g.res || ''), none = { win: null, kind: null, margin: '' };
  var m = /^(.*?)\s*(?:-\s*)?\bwon\b\s*(.*)$/i.exec(res);
  if (m) {
    var s = _lgSideIn(m[1], g, teams || {});
    if (!s) return none;
    return { win: s, kind: s === 'h' ? 'W' : 'L', margin: /^by\b/i.test(m[2]) ? m[2].trim() : '' };
  }
  if (/\b(tied|tie|drawn|draw)\b/i.test(res)) return { win: null, kind: 'D', margin: '' };
  if (/\b(abandoned|cancelled|canceled|no result|conceded)\b/i.test(res)) return { win: null, kind: 'A', margin: '' };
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
