// ════ What's new: what changed each gameweek, the run and wicket races, and "This is me" (home page) ════
// Everything here is worked out from CRICKET_DATA: an item is "the state before a gameweek" against "the state after it".
// The thresholds are here so they can be tuned.
var WN = { maxLatest: 8, maxOlder: 4, perPlayer: 2, raceGapRuns: 20, raceGapWkts: 3, ratingMin: 8.5, fantasyBig: 60, top: 10, raceShow: 5, offSeasonDays: 21 };

function _wnIso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
// a match belongs to the most recent Saturday on or before it (as Fantasy and the Streaks page count weekends)
function wnGameweek(iso) { return _skWeekend(iso); }
// the last date in the gameweek: the Monday after its Saturday (bank holiday Mondays)
function wnGwEnd(gw) { var d = _isoDay(gw); d.setDate(d.getDate() + 2); return _wnIso(d); }
function wnSinceYear() { return CRICKET_DATA.matches.reduce(function(a, m) { return !a || m.Date < a ? m.Date : a; }, '').slice(0, 4); }
function _wnOrd(n) { return n + sdOrd(n); }
function _wnMc(r) { return 'openMatchCentre(' + JSON.stringify(r.Date) + ',' + JSON.stringify(r.Team) + ',' + JSON.stringify(r.Opponent) + ')'; }
function _wnInGw(date, gw) { return date >= gw && date <= wnGwEnd(gw); }

// season runs and wickets up to a date: [{name, value, pos}], most first, equal values share a position
function wnRaces(season, upto) {
  var tot = function(rows, who, val) {
    var o = {};
    rows.forEach(function(r) {
      if (r.Date.slice(0, 4) !== season || r.Date > upto || !r[who] || NOT_PLAYERS.has(r[who])) return;
      var v = val(r); if (typeof v === 'number' && v > 0) o[r[who]] = (o[r[who]] || 0) + v;
    });
    var a = Object.keys(o).map(function(n) { return { name: n, value: o[n] }; }).sort(function(x, y) { return y.value - x.value || (x.name < y.name ? -1 : x.name > y.name ? 1 : 0); });
    a.forEach(function(x, i) { x.pos = i && a[i - 1].value === x.value ? a[i - 1].pos : i + 1; });
    return a;
  };
  return {
    runs: tot(CRICKET_DATA.batting, 'Batter', function(r) { return r.Runs; }),
    wkts: tot(CRICKET_DATA.bowling, 'Bowler', function(r) { return r.Wickets; })
  };
}

// performances in a gameweek that entered a whole-club, all-time top 10 (as it stood at the end of that gameweek)
function wnRecordItems(gw) {
  var D = CRICKET_DATA, end = wnGwEnd(gw), Y = wnSinceYear(), out = [];
  var byDate = function(a, b) { return a.Date < b.Date ? -1 : a.Date > b.Date ? 1 : 0; };
  // equal performances share a place, and say "Equal" (as the races share a position)
  var lead = function(rank, tied) { return (tied ? 'Equal ' : '') + (rank === 1 ? (tied ? 'best' : 'Best') : _wnOrd(rank) + '-best') + ' since ' + Y + ': '; };
  var list = function(rows, cmp, fmt) {
    var all = rows.filter(function(r) { return r.Date <= end; }).sort(function(a, b) { return cmp(a, b) || byDate(a, b); }), rank = 0;
    for (var i = 0; i < all.length; i++) {
      if (!i || cmp(all[i - 1], all[i])) rank = i + 1;
      if (rank > WN.top) break;
      var tied = (i > 0 && !cmp(all[i - 1], all[i])) || (i + 1 < all.length && !cmp(all[i + 1], all[i]));
      if (_wnInGw(all[i].Date, gw)) out.push(fmt(all[i], rank, tied));
    }
  };
  var item = function(r, text, players) { return { gw: gw, src: r.Date, type: 'record', players: players, text: text, link: _wnMc(r) }; };
  var notOut = function(r) { return /not out/i.test(r.Dismissal || '') ? '*' : ''; };

  list(D.batting.filter(function(r) { return typeof r.Runs === 'number' && r.Batter && !NOT_PLAYERS.has(r.Batter); }),
    function(a, b) { return b.Runs - a.Runs; },
    function(r, k, t) { return item(r, lead(k, t) + r.Runs + notOut(r) + ' by ' + r.Batter + ' v ' + r.Opponent + ' (' + r.Team + ' XI)', [r.Batter]); });
  list(D.bowling.filter(function(r) { return typeof r.Wickets === 'number' && r.Wickets > 0 && r.Bowler && !NOT_PLAYERS.has(r.Bowler); }),
    function(a, b) { return b.Wickets - a.Wickets || (a.Runs || 0) - (b.Runs || 0); },
    function(r, k, t) { return item(r, lead(k, t) + r.Wickets + '/' + (r.Runs || 0) + ' by ' + r.Bowler + ' v ' + r.Opponent + ' (' + r.Team + ' XI)', [r.Bowler]); });
  list(D.matches.filter(function(m) { return typeof m['Runs Scored'] === 'number'; }),
    function(a, b) { return b['Runs Scored'] - a['Runs Scored']; },
    function(m, k, t) { return item(m, lead(k, t) + 'a ' + m.Team + ' XI total of ' + m['Runs Scored'] + ' v ' + m.Opponent, []); });

  if (typeof DETAIL_READY === 'undefined' || DETAIL_READY) {
    var ps = (D.partnerships || []).filter(function(r) { return typeof r.Runs === 'number' && !NOT_PLAYERS.has(r.Batter1) && !NOT_PLAYERS.has(r.Batter2); });
    var stand = function(r) { return r.Runs + (r.Unbroken ? '*' : ''); };
    var shown = [];
    list(ps, function(a, b) { return b.Runs - a.Runs; },
      function(r, k, t) { shown.push(r); return item(r, lead(k, t) + 'a stand of ' + stand(r) + ' by ' + r.Batter1 + ' and ' + r.Batter2 + ' v ' + r.Opponent, [r.Batter1, r.Batter2]); });
    for (var w = 1; w <= 10; w++) {
      var best = ps.filter(function(r) { return r.Wicket === w && r.Date <= end; }).sort(function(a, b) { return b.Runs - a.Runs || byDate(a, b); })[0];
      if (best && _wnInGw(best.Date, gw) && shown.indexOf(best) < 0)
        out.push(item(best, 'Best ' + _wnOrd(w) + ' wicket stand since ' + Y + ': ' + stand(best) + ' by ' + best.Batter1 + ' and ' + best.Batter2 + ' v ' + best.Opponent, [best.Batter1, best.Batter2]));
    }
  }
  return out;
}

function _wnAnd(names) { return names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0]; }
function _wnDayBefore(iso) { var d = _isoDay(iso); d.setDate(d.getDate() - 1); return _wnIso(d); }
function _wnLatestIn(gw, rows, who, name) {   // latest date in a gameweek on which a player appears in rows
  return rows.reduce(function(a, r) { return _wnInGw(r.Date, gw) && (!name || r[who] === name) && r.Date > a ? r.Date : a; }, '');
}

// run race and wicket race moves in a gameweek: a new leader, moving into the top 3, a close race at the top
function _wnRaceItems(gw) {
  var season = gw.slice(0, 4), b4 = wnRaces(season, _wnDayBefore(gw)), now = wnRaces(season, wnGwEnd(gw)), out = [];
  [['runs', 'run race', 'batting', 'Batter', WN.raceGapRuns, 'run'], ['wkts', 'wicket race', 'bowling', 'Bowler', WN.raceGapWkts, 'wicket']].forEach(function(k) {
    var before = b4[k[0]], after = now[k[0]], link = "showPage('" + k[2] + "')";
    if (!after.length) return;
    var src = function(n) { return _wnLatestIn(gw, CRICKET_DATA[k[2]], k[3], n) || _wnLatestIn(gw, CRICKET_DATA.matches); };
    var add = function(players, text) { out.push({ gw: gw, src: src(players[0]), type: 'race', players: players, text: text, link: link }); };
    if (before.length) {
      var wasPos = {}; before.forEach(function(x) { wasPos[x.name] = x.pos; });
      if (after[0].name !== before[0].name && after[0].value > before[0].value && !(after[1] && after[1].value === after[0].value)) add([after[0].name], after[0].name + ' moves top of the ' + k[1] + ' (' + after[0].value + ')');
      after.forEach(function(x, i) {
        if (i === 0 || x.pos > 3 || (wasPos[x.name] && wasPos[x.name] <= 3)) return;
        add([x.name], x.name + ' moves up to ' + _wnOrd(x.pos) + ' in the ' + k[1] + ' (' + x.value + ')');
      });
    }
    if (after.length > 1) {
      var gap = after[0].value - after[1].value;
      if (gap > 0 && gap < k[4]) add([after[0].name, after[1].name], after[0].name + ' leads ' + after[1].name + ' by ' + gap + ' ' + k[5] + (gap === 1 ? '' : 's') + ' in the ' + k[1]);
    }
  });
  return out;
}

// player streaks within a season: innings in double figures, games with a wicket
function _wnStreakItems(gw) {
  var season = gw.slice(0, 4), end = wnGwEnd(gw), start = _wnDayBefore(gw), out = [];
  var kinds = [
    { rows: 'batting', who: 'Batter', ok: function(r) { return typeof r.Runs === 'number' && r.Dismissal !== 'DNB'; }, test: function(r) { return r.Runs >= 10; },
      now: function(n, c) { return n + ' has ' + c + ' innings in a row in double figures'; }, ended: function(n, c) { return n + "'s run of " + c + ' innings in double figures ended'; } },
    { rows: 'bowling', who: 'Bowler', ok: function(r) { return typeof r.Wickets === 'number'; }, test: function(r) { return r.Wickets > 0; },
      now: function(n, c) { return n + ' has taken a wicket in ' + c + ' games in a row'; }, ended: function(n, c) { return n + "'s run of " + c + ' games with a wicket ended'; } }
  ];
  kinds.forEach(function(k) {
    var by = {};
    CRICKET_DATA[k.rows].forEach(function(r) { if (r.Date.slice(0, 4) === season && r.Date <= end && r[k.who] && !NOT_PLAYERS.has(r[k.who]) && k.ok(r)) (by[r[k.who]] = by[r[k.who]] || []).push(r); });
    var state = function(upto) {   // each player's best and current run, and the season's longest, up to a date
      var s = { p: {}, max: 0 };
      Object.keys(by).forEach(function(n) {
        var rows = by[n].filter(function(r) { return r.Date <= upto; }).sort(function(a, b) { return a.Date < b.Date ? -1 : a.Date > b.Date ? 1 : 0; });
        if (!rows.length) return;
        var r = _skRuns(rows, k.test); s.p[n] = { best: r.best, cur: r.cur, rows: rows }; if (r.best.n > s.max) s.max = r.best.n;
      });
      return s;
    };
    var before = state(start), after = state(end);
    Object.keys(after.p).forEach(function(n) {
      var cur = after.p[n].cur;
      if (cur.n >= 3 && cur.n >= after.max && _wnInGw(cur.to.Date, gw))
        out.push({ gw: gw, src: cur.to.Date, type: 'streak', players: [n], text: k.now(n, cur.n), link: "showPage('streaks')" });
      var was = before.p[n];
      if (was && was.cur.n >= 3 && was.cur.n >= before.max) {
        var broke = after.p[n].rows.filter(function(r) { return _wnInGw(r.Date, gw); })[0];
        if (broke && !k.test(broke)) out.push({ gw: gw, src: broke.Date, type: 'streak', players: [n], text: k.ended(n, was.cur.n), link: "showPage('streaks')" });
      }
    });
  });
  return out;
}

// a player's best match rating this season, when it's a big one
function _wnRatingItems(gw) {
  var season = gw.slice(0, 4), end = wnGwEnd(gw), rows = allRatings().filter(function(x) { return x.m.Date.slice(0, 4) === season && x.m.Date <= end; }), best = {}, out = [];
  rows.forEach(function(x) { if (!best[x.name] || x.r > best[x.name]) best[x.name] = x.r; });
  rows.forEach(function(x) {
    if (!_wnInGw(x.m.Date, gw) || x.r < WN.ratingMin || x.r < best[x.name]) return;
    out.push({ gw: gw, src: x.m.Date, type: 'rating', players: [x.name], text: x.name + ' rated ' + x.r.toFixed(1) + ' v ' + x.m.Opponent + ', their best this season so far', link: _wnMc(x.m) });
  });
  return out;
}

function _wnFantasyItems(gw, fantasy) {
  var pts = fantasy && fantasy.gameweeks && fantasy.gameweeks[gw]; if (!pts) return [];
  var src = _wnLatestIn(gw, CRICKET_DATA.matches), link = "location.href='fantasy.html'";
  var a = Object.keys(pts).map(function(n) { return { n: n, p: pts[n] }; }).filter(function(x) { return x.p > 0; }).sort(function(x, y) { return y.p - x.p || (x.n < y.n ? -1 : 1); });
  if (!a.length) return [];
  var tops = a.filter(function(x) { return x.p === a[0].p; }).map(function(x) { return x.n; });
  var out = [{ gw: gw, src: src || gw, type: 'fantasy', players: tops, link: link,
    text: (tops.length > 1 ? 'Joint top fantasy scorers this week: ' : 'Top fantasy scorer this week: ') + _wnAnd(tops) + ', ' + a[0].p + ' points' }];
  a.slice(tops.length).filter(function(x) { return x.p >= WN.fantasyBig; }).forEach(function(x) {
    out.push({ gw: gw, src: src || gw, type: 'fantasy', players: [x.n], text: x.n + ' scored ' + x.p + ' fantasy points', link: link });
  });
  return out;
}

// one line per match in the gameweek, with the best rating in it
function _wnGameItems(gw) {
  var ratings = allRatings();
  return CRICKET_DATA.matches.filter(function(m) { return _wnInGw(m.Date, gw); })
    .sort(function(a, b) { return XI_ORDER.indexOf(a.Team) - XI_ORDER.indexOf(b.Team) || (a.Date < b.Date ? -1 : 1); })
    .map(function(m) {
      var verb = m.Result === 'W' ? ' beat ' : m.Result === 'L' ? ' lost to ' : m.Result === 'T' ? ' tied with ' : m.Result === 'D' ? ' drew with ' : ' v ';
      var margin = m.Result === 'W' || m.Result === 'L' ? _mcMargin(m) : '';
      var top = ratings.filter(function(x) { return x.m === m; }).sort(function(a, b) { return b.r - a.r; })[0];
      return { gw: gw, src: m.Date, type: 'game', players: top ? [top.name] : [],
        text: m.Team + ' XI' + verb + m.Opponent + (margin ? ' ' + margin : '') + (top ? '. Best rating: ' + top.name + ' ' + top.r.toFixed(1) : ''), link: _wnMc(m) };
    });
}

// how the season finished: the two race winners and the season's best rating
function _wnSeasonItems(season, gw) {
  var r = wnRaces(season, season + '-12-31'), out = [], src = _wnLatestIn(gw, CRICKET_DATA.matches) || gw;
  [['runs', 'run race', 'batting'], ['wkts', 'wicket race', 'bowling']].forEach(function(k) {
    var tops = r[k[0]].filter(function(x) { return x.pos === 1; }).map(function(x) { return x.name; }); if (!tops.length) return;
    out.push({ gw: gw, src: src, type: 'season', players: tops, text: _wnAnd(tops) + ' finished ' + (tops.length > 1 ? 'joint ' : '') + 'top of the ' + k[1] + ' with ' + r[k[0]][0].value, link: "showPage('" + k[2] + "')" });
  });
  var best = allRatings().filter(function(x) { return x.m.Date.slice(0, 4) === season; }).sort(function(a, b) { return b.r - a.r; })[0];
  if (best) out.push({ gw: gw, src: best.m.Date, type: 'season', players: [best.name], text: best.name + ' rated ' + best.r.toFixed(1) + ' v ' + best.m.Opponent + ', the best of the season', link: _wnMc(best.m) });
  return out;
}

var _WN_CACHE = null;   // the work for each gameweek, kept until the data, the partnership data, the fantasy file or the season state changes
var WN_TYPE_ORDER = ['season', 'record', 'race', 'streak', 'rating', 'fantasy'];
// opts: {today: 'YYYY-MM-DD', seen: newest match date already seen or null, me: player name or null, fantasy: fantasy-gw.json or null}
function wnFeed(opts) {
  opts = opts || {};
  var last = CRICKET_DATA.matches.reduce(function(a, m) { return /^[WLDT]$/.test(m.Result || '') && m.Date > a ? m.Date : a; }, '');
  var season = last.slice(0, 4), today = opts.today || _wnIso(new Date());
  var off = !last || (_isoDay(today) - _isoDay(last)) / 864e5 > WN.offSeasonDays;
  var gws = Array.from(new Set(CRICKET_DATA.matches.filter(function(m) { return m.Date.slice(0, 4) === season; }).map(function(m) { return wnGameweek(m.Date); }))).sort().reverse();
  if (off) gws = gws.slice(0, 1);
  var me = opts.me || null, fan = opts.fantasy || null, det = typeof DETAIL_READY === 'undefined' || DETAIL_READY;
  var C = _WN_CACHE;
  if (!C || C.src !== CRICKET_DATA.matches || C.det !== det || C.fan !== fan || C.off !== off) C = _WN_CACHE = { src: CRICKET_DATA.matches, det: det, fan: fan, off: off, gw: {} };
  var copy = function(a) { return a.map(function(i) { var o = {}; for (var k in i) o[k] = i[k]; return o; }); };
  var weeks = gws.map(function(gw, wi) {
    var c = C.gw[gw] || (C.gw[gw] = {
      items: [].concat(off ? _wnSeasonItems(season, gw) : [], wnRecordItems(gw), off ? [] : _wnRaceItems(gw), _wnStreakItems(gw), _wnRatingItems(gw), _wnFantasyItems(gw, fan)),
      games: _wnGameItems(gw) });
    var items = copy(c.items);
    items.forEach(function(i) { i.isMe = !!me && i.players.indexOf(me) >= 0; });
    items.sort(function(a, b) { return (b.isMe - a.isMe) || (WN_TYPE_ORDER.indexOf(a.type) - WN_TYPE_ORDER.indexOf(b.type)) || (a.src < b.src ? 1 : a.src > b.src ? -1 : 0); });
    var cap = wi === 0 ? WN.maxLatest : WN.maxOlder, per = {}, kept = [];
    items.forEach(function(i) {
      if (i.type === 'season') { kept.push(i); return; }
      if (kept.filter(function(x) { return x.type !== 'season'; }).length >= cap) return;
      if (i.players.some(function(p) { return p !== me && (per[p] || 0) >= WN.perPlayer; })) return;
      i.players.forEach(function(p) { per[p] = (per[p] || 0) + 1; });
      kept.push(i);
    });
    var games = copy(c.games); games.forEach(function(i) { i.isMe = !!me && i.players.indexOf(me) >= 0; });
    kept = kept.concat(games);
    kept.forEach(function(i) { i.isNew = !off && !!opts.seen && i.src > opts.seen; });
    return { gw: gw, items: kept };
  });
  return { offSeason: off, season: season, heading: off ? 'How the ' + season + ' season finished' : "What's new", weeks: weeks };
}

// ── On the home page ──────────────────────────────────────────────────────────────────────────────
var WN_FANTASY = null, _wnFantasyLoad = null, _wnFantasyShown = false;
// what this phone had seen when the page loaded: later re-renders compare against this, not against what they just saved
var _wnSeen0, _wnRace0, _wnFlipped = {}, _wnIOs = [];
function _wnGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function _wnSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
function _wnLoadFantasy() {
  if (!_wnFantasyLoad) _wnFantasyLoad = fetch('fantasy-gw.json', { cache: 'no-cache' })
    .then(function(r) { return r.ok ? r.json() : null; })
    .then(function(j) { WN_FANTASY = j && j.gameweeks ? j : null; }, function() { WN_FANTASY = null; });
  return _wnFantasyLoad;
}
function _wnGwLabel(gw) { return 'Weekend of ' + _isoDay(gw).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }); }

function renderWhatsNew() {
  var el = document.getElementById('hb-wn'); if (!el) return;
  if (_wnSeen0 === undefined) _wnSeen0 = _wnGet('hessle.feedSeen');
  var me = _wnGet('hessle.me'), seen = _wnSeen0;
  var f = wnFeed({ today: _wnIso(new Date()), seen: seen, me: me, fantasy: WN_FANTASY });
  var row = function(i) {
    return '<button type="button" class="wn-item' + (i.isMe ? ' wn-me' : '') + '" data-type="' + i.type + '" onclick="' + _esc(i.link) + '">' +
      '<span class="wn-t">' + _esc(i.text) + '</span>' + (i.isNew ? '<span class="wn-new">New</span>' : '') + '<span class="wn-go" aria-hidden="true">›</span></button>';
  };
  el.innerHTML = '<h2 class="wn-h">' + _esc(f.heading) + '</h2>' +
    (me ? '' : '<p class="wn-meprompt"><a href="#" onclick="event.preventDefault();showPage(\'profiles\')">Find yourself in Profiles and tap This is me to see your own numbers first.</a></p>') +
    f.weeks.map(function(w, i) {
      return '<div class="wn-week" data-gw="' + w.gw + '"' + (i ? ' hidden' : '') + '><h3 class="wn-wk">' + _wnGwLabel(w.gw) + '</h3>' + w.items.map(row).join('') + '</div>';
    }).join('') +
    (f.weeks.length > 1 ? '<button type="button" class="wn-more" onclick="_wnMore(this)">Show earlier weeks</button>' : '') +
    '<div class="wn-races"></div>';
  el.dataset.detail = DETAIL_READY ? '1' : '0';
  if (!f.offSeason) {
    var newest = f.weeks.reduce(function(a, w) { return w.items.reduce(function(b, i) { return i.src > b ? i.src : b; }, a); }, '');
    if (newest && (!seen || newest > seen)) _wnSet('hessle.feedSeen', newest);
  }
  if (typeof renderWnRaces === 'function') renderWnRaces(f);
}
function _wnMore(btn) { document.querySelectorAll('#hb-wn .wn-week[hidden]').forEach(function(w) { w.hidden = false; }); btn.remove(); }

// build after the hub's first paint, then again once the fantasy file and the partnership data arrive
function _wnSchedule() {
  setTimeout(function() { try { renderWhatsNew(); } catch (e) { console.warn('What\'s new not shown', e); } }, 0);
  _wnLoadFantasy().then(function() { if (WN_FANTASY && !_wnFantasyShown && document.getElementById('hb-wn')) { _wnFantasyShown = true; renderWhatsNew(); } });
}
(function() {
  var _ld = _loadDetailData;
  _loadDetailData = function() {
    return Promise.resolve(_ld.apply(this, arguments)).then(function() {
      var act = document.querySelector('.page.active');
      if (act && act.id === 'page-overview' && document.getElementById('hb-wn')) renderWhatsNew();
    });
  };
})();

// ── The run and wicket races, and "This is me" ──────────────────────────────────────────────────────
function wnGetMe() { return _wnGet('hessle.me'); }
function wnSetMe(name) {
  _wnSet('hessle.me', name || null);
  document.querySelectorAll('button.pf2-me').forEach(function(b) { _wnMeButton(b); });
  if (typeof siteToast === 'function') siteToast(name ? 'Saved: you\'re ' + _esc(name) + ' on this phone' : 'Cleared', 3000);
}
function _wnMeButton(b) {
  var on = wnGetMe() === b.dataset.name;
  b.textContent = on ? 'Not me' : 'This is me'; b.setAttribute('aria-pressed', on ? 'true' : 'false');
}
function wnMeButtonHTML(name) {
  var on = wnGetMe() === name;
  return '<button type="button" class="pf2-me" data-name="' + _esc(name) + '" aria-pressed="' + on + '" onclick="wnSetMe(wnGetMe() === this.dataset.name ? null : this.dataset.name)">' + (on ? 'Not me' : 'This is me') + '</button>';
}

function _wnRaceSeen() { try { return JSON.parse(_wnGet('hessle.raceSeen') || 'null'); } catch (e) { return null; } }
function renderWnRaces(f) {
  var box = document.querySelector('#hb-wn .wn-races'); if (!box) return;
  _wnIOs.forEach(function(io) { io.disconnect(); }); _wnIOs = [];
  if (_wnRace0 === undefined) _wnRace0 = _wnRaceSeen();
  var r = wnRaces(f.season, f.season + '-12-31'), me = wnGetMe(), seen = f.offSeason ? null : _wnRace0;
  var html = [['runs', 'Run race', 'batting', 'Batting'], ['wkts', 'Wicket race', 'bowling', 'Bowling']].map(function(k) {
    var all = r[k[0]], top = all.slice(0, WN.raceShow), prev = seen && seen[k[0]] || [];
    var li = function(x, i, extra) {
      var was = prev.indexOf(x.name), mv = '';
      if (was >= 0 && i < WN.raceShow && was !== i) mv = (was > i ? '▲' : '▼') + Math.abs(was - i);
      return '<li class="wn-rr' + (x.name === me ? ' wn-me' : '') + (extra || '') + '" data-name="' + _esc(x.name) + '"><span class="wn-pos">' + x.pos + '</span>' + _hbFace(x.name) +
        '<span class="wn-nm">' + _esc(x.name) + '</span><span class="wn-mv">' + mv + '</span><b class="wn-val">' + x.value + '</b></li>';
    };
    var mine = all.filter(function(x, i) { return x.name === me && i >= WN.raceShow; })[0];
    return '<section class="wn-race" data-k="' + k[0] + '"><h3>' + k[1] + (f.offSeason ? ' ' + f.season : '') + '</h3>' +
      (top.length ? '<ol>' + top.map(function(x, i) { return li(x, i); }).join('') + '</ol>' + (mine ? '<ol class="wn-youl">' + li(mine, all.indexOf(mine), ' wn-you') + '</ol>' : '') : '<p class="wn-none">No ' + (k[0] === 'runs' ? 'runs' : 'wickets') + ' yet this season</p>') +
      '<a href="#" class="wn-all" onclick="event.preventDefault();showPage(\'' + k[2] + '\')">' + k[3] + ' leaderboard</a></section>';
  }).join('');
  box.innerHTML = html;
  if (f.offSeason) return;
  box.querySelectorAll('.wn-race').forEach(function(sec) {
    var k = sec.dataset.k, names = Array.from(sec.querySelectorAll('ol:not(.wn-youl) li.wn-rr')).map(function(li) { return li.dataset.name; });
    var prev = seen && seen[k];
    var done = function() {
      var s = _wnRaceSeen() || {}; s[k] = names; _wnSet('hessle.raceSeen', JSON.stringify(s));
      if (_wnFlipped[k]) return; _wnFlipped[k] = true;   // the slide plays once per page load, whatever re-renders follow
      if (prev && prev.join('|') !== names.join('|') && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) _wnFlip(sec.querySelector('ol'), prev);
    };
    if (!('IntersectionObserver' in window)) return done();
    var io = new IntersectionObserver(function(es) { if (es.some(function(e) { return e.isIntersecting; })) { io.disconnect(); done(); } }, { threshold: 0.5 });
    io.observe(sec); _wnIOs.push(io);
  });
}
// slide the rows from the order this phone last saw to the new one (transform only, once)
function _wnFlip(listEl, prevNames) {
  if (!listEl) return;
  var rows = Array.from(listEl.children), h = rows.length ? rows[0].getBoundingClientRect().height : 0; if (!h) return;
  rows.forEach(function(li, i) {
    var was = prevNames.indexOf(li.dataset.name), from = was >= 0 ? Math.min(was, rows.length) : rows.length;
    if (from === i) return;
    li.style.transition = 'none'; li.style.transform = 'translateY(' + ((from - i) * h) + 'px)';
  });
  void listEl.offsetHeight;
  rows.forEach(function(li) {
    if (!li.style.transform) return;
    li.style.transition = 'transform 300ms cubic-bezier(0.645, 0.045, 0.355, 1)'; li.style.transform = 'none';
    li.addEventListener('transitionend', function() { li.style.transition = ''; li.style.transform = ''; }, { once: true });
  });
}
