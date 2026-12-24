// ============================================================
// DATA QUALITY CHECKER — automated versions of the checks that have
// otherwise been done by hand on every data update: duplicate/orphaned
// records, opponent-name inconsistencies, impossible dates, invalid overs
// notation, and MOTM coverage gaps.
// ============================================================
// ============================================================
// WAR LEADERBOARD — a cricket adaptation of baseball's Wins Above
// Replacement. Batting runs above a replacement-level baseline, plus
// bowling runs saved, plus fielding value (catches, run-outs, stumpings),
// converted into wins via a runs-per-win constant derived from this club's
// own results. See About & Methodology for the full write-up.
// ============================================================

// The runs-per-win constant is deliberately NOT recomputed per filter — it's
// a stable property of how runs translate to wins for this club overall,
// derived once from every decided match in the whole dataset. Recomputing
// it on a small filtered slice (e.g. one team, one season) produces a wildly
// unstable number if that slice happens to over- or under-perform its own
// run difference, which defeats the point of a fixed conversion constant.
var _warRPW = null;
function getWarRPW() {
  if (_warRPW !== null) return _warRPW;
  var matches = CRICKET_DATA.matches.filter(function(m) { return m.Result !== 'D'; });
  var G = matches.length;
  var avgRS = matches.reduce(function(s,m){return s+m['Runs Scored'];}, 0) / G;
  var avgRA = matches.reduce(function(s,m){return s+m['Runs Conceded'];}, 0) / G;
  var k = 2;
  var dWinPct_dRS = k * Math.pow(avgRS, k-1) * Math.pow(avgRA, k) / Math.pow(Math.pow(avgRS,k)+Math.pow(avgRA,k), 2);
  _warRPW = 1 / dWinPct_dRS;
  return _warRPW;
}

// Computes RAR for one specific team scope (matches played, batting, bowling,
// fielding all filtered to that team) using baselines relative to THAT team's
// own player pool. 1st and 2nd XI play at genuinely different competitive
// levels — pooling both into one baseline would unfairly penalise 2nd XI
// players against a baseline dragged up by the club's strongest batters, and
// flatter 1st XI players against one dragged down by the 2nd XI. Keeping
// baselines separate per XI avoids that.
function computeWarForScope(yearFilter, team) {
  function inScope(r) {
    if (yearFilter && r.Date.slice(0,4) !== yearFilter) return false;
    if (r.Team !== team) return false;
    return true;
  }
  var bat = CRICKET_DATA.batting.filter(function(r) {
    return inScope(r) && r.Dismissal !== 'DNB' && typeof r.Runs === 'number';
  });
  var timed = bat.filter(realBalls), untimed = bat.filter(function(r) { return !realBalls(r); });
  var bowl = CRICKET_DATA.bowling.filter(inScope);
  var fld = CRICKET_DATA.fielding.filter(inScope);
  var kp = CRICKET_DATA.keeping.filter(inScope);

  var totalRunsBat = timed.reduce(function(s,r){return s+r.Runs;}, 0);
  var totalBallsBat = timed.reduce(function(s,r){return s+r.Balls;}, 0);
  var replacementSR = totalBallsBat > 0 ? (totalRunsBat / totalBallsBat) * 0.70 : 0;
  // Mirrors the bowling wicket fix: a batter's own dismissal uses up one of
  // the team's limited wickets, independent of how fast they scored getting
  // there. Without this, two batters with identical runs and balls faced are
  // valued identically even if one got out every innings and the other was
  // frequently not out — a real gap, since preserving a wicket has value a
  // pure strike-rate lens can't see. Replacement-level batters are dismissed
  // MORE often per ball than average (mirroring replacement economy being
  // worse than average), not less.
  var totalDismissalsBat = timed.reduce(function(s,r){return s+(r.Dismissal!=='Not Out'?1:0);}, 0);
  var replacementDismissalRate = totalBallsBat > 0 ? (totalDismissalsBat / totalBallsBat) * 1.30 : 0;

  // Innings with no balls written down are taken as scored at the team's average pace, which cancels the pace out and leaves runs and
  // how often a batter was out. An average batter comes out the same either way.
  var allRuns = bat.reduce(function(s,r){return s+r.Runs;}, 0);
  var replacementOutsPerRun = allRuns > 0 ? bat.filter(function(r){return r.Dismissal!=='Not Out';}).length / allRuns * 1.30 : 0;

  var totalRunsBowl = bowl.reduce(function(s,r){return s+(r.Runs||0);}, 0);
  var totalBallsBowl = bowl.reduce(function(s,r){return s+oversToBalls(r.Overs);}, 0);
  var replacementEcon = totalBallsBowl > 0 ? (totalRunsBowl / (totalBallsBowl/6)) * 1.30 : 0;

  var totalWkts = bowl.reduce(function(s,r){return s+(r.Wickets||0);}, 0);
  var runsPerWicket = totalWkts > 0 ? totalRunsBowl / totalWkts : 0;
  var totalBowlOvers = totalBallsBowl / 6;
  var squadWktsPerOver = totalBowlOvers > 0 ? totalWkts / totalBowlOvers : 0;
  var replacementWktRate = squadWktsPerOver * 0.70;

  // Replacement-level fielding: everyone who plays a match is expected to
  // contribute SOME general fielding value, at a baseline rate derived from
  // this scope's own average dismissals per OVER FIELDED — not per match
  // played. Matches vary hugely in how many overs get bowled (from 17 to a
  // full 45 this season alone), so a player who fields a full 45-over
  // innings and one who fields a 17-over blowout had very different real
  // opportunity, even though both count as "1 match" the same way. Run-outs
  // are also weighted higher than catches here, consistent with the
  // Fielder of the Season analysis — a more purely self-made play, not
  // dependent on a bowler creating a false shot. Wicketkeeping is
  // deliberately excluded from this baseline: only one person keeps per
  // match, so it isn't something everyone is expected to do, and stays as
  // pure bonus value on top.
  var FIELDING_TYPE_WEIGHT = {'Caught': 1.0, 'Run Out': 1.5};
  var matchOversLookup = {};
  CRICKET_DATA.matches.filter(inScope).forEach(function(m) {
    matchOversLookup[m.Date + '|' + m.Opponent] = m['Overs Bowled'] || 0;
  });
  var matchesPlayed = {};
  [['batting','Batter'], ['bowling','Bowler'], ['fielding','Fielder']].forEach(function(pair) {
    CRICKET_DATA[pair[0]].filter(inScope).forEach(function(r) {
      if (r.Dismissal === 'DNB') return;
      var p = r[pair[1]];
      if (!matchesPlayed[p]) matchesPlayed[p] = new Set();
      matchesPlayed[p].add(r.Date + '|' + r.Opponent);
    });
  });
  var oversFielded = {};
  Object.keys(matchesPlayed).forEach(function(p) {
    oversFielded[p] = 0;
    matchesPlayed[p].forEach(function(key) { oversFielded[p] += matchOversLookup[key] || 0; });
  });
  var totalOversFielded = Object.keys(oversFielded).reduce(function(s,p){return s+oversFielded[p];}, 0);
  var totalWeightedFieldingDismissals = fld.reduce(function(s,r) {
    return s + (FIELDING_TYPE_WEIGHT[r.Dismissal] || 0);
  }, 0);
  var avgFieldingRate = totalOversFielded > 0 ? totalWeightedFieldingDismissals / totalOversFielded : 0;
  var replacementFieldingRate = avgFieldingRate * 0.70;

  var RPW = getWarRPW();

  var batStats = {};
  timed.forEach(function(r) {
    if (!batStats[r.Batter]) batStats[r.Batter] = {runs:0, balls:0, outs:0};
    batStats[r.Batter].runs += r.Runs;
    batStats[r.Batter].balls += r.Balls;
    if (r.Dismissal !== 'Not Out') batStats[r.Batter].outs += 1;
  });
  var bRAR = {};
  Object.keys(batStats).forEach(function(p) {
    var srRAR = batStats[p].runs - (replacementSR * batStats[p].balls);
    var expectedOuts = replacementDismissalRate * batStats[p].balls;
    var wicketPreservation = (expectedOuts - batStats[p].outs) * runsPerWicket;
    bRAR[p] = srRAR + wicketPreservation;
  });
  untimed.forEach(function(r) {
    var outs = r.Dismissal === 'Not Out' ? 0 : 1;
    bRAR[r.Batter] = (bRAR[r.Batter] || 0) + r.Runs * 0.30 + (replacementOutsPerRun * r.Runs - outs) * runsPerWicket;
  });

  var bowlStats = {};
  bowl.forEach(function(r) {
    if (!bowlStats[r.Bowler]) bowlStats[r.Bowler] = {runs:0, balls:0, wkts:0};
    bowlStats[r.Bowler].runs += (r.Runs||0);
    bowlStats[r.Bowler].balls += oversToBalls(r.Overs);
    bowlStats[r.Bowler].wkts += (r.Wickets||0);
  });
  // Bowling RAR has two genuinely separate components, mirroring how baseball's
  // own pitching WAR isolates strikeouts (an outcome needing no fielder) from
  // runs allowed. Economy captures containment skill; wickets are credited
  // separately using the same runs-per-wicket value used for fielding credit,
  // since cricket has no baseball equivalent — wickets are a scarce resource
  // that can end an innings outright, not just suppress scoring.
  var bwRAR = {};
  Object.keys(bowlStats).forEach(function(p) {
    var overs = bowlStats[p].balls/6;
    var economyRAR = (replacementEcon * overs) - bowlStats[p].runs;
    var expectedWkts = replacementWktRate * overs;
    var wicketValue = (bowlStats[p].wkts - expectedWkts) * runsPerWicket;
    bwRAR[p] = economyRAR + wicketValue;
  });

  // General fielding RAR: weighted dismissals vs. the replacement-level rate
  // scaled by overs actually fielded — this is where negative fielding
  // value comes from.
  var fRAR = {};
  Object.keys(matchesPlayed).forEach(function(p) {
    var actualWeighted = fld.filter(function(r){return r.Fielder===p;})
      .reduce(function(s,r){return s + (FIELDING_TYPE_WEIGHT[r.Dismissal] || 0);}, 0);
    var expected = replacementFieldingRate * oversFielded[p];
    fRAR[p] = (actualWeighted - expected) * runsPerWicket;
  });
  // Keeping RAR: gets its OWN replacement-level baseline, calibrated to the
  // keeper-specific dismissal rate per match kept (roughly 7x the general
  // fielding rate, since a keeper is involved in every ball) — not treated
  // as pure bonus. Without this, every dismissal a keeper takes counts as
  // "above and beyond" value, when a large share of it is simply what a
  // competent keeper is expected to do by standing there. Only dismissals
  // above that expected rate represent genuine above-replacement value.
  var matchesKept = {};
  kp.forEach(function(r) {
    var p = r.Keeper;
    if (!matchesKept[p]) matchesKept[p] = new Set();
    matchesKept[p].add(r.Date + '|' + r.Opponent);
  });
  var totalMatchesKept = Object.keys(matchesKept).reduce(function(s,p){return s+matchesKept[p].size;}, 0);
  var totalKeepingDismissals = kp.filter(function(r){return r.Dismissal==='Caught'||r.Dismissal==='Stumping'||r.Dismissal==='Stumped';}).length;
  var avgKeepingRate = totalMatchesKept > 0 ? totalKeepingDismissals / totalMatchesKept : 0;
  var replacementKeepingRate = avgKeepingRate * 0.70;

  var kRAR = {};
  Object.keys(matchesKept).forEach(function(p) {
    var actualDismissals = kp.filter(function(r){return r.Keeper===p && (r.Dismissal==='Caught'||r.Dismissal==='Stumping'||r.Dismissal==='Stumped');}).length;
    var expected = replacementKeepingRate * matchesKept[p].size;
    kRAR[p] = (actualDismissals - expected) * runsPerWicket;
  });

  var allPlayers = {};
  Object.keys(bRAR).forEach(function(p){allPlayers[p]=true;});
  Object.keys(bwRAR).forEach(function(p){allPlayers[p]=true;});
  Object.keys(fRAR).forEach(function(p){allPlayers[p]=true;});
  Object.keys(kRAR).forEach(function(p){allPlayers[p]=true;});

  var perPlayer = {};
  Object.keys(allPlayers).forEach(function(p) {
    perPlayer[p] = {bRAR: bRAR[p]||0, bwRAR: bwRAR[p]||0, fRAR: (fRAR[p]||0) + (kRAR[p]||0)};
  });

  return {perPlayer: perPlayer, RPW: RPW, replacementSR: replacementSR, replacementEcon: replacementEcon, runsPerWicket: runsPerWicket, replacementKeepingRate: replacementKeepingRate, replacementWktRate: replacementWktRate, replacementDismissalRate: replacementDismissalRate};
}

function computeWarLeaderboard(yearFilter, teamFilter) {
  var scopes = teamFilter ? [teamFilter] : TEAMS.slice();
  var scopeResults = scopes.map(function(t) { return computeWarForScope(yearFilter, t); });

  var RPW = scopeResults[0].RPW; // same constant regardless of scope

  // All time is the seasons added up, each against its own season's standard, as Stat Query and the search do. Measuring every
  // season against one 20-year standard gave a different leader here.
  var merged = {}, perSeason = yearFilter ? scopeResults : [].concat.apply([], [...new Set(CRICKET_DATA.matches.map(function(m) { return m.Date.slice(0, 4); }))].map(function(y) {
    return scopes.map(function(t) { return computeWarForScope(y, t); });
  }));
  perSeason.forEach(function(res) {
    Object.keys(res.perPlayer).forEach(function(p) {
      if (!merged[p]) merged[p] = {bRAR:0, bwRAR:0, fRAR:0};
      merged[p].bRAR += res.perPlayer[p].bRAR;
      merged[p].bwRAR += res.perPlayer[p].bwRAR;
      merged[p].fRAR += res.perPlayer[p].fRAR;
    });
  });

  var rows = Object.keys(merged).map(function(p) {
    var m = merged[p];
    var total = m.bRAR + m.bwRAR + m.fRAR;
    return {player:p, bRAR:m.bRAR, bwRAR:m.bwRAR, fRAR:m.fRAR, total:total, war: total/RPW};
  });
  rows.sort(function(a,b){return b.war - a.war;});

  return {
    rows: rows, RPW: RPW,
    replacementSR: scopeResults.map(function(r){return r.replacementSR;}),
    replacementEcon: scopeResults.map(function(r){return r.replacementEcon;}),
    runsPerWicket: scopeResults.map(function(r){return r.runsPerWicket;}),
    replacementKeepingRate: scopeResults.map(function(r){return r.replacementKeepingRate;}),
    replacementWktRate: scopeResults.map(function(r){return r.replacementWktRate;}),
    replacementDismissalRate: scopeResults.map(function(r){return r.replacementDismissalRate;}),
    scopeLabels: scopes
  };
}

// Player of the Season winners, across every year on record for both XIs —
// cached since this is a property of the whole dataset, not any one player
// or page, and would otherwise be recomputed unnecessarily on every profile
// view. Returns a map of player name -> array of {year, team} wins.
// To win, a player must have been in at least half of the XI's games that say who played (a scorecard or a team sheet).
// Counting games nobody wrote a team down for would leave some old seasons with no winner at all.
function seasonAwardRows(year, team) {
  var inIt = function(d, t) { return t === team && d.slice(0, 4) === year; }, g = fxGames();
  var n = Object.keys(g).filter(function(k) { return inIt(g[k].date, g[k].team); }).length, by = gamesByPlayer(inIt);
  return computeWarLeaderboard(year, team).rows.filter(function(r) { return Object.keys(by[r.player] || {}).length >= n / 2; });
}
var _playerOfSeasonCache = null;
function getPlayerOfSeasonWins() {
  if (_playerOfSeasonCache) return _playerOfSeasonCache;
  var wins = {};
  var years = [...new Set(CRICKET_DATA.matches.map(function(m){return m.Date.slice(0,4);}))];
  years.forEach(function(year) {
    TEAMS.forEach(function(team) {
      var rows = seasonAwardRows(year, team);
      if (rows.length) {
        var winner = rows[0].player;
        if (!wins[winner]) wins[winner] = [];
        wins[winner].push({year: year, team: team});
      }
    });
  });
  _playerOfSeasonCache = wins;
  return wins;
}

function populateWarYears() {
  var sel = document.getElementById('warYear');
  if (!sel || sel.options.length > 1) return; // already populated
  var years = [...new Set(CRICKET_DATA.matches.map(function(m){return m.Date.slice(0,4);}))].sort().reverse();
  years.forEach(function(y) {
    sel.innerHTML += '<option value="' + y + '">' + y + '</option>';
  });
}

function renderWarLeaderboard() {
  populateWarYears();
  var yearFilter = document.getElementById('warYear').value;
  var teamFilter = document.getElementById('warTeam').value;
  var result = computeWarLeaderboard(yearFilter, teamFilter);

  // When both XIs are shown, baselines were computed separately per XI (see
  // computeWarForScope) rather than pooled — 1st and 2nd XI play at genuinely
  // different levels, so display each scope's own value rather than a single
  // blended number that would misrepresent both.
  function fmtScoped(vals, fmt) {
    if (vals.length === 1) return fmt(vals[0]);
    return result.scopeLabels.map(function(label, i) { return label + ' XI: ' + fmt(vals[i]); }).join(' / ');
  }

  var kpisEl = document.getElementById('war-kpis');
  if (kpisEl) kpisEl.innerHTML =
    '<div class="kpi"><div class="kpi-val">' + result.RPW.toFixed(0) + '</div><div class="kpi-label">Runs Per Win</div></div>' +
    '<div class="kpi"><div class="kpi-val" style="font-size:1.1rem">' + fmtScoped(result.replacementSR, function(v){return (v*100).toFixed(1);}) + '</div><div class="kpi-label">Replacement SR</div></div>' +
    '<div class="kpi"><div class="kpi-val" style="font-size:1.1rem">' + fmtScoped(result.replacementEcon, function(v){return v.toFixed(2);}) + '</div><div class="kpi-label">Replacement Economy</div></div>' +
    '<div class="kpi"><div class="kpi-val" style="font-size:1.1rem">' + fmtScoped(result.runsPerWicket, function(v){return v.toFixed(1);}) + '</div><div class="kpi-label">Runs / Fielding Dismissal</div></div>' +
    '<div class="kpi"><div class="kpi-val" style="font-size:1.1rem">' + fmtScoped(result.replacementKeepingRate, function(v){return v.toFixed(2);}) + '</div><div class="kpi-label">Replacement Keeping Rate /match</div></div>' +
    '<div class="kpi"><div class="kpi-val" style="font-size:1.1rem">' + fmtScoped(result.replacementWktRate, function(v){return v.toFixed(3);}) + '</div><div class="kpi-label">Replacement Wickets /over</div></div>' +
    '<div class="kpi"><div class="kpi-val" style="font-size:1.1rem">' + fmtScoped(result.replacementDismissalRate, function(v){return (v*100).toFixed(2);}) + '</div><div class="kpi-label">Replacement Dismissal% /ball</div></div>';

  var tbody = document.getElementById('war-tbody');
  if (tbody) {
    tbody.innerHTML = result.rows.map(function(r, i) {
      return '<tr>' +
        '<td>' + (i+1) + '</td>' +
        '<td><strong>' + r.player + '</strong></td>' +
        '<td style="color:' + (r.bRAR>=0?'var(--green)':'var(--red)') + '">' + r.bRAR.toFixed(0) + '</td>' +
        '<td style="color:' + (r.bwRAR>=0?'var(--green)':'var(--red)') + '">' + r.bwRAR.toFixed(0) + '</td>' +
        '<td style="color:' + (r.fRAR>=0?'var(--green)':'var(--red)') + '">' + r.fRAR.toFixed(0) + '</td>' +
        '<td><strong>' + r.total.toFixed(0) + '</strong></td>' +
        '<td style="color:' + (r.war>=0?'var(--text)':'var(--red)') + '"><strong>' + r.war.toFixed(2) + '</strong></td>' +
        '</tr>';
    }).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:24px;">No data for this selection</td></tr>';
    if (typeof initTableLimit === 'function') initTableLimit('tblWar');
  }
}

