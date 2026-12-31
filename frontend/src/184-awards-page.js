// ============================================================
// AWARDS PAGE: Man of the Match, the honours board and the Player of the Month cards (the first tabs are in stats-fronts)
// ============================================================
var AW = { weeks: 6, all: false, who: '', sort: 'total', board: 10, war: 10 };
// Player of the Month is one award for the whole club, so only the year applies to it
function awPotm() {
  return (CRICKET_DATA.potm || []).map(function(r) { var m = r.months.filter(function(x) { return yearInFilter(x.slice(-4)); }); return { player: r.player, months: m, wins: m.length }; })
    .filter(function(r) { return r.wins; }).sort(function(a, b) { return b.wins - a.wins; });
}
function awMotm() { return getFiltered(CRICKET_DATA.motm).filter(function(r) { return r.MOTM && !NOT_PLAYERS.has(r.MOTM); }); }
function awGames() { var g = gamesByPlayer(function(d, t) { return yearInFilter(d.slice(0, 4)) && teamInFilter(t); }); return function(n) { return Object.keys(g[n] || {}).length; }; }
function _awN(n, one, many) { return n + ' ' + (n === 1 ? one : many || one + 's'); }
// the red panel: who leads, with his face
function _awHero(eye, h, p, kpis, who) {
  return '<section class="st-hero aw-hero"><div class="aw-hero-h"><div><div class="st-eye">' + eye + '</div><h2>' + h + '</h2><p>' + p + '</p></div>' + (who ? _stFace(who, 'gold aw-big') : '') + '</div>' +
    (kpis.length ? '<div class="st-kpis k3">' + kpis.map(function(k) { return _stKpi(k[0], k[1], k[2] || ''); }).join('') + '</div>' : '') + '</section>';
}
function _awEye(what) { return (what + ' · ' + (yxLabel() || 'all time')).toUpperCase(); }
function _awMore(js, t) { return '<button type="button" class="aw-more" onclick="' + js + '">' + t + '</button>'; }

function renderAwards() { renderMotmTab(); renderHonours(); renderPotmCards(); }

// ── Man of the Match: weekend by weekend, then who has won it most
var _awLine = null;   // each performance's rating and what he did, by player and game
function _awPerf(r) {
  var R = allRatings(); if (!_awLine || _awLine.of !== R) { _awLine = { of: R }; R.forEach(function(x) { _awLine[x.name + '|' + x.m.Date + '|' + x.m.Team] = x; }); }
  return _awLine[r.MOTM + '|' + r.Date + '|' + r.Team];
}
function _awWhen(ds) {   // "12–13 September", "31 August – 1 September", with the year when several are on show
  var a = _isoDay(ds[0]), b = _isoDay(ds[ds.length - 1]), M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], y = selYears.size === 1 ? '' : ' ' + b.getFullYear();
  if (ds[0] === ds[ds.length - 1]) return a.getDate() + ' ' + M[a.getMonth()] + y;
  return (a.getMonth() === b.getMonth() ? a.getDate() + '–' + b.getDate() : a.getDate() + ' ' + M[a.getMonth()] + ' – ' + b.getDate()) + ' ' + M[b.getMonth()] + y;
}
function renderMotmTab() {
  var el = document.getElementById('aw-motm'); if (!el) return;
  var L = awMotm(), N = {}; L.forEach(function(r) { var o = N[r.MOTM] = N[r.MOTM] || { n: 0, x: {} }; o.n++; o.x[r.Team] = (o.x[r.Team] || 0) + 1; });
  var W = Object.keys(N), games = awGames(); W.sort(function(a, b) { return N[b].n - N[a].n || games(a) - games(b) || (a < b ? -1 : 1); });
  if (!L.length) { el.innerHTML = '<div class="st-none big">No Man of the Match awards ' + _esc(yxIn()) + '.</div>'; return; }
  var top = W.filter(function(n) { return N[n].n === N[W[0]].n; }), xis = TEAMS.filter(teamInFilter), cnt = function(t) { return L.filter(function(r) { return r.Team === t; }).length; };
  var line = top.length === 1 ? _esc(W[0]) + ' has won it most, ' + _awN(N[W[0]].n, 'time') + '.' : top.length === 2 ? _esc(top.join(' and ')) + ' have won it most, ' + _awN(N[W[0]].n, 'time') + ' each.' : _stWord(top.length) + ' players share the most, with ' + N[W[0]].n + ' each.';
  var kp = xis.length > 1 ? xis.slice(0, 3).map(function(t) { return [t + ' XI', _stNum(cnt(t))]; }) : [['Games', _stNum(L.length)], ['Winners', W.length], ['Most', N[W[0]].n]];
  el.innerHTML = _awHero(_awEye('Man of the Match'), _awN(W.length, 'winner') + ' in ' + _awN(L.length, 'game'), line + ' Tap one for the scorecard.', kp) +
    '<div class="aw-find"><input id="awWho" type="search" class="op-search" placeholder="Find a player" aria-label="Find a player’s Man of the Match awards" value="' + _esc(AW.who) + '"></div><div id="aw-weeks"></div><div id="aw-most"></div>';
  document.getElementById('awWho').oninput = function() { AW.who = this.value; AW.weeks = 6; _awWeeks(L); };
  _awWeeks(L);
  var row = function(n, i) {
    var o = N[n], g = games(n), t = Object.keys(o.x).sort(function(a, b) { return XI_ORDER.indexOf(a) - XI_ORDER.indexOf(b); });
    // a square an award; too many for a row become a bar in the same colours
    var sq = o.n <= 12 ? t.map(function(x) { return Array(o.x[x] + 1).join('<i style="background:' + (XI_COL[x] || '#8b949e') + '"></i>'); }).join('') : t.map(function(x) { return '<i class="b" style="flex:' + o.x[x] + ';background:' + (XI_COL[x] || '#8b949e') + '"></i>'; }).join('');
    return '<button type="button" class="st-row' + (i ? '' : ' top') + meCls(n) + '" onclick="' + _stProf(n) + '">' + _stFace(n, i ? '' : 'gold') + '<span class="st-nm"><b>' + _esc(n) + meTag(n) + '</b><span class="aw-sq" role="img" aria-label="' + t.map(function(x) { return o.x[x] + ' for the ' + x + ' XI'; }).join(', ') + '"' + (o.n > 12 ? ' style="width:' + Math.round(100 * o.n / N[W[0]].n) + '%"' : '') + '>' + sq + '</span></span><span class="aw-n"><b class="st-v">' + o.n + '</b><small>in ' + _awN(g, 'game') + '</small></span></button>';
  };
  var shown = AW.all ? W : W.slice(0, 5), mine = W.indexOf(meName());
  document.getElementById('aw-most').innerHTML = '<section class="st-card"><h3>Most awards</h3>' + (xis.length > 1 ? '<div class="sq-key aw-key">' + xis.map(function(t) { return '<span><i style="background:' + (XI_COL[t] || '#8b949e') + '"></i>' + t + ' XI</span>'; }).join('') + '</div>' : '') +
    shown.map(row).join('') + (mine >= shown.length ? '<div class="me-gap"></div>' + row(W[mine], mine) : '') + (W.length > 5 ? _awMore('AW.all=!AW.all;renderMotmTab()', AW.all ? 'Show fewer' : 'Show all ' + W.length + ' winners') : '') + '</section>';
}
function _awWeeks(L) {
  var box = document.getElementById('aw-weeks'), q = AW.who.trim().toLowerCase(), G = {};
  L.forEach(function(r) { if (q && r.MOTM.toLowerCase().indexOf(q) === -1) return; var w = _skWeekend(r.Date); (G[w] = G[w] || []).push(r); });
  var keys = Object.keys(G).sort().reverse();
  if (!keys.length) { box.innerHTML = '<p class="fx-empty">No awards for “' + _esc(AW.who) + '” ' + _esc(yxIn()) + '.</p>'; return; }
  box.innerHTML = '<div class="aw-weeks">' + keys.slice(0, AW.weeks).map(function(w) {
    var rs = G[w].sort(function(a, b) { return XI_ORDER.indexOf(a.Team) - XI_ORDER.indexOf(b.Team) || (a.Date < b.Date ? -1 : 1); });
    return '<section class="st-card aw-wk"><h3>' + _awWhen(rs.map(function(r) { return r.Date; }).sort()) + '</h3><div class="aw-gs n' + Math.min(rs.length, 3) + '">' + rs.map(function(r) {
      var x = _awPerf(r), m = CRICKET_DATA.matches.find(function(g) { return g.Date === r.Date && g.Team === r.Team; }), res = m ? { W: 'Beat', L: 'Lost to', T: 'Tied with' }[m.Result] || 'Drew with' : 'v', c = x && ratingCol(x.r);
      return '<button type="button" class="aw-g' + meCls(r.MOTM) + '" style="border-top-color:' + (XI_COL[r.Team] || '#8b949e') + '" onclick="' + _stMC(r) + '"><small class="aw-xi" style="color:' + (MT_XIC[r.Team] || '#a8b3bd') + '">' + _esc(r.Team) + ' XI</small>' + _stFace(r.MOTM, 'lg x' + r.Team) + '<b>' + _esc(r.MOTM) + '</b>' +
        (c ? '<span class="aw-r" style="background:' + c[0] + ';color:' + c[1] + '"><span class="sr-only">Rated </span>' + x.r.toFixed(1) + '</span><span class="aw-p">' + _esc(_pf2Line(x)) + '</span>' : '') + '<span class="aw-p">' + res + ' ' + _esc(_stShort(r.Opponent)) + '</span></button>'; }).join('') + '</div></section>';
  }).join('') + '</div>' + (keys.length > AW.weeks ? _awMore('AW.weeks+=10;_awWeeks(awMotm())', 'Show earlier games') : '');
}

// ── The honours board: Man of the Match, Player of the Month and Player of the Season side by side
function awSort(k) { AW.sort = k; renderHonours(); var b = document.querySelector('#tblHonours th [data-k="' + k + '"]'); if (b) b.focus({ preventScroll: true }); }
function awHonours() {
  var P = {}, get = function(n) { return P[n] = P[n] || { name: n, motm: 0, potm: 0, pos: 0 }; }, wins = getPlayerOfSeasonWins();
  awMotm().forEach(function(r) { get(r.MOTM).motm++; });
  if (!selTeams.size) awPotm().forEach(function(r) { get(r.player).potm = r.wins; });
  Object.keys(wins).forEach(function(n) { var w = wins[n].filter(function(x) { return yearInFilter(x.year) && teamInFilter(x.team); }).length; if (w) get(n).pos = w; });
  return Object.values(P).map(function(p) { p.total = p.motm + p.potm + p.pos; return p; });
}
function renderHonours() {
  var el = document.getElementById('aw-honours'); if (!el) return;
  var R = awHonours(), games = awGames(), cols = [['motm', 'Match', 'Man of the Match'], ['potm', 'Month', 'Player of the Month'], ['pos', 'Season', 'Player of the Season']].filter(function(c) { return c[0] !== 'potm' || !selTeams.size; });
  if (!R.length) { el.innerHTML = '<div class="st-none big">No awards ' + _esc(yxIn()) + '.</div>'; return; }
  var by = function(k) { return function(a, b) { return b[k] - a[k] || b.total - a.total || (a.name < b.name ? -1 : 1); }; }, max = {}; cols.forEach(function(c) { var v = Math.max.apply(null, R.map(function(r) { return r[c[0]]; })); max[c[0]] = v > 1 || R.filter(function(r) { return r[c[0]] === v; }).length === 1 ? v : -1; });   // one each isn't a "most"
  if (AW.sort === 'potm' && selTeams.size) AW.sort = 'total';
  var t = R.slice().sort(by('total'))[0], best = cols.filter(function(c) { return t[c[0]] && t[c[0]] === max[c[0]]; }).map(function(c) { return c[2]; });
  var L = R.sort(by(AW.sort)), mine = L.findIndex(function(r) { return isMe(r.name); }), n = AW.board;
  var row = function(r) {
    return '<tr' + (isMe(r.name) ? ' class="me-tr"' : '') + '><td class="aw-who"><button type="button" onclick="' + _stProf(r.name) + '">' + _stFace(r.name) + '<span><b>' + _esc(r.name) + meTag(r.name) + '</b><small>' + _awN(games(r.name), 'game') + '</small></span></button></td>' +
      cols.map(function(c) { var v = r[c[0]]; return '<td><b class="aw-c' + (v && v === max[c[0]] ? ' best' : v ? '' : ' nil') + '">' + v + '</b></td>'; }).join('') + '</tr>'; };
  var min = selYears.size ? 5 : selTeams.size ? 15 : 50, rate = R.filter(function(r) { return r.motm && games(r.name) >= min; }).map(function(r) { return { r: r, g: games(r.name), p: 100 * r.motm / games(r.name) }; }).sort(function(a, b) { return b.p - a.p || b.g - a.g; }).slice(0, 5);
  el.innerHTML = _awHero(_awEye('Most awards'), _esc(t.name), best.length ? 'The most ' + best.join(' and ').replace(/ and (?=.* and )/, ', ') + ' awards.' : _awN(t.total, 'award') + ' in all.', cols.map(function(c) { return [c[1], t[c[0]]]; }), t.name) +
    '<div class="aw-two"><section class="st-card"><h3>The honours board</h3><table id="tblHonours" class="aw-tb"><thead><tr><th scope="col">Player</th>' + cols.map(function(c) { var on = AW.sort === c[0]; return '<th scope="col" aria-sort="' + (on ? 'descending' : 'none') + '"><button type="button" data-k="' + c[0] + '" class="' + (on ? 'on' : '') + '" title="Sort by ' + c[2] + '" onclick="awSort(\'' + (on ? 'total' : c[0]) + '\')">' + c[1] + (on ? ' ▾' : '') + '</button></th>'; }).join('') + '</tr></thead><tbody>' +
    L.slice(0, n).map(row).join('') + (mine >= n ? row(L[mine]) : '') + '</tbody></table>' + (L.length > n ? _awMore('AW.board+=20;renderHonours()', 'Show more') : '') + '<p class="tr-note">' + (selTeams.size ? 'Player of the Month is one award for the whole club, so it isn’t counted for one XI.' : 'Player of the Season is the highest WAR in each XI, among players in at least half its games.') + '</p></section>' +
    (rate.length ? '<section class="st-card"><h3>Wins it most often</h3><p class="tr-note aw-sub">Man of the Match, at least ' + min + ' games</p>' + rate.map(function(x, i) { return '<button type="button" class="st-row' + (i ? '' : ' top') + meCls(x.r.name) + '" onclick="' + _stProf(x.r.name) + '">' + _stFace(x.r.name, i ? '' : 'gold') + '<span class="st-nm"><b>' + _esc(x.r.name) + meTag(x.r.name) + '</b><small>' + x.r.motm + ' in ' + _awN(x.g, 'game') + '</small></span><b class="st-v">' + Math.round(x.p) + '%</b></button>'; }).join('') + '</section>' : '') + '</div>';
}

function renderPotmCards() {
  var potm = awPotm();
  // ── Player of the Month tab — cards with clickable month buttons (using data attributes) ──
  var cardsContainer = document.getElementById('potm-cards');
  cardsContainer.innerHTML = '';
  cardsContainer.classList.remove('open');
  potm.forEach(function(r) {
    var card = document.createElement('div');
    card.className = 'table-card';
    card.style.cssText = 'padding:18px';

    var header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px';
    var nameEl = document.createElement('div');
    nameEl.style.cssText = "font-family:'Barlow Condensed',sans-serif;font-size:1.4rem;color:var(--text)";
    nameEl.textContent = r.player;
    var countEl = document.createElement('span');
    countEl.style.cssText = "font-family:'Barlow Condensed',sans-serif;font-size:1.8rem;color:var(--purple)";
    countEl.textContent = r.wins;
    header.appendChild(nameEl);
    header.appendChild(countEl);
    card.appendChild(header);

    var hint = document.createElement('div');
    hint.style.cssText = 'font-size:.75rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.8px;margin-bottom:8px';
    hint.textContent = 'Click a month to see stats';
    card.appendChild(hint);

    var monthsWrap = document.createElement('div');
    monthsWrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px';

    r.months.forEach(function(m) {
      var btn = document.createElement('button');
      btn.style.cssText = 'font-size:.75rem;background:var(--surface2);border:1px solid var(--border);border-radius:4px;padding:3px 8px;color:var(--muted);cursor:pointer;font-family:DM Sans,sans-serif;transition:all 0.15s';
      btn.textContent = m;
      btn.dataset.month = m;
      btn.addEventListener('mouseover', function(){ this.style.borderColor='var(--accent)'; this.style.color='var(--text)'; });
      btn.addEventListener('mouseout',  function(){ this.style.borderColor='var(--border)'; this.style.color='var(--muted)'; });
      btn.addEventListener('click',     function(){ openPotmDetail(this.dataset.month); });
      monthsWrap.appendChild(btn);
    });

    card.appendChild(monthsWrap);
    cardsContainer.appendChild(card);
  });
  // the first six; the rest behind a button (43 cards was 11 screens on a phone, and the calendar above has them all)
  if (potm.length > 6) {
    var more = document.createElement('button');
    more.type = 'button'; more.className = 'show-more-btn potm-more'; more.textContent = 'Show all ' + potm.length + ' players';
    more.addEventListener('click', function() { cardsContainer.classList.add('open'); });
    cardsContainer.appendChild(more);
  }

}

function openPotmDetail(monthStr) {
  var parts = monthStr.split(' ');
  var monthName = parts[0], year = parts[1];
  var monthMap = {Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',
                  Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12'};
  var prefix = year + '-' + (monthMap[monthName]||'00');

  var batRows = CRICKET_DATA.batting.filter(function(r){
    return r.Date&&r.Date.startsWith(prefix)&&r.Dismissal!=='DNB'&&typeof r.Runs==='number';
  });
  var bowlRows = CRICKET_DATA.bowling.filter(function(r){
    return r.Date&&r.Date.startsWith(prefix);
  });

  var winner = '';
  (CRICKET_DATA.potm||[]).forEach(function(r){
    if(r.months.indexOf(monthStr)>=0) winner=r.player;
  });

  document.getElementById('potm-detail-title').textContent = monthStr + (winner?' — PotM: '+winner:'');

  var matchCount = new Set(batRows.map(function(r){return r.Date+'|'+r.Team+'|'+r.Opponent;})).size;
  var totalRuns  = batRows.reduce(function(s,r){return s+(r.Runs||0);},0);
  var totalWkts  = bowlRows.reduce(function(s,r){return s+(r.Wickets||0);},0);

  document.getElementById('potm-detail-kpis').innerHTML =
    '<div class="kpi"><div class="kpi-val">'+matchCount+'</div><div class="kpi-label">Matches</div></div>' +
    '<div class="kpi green"><div class="kpi-val">'+totalRuns+'</div><div class="kpi-label">Runs Scored</div></div>' +
    '<div class="kpi blue"><div class="kpi-val">'+totalWkts+'</div><div class="kpi-label">Wickets Taken</div></div>' +
    (winner?'<div class="kpi purple"><div class="kpi-val" style="font-size:0.9rem;padding-top:10px">'+winner+'</div><div class="kpi-label">PotM Winner</div></div>':'');

  var batByPlayer = {};
  batRows.forEach(function(r){
    if(!r.Batter) return;
    if(!batByPlayer[r.Batter]) batByPlayer[r.Batter]={runs:0,inn:0,notOut:0,hs:0};
    var v=batByPlayer[r.Batter];
    v.runs+=r.Runs; v.inn++; v.hs=Math.max(v.hs,r.Runs);
    if(['not out','retired not out'].includes((r.Dismissal||'').toLowerCase())) v.notOut++;
  });
  var batStats = Object.entries(batByPlayer).map(function(e){
    var p=e[0],v=e[1], dism=v.inn-v.notOut;
    return {player:p,inn:v.inn,runs:v.runs,avg:dism>0?(v.runs/dism).toFixed(1):'NO',hs:v.hs};
  }).sort(function(a,b){return b.runs-a.runs;});

  document.querySelector('#potm-detail-bat tbody').innerHTML = batStats.map(function(r){
    var isW=r.player===winner;
    return '<tr'+(isW?' class="row-highlight-purple"':'')+'>' +
      '<td><strong>'+r.player+'</strong>'+(isW?' <span class="badge badge-motm">PotM</span>':'')+'</td>' +
      '<td>'+r.inn+'</td><td class="highlight">'+r.runs+'</td><td>'+r.avg+'</td><td>'+r.hs+'</td></tr>';
  }).join('');

  var bowlByPlayer = {};
  bowlRows.forEach(function(r){
    if(!r.Bowler) return;
    if(!bowlByPlayer[r.Bowler]) bowlByPlayer[r.Bowler]={wkts:0,ballsBowled:0,runs:0};
    var v=bowlByPlayer[r.Bowler];
    v.wkts+=(r.Wickets||0); v.ballsBowled+=oversToBalls(r.Overs); v.runs+=(r.Runs||0);
  });
  var bowlStats = Object.entries(bowlByPlayer).map(function(e){
    var p=e[0],v=e[1];
    var trueOvers=v.ballsBowled/6;
    return {player:p,wkts:v.wkts,overs:ballsToOvers(v.ballsBowled),
            avg:v.wkts>0?(v.runs/v.wkts).toFixed(1):'—',
            econ:trueOvers>0?(v.runs/trueOvers).toFixed(2):'—'};
  }).sort(function(a,b){return b.wkts-a.wkts;});

  document.querySelector('#potm-detail-bowl tbody').innerHTML = bowlStats.map(function(r){
    var isW=r.player===winner;
    return '<tr'+(isW?' class="row-highlight-purple"':'')+'>' +
      '<td><strong>'+r.player+'</strong>'+(isW?' <span class="badge badge-motm">PotM</span>':'')+'</td>' +
      '<td class="highlight">'+r.wkts+'</td><td>'+r.overs+'</td><td>'+r.avg+'</td><td>'+r.econ+'</td></tr>';
  }).join('');

  document.getElementById('potm-detail-panel').style.display='block';
  document.getElementById('potm-detail-panel').scrollIntoView({behavior:'smooth',block:'start'});
}

function closePotmDetail() {
  document.getElementById('potm-detail-panel').style.display='none';
}



