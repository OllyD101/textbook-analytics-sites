// ════ Coaching: Team nets (what each XI needs most, turned into a session) and Match day (tips before a game) ════
var CT = { xi: 'all', day: '', mins: 90, mxi: '', opp: '' };
function _ctSeason() { return _latestMatchDate().slice(0, 4); }
function _ctXIs(y) { return _fxXIs().filter(function(t) { return CRICKET_DATA.matches.filter(function(m) { return m.Team === t && m.Date.slice(0, 4) === y; }).length >= 5; }); }
// each XI's season: { games, wides, ... }, and the things a net can help with, furthest behind the other XIs first. Team totals only: nobody is named
function ctTeam(xi) {
  // 'all' is the whole club, set against its own last two seasons
  var y = _ctSeason(), club = xi === 'all', XI = club ? [y, String(y - 1), String(y - 2)].filter(function(s) { return _ctXIs(s).length; }) : _ctXIs(y), T = {}; if (club) xi = y;
  XI.forEach(function(t) {
    var inS = function(r) { return club ? r.Date.slice(0, 4) === t : r.Team === t && r.Date.slice(0, 4) === y; }, bat = CRICKET_DATA.batting.filter(function(r) { return inS(r) && r.Dismissal !== 'DNB' && _pf2N(r.Runs); }), out = bat.filter(function(r) { return !wasNotOut(r); }), bowl = CRICKET_DATA.bowling.filter(inS), top = out.filter(function(r) { return r.Pos && r.Pos <= 3; });
    var sum = function(k) { return bowl.reduce(function(s, r) { return s + (+r[k] || 0); }, 0); }, how = function(rx) { return out.filter(function(r) { return rx.test(r.Dismissal || ''); }).length; };
    T[t] = { games: CRICKET_DATA.matches.filter(inS).length, b: bowl.reduce(function(s, r) { return s + oversToBalls(r.Overs || 0); }, 0), wides: sum('Wides'), nbs: sum('No Balls'), runs: sum('Runs'), out: out.length, bowled: how(/^bowled$/i), ro: how(/^run out$/i), lbw: how(/^lbw$/i), top: top.length, early: top.filter(function(r) { return r.Runs < 10; }).length };
  });
  var me = T[xi]; if (!me) return null;
  var rest = XI.filter(function(t) { return t !== xi; }), o = function(k) { return rest.reduce(function(s, t) { return s + T[t][k]; }, 0); }, one = function(v) { return v.toFixed(1); }, pc = function(v) { return Math.round(100 * v) + '%'; }, per = function(k) { return function(t) { return T[t][k] / T[t].games; }; }, share = function(k, of) { return function(t) { return T[t][k] / Math.max(1, T[t][of]); }; };
  var rate = function(k) { var e = rest.length ? me.b * o(k) / Math.max(1, o('b')) : me[k]; return (me[k] - e) / Math.sqrt(Math.max(1, e)); }, bin = function(k, of) { return rest.length ? _woShare(me[k], me[of], o(k) / Math.max(1, o(of))) : 0; };
  var L = [
    { z: rate('wides'), fix: 'Wides', name: 'Wides a game', head: one(per('wides')(xi)) + ' wides a game', f: per('wides'), show: one },
    { z: rate('nbs'), fix: 'No-balls', name: 'No-balls a game', head: one(per('nbs')(xi)) + ' no-balls a game', f: per('nbs'), show: one },
    { z: bin('bowled', 'out'), fix: 'Getting bowled', name: 'Wickets lost that were bowled', head: pc(share('bowled', 'out')(xi)) + ' of wickets lost were bowled', f: share('bowled', 'out'), show: pc },
    { z: bin('lbw', 'out'), fix: 'LBW', name: 'Lbws a game', head: _ctN(me.lbw, 'lbw') + ' in ' + me.games + ' games', f: per('lbw'), show: one },
    { z: bin('ro', 'out'), fix: 'Run outs', name: 'Run outs a game', head: _ctN(me.ro, 'run out') + ' in ' + me.games + ' games', f: per('ro'), show: one },
    { z: bin('early', 'top'), fix: 'Early wickets', name: 'Top three out for under 10', head: pc(share('early', 'top')(xi)) + ' of the top three’s wickets fell for under 10', f: share('early', 'top'), show: pc }
  ].sort(function(a, b) { return b.z - a.z; });
  return { y: y, me: xi, club: club, xis: XI, games: me.games, clear: L[0].z >= 1.5, list: L };
}
// [minutes, name, detail, drill id]: a warm-up, three stations and a finish. The biggest problem is worked on every week; the other
// two stations and the warm-up change with the week, always with something for the batters and something for the bowlers
function ctSession(T, mins, week) {
  var w = week || 0, ids = [], add = function(d) { if (d && d.team && ids.indexOf(d) === -1) ids.push(d); };
  T.list.filter(function(x) { return x.z > 0; }).concat([{ fix: 'Defending a score' }], T.list).forEach(function(x) { add(coFor(x.fix).filter(function(d) { return d.team; })[0]); });
  CO_DRILLS.forEach(function(d) { if (d.fix.length) add(d); });
  var top = ids[0], same = ids.filter(function(d) { return d !== top && d.skill === top.skill; }), other = ids.filter(function(d) { return d.skill !== top.skill; });
  var S = [top, other[w % other.length], w % 2 ? other[(w + 1) % other.length] : same[(w / 2) % same.length]];
  var t = mins === 60 ? [5, 20, 15, 15, 5] : [10, 30, 25, 20, 5], up = coDrill(w % 2 === (mins === 60 ? 1 : 0) ? 'high' : 'quick');
  return [[t[0], 'Warm up, then ' + up.name.toLowerCase(), up.team, up.id]].concat(S.map(function(d, i) { return [t[i + 1], d.name, d.team, d.id]; }), [[t[4], 'Finish', 'One over each at a single stump. Losers collect the cones', null]]);
}
function _ctText(T, S, day) { return 'Hessle ' + (T.club ? '' : T.me + ' XI ') + 'nets, ' + (day ? netsDay(day) + ', ' : '') + CT.mins + ' minutes\n' + S.map(function(s) { return s[0] + ' min: ' + s[1] + ' (' + s[2].charAt(0).toLowerCase() + s[2].slice(1) + ')'; }).join('\n') + '\nWhy: ' + T.list[0].head + ' in ' + T.y + '.\nHow each one works: https://textbookanalytics.co.uk/?page=coaching&view=drills'; }
function _coSeg(items, on, attr, label) { return '<div class="co-seg" role="group" aria-label="' + label + '">' + items.map(function(x) { return '<button type="button" data-' + attr + '="' + _esc(x[0]) + '" aria-pressed="' + (x[0] === on) + '">' + _esc(x[1]) + '</button>'; }).join('') + '</div>'; }
function _coNets(box) {
  var y = _ctSeason(), XI = _ctXIs(y); if (!XI.length) { box.innerHTML = '<p class="fx-note">There aren’t enough games in ' + y + ' yet. This needs five.</p>'; return; }
  var pick = XI.indexOf(CT.xi) !== -1 ? CT.xi : 'all', T = ctTeam(pick), xi = T.me, a = T.list[0], left = netsLeft(), day = left.indexOf(CT.day) !== -1 ? CT.day : left[0] || '', S = ctSession(T, CT.mins, Math.max(0, netsAll().indexOf(day))), lab = function(t) { return T.club ? t : t + ' XI'; }, mx = Math.max.apply(null, T.xis.map(a.f)) * 1.08 || 1;
  var others = T.xis.filter(function(t) { return t !== xi; });
  box.innerHTML = (left.length ? '<div class="co-ch co-days" role="group" aria-label="Which Sunday">' + left.map(function(d) { return '<button type="button" data-day="' + d + '" aria-pressed="' + (d === day) + '">' + netsDay(d) + '</button>'; }).join('') + '</div>' : '') +
    _coSeg([['all', 'Everyone']].concat(XI.map(function(t) { return [t, t + ' XI']; })), pick, 'xi', 'Side') + '<div class="co-one"><section class="wi-red"><small>' + (T.club ? 'All three sides' : _esc(lab(xi))) + ', ' + T.games + ' games in ' + T.y + '</small><h2>' + _esc(a.head) + '</h2><p>' + (T.club ? (T.clear ? 'That’s what has slipped most, compared with the last two seasons.' : 'Nothing has slipped much from the last two seasons, so this is the one to start with.') : T.clear ? 'That’s where this side is furthest behind the others.' : 'Nothing is far behind the other sides, so this is the one to start with.') + '</p>' +
    '<div class="wo-bars">' + [xi].concat(others).map(function(t) { return '<div><span>' + _esc(lab(t)) + '</span><b>' + a.show(a.f(t)) + (/ in \d+ games$/.test(a.head) ? ' a game' : '') + '</b><i><u class="' + (t === xi ? 'b' : 't') + '" style="width:' + Math.round(100 * a.f(t) / mx) + '%"></u></i></div>'; }).join('') + '</div></section>' +
    '<section class="st-card"><h3>Also worth a net</h3>' + T.list.slice(1, 3).map(function(x) { return '<div class="cf-li"><b>' + x.show(x.f(xi)) + '</b><span><strong>' + _esc(x.name) + '</strong><small>' + others.map(function(t) { return _esc(lab(t)) + ': ' + x.show(x.f(t)); }).join(', ') + '</small></span></div>'; }).join('') + '</section>' +
    '<section class="st-card"><h3>' + (day ? netsDay(day) + '’s session' : 'The session') + '</h3>' + _coSeg([['60', 'An hour'], ['90', '90 minutes']], String(CT.mins), 'mins', 'How long') + S.map(function(s) { return '<' + (s[3] ? 'button type="button" data-drill="' + s[3] + '"' : 'div') + ' class="ct-s' + (s[3] ? ' d' : '') + '"><b>' + s[0] + '</b><i></i><span><strong>' + _esc(s[1]) + '</strong><small>' + _esc(s[2]) + '</small></span></' + (s[3] ? 'button' : 'div') + '>'; }).join('') + '<button type="button" class="cf-go" data-send>' + CF_SHARE + 'Send to the team chat</button></section></div>' +
    '<p class="wi-note">Team figures only: it never says who. ' + (T.club ? '' : 'The other XIs play in different divisions, so it’s a guide, not a league table. ') + (left.length > 1 ? 'The main problem is worked on every week, and the rest changes.' : '') + '</p>' + _coYoung() + CO_CARE;
  box.querySelectorAll('[data-xi]').forEach(function(b) { b.onclick = function() { CT.xi = b.dataset.xi; _coNets(box); _coWire(box); }; });
  box.querySelectorAll('[data-day]').forEach(function(b) { b.onclick = function() { var row = box.querySelector('.co-days').scrollLeft; CT.day = b.dataset.day; _coNets(box); _coWire(box); box.querySelector('.co-days').scrollLeft = row; box.querySelector('[data-day="' + CT.day + '"]').focus({ preventScroll: true }); }; });
  box.querySelectorAll('[data-mins]').forEach(function(b) { b.onclick = function() { CT.mins = +b.dataset.mins; _coNets(box); _coWire(box); }; });
  box.querySelector('[data-send]').onclick = function() {
    var t = _ctText(T, S, day), copy = function() { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function() { siteToast('Copied. Paste it into the team chat.'); }, function() { siteToast('Couldn’t copy it on this phone.'); }); };
    if (navigator.share) navigator.share({ title: 'Hessle nets', text: t }).catch(function(e) { if (e && e.name !== 'AbortError') copy(); }); else copy();
  };
}

// ── Match day
function _ctClubs(xi) {   // who this XI has played in the last three seasons, most recent season's most-played first
  var y = +_ctSeason(), c = {}; CRICKET_DATA.matches.forEach(function(m) { var a = y - +m.Date.slice(0, 4); if (m.Team === xi && a < 3 && !/^unknown/i.test(m.Opponent)) c[m.Opponent] = (c[m.Opponent] || 0) + 10 - 4 * a; });
  return Object.keys(c).sort(function(a, b) { return c[b] - c[a] || (a < b ? -1 : 1); });
}
var _ctN = function(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); };
function ctTips(p, xi, opp) {   // up to three things for one player: how their wickets fall, his own weak point, and what he's done against them
  var from = String(+_ctSeason() - 2), out = [], vs = function(r) { return r.Opponent === opp; }, W = CRICKET_DATA.bowling.filter(function(r) { return r.Bowler === p && _pf2N(r.Wickets); }), B = CRICKET_DATA.batting.filter(function(r) { return r.Batter === p && r.Dismissal !== 'DNB' && _pf2N(r.Runs); }), recent = function(r) { return r.Date.slice(0, 4) >= from; };
  var name = opp.replace(/ CC$/, '');
  if (W.filter(recent).length >= 5) {
    var fell = function(L) { return L.filter(function(r) { return r.Team === xi && recent(r) && r.Dismissal && !/not out|dnb|did not bat|retired/i.test(r.Dismissal); }); }, t = fell((CRICKET_DATA.opp_batting || []).filter(vs)), str = t.filter(function(r) { return /^(bowled|lbw)$/i.test(r.Dismissal); }).length, ct = t.filter(function(r) { return /^(caught|ct & b)$/i.test(r.Dismissal); }).length;
    if (t.length >= 15) out.push(str >= ct ? ['Bowl at the stumps', str + ' of ' + name + '’s ' + t.length + ' wickets against us since ' + from + ' were bowled or lbw.'] : ['Bowl for the catch', ct + ' of ' + name + '’s ' + t.length + ' wickets against us since ' + from + ' were caught.']);
  }
  var got = {}; (CRICKET_DATA.dismissals || []).forEach(function(r) { if (r.Batter === p && r.Opponent === opp && r.Bowler) got[r.Bowler] = (got[r.Bowler] || 0) + 1; });
  var who = Object.keys(got).sort(function(a, b) { return got[b] - got[a]; })[0]; if (who && got[who] >= 2) out.push(['Look out for ' + who, 'Has got you out ' + _ctN(got[who], 'time').replace('2 times', 'twice') + '.']);
  var wo = woFor(p).bad[0]; if (wo) out.push([CO_DAY[wo.title], wo.line]);
  var bw = W.filter(vs).sort(function(a, b) { return b.Wickets - a.Wickets || a.Runs - b.Runs; })[0], bb = B.filter(vs).sort(function(a, b) { return b.Runs - a.Runs; })[0];
  var s1 = bw ? bw.Wickets * 20 : 0, s2 = bb ? bb.Runs : 0;
  if (Math.max(s1, s2) >= 25) out.push(['You’ve done it before', s1 >= s2 ? bw.Wickets + ' for ' + bw.Runs + ' against them on ' + _shortDate(bw.Date) + '.' : bb.Runs + (wasNotOut(bb) ? ' not out' : '') + ' against them on ' + _shortDate(bb.Date) + '.']);
  return out.slice(0, 3);
}
function ctWatch(xi, opp) {   // their best batter and bowler against this XI in the last three seasons
  var from = String(+_ctSeason() - 2), ok = function(r) { return r.Opponent === opp && r.Team === xi && r.Date.slice(0, 4) >= from; }, by = function(rows, who, k) { var m = {}; rows.forEach(function(r) { if (!r[who] || /^(unsure|unknown)/i.test(r[who])) return; var a = m[r[who]] = m[r[who]] || { n: r[who], v: 0, L: [] }; a.v += +r[k] || 0; a.L.push(r); }); return Object.keys(m).map(function(n) { return m[n]; }).sort(function(a, b) { return b.v - a.v || a.L.length - b.L.length; })[0]; }, out = [], y = _ctSeason();
  var last = function(L) { return L.some(function(r) { return r.Date.slice(0, 4) === y; }) ? '' : ' None in ' + y + '.'; };
  var b = by((CRICKET_DATA.opp_batting || []).filter(ok), 'Batter', 'Runs'), w = by((CRICKET_DATA.opp_bowling || []).filter(ok), 'Bowler', 'Wickets');
  if (b && b.v >= 40) { var outs = b.L.filter(function(r) { return r.Dismissal && !/not out|dnb|did not bat|retired/i.test(r.Dismissal); }), bo = outs.filter(function(r) { return /^bowled$/i.test(r.Dismissal); }).length; out.push([b.n, _pf2Fmt(b.v) + ' runs in ' + _ctN(b.L.length, 'game') + ' against our ' + xi + 's since ' + from + '.' + (outs.length >= 3 && bo * 2 > outs.length ? ' Bowled ' + bo + ' of the ' + outs.length + ' times he’s been out.' : '') + last(b.L)]); }
  if (w && w.v >= 4) out.push([w.n, _ctN(w.v, 'wicket') + ' in ' + _ctN(w.L.length, 'game') + ' against our ' + xi + 's since ' + from + '.' + last(w.L)]);
  return out;
}
function _coMatch(box) {
  hbFixtures(function(fx) {
    if (!document.body.contains(box)) return;
    var today = hbToday(), XI = _ctXIs(_ctSeason()); if (!XI.length) XI = _fxXIs();
    var next = fx.filter(function(f) { return f.date >= today && XI.indexOf(f.xi) !== -1; }), me = meName(), mine = me ? (function() { var c = {}; CRICKET_DATA.batting.forEach(function(r) { if (r.Batter === me && r.Date.slice(0, 4) === _ctSeason()) c[r.Team] = (c[r.Team] || 0) + 1; }); return Object.keys(c).sort(function(a, b) { return c[b] - c[a]; })[0]; })() : '';
    var xi = XI.indexOf(CT.mxi) !== -1 ? CT.mxi : XI.indexOf(mine) !== -1 ? mine : next.length ? next[0].xi : XI[0], f = next.filter(function(g) { return g.xi === xi; })[0], clubs = _ctClubs(xi), known = f && (CRICKET_DATA.matches.filter(function(m) { return _crestKey(m.Opponent) === _crestKey(f.opp); }).pop() || { Opponent: f.opp }).Opponent;
    if (known && clubs.indexOf(known) === -1) clubs.unshift(known);
    var opp = clubs.indexOf(CT.opp) !== -1 ? CT.opp : known || clubs[0], fix = f && known === opp ? f : null, name = String(opp || '').replace(/ CC$/, '');
    if (!opp) { box.innerHTML = '<p class="fx-note">No games to go on yet.</p>'; return; }
    var G = CRICKET_DATA.matches.filter(function(m) { return m.Opponent === opp && m.Team === xi && /^[WLDT]$/.test(m.Result || ''); }).sort(function(a, b) { return a.Date < b.Date ? 1 : -1; }).slice(0, 5), won = G.filter(function(m) { return m.Result === 'W'; }).length, S = CRICKET_DATA.matches.filter(function(m) { return m.Team === xi && m.Date.slice(0, 4) === _ctSeason(); });
    var rec = function(b) { var L = S.filter(function(m) { return m['Bat/Field First'] === b; }); return 'won ' + L.filter(function(m) { return m.Result === 'W'; }).length + ' and lost ' + L.filter(function(m) { return m.Result === 'L'; }).length; };
    var tips = me && DETAIL_READY ? ctTips(me, xi, opp) : [], watch = DETAIL_READY ? ctWatch(xi, opp) : [];
    box.innerHTML = _coSeg(XI.map(function(t) { return [t, t + ' XI']; }), xi, 'mxi', 'XI') + '<label class="co-opp"><span>Against</span><select id="coOpp">' + clubs.map(function(c) { return '<option value="' + _esc(c) + '"' + (c === opp ? ' selected' : '') + '>' + _esc(c.replace(/ CC$/, '')) + '</option>'; }).join('') + '</select></label><div class="co-one">' +
      '<section class="wi-red"><small>' + _esc(xi) + ' XI' + (fix ? ', ' + _shortDate(fix.date, true) : '') + '</small><h2>' + _esc(name) + (fix && fix.ha ? (fix.ha === 'Home' ? ' at home' : ' away') : '') + '</h2><p>' + (G.length ? (G.length === 1 ? 'We ' + (won ? 'won' : G[0].Result === 'L' ? 'lost' : 'drew') + ' the only one' : 'We’ve won ' + won + ' of the last ' + G.length) + ' against them.' : 'This XI hasn’t played them before.') + (next.length ? '' : ' Fixtures aren’t out yet, so pick any club.') + '</p></section>' +
      '<section class="st-card"><h3>' + (me ? _hbFace(me) + ' ' : '') + 'Before you play</h3>' + (!me ? '<p class="hn-p">Pick your name for tips from your own record.</p><button type="button" class="cf-go" onclick="mePick()">Pick your name</button>' : tips.length ? '<ol class="co-ol">' + tips.map(function(t) { return '<li><b>' + _esc(t[0]) + '</b><small>' + _esc(t[1]) + '</small></li>'; }).join('') + '</ol>' : '<p class="hn-p">' + (DETAIL_READY ? 'There isn’t enough in your record to go on yet.' : 'Looking it up…') + '</p>') + '</section>' +
      (watch.length ? '<section class="st-card"><h3>Watch out for</h3>' + watch.map(function(w) { return '<div class="co-w"><span class="hb-face hb-ini">' + _esc(_pf2Ini(w[0])) + '</span><span><b>' + _esc(w[0]) + '</b><small>' + _esc(w[1]) + '</small></span></div>'; }).join('') + '</section>' : '') +
      (S.length >= 5 ? '<section class="st-card"><h3>At the toss</h3><p class="hn-p">In ' + _ctSeason() + ' our ' + _esc(xi) + 's ' + rec('Bat') + ' batting first, and ' + rec('Field') + ' batting second. That may be who we played, not the toss.</p></section>' : '') + '</div>' +
      '<button type="button" class="w-more co-wide" data-scout="' + _esc(opp) + '" data-xi="' + _esc(xi) + '">Full scouting report</button>';
    box.querySelectorAll('[data-mxi]').forEach(function(b) { b.onclick = function() { CT.mxi = b.dataset.mxi; CT.opp = ''; _coMatch(box); }; });
    document.getElementById('coOpp').onchange = function() { CT.opp = this.value; CT.mxi = xi; _coMatch(box); };
  });
}
