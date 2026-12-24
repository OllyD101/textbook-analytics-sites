// ════ Match Centre (combined design): scoreboard header, then Summary, Scorecard, Stats, Head to head and Watch tabs ════
var _MC_TAB = 'summary';
var MC_TABS = [['summary', 'Summary'], ['scorecard', 'Scorecard'], ['stats', 'Stats'], ['h2h', 'Head to head', 'H2H'], ['watch', 'Watch']];
function mcTab(t) {
  _MC_TAB = t; updateURL({ tab: t === 'summary' ? null : t });
  renderMatchCentre();
  var nav = document.querySelector('.mc2-tabs'); if (nav && nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ block: 'start' });
}
function _mcBalls(o) { o = Number(o) || 0; return Math.floor(o) * 6 + Math.round((o % 1) * 10); }
function _mcEcon(runs, overs) { var b = _mcBalls(overs); return b ? (runs || 0) * 6 / b : null; }
function _mcRR(runs, overs) { var b = _mcBalls(overs); return typeof runs === 'number' && b ? (runs * 6 / b).toFixed(2) : '–'; }
// 5.5 for an ordinary game, rising 0.04 a point; above 9 it eases towards 10 so standout games still separate
function _mcRating(score) { var r = 5.5 + 0.04 * score; if (r > 9) r = 9 + (1 - Math.exp(-(r - 9) / 1.2)); return Math.max(3, Math.min(10, Math.round(r * 10) / 10)); }
function _mcChip(r) { return '<span class="mc2-chip mc2-c' + (r >= 8 ? 'a' : r >= 7 ? 'b' : r >= 6 ? 'c' : 'd') + '">' + r.toFixed(1) + '</span>'; }
function _mcIni(n) { return String(n || '').replace(/\b(CC|C\.C\.|Cricket Club)\b/gi, '').trim().split(/\s+/).filter(Boolean).map(function(w) { return w[0]; }).slice(0, 2).join('').toUpperCase(); }
function _mcSurname(n) { return String(n || '').split(' ').slice(-1)[0]; }
function _mcOrdWord(n) { return ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n] || n + sdOrd(n); }
function _mcNumWord(n) { return ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] || String(n); }
function _mcSum(rows, k) { return rows.reduce(function(a, r) { return a + (Number(r[k]) || 0); }, 0); }
function _mcExtras(rows, total) { if (typeof total !== 'number' || !rows.length) return null; return Math.max(0, total - _mcSum(rows.filter(_did), 'Runs')); }
function _mcStreak(m) {
  var xi = CRICKET_DATA.matches.filter(function(x) { return x.Team === m.Team && x.Date <= m.Date; }).sort(function(a, b) { return a.Date < b.Date ? -1 : 1; }), s = 0;
  for (var j = xi.length - 1; j >= 0 && xi[j].Result === 'W'; j--) s++;
  return s;
}
function _mcH2H(m) {
  return CRICKET_DATA.matches.filter(function(x) { return x.Opponent === m.Opponent && x.Team === m.Team && x.Date <= m.Date; }).sort(function(a, b) { return a.Date < b.Date ? -1 : 1; });
}
function _mcHeadline(m, d, perf) {
  var opp = _esc(m.Opponent), top = perf.filter(function(p) { return p.side === 'us'; })[0], feat = '';
  if (top) {
    if (top.w >= 3 && top.w * 22 >= top.runs) feat = _esc(_mcSurname(top.name)) + '’s ' + _mcNumWord(top.w) + '-wicket haul';
    else if (top.runs >= 30) feat = _esc(_mcSurname(top.name)) + '’s ' + top.runs;
    else if (top.w >= 2) feat = _esc(_mcSurname(top.name)) + '’s ' + top.w + '/' + top.r;
  }
  if (m.Result === 'W') {
    var s = _mcStreak(m);
    var tail = s >= 3 ? (s <= 10 ? 'a ' + _mcOrdWord(s) : s + sdOrd(s)) + ' win in a row' : 'victory over ' + opp;
    return feat ? feat.charAt(0).toUpperCase() + feat.slice(1) + ' sets up ' + tail : 'Hessle beat ' + opp + ' ' + _mcMargin(m);
  }
  if (m.Result === 'L') return opp + ' win ' + _mcMargin(m) + (feat ? ' despite ' + feat : '');
  if (m.Result === 'D' && !isTie(m)) return 'Hessle draw with ' + opp + (feat ? ' as ' + feat + ' goes unrewarded' : '');
  if (isTie(m)) return 'Nothing to split Hessle and ' + opp + ' in a tie';
  var r = { A: 'abandoned', C: 'cancelled' }[m.Result];
  return 'Hessle v ' + opp + (r ? ' ' + r : '');
}
function _mcStandfirst(m, d, perf) {
  var opp = _esc(m.Opponent), batFirst = m['Bat/Field First'] === 'Bat';
  var first = batFirst ? ['Hessle', _mcScore(m['Runs Scored'], m['Wickets Lost'])] : [opp, _mcScore(m['Runs Conceded'], m['Wickets Taken'])];
  var bowlers = d.bowl.filter(function(r) { return (r.Wickets || 0) >= 3; }).sort(function(a, b) { return b.Wickets - a.Wickets; });
  var bats = d.bat.filter(function(r) { return _did(r) && r.Runs >= 40; }).sort(function(a, b) { return b.Runs - a.Runs; });
  var why = '';
  if (!batFirst && bowlers.length) why = ' as ' + bowlers.slice(0, 2).map(function(r) { return _esc(r.Bowler); }).join(' and ') + (bowlers.length > 1 ? ' shared ' + _mcNumWord(bowlers[0].Wickets + bowlers[1].Wickets) + ' wickets' : ' took ' + bowlers[0].Wickets + '/' + bowlers[0].Runs);
  else if (batFirst && bats.length) why = ', ' + _esc(bats[0].Batter) + ' making ' + bats[0].Runs;
  var s = first[0] + ' made ' + first[1] + why + '.';
  if (m.Result === 'W' && !batFirst) s += ' The chase was wrapped up in ' + m['Overs Batted'] + ' overs.';
  else if (m.Result === 'W') s += ' ' + opp + ' were held to ' + _mcScore(m['Runs Conceded'], m['Wickets Taken']) + '.';
  else if (m.Result === 'L') s += ' ' + (batFirst ? opp + ' got there in ' + m['Overs Bowled'] + ' overs.' : 'Hessle replied with ' + _mcScore(m['Runs Scored'], m['Wickets Lost']) + '.');
  return s;
}
function _mcCallouts(m, d) {
  var out = [], s = _mcStreak(m), h = _mcH2H(m), last = h.slice(-5);
  if (m.Result === 'W' && s >= 2) out.push([String(s), 'wins in a row for the ' + m.Team + ' XI']);
  if (last.length >= 3) out.push([last.filter(function(x) { return x.Result === 'W'; }).length + ' of ' + last.length, 'recent games against ' + _esc(m.Opponent) + ' won']);
  var mu = _mcSum(d.bowl, 'Maidens'), mt = _mcSum(d.oBowl, 'Maidens');
  if (mu || mt) out.push([String(mu), 'maidens bowled by Hessle' + (d.oBowl.length ? ' (' + _esc(m.Opponent) + ' ' + mt + ')' : '')]);
  var big = d.pts.slice().sort(function(a, b) { return b.Runs - a.Runs; })[0];
  if (big) out.push([big.Runs + (big.Unbroken ? '*' : ''), 'best Hessle stand, for the ' + big.Wicket + sdOrd(big.Wicket) + ' wicket']);
  return out.slice(0, 3);
}
function _mcHero(m, d, v) {
  var res = m.Result === 'W' ? ['WON', 'w'] : m.Result === 'L' ? ['LOST', 'l'] : [({ D: 'DRAWN', T: 'TIED', A: 'ABANDONED', C: 'CANCELLED' }[m.Result] || 'RESULT'), 'd'];
  var sum = m.Result === 'W' ? 'Hessle won ' + _mcMargin(m) : m.Result === 'L' ? _esc(m.Opponent) + ' won ' + _mcMargin(m) : res[0].charAt(0) + res[0].slice(1).toLowerCase();
  var motmP = d.motm ? _mcPerformers(m, d).find(function(p) { return p.side === 'us' && p.name === d.motm; }) : null;
  var side = function(us) {
    var sc = us ? _mcScore(m['Runs Scored'], m['Wickets Lost']) : _mcScore(m['Runs Conceded'], m['Wickets Taken']);
    var ov = us ? m['Overs Batted'] : m['Overs Bowled'], rr = us ? _mcRR(m['Runs Scored'], ov) : _mcRR(m['Runs Conceded'], ov);
    var badge = us ? '<img class="mc2-crest" src="logo.png" alt="Hessle CC crest">' : (crestHTML(m.Opponent, 'mc2-crest mc2-plate') || '<span class="mc2-crest mc2-opp" aria-hidden="true">' + _esc(_mcIni(m.Opponent)) + '</span>');
    return '<div class="mc2-side' + (us ? ' us' : ' them') + '">' + badge + '<div class="mc2-sc"><span class="mc2-tn">' + (us ? 'Hessle CC' : _esc(m.Opponent)) + '</span>' +
      '<span class="mc2-big">' + sc + '</span><span class="mc2-ov">' + (ov == null ? '' : ov + ' overs') + '<span class="mc2-rr"> · run rate ' + rr + '</span></span></div></div>';
  };
  var tabs = MC_TABS.map(function(t) {
    return '<button type="button" role="tab" aria-selected="' + (t[0] === _MC_TAB) + '" class="mc2-tab' + (t[0] === _MC_TAB ? ' on' : '') + '" onclick="mcTab(\'' + t[0] + '\')"><span class="mc2-tl">' + t[1] + '</span><span class="mc2-ts">' + (t[2] || t[1]) + '</span></button>';
  }).join('');
  return '<section class="mc2-hero" aria-label="Scoreboard"><div class="mc2-stripe"><i></i><i></i><i></i></div><div class="mc2-hin">' +
    '<div class="mc2-meta"><a href="#" onclick="showPage(\'matches\');return false" aria-label="Back to all matches">&larr;<span class="mc2-hide-s"> All matches</span></a><span class="mc2-dot">/</span>' +
      '<span>' + m.Team + ' XI · ' + _shortDate(m.Date, true) + ' · ' + (m['Home/Away'] === 'Home' ? 'Home' : 'Away') + '</span><span class="mc2-res mc2-' + res[1] + '">' + res[0] + '</span></div>' +
    '<div class="mc2-board">' + side(true) + '<span class="mc2-v">V</span>' + side(false) + '</div></div>' +
    '<div class="mc2-bar"><div class="mc2-hin mc2-barin"><span class="mc2-sum">' + sum + '</span>' +
      (d.motm ? '<span class="mc2-motm">&#9733; Man of the Match <b>' + sdLink(d.motm) + '</b>' + (motmP && motmP.o ? ' ' + motmP.w + '/' + motmP.r : motmP && motmP.runs ? ' ' + motmP.runs + (motmP.out ? '' : '*') : '') + '</span>' : '') +
      '<span class="mc2-acts"><button type="button" class="mc2-b" onclick="shareMatchCard()">Share</button><button type="button" class="mc2-b ghost" onclick="copyShareLink()">Copy link</button>' +
      (v ? '<button type="button" class="mc2-b ghost" onclick="mcTab(\'watch\')">&#9654; Watch the stream</button>' : '') + '</span></div></div></section>' +
    '<nav class="mc2-tabs" role="tablist" aria-label="Match sections"><div class="mc2-hin mc2-tabin">' + tabs + '</div></nav>';
}
function _mcSummary(m, d) {
  var perf = _mcPerformers(m, d), opp = _esc(m.Opponent);
  var ext = _mcExtras(d.bat, m['Runs Scored']), oExt = _mcExtras(d.oBat, m['Runs Conceded']);
  var f4 = _mcSum(d.bat.filter(_did), '4s'), f6 = _mcSum(d.bat.filter(_did), '6s'), o4 = _mcSum(d.oBat.filter(_did), '4s'), o6 = _mcSum(d.oBat.filter(_did), '6s');
  var have = d.oBat.length > 0, big = d.pts.slice().sort(function(a, b) { return b.Runs - a.Runs; })[0];
  var strip = [['Run rate', _mcRR(m['Runs Scored'], m['Overs Batted']), 'v ' + _mcRR(m['Runs Conceded'], m['Overs Bowled'])], ['Fours', f4, have ? 'v ' + o4 : ''], ['Sixes', f6, have ? 'v ' + o6 : ''],
    ['Extras', ext == null ? '–' : ext, oExt == null ? '' : 'v ' + oExt], ['Maidens', _mcSum(d.bowl, 'Maidens'), d.oBowl.length ? 'v ' + _mcSum(d.oBowl, 'Maidens') : ''],
    ['Best stand', big ? big.Runs + (big.Unbroken ? '*' : '') : '–', big ? big.Wicket + sdOrd(big.Wicket) + ' wkt' : '']];
  var story = _mcStory(m, d), paras = [];
  for (var i = 0; i < story.length; i += 2) paras.push(story.slice(i, i + 2).join(' '));
  if (paras.length) paras[0] = paras[0].replace(/^([A-Za-z])/, '<span class="mc2-drop" aria-hidden="true">$1</span><span class="mc2-sr">$1</span>');
  var calls = _mcCallouts(m, d), ctx = _mcContext(m, d).filter(function(c) { return !(/win in a row/.test(c) && calls.some(function(x) { return /wins in a row/.test(x[1]); })); });
  var us = perf.filter(function(p) { return p.side === 'us'; }), them = perf.filter(function(p) { return p.side === 'them'; }).slice(0, 3);
  var star = us.find(function(p) { return p.name === d.motm; }) || null, starLabel = '&#9733; Man of the Match';
  if (!star && us.length) { star = us[0]; starLabel = '&#9733; Top rated'; }
  var rrow = function(p, ours) { return '<li><span class="mc2-rn">' + (ours ? sdLink(p.name) : _esc(p.name)) + '<small>' + p.line + '</small></span>' + _mcChip(_mcRating(p.score)) + '</li>'; };
  return '<div class="mc2-strip">' + strip.map(function(s) { return '<div><span class="mc2-sl">' + s[0] + '</span><span class="mc2-sv">' + s[1] + ' <small>' + s[2] + '</small></span></div>'; }).join('') + '</div>' +
    '<div class="mc2-sumgrid"><article class="mc2-card mc2-story">' +
      '<div class="mc2-kick">Match report</div><h1 class="mc2-h1">' + _mcHeadline(m, d, perf) + '</h1><p class="mc2-stand">' + _mcStandfirst(m, d, perf) + '</p>' +
      '<div class="mc2-cols">' + paras.map(function(p) { return '<p>' + p + '</p>'; }).join('') + '</div>' +
      (calls.length ? '<div class="mc2-calls">' + calls.map(function(c) { return '<div><b>' + c[0] + '</b><span>' + c[1] + '</span></div>'; }).join('') + '</div>' : '') +
      (ctx.length ? '<div class="mc2-know"><div class="mc2-kick muted">Worth knowing</div><ul>' + ctx.map(function(c) { return '<li>' + c + '</li>'; }).join('') + '</ul></div>' : '') +
    '</article><aside class="mc2-aside">' +
      (star ? '<section class="mc2-card mc2-star"><h2 class="mc2-kick gold">' + starLabel + '</h2><div class="mc2-starrow">' + _mcAv(star.name) +
        '<span class="mc2-sn">' + sdLink(star.name) + '<small>' + star.line + '</small></span>' + _mcChip(_mcRating(star.score)) + '</div></section>' : '') +
      (us.length ? '<section class="mc2-card mc2-rate" id="mc2Rate"><div class="mc2-rh"><h2>Player ratings</h2><span>Out of 10, from the scorecard</span></div>' +
        '<div class="mc2-grp">Hessle</div><ol class="mc2-us">' + us.map(function(p) { return rrow(p, true); }).join('') + '</ol>' +
        (them.length ? '<div class="mc2-themg"><div class="mc2-grp">' + opp + '’s best</div><ol>' + them.map(function(p) { return rrow(p, false); }).join('') + '</ol></div>' : '') +
        (us.length > 5 || them.length ? '<button type="button" class="mc2-more" onclick="document.getElementById(\'mc2Rate\').classList.add(\'all\')">All ' + us.length + ' Hessle players' + (them.length ? ' + ' + opp + '’s best' : '') + '</button>' : '') +
        '<p class="mc2-note">Ratings weigh runs and strike rate, wickets and economy, and catches, stumpings and run-outs. The top-rated Hessle player is Man of the Match.</p></section>' : '') +
    '</aside></div>';
}
function _mcScorecard(m, d) {
  var opp = _esc(m.Opponent), batFirst = m['Bat/Field First'] === 'Bat';
  // an old game with a team sheet but no individual scores: the totals and who played
  if (d.sheet && d.sheet.length && !d.bat.length && !d.bowl.length) {
    return '<section class="mc2-card mc2-pad"><h2 class="mc2-h2">Scorecard not recorded on Play-Cricket</h2>' +
      '<p class="mc2-mut">Hessle ' + _mcScore(m['Runs Scored'], m['Wickets Lost']) + (m['Overs Batted'] ? ' (' + m['Overs Batted'] + ' overs)' : '') +
      ' · ' + opp + ' ' + _mcScore(m['Runs Conceded'], m['Wickets Taken']) + (m['Overs Bowled'] ? ' (' + m['Overs Bowled'] + ' overs)' : '') + '</p>' +
      '<p class="mc2-mut">Only the result and the team sheet were entered for this game, so it counts as an appearance for everyone below but adds nothing to their figures.</p>' +
      '<h3 class="mc2-th">Hessle team</h3><div class="mc2-dnb">' + d.sheet.map(function(n) { return sdLink(n); }).join(', ') + '</div></section>';
  }
  var cum = 0, fowUs = []; d.pts.forEach(function(p) { cum += p.Runs; if (!p.Unbroken) fowUs.push('<span>' + cum + '-' + p.Wicket + '</span>'); });
  var inn = function(ours) {
    var bat = ours ? d.bat : d.oBat, bowl = ours ? d.oBowl : d.bowl;
    var total = ours ? m['Runs Scored'] : m['Runs Conceded'], wk = ours ? m['Wickets Lost'] : m['Wickets Taken'], ov = ours ? m['Overs Batted'] : m['Overs Bowled'];
    var name = ours ? 'Hessle' : opp, ext = _mcExtras(bat, total), link = function(n) { return ours ? sdLink(n) : _esc(n); }, blink = function(n) { return ours ? _esc(n) : sdLink(n); };
    var dnb = bat.filter(function(r) { return !_did(r); });
    var batT = bat.length ? '<div class="mc2-card mc2-tw"><table class="mc2-t"><thead><tr><th scope="col">Batter</th><th scope="col" class="mc2-hm"></th><th scope="col">R</th><th scope="col">B</th><th scope="col">4s</th><th scope="col">6s</th><th scope="col" class="mc2-hm">SR</th></tr></thead><tbody>' +
      bat.filter(_did).map(function(r) {
        return '<tr><td><b>' + link(r.Batter) + '</b><small class="mc2-sm">' + r._how + '</small></td><td class="mc2-how mc2-hm">' + r._how + '</td><td class="n"><b>' + r.Runs + '</b></td><td class="n">' + (r.Balls == null ? '' : r.Balls) + '</td><td class="n">' + (r['4s'] == null ? '' : r['4s']) + '</td><td class="n">' + (r['6s'] == null ? '' : r['6s']) + '</td><td class="n mc2-mut mc2-hm">' + (r.Balls ? (100 * r.Runs / r.Balls).toFixed(1) : '–') + '</td></tr>';
      }).join('') +
      '<tr class="mc2-ex"><td>Extras</td><td class="mc2-hm"></td><td class="n">' + (ext == null ? '–' : ext) + '</td><td colspan="4"></td></tr>' +
      '<tr class="mc2-tot"><td>Total</td><td class="mc2-hm mc2-mut">' + (ov == null ? '' : ov + ' overs') + '</td><td class="n">' + _mcScore(total, wk) + '</td><td colspan="4"></td></tr></tbody></table>' +
      (dnb.length ? '<div class="mc2-dnb">Did not bat: ' + dnb.map(function(r) { return link(r.Batter); }).join(', ') + '</div>' : '') + '</div>'
      : '<div class="mc2-card mc2-empty">' + (typeof DETAIL_READY !== 'undefined' && !DETAIL_READY ? 'Loading the full scorecard…' : 'No batting card is recorded for ' + name + ' in this game.') + '</div>';
    var bowlT = bowl.length ? '<div class="mc2-card mc2-tw"><div class="mc2-th">' + (ours ? opp : 'Hessle') + ' bowling</div><table class="mc2-t"><thead><tr><th scope="col">Bowler</th><th scope="col">O</th><th scope="col">M</th><th scope="col">R</th><th scope="col">W</th><th scope="col">Econ</th></tr></thead><tbody>' +
      bowl.map(function(r) { var e = _mcEcon(r.Runs, r.Overs); return '<tr><td><b>' + blink(r.Bowler) + '</b></td><td class="n">' + r.Overs + '</td><td class="n">' + (r.Maidens || 0) + '</td><td class="n">' + (r.Runs || 0) + '</td><td class="n"><b>' + (r.Wickets || 0) + '</b></td><td class="n mc2-mut">' + (e == null ? '–' : e.toFixed(2)) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '';
    var fow = '<div class="mc2-card mc2-fow"><div class="mc2-th">Fall of wickets</div><div>' + (ours ? (fowUs.length ? fowUs.join(' · ') : 'No wickets fell.') : 'Fall of wickets for ' + opp + ' isn’t in the scorecard data we hold.') + '</div></div>';
    return '<section class="mc2-inn" data-inn="' + (ours ? 'us' : 'them') + '"><div class="mc2-innh"><h2>' + name + ' innings</h2><span class="mc2-innt">' + _mcScore(total, wk) + '</span><span class="mc2-mut">' + (ov == null ? '' : ov + ' overs') + '</span></div>' +
      '<div class="mc2-inng"><div>' + batT + '</div><div class="mc2-col">' + bowlT + fow + '</div></div></section>';
  };
  var order = batFirst ? [true, false] : [false, true];
  var sw = '<div class="mc2-seg" role="tablist" aria-label="Innings">' + order.map(function(o, i) {
    return '<button type="button" role="tab" aria-selected="' + (i === 0) + '" class="' + (i === 0 ? 'on' : '') + '" onclick="_mcInn(this,\'' + (o ? 'us' : 'them') + '\')">' + (o ? 'Hessle ' + _mcScore(m['Runs Scored'], m['Wickets Lost']) : opp + ' ' + _mcScore(m['Runs Conceded'], m['Wickets Taken'])) + '</button>';
  }).join('') + '</div>';
  var mx = Math.max.apply(null, d.pts.map(function(x) { return x.Runs; }).concat([1]));
  var pts = d.pts.length ? '<section class="mc2-card mc2-pad"><h2 class="mc2-h2">Hessle partnerships</h2>' + d.pts.map(function(p) {
    return '<div class="mc2-pt"><span class="mc2-mut">' + p.Wicket + sdOrd(p.Wicket) + '</span><span class="mc2-track"><i style="width:' + Math.max(3, 100 * p.Runs / mx) + '%"></i></span><b>' + p.Runs + (p.Unbroken ? '*' : '') + '</b><span class="mc2-mut mc2-ell">' + _esc(_ini(p.Batter1)) + ' &amp; ' + _esc(_ini(p.Batter2)) + '</span></div>';
  }).join('') + '</section>' : '';
  return '<div class="mc2-scw" data-show="' + (order[0] ? 'us' : 'them') + '">' + sw + order.map(inn).join('') + '</div>' + pts;
}
function _mcInn(btn, which) {
  var w = btn.closest('.mc2-scw'); w.setAttribute('data-show', which);
  w.querySelectorAll('.mc2-seg button').forEach(function(b) { var on = b === btn; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
}
function _mcStats(m, d) {
  var opp = _esc(m.Opponent), have = d.oBat.length > 0, haveB = d.oBowl.length > 0;
  var bb = d.bat.filter(_did), ob = d.oBat.filter(_did);
  var f4 = _mcSum(bb, '4s'), f6 = _mcSum(bb, '6s'), o4 = _mcSum(ob, '4s'), o6 = _mcSum(ob, '6s');
  var rows = [['Run rate', Number(_mcRR(m['Runs Scored'], m['Overs Batted'])) || 0, Number(_mcRR(m['Runs Conceded'], m['Overs Bowled'])) || 0, true],
    ['Fours', f4, o4, have], ['Sixes', f6, o6, have], ['Runs in boundaries', f4 * 4 + f6 * 6, o4 * 4 + o6 * 6, have],
    ['Maidens bowled', _mcSum(d.bowl, 'Maidens'), _mcSum(d.oBowl, 'Maidens'), haveB], ['Wides bowled', _mcSum(d.bowl, 'Wides'), _mcSum(d.oBowl, 'Wides'), haveB],
    ['No-balls bowled', _mcSum(d.bowl, 'No Balls'), _mcSum(d.oBowl, 'No Balls'), haveB],
    ['Extras received', _mcExtras(d.bat, m['Runs Scored']), _mcExtras(d.oBat, m['Runs Conceded']), have]];
  var cmp = rows.filter(function(r) { return r[3] && r[1] != null && r[2] != null && (r[1] || r[2]); }).map(function(r) {
    var mx = Math.max(r[1], r[2], 0.0001);
    return '<div class="mc2-cr"><b class="mc2-cv">' + r[1] + '</b><span class="mc2-track rt"><i style="width:' + 100 * r[1] / mx + '%"></i></span><span class="mc2-cl">' + r[0] + '</span><span class="mc2-track bl"><i style="width:' + 100 * r[2] / mx + '%"></i></span><b class="mc2-cv them">' + r[2] + '</b></div>';
  }).join('');
  var hbar = function(list, max) { return list.map(function(e) { return '<div class="mc2-hb"><span class="mc2-ell">' + e[0] + '</span><span class="mc2-track"><i style="width:' + Math.min(100, 100 * e[1] / max) + '%"></i></span><span class="mc2-hv"><b>' + e[2] + '</b> <span class="mc2-mut">' + e[3] + '</span></span></div>'; }).join(''); };
  var eco = d.bowl.filter(function(r) { return _mcBalls(r.Overs); }).map(function(r) { var e = _mcEcon(r.Runs, r.Overs); return [sdLink(r.Bowler), e, e.toFixed(2), (r.Wickets || 0) + '/' + (r.Runs || 0)]; }).sort(function(a, b) { return a[1] - b[1]; });
  var sr = bb.filter(function(r) { return r.Balls >= 6 && !r.BallsEstimated; }).map(function(r) { var s = 100 * r.Runs / r.Balls; return [sdLink(r.Batter), s, s.toFixed(0), r.Runs + ' (' + r.Balls + ')']; }).sort(function(a, b) { return b[1] - a[1]; });
  var how = function(rows) {
    var c = {}; rows.forEach(function(r) { var h = r.Dismissal; if (!h || /not out|DNB|Absent|^-$/i.test(h)) return; h = { 'Ct & B': 'Caught', 'Caught': 'Caught' }[h] || h; c[h] = (c[h] || 0) + 1; });
    return Object.keys(c).map(function(k) { return [k, c[k]]; }).sort(function(a, b) { return b[1] - a[1]; });
  };
  var howBar = function(list, cols) {
    var t = list.reduce(function(a, x) { return a + x[1]; }, 0); if (!t) return '<p class="mc2-mut">No wickets fell.</p>';
    return '<div class="mc2-split" role="img" aria-label="' + list.map(function(x) { return x[0] + ' ' + x[1]; }).join(', ') + '">' + list.map(function(x, i) { return '<span style="width:' + 100 * x[1] / t + '%;background:' + cols[i % cols.length] + '">' + (x[1] / t >= 0.12 ? x[0] + ' ' + x[1] : '') + '</span>'; }).join('') + '</div>';
  };
  var hOut = how(d.oBat), uOut = how(d.bat);
  var bowledBy = {}; d.oBat.forEach(function(r) { if (r.Dismissal === 'Bowled' && r.Bowler) bowledBy[r.Bowler] = (bowledBy[r.Bowler] || 0) + 1; });
  var topB = Object.keys(bowledBy).sort(function(a, b) { return bowledBy[b] - bowledBy[a]; })[0];
  var takers = {}; d.oBowl.forEach(function(r) { if (r.Wickets) takers[r.Bowler] = r.Wickets; });
  var nT = Object.keys(takers).length;
  return '<div class="mc2-stg">' +
    '<section class="mc2-card mc2-pad wide"><div class="mc2-rh"><h2 class="mc2-h2">Side by side</h2><span class="mc2-key"><i class="r"></i>Hessle <i class="b"></i>' + opp + '</span></div>' + cmp +
      (!have ? '<p class="mc2-note">' + opp + '’s batting card isn’t in our data for this game, so some comparisons are missing.</p>' : '') + '</section>' +
    '<section class="mc2-card mc2-pad wide"><h2 class="mc2-h2">Where the runs came from</h2><div class="mcx-bars mc2-bars">' +
      (m['Bat/Field First'] === 'Bat' ? _mcRunsBar('Hessle', d.bat, m['Runs Scored'], true) + (have ? _mcRunsBar(opp, d.oBat, m['Runs Conceded'], false) : '')
        : (have ? _mcRunsBar(opp, d.oBat, m['Runs Conceded'], false) : '') + _mcRunsBar('Hessle', d.bat, m['Runs Scored'], true)) + '</div></section>' +
    (eco.length ? '<section class="mc2-card mc2-pad"><h2 class="mc2-h2">Hessle bowling: economy</h2><p class="mc2-sub">Runs per over · shorter is better</p>' + hbar(eco, Math.max(6, eco[eco.length - 1][1])) + '</section>' : '') +
    (sr.length ? '<section class="mc2-card mc2-pad"><h2 class="mc2-h2">Hessle batting: strike rate</h2><p class="mc2-sub">Runs per 100 balls · 6 balls or more</p>' + hbar(sr, Math.max(130, sr[0][1])) + '</section>' : '') +
    '<section class="mc2-card mc2-pad wide mc2-two">' +
      (have ? '<div><h2 class="mc2-h2">How ' + opp + ' were out</h2>' + howBar(hOut, ['#d63a46', '#b02a37', '#e0646e', '#8f1c27']) + (topB && bowledBy[topB] >= 2 ? '<p class="mc2-cap">' + _esc(topB) + ' hit the stumps ' + _mcNumWord(bowledBy[topB]) + ' times.</p>' : '') + '</div>' : '') +
      '<div><h2 class="mc2-h2">How Hessle were out</h2>' + howBar(uOut, ['#2a5fb0', '#3d7fe0', '#6b9ee8', '#204a8a']) + (nT >= 3 ? '<p class="mc2-cap">' + _mcNumWord(nT).replace(/^./, function(c) { return c.toUpperCase(); }) + ' different ' + opp + ' bowlers took a wicket.</p>' : '') + '</div>' +
    '</section></div>';
}
function _mcHead2Head(m) {
  var D = CRICKET_DATA, opp = _esc(m.Opponent), h = _mcH2H(m);
  var w = h.filter(function(x) { return x.Result === 'W'; }).length, l = h.filter(function(x) { return x.Result === 'L'; }).length, o = h.length - w - l;
  var last = h.slice(-5), lw = last.filter(function(x) { return x.Result === 'W'; }).length;
  var title = w > l ? (lw >= 3 ? 'Hessle have the upper hand' : 'Hessle lead the way, but it’s close lately') : w < l ? (lw >= 3 ? 'The tide is turning' : opp + ' have the edge') : 'Honours even';
  var yr = m.Date.slice(0, 4), thisSeason = last.filter(function(x) { return x.Date.slice(0, 4) === yr; });
  var blurb = (w === l ? 'The all-time record is level' : (w > l ? 'Hessle lead' : opp + ' lead') + ' the all-time record') + (last.length >= 3 ? (l > w && lw * 2 > last.length ? ', but' : ', and') + ' Hessle have won ' + lw + ' of the last ' + last.length + ' meetings' + (thisSeason.length >= 2 && thisSeason.every(function(x) { return x.Result === 'W'; }) ? ', including ' + (thisSeason.length === 2 ? 'both' : 'all ' + thisSeason.length) + ' this season' : '') : '') + '.';
  var ds = function(x) { return x.Date === m.Date; };
  var cards = last.slice().reverse().map(function(x) {
    var r = x.Result === 'W' ? 'W' : x.Result === 'L' ? 'L' : (resKey(x) || '–');
    var mg = x.Result === 'W' ? 'Won ' + _mcMargin(x) : x.Result === 'L' ? 'Lost ' + _mcMargin(x) : ({ D: 'Drawn', T: 'Tied', A: 'Abandoned', C: 'Cancelled' }[resKey(x)] || '');
    return '<button type="button" class="mc2-g' + (ds(x) ? ' now' : '') + '" onclick="openMatchCentre(' + _esc(JSON.stringify(x.Date)) + ',' + _esc(JSON.stringify(x.Team)) + ',' + _esc(JSON.stringify(x.Opponent)) + ')">' +
      '<span class="mc2-gt"><span class="mc2-wl ' + (r === 'W' ? 'w' : r === 'L' ? 'l' : 'd') + '">' + r + '</span><span class="mc2-mut">' + _shortDate(x.Date) + ' · ' + (x['Home/Away'] === 'Home' ? 'Home' : 'Away') + '</span></span>' +
      '<span class="mc2-gs">' + _mcScore(x['Runs Scored'], x['Wickets Lost']) + ' <small>v ' + _mcScore(x['Runs Conceded'], x['Wickets Taken']) + '</small></span><span class="mc2-gm">' + mg + '</span></button>';
  }).join('');
  var keys = {}; h.forEach(function(x) { keys[x.Date + '|' + x.Team] = 1; });
  var inH = function(r) { return keys[r.Date + '|' + r.Team] && r.Opponent === m.Opponent; };
  var agg = function(rows, nk, vk, filt) { var t = {}; rows.filter(inH).filter(filt || function() { return true; }).forEach(function(r) { t[r[nk]] = (t[r[nk]] || 0) + (Number(r[vk]) || 0); }); return Object.keys(t).filter(function(n) { return t[n] > 0 && !NOT_PLAYERS.has(n); }).map(function(n) { return [n, t[n]]; }).sort(function(a, b) { return b[1] - a[1]; }).slice(0, 4); };
  var ourBat = agg(D.batting, 'Batter', 'Runs', _did), ourBowl = agg(D.bowling, 'Bowler', 'Wickets');
  var theirBat = agg(D.opp_batting || [], 'Batter', 'Runs', _did).slice(0, 3), theirBowl = agg(D.opp_bowling || [], 'Bowler', 'Wickets').slice(0, 3);
  var best = h.filter(function(x) { return typeof x['Runs Scored'] === 'number'; }).sort(function(a, b) { return b['Runs Scored'] - a['Runs Scored']; })[0];
  var lead = function(list, title, sub) {
    if (!list.length) return '';
    var mx = list[0][1];
    return '<section class="mc2-card mc2-pad"><h2 class="mc2-h2">' + title + '</h2><p class="mc2-sub">' + sub + '</p>' + list.map(function(p, i) {
      return '<div class="mc2-ld"><span class="mc2-mut">' + (i + 1) + '</span><span class="mc2-ell"><b>' + sdLink(p[0]) + '</b></span><span class="mc2-track"><i style="width:' + 100 * p[1] / mx + '%"></i></span><b class="n">' + p[1] + '</b></div>';
    }).join('') + '</section>';
  };
  var danger = theirBat.map(function(p) { return ['Runs', p[0], p[1], 'runs']; }).concat(theirBowl.map(function(p) { return ['Wickets', p[0], p[1], 'wkts']; }));
  return '<div class="mc2-stg">' +
    '<section class="mc2-card mc2-rec wide"><div>' + (crestFor(m.Opponent) ? '<div class="mc2-recc"><img src="logo.png" alt="">' + crestHTML(m.Opponent, 'mc2-recp') + '</div>' : '') + '<div class="mc2-kick">' + m.Team + ' XI v ' + opp + '</div><h2 class="mc2-h1 sm">' + title + '</h2><p class="mc2-stand sm">' + blurb + '</p></div>' +
      '<div><div class="mc2-recn"><span><b>' + w + '</b> Hessle wins</span><span class="mc2-mut">' + h.length + ' games since ' + _shortDate(h[0].Date).replace(/^\S+\s/, '') + (o ? ' · ' + o + ' other result' + (o === 1 ? '' : 's') : '') + '</span><span class="them">' + opp + ' wins <b>' + l + '</b></span></div>' +
      '<div class="mc2-split big" role="img" aria-label="Hessle ' + w + ' wins, ' + opp + ' ' + l + ' wins"><span style="width:' + 100 * w / h.length + '%;background:#d63a46"></span>' + (o ? '<span style="width:' + 100 * o / h.length + '%;background:#56606e"></span>' : '') + '<span style="width:' + 100 * l / h.length + '%;background:#3d7fe0"></span></div></div></section>' +
    '<section class="mc2-card mc2-pad wide"><h2 class="mc2-h2">Last ' + (last.length === 1 ? 'meeting' : last.length + ' meetings') + '</h2><div class="mc2-games">' + cards + '</div></section>' +
    lead(ourBat, 'Our runs against them', 'Most runs for Hessle in this fixture') + lead(ourBowl, 'Our wickets against them', 'Most wickets for Hessle in this fixture') +
    (danger.length || best ? '<section class="mc2-card mc2-pad wide">' + (danger.length ? '<div class="mc2-rh"><h2 class="mc2-h2">Their danger men</h2><span>From the detailed scorecards we hold</span></div><div class="mc2-dg">' +
      danger.map(function(x) { return '<div><span class="mc2-dk">' + x[0] + '</span><b class="mc2-ell">' + _esc(x[1]) + '</b><span class="mc2-dv">' + x[2] + ' <small>' + x[3] + '</small></span></div>'; }).join('') + '</div>' : '') +
      (best ? '<p class="mc2-cap">Our best total in the fixture: <b>' + _mcScore(best['Runs Scored'], best['Wickets Lost']) + '</b> ' + (best['Home/Away'] === 'Home' ? 'at home' : 'away') + ' on ' + _shortDate(best.Date) + '.</p>' : '') + '</section>' : '') +
  '</div>';
}
function _mcWatch(m, d, v) {
  var moments = _mcMoments(m, d);
  var others = (STREAMS.videos || []).filter(function(x) { return !v || x.id !== v.id; }).sort(function(a, b) { return (b.date || b.published || '') < (a.date || a.published || '') ? -1 : 1; }).slice(0, 4);
  var player = v ? _ytFrame(v.id, _streamLabel(v), false) + '<div class="mc2-vt"><div><h2>' + _esc(v.title || _streamLabel(v)) + '</h2><span class="mc2-mut">Full replay · ' + _shortDate(m.Date, true) + ' · Hessle CC on YouTube</span></div>' +
      '<a class="mc2-b ghost" href="https://www.youtube.com/watch?v=' + encodeURIComponent(v.id) + '" target="_blank" rel="noopener">Open on YouTube &#8599;</a></div>'
    : '<div class="mc2-card mc2-nov"><b>No stream for this game</b><span>Home games are streamed live on the club’s YouTube channel' + (STREAMS.ready ? '' : ' (still checking for a replay…)') + '. Replays appear here once they’re matched to the scorecard.</span>' + '</div>';
  return '<div class="mc2-wg"><div class="mc2-col">' + player + '</div>' +
    '<aside class="mc2-card mc2-pad"><h2 class="mc2-h2">Key moments</h2><p class="mc2-sub">From the scorecard</p>' +
      (moments.length ? '<ul class="mcx-mom mc2-mom">' + moments.map(function(x) { return '<li class="' + x[3] + '"><span class="mcx-mi" aria-hidden="true">' + x[0] + '</span><span><b>' + x[1] + '</b><small>' + x[2] + '</small></span></li>'; }).join('') + '</ul>' : '<p class="mc2-mut">Nothing stood out on the scorecard.</p>') +
    '</aside>' +
    (others.length ? '<section class="wide"><h2 class="mc2-h2">More from Hessle CC</h2><div class="mc2-more-v">' + others.map(function(x) {
      return '<button type="button" onclick="openStream(' + _esc(JSON.stringify(x.id)) + ',' + _esc(JSON.stringify(_streamLabel(x))) + ')"><img src="https://i.ytimg.com/vi/' + encodeURIComponent(x.id) + '/mqdefault.jpg" alt="" loading="lazy"><b>' + _esc(_streamLabel(x)) + '</b>' + (x.date ? '<span class="mc2-mut">' + _shortDate(x.date) + '</span>' : '') + '</button>';
    }).join('') + '</div></section>' : '') + '</div>';
}
function renderMatchCentre() {
  var root = document.getElementById('mc-root'); if (!root) return;
  var m = _MC;
  if (!m) { var dd = getURLParam('d'), tt = getURLParam('t'), oo = getURLParam('o'); m = _MC = CRICKET_DATA.matches.find(function(x) { return x.Date === dd && x.Team === tt && (!oo || x.Opponent === oo); }); }
  if (!m) { root.innerHTML = '<div class="ov-empty"><p>No game picked yet. Choose one from the Matches page to see its scorecard, ratings and report.</p>' +
    '<button type="button" class="wt-morebtn" onclick="showPage(\'matches\')">Go to matches</button></div>'; return; }
  if (!MC_TABS.some(function(t) { return t[0] === _MC_TAB; })) _MC_TAB = 'summary';
  var d = _mcData(m), v = (typeof streamFor === 'function') ? streamFor(m.Date, m.Team) : null, body;
  try {
    body = _MC_TAB === 'scorecard' ? _mcScorecard(m, d) : _MC_TAB === 'stats' ? _mcStats(m, d) : _MC_TAB === 'h2h' ? _mcHead2Head(m) : _MC_TAB === 'watch' ? _mcWatch(m, d, v) : _mcSummary(m, d);
  } catch (e) { console.error(e); body = '<p class="ov-empty">This section couldn’t be shown for this game.</p>'; }
  root.innerHTML = '<div class="mc2">' + _mcHero(m, d, v) + '<div class="mc2-body mc2-' + _MC_TAB + '">' + body + '</div></div>';
}

