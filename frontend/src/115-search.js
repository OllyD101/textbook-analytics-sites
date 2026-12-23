// ============================================================
// SEARCH INDEX — every player, club, season and page, for the search on Home.
// ============================================================
var _searchIndex = null;

function _buildSearchIndex() {
  // every page by its section ("Stats › Bowling"), with a few words people search for
  var pages = [], more = { trends: ' (bat first, home & away, NRR, close games)', watch: ' (live streams & replays)', league: ' (tables, results, leaders)' };
  NAV_SECTIONS.forEach(function(sec) { sec.pages.forEach(function(p, i) {
    pages.push({ label: sec.pages.length > 1 ? sec.label + ' \u203a ' + sec.names[i] + (more[p] || '') : sec.label + (more[p] || ''), page: p });
  }); });
  pages.push({ label: 'Records \u203a Awards \u203a Season Awards', page: 'seasonawards' }, { label: 'Records \u203a Awards \u203a WAR Leaderboard', page: 'warleaderboard' });
  Object.keys(NAV_KIDS).forEach(function(k) { var of = NAV_KIDS[k].of, sec = navSection(navSectionOf(of)); pages.push({ label: sec.label + ' \u203a ' + sec.names[sec.pages.indexOf(of)] + ' \u203a ' + NAV_KIDS[k].name, page: k }); });
  var playerNames = clubPlayers();
  var opponentNames = Array.from(new Set(CRICKET_DATA.matches.map(function(m) { return m.Opponent; }))).sort();

  var items = [];
  pages.forEach(function(p) { items.push({ type: 'Page', label: p.label, page: p.page }); });
  playerNames.forEach(function(n) { items.push({ type: 'Player', label: n }); });
  opponentNames.forEach(function(n) { items.push({ type: 'Opponent', label: n }); });
  var seen = {}; opponentNames.forEach(function(n) { seen[_crestKey(n)] = 1; });
  _gsTableClubs().forEach(function(n) { var k = _crestKey(n); if (k && !seen[k]) { seen[k] = 1; items.push({ type: 'Club', label: n }); } });   // clubs in our divisions we've never played
  Array.from(new Set(CRICKET_DATA.matches.map(function(m) { return String(m.Date).slice(0, 4); }))).sort().reverse()
    .forEach(function(y) { items.push({ type: 'Season', label: y + ' season', year: y }); });
  if (typeof _gsLeague !== 'undefined' && _gsLeague && _gsLeague.ready) Array.prototype.push.apply(items, _gsLeague.add || []);   // the index is rebuilt when the detail data arrives: keep the league players
  return items;
}

// clubs in the league tables we follow (this season's and last season's)
function _gsTableClubs() {
  var out = [], add = function(rows) { (rows || []).forEach(function(r) { if (!r.isHessle) out.push(String(r.team || '').replace(/\s+\d+(?:st|nd|rd|th)(?:\s+xi)?$/i, '')); }); };
  try {
    _lgXIs().forEach(function(x) { add(_lgRows(x, leagueCurrentYear(x) || _lgCur())); });
    var ys = Object.keys(LEAGUE_HISTORY || {}).sort().reverse().slice(0, 2); ys.forEach(function(y) { Object.keys(LEAGUE_HISTORY[y]).forEach(function(x) { add(LEAGUE_HISTORY[y][x].rows); }); });
  } catch (e) {}
  return out;
}
// league players: read from this season's and last season's league files the first time anyone searches, then added to the index
var _gsLeague = null;
function gsLeagueLoad(done) {
  if (_gsLeague) { if (_gsLeague.ready) { if (done) done(); } else if (done) _gsLeague.wait.push(done); return; }
  _gsLeague = { ready: false, wait: done ? [done] : [], files: [] };
  lgLoadIndex().then(function(idx) {
    if (!idx) return [];
    var ys = Array.from(new Set(idx.files.map(function(f) { return String(f.season); }))).sort().reverse().slice(0, 2);
    return Promise.all(idx.files.filter(function(f) { return ys.indexOf(String(f.season)) !== -1; }).map(function(f) { return lgFile(f.season, f.xi); }));
  }).catch(function() { return []; }).then(function(fs) {
    fs = (fs || []).filter(Boolean); _gsLeague.files = fs;
    if (!fs.length) { var w0 = _gsLeague.wait; _gsLeague = null; w0.forEach(function(f) { try { f(); } catch (e) {} }); return; }   // offline: try again next time
    if (!_searchIndex) _searchIndex = _buildSearchIndex();
    var mine = {}; _searchIndex.forEach(function(x) { if (x.type === 'Player') mine[x.label.toLowerCase()] = 1; });
    var add = _gsLeague.add = lgLeaderStats(fs).filter(function(p) { return p.name && !lgIsHessle(p.team) && !mine[String(p.name).toLowerCase()]; })
      .map(function(p) { return { type: 'League player', label: p.name, id: p.id, team: lgShort(p.team, {}) + (lgXiOf(p.team) ? ' ' + lgXiOf(p.team) + ' XI' : '') }; });
    Array.prototype.push.apply(_searchIndex, add);
    _gsLeague.ready = true; var w = _gsLeague.wait; _gsLeague.wait = []; w.forEach(function(f) { try { f(); } catch (e) {} });
  });
}
// The one search is the box on Home: it answers questions and finds players, clubs, seasons and pages. Every other way in
// (the box at the top, the phone menu, Stat Query when it isn't a stats question) brings you here.
function openSearch(text) {
  showPage('overview');
  var q = document.getElementById('hbQ'); if (!q) return;
  if (text) { q.value = text; hbAnswer(); } else q.focus();
  window.scrollTo(0, 0);
}

