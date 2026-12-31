// ============================================================
// SEASON AWARDS — a season's trophy cabinet: Team of the Season plus
// individual award categories, each shareable as an image.
// ============================================================
function renderSeasonAwards() {
  if (!document.getElementById('sa-toty-list')) return;
  var year = yxSeason();

  // The season on the site's picker (the latest when it has several, or none), for the XIs on it.
  var batF = CRICKET_DATA.batting.filter(function(r) { return r.Date.slice(0, 4) === year && teamInFilter(r.Team); });
  var bowlF = CRICKET_DATA.bowling.filter(function(r) { return r.Date.slice(0, 4) === year && teamInFilter(r.Team); });
  var fldF = CRICKET_DATA.fielding.filter(function(r) { return r.Date.slice(0, 4) === year && teamInFilter(r.Team); });
  var kpF = CRICKET_DATA.keeping.filter(function(r) { return r.Date.slice(0, 4) === year && teamInFilter(r.Team); });
  var motmF = CRICKET_DATA.motm.filter(function(r) { return r.Date.slice(0, 4) === year && teamInFilter(r.Team); });

  // ── Team of the Season: a genuinely balanced XI, not just the top 11 by
  // raw score. Every player is classified by role from their own season
  // data (batting load vs bowling load vs any wicketkeeping), then the XI
  // is filled against a normal cricket template: 5 batters, 1 keeper, 2
  // all-rounders, 3 bowlers — falling back to the next-best player
  // regardless of role if any bucket comes up short.
  document.getElementById('sa-toty-title').textContent = 'Balanced XI by role — ' + year + (teamFilterLabel() ? ' · ' + teamFilterLabel() : '');
  document.getElementById('sa-note').textContent = (selTeams.size ? 'The ' + teamFilterLabel() + '’s season' : 'The whole club’s season, every XI combined') + (selYears.size === 1 ? '' : ': ' + year + ', the latest. Pick a year above for another') + '. A balanced XI by role, not just the top eleven scorers.';
  var allPlayers = Array.from(new Set(batF.map(function(r) { return r.Batter; }).concat(bowlF.map(function(r) { return r.Bowler; })).filter(Boolean)));

  // A genuine squad regular should have played a reasonable slice of the
  // season, not just turned out once or twice — otherwise the fallback fill
  // below can end up including someone with a handful of matches and almost
  // no output just to reach 11 names. The bar scales with how much cricket
  // was actually played that year, so short/interrupted seasons aren't
  // unfairly emptied out by a fixed number.
  var seasonMatchCount = new Set(CRICKET_DATA.matches.filter(function(m) { return m.Date.slice(0, 4) === year && teamInFilter(m.Team); }).map(function(m) { return m.Date + m.Team + m.Opponent; })).size;
  var minMatchesForEligibility = Math.max(4, Math.round(seasonMatchCount * 0.25));

  var playerData = {};
  allPlayers.forEach(function(p) {
    var pBat = batF.filter(function(r) { return r.Batter === p; });
    var pBowl = bowlF.filter(function(r) { return r.Bowler === p; });
    var pFld = fldF.filter(function(r) { return r.Fielder === p; });
    var pKp = kpF.filter(function(r) { return r.Keeper === p; });
    var ms = new Set(
      pBat.map(function(r) { return r.Date + r.Team + r.Opponent; })
      .concat(pBowl.map(function(r) { return r.Date + r.Team + r.Opponent; }))
    );
    var matchCount = ms.size;
    var impact = computeImpact(p, pBat, pBowl, pFld, pKp, motmF, matchCount);

    var batInns = pBat.filter(function(r) { return r.Dismissal !== 'DNB' && typeof r.Runs === 'number'; }).length;
    var battingOuts = pBat.filter(function(r) { return r.Dismissal !== 'DNB' && !wasNotOut(r) && typeof r.Runs === 'number'; }).length;
    // A true average (runs per dismissal, not runs per innings) — a total can
    // look respectable while hiding a string of failures padded by one good
    // day. If they were never out, fall back to their raw total rather than
    // an undefined average.
    var trueBattingAvg = battingOuts > 0 ? impact.runs / battingOuts : impact.runs;
    var bowlMatches = new Set(pBowl.map(function(r) { return r.Date + r.Team + r.Opponent; })).size;
    var wkts = pBowl.reduce(function(s, r) { return s + (r.Wickets || 0); }, 0);
    var wpm = bowlMatches > 0 ? wkts / bowlMatches : 0;
    var battingAvgProxy = batInns > 0 ? impact.runs / batInns : 0;
    // Count distinct MATCHES kept, not keeping dismissal records — someone
    // with 3 catches in a single fill-in appearance shouldn't outrank a
    // genuine season-long keeper who kept in several different matches.
    var keptMatches = new Set(pKp.map(function(r) { return r.Date + r.Team + r.Opponent; })).size;
    var hasKept = keptMatches >= 3;

    var role;
    if (hasKept) role = 'Keeper';
    else {
      var bowlsEnough = bowlMatches >= 3;
      var batsEnough = batInns >= 3;
      if (bowlsEnough && !batsEnough) role = 'Bowler';
      else if (batsEnough && !bowlsEnough) role = 'Batter';
      else if (bowlsEnough && batsEnough) {
        if (wpm >= 1.0 && battingAvgProxy < 15) role = 'Bowler';
        else if (wpm < 0.5 && battingAvgProxy >= 15) role = 'Batter';
        else role = 'All-rounder';
      } else {
        // Not enough of either to call them a genuine specialist — rather
        // than defaulting blindly to Batter, lean toward whichever
        // discipline they actually contributed more value to, even on a
        // small sample (roughly weighting a wicket like 20 runs).
        role = (wkts * 20 > impact.runs) ? 'Bowler' : 'Batter';
      }
    }

    playerData[p] = { player: p, role: role, impact: impact, matchCount: matchCount, batInns: batInns, wkts: wkts, trueBattingAvg: trueBattingAvg };
  });

  // Playing enough matches isn't the same as actually contributing while out
  // there — someone can turn out regularly and still have a genuinely weak
  // season. Require a sensible minimum output for the role they've been
  // classified into (a keeper's primary value is glovework, so no batting
  // bar there; a batter needs both a real base of runs AND a genuine
  // average — a padded total from lots of low scores shouldn't count).
  function meetsQualityBar(x) {
    if (x.role === 'Keeper') return true;
    if (x.role === 'Batter') return x.impact.runs >= 50 && x.trueBattingAvg >= 12;
    if (x.role === 'Bowler') return x.wkts >= 5;
    if (x.role === 'All-rounder') return x.impact.runs >= 30 && x.wkts >= 3;
    return true;
  }
  var pool = Object.values(playerData).filter(function(x) { return x.matchCount >= minMatchesForEligibility && meetsQualityBar(x); });
  function takeTop(fromRole, n, excludeSet) {
    return pool.filter(function(x) { return x.role === fromRole && !excludeSet.has(x.player); })
      .sort(function(a, b) { return b.impact.total - a.impact.total; }).slice(0, n);
  }

  var picked = [], pickedNames = new Set();
  function addPicks(arr) { arr.forEach(function(x) { picked.push(x); pickedNames.add(x.player); }); }

  addPicks(takeTop('Keeper', 1, pickedNames));
  addPicks(takeTop('All-rounder', 2, pickedNames));
  addPicks(takeTop('Bowler', 3, pickedNames));
  addPicks(takeTop('Batter', 5, pickedNames));

  // Fill any shortfall (e.g. not enough genuine all-rounders this season)
  // from whoever's left, best impact score first, regardless of role.
  if (picked.length < 11) {
    var remaining = pool.filter(function(x) { return !pickedNames.has(x.player); })
      .sort(function(a, b) { return b.impact.total - a.impact.total; });
    while (picked.length < 11 && remaining.length) {
      var next = remaining.shift();
      picked.push(next); pickedNames.add(next.player);
    }
  }
  // Display in a real batting order — openers through the top/middle order,
  // then the keeper (a common slot for a genuine keeper-batter), then
  // all-rounders, then bowlers at the tail — not just ranked by raw impact.
  // Best player within each role still bats highest in that group.
  var battingOrderTier = { 'Batter': 1, 'Keeper': 2, 'All-rounder': 3, 'Bowler': 4 };
  picked.sort(function(a, b) {
    return (battingOrderTier[a.role] - battingOrderTier[b.role]) || (b.impact.total - a.impact.total);
  });

  window._seasonTeamData = { xi: picked, year: year };

  var totyList = document.getElementById('sa-toty-list');
  if (picked.length === 0) {
    totyList.innerHTML = '<div style="padding:16px;text-align:center;color:var(--muted);font-size:0.85rem">Not enough data for this season yet.</div>';
  } else {
    var roleColor = { Keeper: '#cfd6e0', 'All-rounder': '#4cc27c', Bowler: '#5b93e8', Batter: '#f0717b' };
    totyList.innerHTML = picked.map(function(s, i) {
      var newGroup = i > 0 && picked[i-1].role !== s.role;
      return '<div style="display:flex;align-items:center;gap:12px;padding:8px 4px;border-bottom:1px solid var(--border)' + (newGroup ? ';margin-top:12px' : '') + '">' +
        '<div style="width:24px;color:var(--muted);font-weight:700;font-size:0.85rem">' + (i + 1) + '</div>' +
        '<div style="flex:1;min-width:0"><strong>' + s.player + '</strong> ' +
          '<span style="font-size:.75rem;color:' + (roleColor[s.role] || 'var(--muted)') + ';font-weight:600;margin-left:6px">' + s.role + '</span></div>' +
        '<div style="font-size:0.78rem;color:var(--muted)">' + s.impact.runs + ' runs \u00b7 ' + s.impact.wickets + ' wkts \u00b7 ' + s.impact.field + ' field</div>' +
      '</div>';
    }).join('');
  }

  // ── Individual season awards (club-wide, both XIs combined) ──
  var awards = [];

  // Player of the Season, by WAR — computed separately per XI since the two
  // teams play at genuinely different competitive levels (see the WAR
  // Leaderboard methodology), so "best player" should mean best relative to
  // that XI's own peers, not a single pooled comparison across both.
  TEAMS.filter(teamInFilter).forEach(function(team) {
    var w = seasonAwardRows(year, team);
    if (w.length) awards.push({ label: team + ' XI Player of the Season', value: w[0].war.toFixed(2) + ' WAR', who: w[0].player, detail: year });
  });

  // Most Improved — biggest rise in total WAR (both XIs combined, each judged
  // against its own baseline) from the previous season. Only players who
  // appeared in both seasons qualify, so a debut season can't count as
  // "improvement" from nothing.
  var prevYear = String(parseInt(year, 10) - 1);
  var hasPrev = CRICKET_DATA.matches.some(function(m){ return m.Date.slice(0,4) === prevYear; });
  if (hasPrev) {
    var nowRows = computeWarLeaderboard(year, [...selTeams]).rows, prevRows = computeWarLeaderboard(prevYear, [...selTeams]).rows;
    var prevMap = {};
    prevRows.forEach(function(r){ prevMap[r.player] = r.war; });
    var best = null;
    nowRows.forEach(function(r) {
      if (!(r.player in prevMap)) return;
      var delta = r.war - prevMap[r.player];
      if (!best || delta > best.delta) best = {player: r.player, delta: delta, from: prevMap[r.player], to: r.war};
    });
    if (best && best.delta > 0) {
      awards.push({ label: 'Most Improved', value: '+' + best.delta.toFixed(2) + ' WAR', who: best.player,
        detail: prevYear + ': ' + best.from.toFixed(2) + ' \u2192 ' + year + ': ' + best.to.toFixed(2) });
    }
  }

  function topBy(rows, valueFn, playerFn, minCount) {
    var totals = {}, counts = {};
    rows.forEach(function(r) {
      var p = playerFn(r);
      if (!p) return;
      totals[p] = (totals[p] || 0) + valueFn(r);
      counts[p] = (counts[p] || 0) + 1;
    });
    var entries = Object.keys(totals).filter(function(p) { return !minCount || counts[p] >= minCount; });
    if (!entries.length) return null;
    entries.sort(function(a, b) { return totals[b] - totals[a]; });
    return { player: entries[0], value: totals[entries[0]] };
  }

  var battingInns = batF.filter(function(r) { return r.Dismissal !== 'DNB' && typeof r.Runs === 'number'; });
  var mostRuns = topBy(battingInns, function(r) { return r.Runs; }, function(r) { return r.Batter; });
  if (mostRuns) awards.push({ label: 'Batter of the Season', value: mostRuns.value + ' runs', who: mostRuns.player, detail: year });

  var avgTotals = {}, avgOuts = {}, avgCounts = {};
  battingInns.forEach(function(r) {
    avgTotals[r.Batter] = (avgTotals[r.Batter] || 0) + r.Runs;
    if (!wasNotOut(r)) avgOuts[r.Batter] = (avgOuts[r.Batter] || 0) + 1;
    avgCounts[r.Batter] = (avgCounts[r.Batter] || 0) + 1;
  });
  var avgEntries = Object.keys(avgTotals).filter(function(p) { return avgCounts[p] >= 5 && avgOuts[p] > 0; })
    .map(function(p) { return { p: p, avg: avgTotals[p] / avgOuts[p] }; }).sort(function(a, b) { return b.avg - a.avg; });
  if (avgEntries.length) awards.push({ label: 'Best Batting Average', value: avgEntries[0].avg.toFixed(1), who: avgEntries[0].p, detail: 'Min 5 innings \u2014 ' + year });

  var mostWkts = topBy(bowlF, function(r) { return r.Wickets || 0; }, function(r) { return r.Bowler; });
  if (mostWkts) awards.push({ label: 'Bowler of the Season', value: mostWkts.value + ' wickets', who: mostWkts.player, detail: year });

  var econRuns = {}, econBalls = {}, econCounts = {};
  bowlF.forEach(function(r) {
    econRuns[r.Bowler] = (econRuns[r.Bowler] || 0) + (r.Runs || 0);
    econBalls[r.Bowler] = (econBalls[r.Bowler] || 0) + oversToBalls(r.Overs);
    econCounts[r.Bowler] = (econCounts[r.Bowler] || 0) + 1;
  });
  var econEntries = Object.keys(econRuns).filter(function(p) { return econCounts[p] >= 5 && econBalls[p] > 0; })
    .map(function(p) { return { p: p, econ: econRuns[p] / (econBalls[p] / 6) }; }).sort(function(a, b) { return a.econ - b.econ; });
  if (econEntries.length) awards.push({ label: 'Best Economy Rate', value: econEntries[0].econ.toFixed(2), who: econEntries[0].p, detail: 'Min 5 spells \u2014 ' + year });

  var mostField = topBy(fldF, function(r) { return (r.Dismissal === 'Caught' || r.Dismissal === 'Run Out') ? 1 : 0; }, function(r) { return r.Fielder; });
  if (mostField) awards.push({ label: 'Fielder of the Season', value: mostField.value + ' dismissals', who: mostField.player, detail: year });

  var mostMotm = topBy(motmF, function() { return 1; }, function(r) { return r.MOTM; });
  if (mostMotm) awards.push({ label: 'Most Man of the Match Awards', value: mostMotm.value, who: mostMotm.player, detail: year });

  var potmByYear = {};
  CRICKET_DATA.potm.forEach(function(r) {
    r.months.forEach(function(mo) {
      if (mo.slice(-4) === year) potmByYear[r.player] = (potmByYear[r.player] || 0) + 1;
    });
  });
  var potmEntries = Object.keys(potmByYear).sort(function(a, b) { return potmByYear[b] - potmByYear[a]; });
  if (potmEntries.length && !selTeams.size) awards.push({ label: 'Most Player of the Month Awards', value: potmEntries[0], noWho: true, valueIsWinner: true, count: potmByYear[potmEntries[0]], detail: year });

  // Leaderboards behind each award — built from exactly the same season data the award used
  function rankTotals(rows, valueFn, playerFn, fmt) {
    return function() {
      var t = {}; rows.forEach(function(r) { var p = playerFn(r), v = valueFn(r); if (typeof v !== 'number') v = parseFloat(v); if (p && v && !isNaN(v)) t[p] = (t[p] || 0) + v; });
      return Object.keys(t).sort(function(a, b) { return t[b] - t[a]; }).slice(0, 10).map(function(p) { return { player: p, value: fmt ? fmt(t[p]) : t[p] }; });
    };
  }
  var BOARDS = {};
  TEAMS.forEach(function(XI_POTS_TEAM) { BOARDS[XI_POTS_TEAM + ' XI Player of the Season'] = function() { return seasonAwardRows(year, XI_POTS_TEAM).slice(0, 10).map(function(r) { return { player: r.player, value: r.war.toFixed(2) + ' WAR' }; }); }; });
  Object.assign(BOARDS, {
    'Most Improved': function() {
      var pm = {}; computeWarLeaderboard(prevYear, [...selTeams]).rows.forEach(function(r) { pm[r.player] = r.war; });
      return computeWarLeaderboard(year, [...selTeams]).rows.filter(function(r) { return r.player in pm; })
        .map(function(r) { return { player: r.player, d: r.war - pm[r.player], from: pm[r.player], to: r.war }; })
        .sort(function(a, b) { return b.d - a.d; }).slice(0, 10)
        .map(function(e) { return { player: e.player, value: (e.d >= 0 ? '+' : '') + e.d.toFixed(2) + ' WAR', detail: e.from.toFixed(2) + ' \u2192 ' + e.to.toFixed(2) }; });
    },
    'Batter of the Season': rankTotals(battingInns, function(r) { return r.Runs; }, function(r) { return r.Batter; }, function(v) { return v + ' runs'; }),
    'Best Batting Average': function() { return avgEntries.slice(0, 10).map(function(e) { return { player: e.p, value: e.avg.toFixed(1), detail: avgCounts[e.p] + ' innings' }; }); },
    'Bowler of the Season': rankTotals(bowlF, function(r) { return r.Wickets || 0; }, function(r) { return r.Bowler; }, function(v) { return v + ' wickets'; }),
    'Best Economy Rate': function() { return econEntries.slice(0, 10).map(function(e) { return { player: e.p, value: e.econ.toFixed(2), detail: econCounts[e.p] + ' spells' }; }); },
    'Fielder of the Season': rankTotals(fldF, function(r) { return (r.Dismissal === 'Caught' || r.Dismissal === 'Run Out') ? 1 : 0; }, function(r) { return r.Fielder; }, function(v) { return v + ' dismissals'; }),
    'Most Man of the Match Awards': rankTotals(motmF, function() { return 1; }, function(r) { return r.MOTM; }, function(v) { return v + (v === 1 ? ' award' : ' awards'); }),
    'Most Player of the Month Awards': function() { return Object.keys(potmByYear).sort(function(a, b) { return potmByYear[b] - potmByYear[a]; }).slice(0, 10)
      .map(function(p) { return { player: p, value: potmByYear[p] + (potmByYear[p] === 1 ? ' month' : ' months') }; }); }
  });
  var NOTES = { 'Best Batting Average': 'Minimum 5 innings', 'Best Economy Rate': 'Minimum 5 spells', 'Most Improved': 'Change in total WAR from ' + prevYear + ' (players who appeared in both seasons)' };
  awards.forEach(function(a) { a.board = BOARDS[a.label]; a.boardNote = NOTES[a.label]; a.boardYear = year; });
  window._seasonAwardsData = awards;
  var grid = document.getElementById('sa-awards-grid');
  if (awards.length === 0) {
    grid.innerHTML = '<div style="padding:16px;text-align:center;color:var(--muted);font-size:0.85rem">Not enough data for this season yet.</div>';
    return;
  }
  var GROUPS = [
    {name:'Headline', cls:'sa-headline', labels:TEAMS.map(function(t) { return t + ' XI Player of the Season'; }).concat(['Most Improved'])},
    {name:'Batting', labels:['Batter of the Season','Best Batting Average']},
    {name:'Bowling', labels:['Bowler of the Season','Best Economy Rate']},
    {name:'Fielding & recognition', labels:['Fielder of the Season','Most Man of the Match Awards','Most Player of the Month Awards']}
  ];
  function cardHTML(a, idx) {
    var who = a.valueIsWinner ? a.value : a.who;
    var val = a.valueIsWinner ? (a.count + (a.count === 1 ? ' month' : ' months'))
            : (a.label === 'Most Man of the Match Awards' ? (a.value + (a.value === 1 ? ' award' : ' awards')) : a.value);
    // The year is already chosen at the top of the page, so don't repeat it on every card
    var det = (a.detail === year) ? '' : String(a.detail).replace(' \u2014 ' + year, '');
    var SHORT = {'Most Man of the Match Awards':'Most Man of the Match','Most Player of the Month Awards':'Most Player of the Month'};
    var AWARD_ROLE = {'Batter of the Season': 'batting', 'Best Batting Average': 'batting', 'Bowler of the Season': 'bowling',
                      'Best Economy Rate': 'bowling', 'Fielder of the Season': 'fielding'};
    return '<div class="sa-card lb-clickable" data-chart-role="' + (AWARD_ROLE[a.label] || 'club') + '" role="button" tabindex="0" title="View top 10" onclick="openSeasonAwardBoard(' + idx + ')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();openSeasonAwardBoard(' + idx + ');}"><div class="sa-card-top"><div class="sa-card-label">' + (SHORT[a.label] || a.label) + '</div>' +
      '<button onclick="event.stopPropagation();shareSeasonAward(' + idx + ')" title="Share as image">Share</button></div>' +
      '<div class="sa-card-who" title="' + _esc(who) + '">' + _esc(who) + '</div>' +
      '<div class="sa-card-val">' + val + '</div>' +
      (det ? '<div class="sa-card-detail">' + det + '</div>' : '') + '</div>';
  }
  var used = {};
  var out = GROUPS.map(function(g) {
    var cards = awards.map(function(a, idx) { return {a:a, idx:idx}; }).filter(function(x) { return g.labels.indexOf(x.a.label) !== -1; });
    cards.forEach(function(x) { used[x.idx] = true; });
    if (!cards.length) return '';
    return '<div class="sa-group ' + (g.cls || '') + '"><div class="sa-group-title">' + g.name + '</div><div class="sa-cards">' +
      cards.map(function(x) { return cardHTML(x.a, x.idx); }).join('') + '</div></div>';
  }).join('');
  var rest = awards.map(function(a, idx) { return used[idx] ? '' : cardHTML(a, idx); }).join('');
  grid.innerHTML = out + (rest ? '<div class="sa-group"><div class="sa-group-title">Other</div><div class="sa-cards">' + rest + '</div></div>' : '');
}

function shareSeasonAward(idx) {
  var a = (window._seasonAwardsData || [])[idx];
  if (!a) return;
  renderMilestoneCardCanvas({
    statBig: a.valueIsWinner ? String(a.count) : String(a.value),
    statLabel: a.label,
    player: a.valueIsWinner ? a.value : a.who,
    subtitle: a.valueIsWinner ? (a.count === 1 ? 'award win' : 'award wins') : '',
    context: 'Season Award',
    dateLabel: a.detail
  });
}

function shareSeasonTeamCard() {
  var data = window._seasonTeamData;
  if (!data || !data.xi.length) return;
  var W = 1080, H = 1350;
  var canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  var ctx = canvas.getContext('2d');

  function draw(logoImg) {
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#161b22'); grad.addColorStop(1, '#0d1117');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#c5202f'; ctx.fillRect(0, 0, W, 12);
    ctx.textAlign = 'center';
    if (logoImg) ctx.drawImage(logoImg, W/2 - 70, 50, 140, 140);
    ctx.fillStyle = '#8b949e';
    ctx.font = '700 30px "Inter", sans-serif';
    ctx.fillText('HESSLE CRICKET CLUB', W/2, 230);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 64px "Barlow Condensed", sans-serif';
    ctx.fillText('TEAM OF THE SEASON', W/2, 300);
    ctx.fillStyle = '#e6edf3';
    ctx.font = '600 32px "Inter", sans-serif';
    ctx.fillText(data.year, W/2, 345);

    var startY = 420;
    data.xi.forEach(function(s, i) {
      var y = startY + i * 78;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#8b949e';
      ctx.font = '700 28px "Inter", sans-serif';
      ctx.fillText(String(i + 1), 100, y);
      ctx.fillStyle = '#e6edf3';
      ctx.font = '700 36px "Inter", sans-serif';
      ctx.fillText(s.player, 150, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#8b949e';
      ctx.font = '400 22px "Inter", sans-serif';
      ctx.fillText(s.role.toUpperCase() + '  \u00b7  ' + s.impact.runs + ' runs \u00b7 ' + s.impact.wickets + ' wkts', W - 100, y);
      ctx.textAlign = 'center';
    });

    _downloadCanvasAsImage(canvas, 'Team_of_the_Season_' + data.year);
  }

  var finish = function() {
    var logo = document.querySelector('.header img');
    if (!logo || !logo.src) { draw(null); return; }
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function() { draw(img); };
    img.onerror = function() { draw(null); };
    img.src = logo.src;
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(finish).catch(finish);
  else finish();
}

