var _REC_SORTED = new WeakMap();   // records page: date-sorted copies of each list, made once
// ============================================================
// RECORDS PAGE — curated standout stats + flexible query builder
// ============================================================
// ============================================================
// MILESTONE TIMELINE — 50s, 100s, 5-wicket hauls, chronological
// ============================================================
var _milestoneYearsPopulated = false;

function renderMilestoneTimeline() {
  var container = document.getElementById('milestone-timeline');
  if (!container) return;

  var milestones = [];

  CRICKET_DATA.batting.forEach(function(r) {
    if (typeof r.Runs !== 'number' || r.Runs < 50) return;
    milestones.push({
      date: r.Date, team: r.Team, opponent: r.Opponent, player: r.Batter,
      type: r.Runs >= 100 ? 'century' : 'fifty',
      label: r.Runs >= 100 ? 'Century' : 'Half-Century',
      detail: r.Runs + (wasNotOut(r) ? '*' : '') + ' runs off ' + (r.Balls || '—') + ' balls',
      sortVal: r.Runs
    });
  });

  CRICKET_DATA.bowling.forEach(function(r) {
    if (typeof r.Wickets !== 'number' || r.Wickets < 5) return;
    milestones.push({
      date: r.Date, team: r.Team, opponent: r.Opponent, player: r.Bowler,
      type: 'fiver',
      label: '5-Wicket Haul',
      detail: r.Wickets + '/' + (r.Runs || 0) + ' off ' + (r.Overs || '—') + ' overs',
      sortVal: r.Wickets
    });
  });

  // Populate the year dropdown once (distinct years across all milestones, newest first)
  var yearSel = document.getElementById('milestoneYear');
  if (yearSel && (!_milestoneYearsPopulated || yearSel.options.length < 2)) {   // again after the page was cleared (_pageForget)
    var years = Array.from(new Set(milestones.map(function(m) { return m.date.slice(0, 4); }))).sort().reverse();
    years.forEach(function(y) {
      yearSel.innerHTML += '<option value="' + y + '">' + y + '</option>';
    });
    _milestoneYearsPopulated = true;
  }

  var filterYear = yearSel ? yearSel.value : '';
  if (filterYear) milestones = milestones.filter(function(m) { return m.date.slice(0, 4) === filterYear; });

  // Most recent first
  milestones.sort(function(a, b) { return b.date.localeCompare(a.date) || (b.sortVal - a.sortVal); });

  if (milestones.length === 0) {
    container.innerHTML = '<div style="padding:24px;text-align:center;color:var(--muted);font-size:0.85rem">No milestones in this period.</div>';
    return;
  }

  window._milestoneTimelineData = milestones;

  var typeColor = { century: 'var(--accent2)', fifty: 'var(--green)', fiver: 'var(--purple)' };

  container.innerHTML = milestones.map(function(m, idx) {
    return '<div style="display:flex;align-items:center;gap:12px;padding:10px 4px;border-bottom:1px solid var(--border)">' +
      '<div style="flex-shrink:0;width:3px;align-self:stretch;border-radius:2px;background:' + typeColor[m.type] + '"></div>' +
      '<div style="flex:1;min-width:0">' +
        '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
          '<a class="player-link" href="#" data-player="' + _esc(m.player) + '" style="color:var(--text);font-weight:600;text-decoration:none;font-size:0.88rem">' + _esc(m.player) + '</a>' +
          '<span class="badge badge-' + xiClass(m.team) + '" style="font-size:.75rem">' + m.team + '</span>' +
          '<span style="font-size:.75rem;color:' + typeColor[m.type] + ';font-weight:600">' + m.label + '</span>' +
        '</div>' +
        '<div style="font-size:0.78rem;color:var(--muted);margin-top:2px">' + m.detail + ' vs ' + m.opponent + '</div>' +
      '</div>' +
      '<button onclick="shareMilestoneCard(\'timeline\',' + idx + ')" title="Share as image" style="flex-shrink:0;background:none;border:1px solid var(--border);color:var(--muted);border-radius:8px;min-height:36px;padding:4px 14px;cursor:pointer;font-size:.75rem;font-weight:600">Share</button>' +
      '<div style="font-size:.75rem;color:var(--muted);flex-shrink:0;text-align:right">' + m.date + '</div>' +
    '</div>';
  }).join('');

  container.onclick = function(e) {
    var link = e.target.closest('.player-link');
    if (link) { e.preventDefault(); goToPlayer(link.dataset.player); }
  };
}

// ============================================================
// RECENTLY BROKEN — current record holders whose record-setting event
// happened within the last 90 days. Not a full history of every time a
// record has ever changed hands, but a good proxy: if the current holder
// set it recently, it's very likely a new/recent record rather than a
// long-standing one nobody has approached.
// ============================================================
function renderRecentRecords() {
  var section = document.getElementById('recent-records-section');
  var grid = document.getElementById('recent-records-grid');
  if (!section || !grid) return;

  var WINDOW_DAYS = 90;
  var today = new Date();
  function daysAgo(dateStr) {
    var d = new Date(dateStr + 'T12:00:00');
    return Math.round((today - d) / 86400000);
  }

  var bat = CRICKET_DATA.batting.filter(function(r) { return r.Dismissal !== 'DNB' && typeof r.Runs === 'number'; });
  var bowl = CRICKET_DATA.bowling.filter(function(r) { return typeof r.Wickets === 'number'; });
  var matches = CRICKET_DATA.matches;

  var candidates = [];

  // ── Generic helper: walks a chronologically-ordered set of events and
  // tracks the all-time best value + who holds it. A "break" is only
  // recorded when the CURRENT record holder is a DIFFERENT person from
  // whoever held it immediately before — not just the same long-standing
  // holder adding to their own tally. `accumulate=true` sums valueFn per
  // player over time (career totals); `accumulate=false` compares each
  // event's own value directly (single-match/innings records).
  // the same rows sorted by date are wanted by many records: sort each list once (a copy, oldest first)
  function _recSorted(rows, dateKey) {
    var c = _REC_SORTED.get(rows);
    if (!c || c.key !== dateKey || c.n !== rows.length) {
      c = { key: dateKey, n: rows.length, rows: rows.slice().sort(function(a, b) { return a[dateKey] < b[dateKey] ? -1 : a[dateKey] > b[dateKey] ? 1 : 0; }) };
      _REC_SORTED.set(rows, c);
    }
    return c.rows;
  }
  function findRecordHolderChange(rows, dateKey, playerFn, valueFn, accumulate) {
    var sorted = _recSorted(rows, dateKey);
    var totals = {};
    var globalMax = -Infinity, globalHolder = null, changeDate = null, changeRow = null;
    sorted.forEach(function(r) {
      var p = playerFn(r), v = valueFn(r);
      // '-' / '–' in the data mean "not recorded"; adding them would silently turn totals into text
      if (typeof v !== 'number') v = parseFloat(v);
      if (!p || v === null || v === undefined || isNaN(v)) return;
      var currentVal;
      if (accumulate) {
        totals[p] = (totals[p] || 0) + v;
        currentVal = totals[p];
      } else {
        currentVal = v;
        // Track each player's own best single-event value too, purely so the
        // tie-check below also works for single-match/innings records.
        totals[p] = Math.max(totals[p] === undefined ? -Infinity : totals[p], v);
      }
      if (currentVal > globalMax) {
        globalMax = currentVal;
        if (p !== globalHolder) {
          changeDate = r[dateKey];
          changeRow = r;
          globalHolder = p;
        }
      }
    });
    if (!globalHolder) return null;
    // Tying a record isn't the same as breaking it — if someone else's final
    // total also equals the all-time best, nobody has outright taken it over,
    // so don't report this as a "recently broken" record at all.
    var tieCount = 0;
    Object.keys(totals).forEach(function(p) { if (totals[p] === globalMax) tieCount++; });
    if (tieCount > 1) return null;
    return { player: globalHolder, value: globalMax, date: changeDate, row: changeRow };
  }

  // ── Minor-stat breakdowns: every cumulative/single-event measure below is
  // also tracked split by Home/Away, 1st/2nd Innings (and both combined), and
  // separately by 1st/2nd XI — e.g. "Most Wickets — Home, 1st Innings" or
  // "Most Runs — 1st XI" — not just the club-wide career-wide total. Team is
  // deliberately kept as its own standalone split rather than combined with
  // Home/Away/Innings too, since nesting all three quickly produces very
  // thin, low-signal combinations rather than genuine highlights.
  var SPLIT_VARIANTS = [
    { label: null, filters: [] },
    { label: 'Home', filters: [{field:'Home/Away', value:'Home'}] },
    { label: 'Away', filters: [{field:'Home/Away', value:'Away'}] },
    { label: '1st Innings', filters: [{field:'Innings', value:1}] },
    { label: '2nd Innings', filters: [{field:'Innings', value:2}] },
    { label: 'Home, 1st Innings', filters: [{field:'Home/Away', value:'Home'},{field:'Innings', value:1}] },
    { label: 'Home, 2nd Innings', filters: [{field:'Home/Away', value:'Home'},{field:'Innings', value:2}] },
    { label: 'Away, 1st Innings', filters: [{field:'Home/Away', value:'Away'},{field:'Innings', value:1}] },
    { label: 'Away, 2nd Innings', filters: [{field:'Home/Away', value:'Away'},{field:'Innings', value:2}] },
  ].concat(TEAMS.map(function(t) { return { label: t + ' XI', filters: [{field:'Team', value:t}] }; }));
  function applySplitFilters(rows, filters) {
    if (!filters.length) return rows;
    return rows.filter(function(r) {
      return filters.every(function(f) { return r[f.field] === f.value; });
    });
  }

  function addCumulative(label, rows, valueFn, playerFn, noSplit, formatFn) {
    var variants = noSplit ? [SPLIT_VARIANTS[0]] : SPLIT_VARIANTS;
    variants.forEach(function(variant) {
      var splitRows = applySplitFilters(rows, variant.filters);
      var r = findRecordHolderChange(splitRows, 'Date', playerFn, valueFn, true);
      if (!r) return;
      var fullLabel = variant.label ? label + ' \u2014 ' + variant.label : label;
      candidates.push({ label: fullLabel, value: formatFn ? formatFn(r.value) : r.value, who: r.player, date: r.date, detail: 'Career total \u2014 took the record over from a different holder',
        board: (function(sr) { return function() {
          var t = {}; sr.forEach(function(x) { var p = playerFn(x), v = valueFn(x); if (typeof v !== 'number') v = parseFloat(v); if (p && v && !isNaN(v)) t[p] = (t[p] || 0) + v; });
          return Object.keys(t).sort(function(a, b) { return t[b] - t[a]; }).slice(0, 10)
            .map(function(p) { return { player: p, value: formatFn ? formatFn(t[p]) : t[p] }; }); }; })(splitRows) });
    });
  }

  function addSingleEvent(label, rows, valueFn, playerFn, valueLabelFn, detailFn, noSplit) {
    var variants = noSplit ? [SPLIT_VARIANTS[0]] : SPLIT_VARIANTS;
    variants.forEach(function(variant) {
      var splitRows = applySplitFilters(rows, variant.filters);
      var r = findRecordHolderChange(splitRows, 'Date', playerFn, valueFn, false);
      if (!r) return;
      var fullLabel = variant.label ? label + ' \u2014 ' + variant.label : label;
      candidates.push({ label: fullLabel, value: valueLabelFn ? valueLabelFn(r) : r.value, who: r.player, date: r.date, detail: detailFn ? detailFn(r.row) : '',
        board: (function(sr) { return function() {
          return sr.map(function(x) { var v = valueFn(x); if (typeof v !== 'number') v = parseFloat(v); return { player: playerFn(x), value: v, date: x.Date, row: x }; })
            .filter(function(e) { return e.player && e.value !== null && e.value !== undefined && !isNaN(e.value); })
            .sort(function(a, b) { return b.value - a.value; }).slice(0, 10)
            .map(function(e) { return { player: e.player, value: valueLabelFn ? valueLabelFn(e) : e.value,
              detail: (detailFn ? detailFn(e.row) + ' \u00b7 ' : '') + e.date }; }); }; })(splitRows) });
    });
  }

  // ── Career / cumulative records ──────────────────────────
  // Each of these also generates Home/Away, 1st/2nd Innings, and combined
  // (e.g. "Home, 1st Innings") variants automatically — matching every
  // breakdown the Stat Query tool itself supports, not just the headline total.
  addCumulative('Most Career Runs', bat, function(r) { return r.Runs; }, function(r) { return r.Batter; });
  addCumulative('Most Fifties', bat, function(r) { return r.Runs >= 50 && r.Runs < 100 ? 1 : 0; }, function(r) { return r.Batter; });
  addCumulative('Most Hundreds', bat, function(r) { return r.Runs >= 100 ? 1 : 0; }, function(r) { return r.Batter; });
  addCumulative('Most Sixes (career)', bat, function(r) { return r['6s'] || 0; }, function(r) { return r.Batter; });
  addCumulative('Most Fours (career)', bat, function(r) { return r['4s'] || 0; }, function(r) { return r.Batter; });
  addCumulative('Most Wickets', bowl, function(r) { return r.Wickets; }, function(r) { return r.Bowler; });
  addCumulative('Most 5-Wicket Hauls', bowl, function(r) { return r.Wickets >= 5 ? 1 : 0; }, function(r) { return r.Bowler; });
  addCumulative('Most Catches (career)', getSqFieldingRows(), function(r) { return r.Dismissal === 'Caught' ? 1 : 0; }, function(r) { return r.Fielder; });
  addCumulative('Most Run Outs (career)', CRICKET_DATA.fielding, function(r) { return r.Dismissal === 'Run Out' ? 1 : 0; }, function(r) { return r.Fielder; });
  addCumulative('Most Stumpings (career)', CRICKET_DATA.keeping, function(r) { return (r.Dismissal === 'Stumped' || r.Dismissal === 'Stumping') ? 1 : 0; }, function(r) { return r.Keeper; });
  addCumulative('Most Not Outs (career)', bat, function(r) { return wasNotOut(r) ? 1 : 0; }, function(r) { return r.Batter; });
  addCumulative('Most Maidens (career)', bowl, function(r) { return r.Maidens || 0; }, function(r) { return r.Bowler; });
  addCumulative('Most Innings Played (batting)', bat, function() { return 1; }, function(r) { return r.Batter; });
  addCumulative('Most Spells Bowled', bowl, function() { return 1; }, function(r) { return r.Bowler; });
  addCumulative('Most Fielding Dismissals (career)', getSqFieldingRows(), function() { return 1; }, function(r) { return r.Fielder; });
  addCumulative('Most Overs Bowled (career)', bowl, function(r) { return oversToBalls(r.Overs); }, function(r) { return r.Bowler; }, false, ballsToOvers);
  addCumulative('Most Ducks', bat, function(r) { return (r.Runs === 0 && !wasNotOut(r)) ? 1 : 0; }, function(r) { return r.Batter; });
  addCumulative('Most Times Out LBW', bat, function(r) { return r.Dismissal === 'LBW' ? 1 : 0; }, function(r) { return r.Batter; });
  addCumulative('Most Times Bowled (dismissal)', bat, function(r) { return r.Dismissal === 'Bowled' ? 1 : 0; }, function(r) { return r.Batter; });
  addCumulative('Most Times Out Caught (batting)', bat, function(r) { return r.Dismissal === 'Caught' ? 1 : 0; }, function(r) { return r.Batter; });
  addCumulative('Most Times Run Out (batting)', bat, function(r) { return r.Dismissal === 'Run Out' ? 1 : 0; }, function(r) { return r.Batter; });
  addCumulative('Most Times Stumped (batting)', bat, function(r) { return r.Dismissal === 'Stumped' ? 1 : 0; }, function(r) { return r.Batter; });

  // ── Rate records (average / strike rate / economy) — same holder-change
  // principle, but a rate can rise and fall each innings, and only counts
  // once a player has reached a minimum sample size (matching the Stat
  // Lookup tool's own default of 10 qualifying innings/spells).
  // Rate records (average / strike rate / economy) use CURRENT career figures —
  // the same definition as their leaderboards — rather than a player's best-ever
  // peak. Replaying the matches in date order, the record is "broken" on the
  // date the current leader most recently moved into first place and stayed there.
  function findRateRecordHolderChange(rows, dateKey, playerFn, numFn, denomFn, minQualify, higherIsBetter) {
    var sorted = _recSorted(rows, dateKey);
    var sums = {}, counts = {}, holder = null, changeDate = null;
    function rateOf(p) { return sums[p].num / sums[p].den; }
    function better(a, b) { return higherIsBetter ? a > b : a < b; }
    var leader = null, leadRate = null;
    function fullCount() {
      leader = null; leadRate = null;
      Object.keys(sums).forEach(function(q) {
        if (counts[q] < minQualify || sums[q].den === 0) return;
        var rq = rateOf(q);
        // On an exact tie the existing leader keeps first place
        if (leader === null || better(rq, leadRate) || (rq === leadRate && q === holder)) { leader = q; leadRate = rq; }
      });
    }
    sorted.forEach(function(r) {
      var p = playerFn(r);
      if (!p) return;
      var num = numFn(r), den = denomFn(r);
      if (num === null || den === null || isNaN(num) || isNaN(den)) return;
      sums[p] = sums[p] || { num: 0, den: 0 };
      sums[p].num += num; sums[p].den += den;
      counts[p] = (counts[p] || 0) + 1;
      // Who leads the current standings after this match? Only p's figures changed, so the leader can only be the
      // old leader or p. Count everyone again just when the leader themselves played, there was no leader, or p tied
      // with the leader while someone else held the record (the same answers as counting everyone every time).
      var qual = counts[p] >= minQualify && sums[p].den !== 0, rp = qual ? rateOf(p) : null;
      if (leader === p || leader === null || (qual && rp === leadRate && leader !== holder)) fullCount();
      else if (qual && better(rp, leadRate)) { leader = p; leadRate = rp; }
      if (leader !== null && leader !== holder) { holder = leader; changeDate = r[dateKey]; }
    });
    return holder ? { player: holder, value: rateOf(holder), date: changeDate } : null;
  }

  function addRate(label, rows, numFn, denomFn, playerFn, minQualify, higherIsBetter, formatFn) {
    var r = findRateRecordHolderChange(rows, 'Date', playerFn, numFn, denomFn, minQualify, higherIsBetter);
    if (r) candidates.push({ label: label, value: formatFn(r.value), who: r.player, date: r.date, detail: 'Min ' + minQualify + ' qualifying innings/spells \u2014 took the record over from a different holder',
      boardNote: 'Current career figures, minimum ' + minQualify + ' innings/spells \u2014 the same basis as the record',
      board: function() {
        var sums = {}, counts = {};
        rows.forEach(function(x) { var p = playerFn(x); if (!p) return; var n = numFn(x), d = denomFn(x); if (n === null || d === null) return;
          sums[p] = sums[p] || { num: 0, den: 0 }; sums[p].num += n; sums[p].den += d; counts[p] = (counts[p] || 0) + 1; });
        return Object.keys(sums).filter(function(p) { return counts[p] >= minQualify && sums[p].den > 0; })
          .map(function(p) { return { player: p, rate: sums[p].num / sums[p].den, n: counts[p] }; })
          .sort(function(a, b) { return higherIsBetter ? b.rate - a.rate : a.rate - b.rate; }).slice(0, 10)
          .map(function(e) { return { player: e.player, value: formatFn(e.rate), detail: e.n + ' innings/spells' }; });
      } });
  }


  addRate('Best Batting Average', bat, function(r) { return r.Runs; }, function(r) { return wasNotOut(r) ? 0 : 1; },
    function(r) { return r.Batter; }, 10, true, function(v) { return v.toFixed(1); });
  addRate('Best Strike Rate', bat.filter(realBalls), function(r) { return r.Runs; }, function(r) { return r.Balls; },
    function(r) { return r.Batter; }, 10, true, function(v) { return (v * 100).toFixed(1); });
  addRate('Best Bowling Average', bowl, function(r) { return r.Runs || 0; }, function(r) { return r.Wickets; },
    function(r) { return r.Bowler; }, 10, false, function(v) { return v.toFixed(1); });
  addRate('Best Economy Rate', bowl, function(r) { return r.Runs || 0; }, function(r) { return oversToBalls(r.Overs || 0) / 6; },
    function(r) { return r.Bowler; }, 10, false, function(v) { return v.toFixed(2); });

  // ── Single-match / single-innings records ────────────────
  addSingleEvent('Highest Individual Score', bat,
    function(r) { return r.Runs; }, function(r) { return r.Batter; },
    function(r) { return r.row.Runs + (wasNotOut(r.row) ? '*' : ''); },
    function(row) { return 'vs ' + row.Opponent; });

  addSingleEvent('Best Bowling Figures', bowl,
    // Combine wickets+economy into one sortable number so "better figures" (more wkts, fewer runs) wins ties correctly
    function(r) { return r.Wickets * 1000 - (r.Runs || 0); }, function(r) { return r.Bowler; },
    function(r) { return r.row.Wickets + '/' + (r.row.Runs || 0); },
    function(row) { return 'vs ' + row.Opponent; });

  addSingleEvent('Most Sixes in an Innings', bat.filter(function(r) { return (r['6s'] || 0) > 0; }),
    function(r) { return r['6s']; }, function(r) { return r.Batter; },
    function(r) { return r.value; },
    function(row) { return 'vs ' + row.Opponent; });

  addSingleEvent('Most Fours in an Innings', bat.filter(function(r) { return (r['4s'] || 0) > 0; }),
    function(r) { return r['4s']; }, function(r) { return r.Batter; },
    function(r) { return r.value; },
    function(row) { return 'vs ' + row.Opponent; });

  addSingleEvent('Highest Team Total', matches,
    function(r) { return r['Runs Scored']; }, function(r) { return r.Team + ' XI'; },
    function(r) { return r.value; },
    function(row) { return 'vs ' + row.Opponent; });

  addSingleEvent('Biggest Win Margin (runs)', matches.filter(function(m) { return m.Result === 'W' && m['Bat/Field First'] === 'Bat'; }),
    function(r) { return r['Runs Scored'] - r['Runs Conceded']; }, function(r) { return r.Team + ' XI'; },
    function(r) { return r.value + ' runs'; },
    function(row) { return 'vs ' + row.Opponent; });

  (function() {
    var counts = {}; // per Date|Team|Fielder
    var meta = {};
    getSqFieldingRows().forEach(function(r) {
      if (r.Dismissal !== 'Caught') return;
      var key = r.Date + '|' + r.Team + '|' + r.Fielder;
      counts[key] = (counts[key] || 0) + 1;
      meta[key] = r['Home/Away'];
    });
    var rows = Object.keys(counts).map(function(k) {
      var parts = k.split('|');
      return { Date: parts[0], Team: parts[1], Fielder: parts[2], count: counts[k], 'Home/Away': meta[k] };
    });
    addSingleEvent('Most Catches in a Match', rows,
      function(x) { return x.count; }, function(x) { return x.Fielder; },
      function(r) { return r.value; },
      function(row) {
        var m = CRICKET_DATA.matches.find(function(mm) { return mm.Date === row.Date && mm.Team === row.Team; });
        return m ? 'vs ' + m.Opponent : '';
      });
  })();

  var recent = candidates.filter(function(c) { return daysAgo(c.date) <= WINDOW_DAYS; });
  recent.sort(function(a, b) { return daysAgo(a.date) - daysAgo(b.date); });

  if (recent.length === 0) { section.style.display = 'none'; return; }

  section.style.display = 'block';
  window._recentRecordsData = recent;
  var countEl = document.getElementById('recent-records-count');
  if (countEl) countEl.textContent = recent.length + (recent.length === 1 ? ' record' : ' records');
  // Generic boilerplate adds nothing when it's on every row — only show details that say something specific
  function shownDetail(d) {
    if (!d) return '';
    if (d.indexOf('took the record over from a different holder') !== -1) return d.indexOf('Min ') === 0 ? d.split(/\s*(\u2014|\\u2014)\s*/)[0] : '';
    return d;
  }
  function rowHTML(c, idx) {
    var ago = daysAgo(c.date);
    var agoLabel = ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : ago + ' days ago';
    var det = shownDetail(c.detail);
    // the row opens the top 10 on a click anywhere; for keyboards and screen readers the record itself is the button
    // (the row can't be a button too: it holds the Share button)
    return '<div class="rb-row lb-clickable" title="View top 10" onclick="openRecentRecordBoard(' + idx + ')"><button type="button" class="rb-main" aria-label="' + _esc(String(c.label).replace(/<[^>]*>/g, '')) + ': view the top 10" onclick="event.stopPropagation();openRecentRecordBoard(' + idx + ')"><div class="rb-label">' + c.label + '</div>' +
      '<div class="rb-who"><strong>' + c.who + '</strong><span class="rb-val">' + c.value + '</span></div>' +
      (det ? '<div class="rb-detail">' + det + '</div>' : '') + '</button>' +
      '<div class="rb-when">' + agoLabel + '</div>' +
      '<button type="button" class="rb-share" onclick="event.stopPropagation();shareMilestoneCard(\'record\',' + idx + ')" title="Share as image">Share</button></div>';
  }
  // Headline records first; home/away, innings and XI splits are real but niche, so tuck them away
  var isSplit = function(c) { return c.label.indexOf(' \u2014 ') !== -1; };
  var headline = [], splits = [];
  recent.forEach(function(c, idx) { (isSplit(c) ? splits : headline).push({c:c, idx:idx}); });
  if (!headline.length) { headline = splits.slice(0, 5); splits = splits.slice(5); }
  grid.innerHTML = headline.map(function(x) { return rowHTML(x.c, x.idx); }).join('') +
    (splits.length ? '<div id="rb-splits" style="display:none">' + splits.map(function(x) { return rowHTML(x.c, x.idx); }).join('') + '</div>' +
      '<button class="rb-more" onclick="var s=document.getElementById(\'rb-splits\');var o=s.style.display===\'none\';s.style.display=o?\'block\':\'none\';this.textContent=o?\'Hide specific records\':\'Show ' + splits.length + ' more specific records (home/away, innings, XI)\';">Show ' + splits.length + ' more specific records (home/away, innings, XI)</button>' : '');
}

function renderRecords() {
  const bat = getFiltered(CRICKET_DATA.batting).filter(r => r.Dismissal !== 'DNB' && typeof r.Runs === 'number');
  const bowl = getFiltered(CRICKET_DATA.bowling);
  const fld = getFiltered(CRICKET_DATA.fielding);

  const records = [];

  // ============================================================
  // MATCHES
  // ============================================================

  // Most games played: the count every page uses (games-played)
  (function(){
    const mine = gamesByPlayer((d, t) => yearInFilter(d.slice(0, 4)) && teamInFilter(t)), gp = {};
    Object.keys(mine).forEach(n => { gp[n] = Object.keys(mine[n]).length; });
    const sortedAgg = Object.entries(gp).sort((a,b)=>b[1]-a[1]); const top = sortedAgg[0];
    if (top) records.push({label:'Most Games Played', value:top[1], who:top[0], detail:'Career', colour:'amber', board: sortedAgg.slice(0,10).map(([p,v])=>({player:p,value:v+' games'}))});
  })();

  // Best win % (minimum 15 games played, to avoid small-sample distortion)
  (function(){
    const res = {}; getFiltered(CRICKET_DATA.matches).forEach(m => { res[m.Date+'|'+m.Team] = m.Result; });   // abandoned games have no result to win
    const results = Object.entries(gamesByPlayer((d, t) => (d+'|'+t) in res))
      .map(([name, g]) => {
        const total = Object.keys(g).length;
        const wins = Object.keys(g).filter(k => res[k] === 'W').length;
        return {name, total, wins, pct: total ? wins/total*100 : 0};
      })
      .filter(r => r.total >= 15);
    results.sort((a,b) => b.pct - a.pct);
    const top = results[0];
    if (top) records.push({label:'Best Win %', value:Math.round(top.pct)+'%', who:top.name, detail:top.wins+'/'+top.total+' games \u00b7 min 15 played', colour:'green', boardNote:'Minimum 15 games played', board: results.slice(0,10).map(r=>({player:r.name,value:Math.round(r.pct)+'%',detail:r.wins+'/'+r.total+' games'}))});
  })();

  // ============================================================
  // BATTING
  // ============================================================

  // Highest individual score
  (function(){
    const sortedInn = [...bat].sort((a,b)=>b.Runs-a.Runs); const top = sortedInn[0];
    if (top) records.push({label:'Highest Individual Score', value:top.Runs, who:top.Batter, detail:'vs '+top.Opponent+' \u00b7 '+top.Date, colour:'amber', board: sortedInn.slice(0,10).map(r=>({player:r.Batter,value:r.Runs+(wasNotOut(r)?'*':''),detail:'vs '+r.Opponent+' \u00b7 '+r.Date}))});
  })();

  // Most 50s
  (function(){
    const agg = {};
    bat.forEach(r => { if (r.Runs >= 50) agg[r.Batter] = (agg[r.Batter]||0)+1; });
    const sortedAgg = Object.entries(agg).sort((a,b)=>b[1]-a[1]); const top = sortedAgg[0];
    if (top) records.push({label:'Most 50s', value:top[1], who:top[0], detail:'Innings of 50+', colour:'green', board: sortedAgg.slice(0,10).map(([p,v])=>({player:p,value:v}))});
  })();

  // Most ducks
  (function(){
    const agg = {};
    bat.forEach(r => {
      if (r.Runs === 0 && !['not out','retired not out'].includes((r.Dismissal||'').toLowerCase())) {
        agg[r.Batter] = (agg[r.Batter]||0)+1;
      }
    });
    const sortedAgg = Object.entries(agg).sort((a,b)=>b[1]-a[1]); const top = sortedAgg[0];
    if (top) records.push({label:'Most Ducks', value:top[1], who:top[0], detail:'Career', colour:'red', board: sortedAgg.slice(0,10).map(([p,v])=>({player:p,value:v}))});
  })();

  // ============================================================
  // BOWLING
  // ============================================================

  // Best bowling figures
  (function(){
    const sortedFig = [...bowl].sort((a,b)=>(b.Wickets||0)-(a.Wickets||0) || (a.Runs||0)-(b.Runs||0)); const top = sortedFig[0];
    if (top) records.push({label:'Best Bowling Figures', value:(top.Wickets||0)+'/'+(top.Runs||0), who:top.Bowler, detail:'vs '+top.Opponent+' \u00b7 '+top.Date, colour:'amber', board: sortedFig.slice(0,10).map(r=>({player:r.Bowler,value:(r.Wickets||0)+'/'+(r.Runs||0),detail:'vs '+r.Opponent+' \u00b7 '+r.Date}))});
  })();

  // Most 5-wicket hauls
  (function(){
    const agg = {};
    bowl.forEach(r => { if ((r.Wickets||0) >= 5) agg[r.Bowler] = (agg[r.Bowler]||0)+1; });
    const sortedAgg = Object.entries(agg).sort((a,b)=>b[1]-a[1]); const top = sortedAgg[0];
    if (top) records.push({label:'Most 5-Wicket Hauls', value:top[1], who:top[0], detail:'Career', colour:'blue', board: sortedAgg.slice(0,10).map(([p,v])=>({player:p,value:v}))});
  })();

  // Most wickets vs a single opponent
  (function(){
    const agg = {};
    bowl.forEach(r => {
      const key = r.Bowler + '|' + r.Opponent;
      agg[key] = (agg[key]||0) + (r.Wickets||0);
    });
    const sortedAgg = Object.entries(agg).sort((a,b)=>b[1]-a[1]); const top = sortedAgg[0];
    if (top) {
      const [bowler, opp] = top[0].split('|');
      records.push({label:'Most Wickets vs One Team', value:top[1], who:bowler, detail:'vs '+opp, colour:'blue', board: sortedAgg.slice(0,10).map(([k,v])=>({player:k.split('|')[0],value:v,detail:'vs '+k.split('|')[1]}))});
    }
  })();

  // ============================================================
  // FIELDING
  // ============================================================

  // Most catches taken
  (function(){
    const agg = {};
    getFiltered(getSqFieldingRows()).forEach(r => { if (r.Dismissal === 'Caught') agg[r.Fielder] = (agg[r.Fielder]||0)+1; });   // in the field or as keeper
    const sortedAgg = Object.entries(agg).sort((a,b)=>b[1]-a[1]); const top = sortedAgg[0];
    if (top) records.push({label:'Most Catches Taken', value:top[1], who:top[0], detail:'Career', colour:'green', board: sortedAgg.slice(0,10).map(([p,v])=>({player:p,value:v}))});
  })();

  // Most run outs effected
  (function(){
    const agg = {};
    fld.forEach(r => { if (r.Dismissal === 'Run Out') agg[r.Fielder] = (agg[r.Fielder]||0)+1; });
    const sortedAgg = Object.entries(agg).sort((a,b)=>b[1]-a[1]); const top = sortedAgg[0];
    if (top) records.push({label:'Most Run Outs', value:top[1], who:top[0], detail:'Career', colour:'green', board: sortedAgg.slice(0,10).map(([p,v])=>({player:p,value:v}))});
  })();

  // ============================================================
  // PARTNERSHIPS AND WICKETS (from the full scorecards)
  // ============================================================
  (function(){
    var NP = function(n) { return NOT_PLAYERS.has(n); };
    var ps = getFiltered(CRICKET_DATA.partnerships || []).filter(function(r) { return !NP(r.Batter1) && !NP(r.Batter2); });
    var ob = getFiltered(CRICKET_DATA.opp_batting || []).filter(function(r) { return r.Bowler && !NP(r.Bowler) && r.Dismissal !== 'Run Out'; });
    var ord = function(n) { var t = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (t[(v - 20) % 10] || t[v] || t[0]); };
    var stand = function(r) { return r.Runs + (r.Unbroken ? '*' : ''); };
    var pairName = function(r) { return [r.Batter1, r.Batter2].sort().join(' & '); };
    if (ps.length) {
      var best = ps.slice().sort(function(a, b) { return b.Runs - a.Runs; });
      records.push({label:'Highest Partnership', value:stand(best[0]), who:best[0].Batter1 + ' & ' + best[0].Batter2, detail:ord(best[0].Wicket) + ' wicket \u00b7 vs ' + best[0].Opponent + ' \u00b7 ' + best[0].Date, colour:'blue',
        board: best.slice(0, 10).map(function(r) { return {player:r.Batter1 + ' & ' + r.Batter2, noLink:true, value:stand(r), detail:ord(r.Wicket) + ' wicket \u00b7 ' + r.Team + ' XI vs ' + r.Opponent + ' \u00b7 ' + r.Date}; })});
      var pairs = {};
      ps.forEach(function(r) { var k = pairName(r), p = pairs[k] || (pairs[k] = {runs:0, n:0, outs:0}); p.runs += r.Runs; p.n++; if (!r.Unbroken) p.outs++; });
      var pl = Object.entries(pairs).sort(function(a, b) { return b[1].runs - a[1].runs; });
      records.push({label:'Most Runs Together', value:pl[0][1].runs, who:pl[0][0], detail:pl[0][1].n + ' partnerships', colour:'blue',
        board: pl.slice(0, 10).map(function(e) { return {player:e[0], noLink:true, value:e[1].runs, detail:e[1].n + ' partnerships \u00b7 average ' + (e[1].outs ? (e[1].runs / e[1].outs).toFixed(1) : '\u2013')}; })});
      var fifty = {};
      ps.filter(function(r) { return r.Runs >= 50; }).forEach(function(r) { [r.Batter1, r.Batter2].forEach(function(n) { fifty[n] = (fifty[n] || 0) + 1; }); });
      var fl = Object.entries(fifty).sort(function(a, b) { return b[1] - a[1]; });
      if (fl.length) records.push({label:'Most 50+ Partnerships', value:fl[0][1], who:fl[0][0], detail:'Career', colour:'blue', board: fl.slice(0, 10).map(function(e) { return {player:e[0], value:e[1]}; })});
    }
    if (ob.length) {
      var h2h = {};
      ob.forEach(function(r) { var k = r.Bowler + '|' + (r.BatterId || r.Batter + '|' + r.Opponent), h = h2h[k] || (h2h[k] = {bowler:r.Bowler, batter:r.Batter, club:r.Opponent, n:0, last:r.Date}); h.n++; if (r.Date >= h.last) { h.last = r.Date; h.batter = r.Batter; h.club = r.Opponent; } });
      var hl = Object.values(h2h).sort(function(a, b) { return b.n - a.n || b.last.localeCompare(a.last); });
      records.push({label:'Most Times Dismissing One Batter', value:hl[0].n, who:hl[0].bowler, detail:hl[0].batter + ' (' + hl[0].club + ')', colour:'amber',
        board: hl.slice(0, 10).map(function(h) { return {player:h.bowler, value:h.n, detail:h.batter + ' (' + h.club + ')'}; })});
      var topw = {};
      ob.filter(function(r) { return typeof r.Pos === 'number' && r.Pos <= 4; }).forEach(function(r) { topw[r.Bowler] = (topw[r.Bowler] || 0) + 1; });
      var tl = Object.entries(topw).sort(function(a, b) { return b[1] - a[1]; });
      if (tl.length) records.push({label:'Most Top-Order Wickets', value:tl[0][1], who:tl[0][0], detail:'Batters 1\u20134', colour:'amber', board: tl.slice(0, 10).map(function(e) { return {player:e[0], value:e[1]}; })});
    }
  })();

  window._clubRecords = records;
  document.getElementById('records-grid').innerHTML = records.map((r, i) => `
    <div class="kpi ${r.colour} lb-clickable" style="padding:16px 18px;" role="button" tabindex="0" title="View top 10" onclick="openClubRecordBoard(${i})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openClubRecordBoard(${i});}">
      <div class="kpi-label">${r.label}</div>
      <div class="kpi-val" style="font-size:1.9rem;">${r.value}</div>
      <div style="font-size:0.85rem;font-weight:600;color:var(--text);margin-top:4px;">${r.who}</div>
      <div style="font-size:.75rem;color:var(--muted);margin-top:2px;">${r.detail}</div>
    </div>
  `).join('');

}

// Record partnership for each wicket (Records page). Each row opens that game's scorecard.
function renderPartnershipRecords() {
  var box = document.getElementById('partnership-records'); if (!box) return;
  var ps = getFiltered(CRICKET_DATA.partnerships || []).filter(function(r) { return !NOT_PLAYERS.has(r.Batter1) && !NOT_PLAYERS.has(r.Batter2); });
  if (!ps.length) { box.style.display = 'none'; return; }
  var ord = function(n) { var t = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (t[(v - 20) % 10] || t[v] || t[0]); };
  var rows = [];
  for (var w = 1; w <= 10; w++) {
    var b = ps.filter(function(r) { return r.Wicket === w; }).sort(function(a, c) { return c.Runs - a.Runs || a.Date.localeCompare(c.Date); })[0];
    if (!b) continue;
    rows.push('<tr style="cursor:pointer" title="Open the scorecard" onclick="openMatchDetail(\'' + b.Date + '\',' + _esc(JSON.stringify(b.Opponent)) + ',\'' + b.Team + '\')"><td>' + ord(w) + '</td><td><b>' + b.Runs + (b.Unbroken ? '*' : '') + '</b></td><td>' + _esc(b.Batter1) + ' &amp; ' + _esc(b.Batter2) + '</td><td>' + _shortDate(b.Date) + ' \u00b7 ' + b.Team + ' XI v ' + _esc(b.Opponent) + '</td></tr>');
  }
  document.querySelector('#tblPartnershipRecords tbody').innerHTML = rows.join('');
  document.getElementById('pship-cover').textContent = _standsCover() + ', mostly 2017 onwards.';
  box.style.display = '';
}

const RQ_MEASURES = {
  batting: [
    {key:'runs', label:'Total Runs', agg:'sum', field:'Runs'},
    {key:'innings', label:'Innings Played', agg:'count'},
    // Games he's on the scorecard for (batted, did not bat, bowled, fielded or kept), as on the player pages.
    {key:'matches', label:'Matches Played', agg:'games', leaderboardOnly:true},
    {key:'avg', label:'Batting Average', agg:'battingavg', needsMin:true},
    {key:'sr', label:'Strike Rate', agg:'strikerate', needsMin:true},
    {key:'fifties', label:'Scores of 50 or more', agg:'threshold', field:'Runs', min:50},
    {key:'hundreds', label:'Hundreds (100+)', agg:'threshold', field:'Runs', min:100},
    {key:'ducks', label:'Ducks (0 runs, out)', agg:'duck'},
    // realBalls: only innings with a real ball count take part (most scorecards before 2021 don't have one)
    {key:'balls', label:'Balls Faced', agg:'sum', field:'Balls', realBalls:true},
    {key:'goldenducks', label:'Golden Ducks (out first ball)', agg:'goldenduck', realBalls:true},
    {key:'fours', label:'Total 4s', agg:'sum', field:'4s'},
    {key:'sixes', label:'Total 6s', agg:'sum', field:'6s'},
    {key:'lbw', label:'Times Out LBW', agg:'dismissal', match:'LBW'},
    {key:'bowled', label:'Times Bowled', agg:'dismissal', match:'Bowled'},
    {key:'caught', label:'Times Caught', agg:'dismissal', match:'Caught'},
    {key:'runout', label:'Times Run Out', agg:'dismissal', match:'Run Out'},
    {key:'stumped', label:'Times Stumped', agg:'dismissal', match:'Stumped'},
    {key:'notout', label:'Not Outs', agg:'dismissal', match:'Not Out'},
    {key:'highscore', label:'Highest Score', agg:'max', field:'Runs'},
  ],
  bowling: [
    {key:'wickets', label:'Total Wickets', agg:'sum', field:'Wickets'},
    {key:'overs', label:'Overs Bowled', agg:'sum', field:'Overs'},
    {key:'avg', label:'Bowling Average', agg:'bowlingavg', needsMin:true},
    {key:'econ', label:'Economy Rate', agg:'economy', needsMin:true},
    {key:'maidens', label:'Total Maidens', agg:'sum', field:'Maidens'},
    {key:'runsconceded', label:'Runs Conceded', agg:'sum', field:'Runs'},
    {key:'fivewkts', label:'5-Wicket Hauls', agg:'threshold', field:'Wickets', min:5},
    {key:'bestfigs', label:'Best Figures (single match)', agg:'bestbowl'},
    {key:'spells', label:'Spells Bowled', agg:'count'},
    {key:'wides', label:'Wides', agg:'sum', field:'Wides'},
    {key:'noballs', label:'No Balls', agg:'sum', field:'No Balls'},
  ],
  fielding: [
    {key:'catches', label:'Catches Taken', agg:'dismissal', match:'Caught'},
    {key:'runouts', label:'Run Outs', agg:'dismissal', match:'Run Out'},
    {key:'stumpings', label:'Stumpings', agg:'dismissal', match:'Stumping'},
    {key:'dismissals', label:'Total Dismissals Involved In', agg:'count'},
    // keeper: only what they did while keeping wicket
    {key:'kpdis', label:'Dismissals as Keeper', agg:'count', keeper:true},
    {key:'kpct', label:'Catches as Keeper', agg:'dismissal', match:'Caught', keeper:true},
  ],
  // WAR is a season-level aggregate, not a per-innings stat, so it gets its
  // own category rather than being scattered across batting/bowling/fielding
  // — Total WAR in particular doesn't belong to just one of those disciplines.
  war: [
    {key:'wartotal', label:'Total WAR', agg:'war', component:'total'},
    {key:'warbat', label:'Batting WAR', agg:'war', component:'bRAR'},
    {key:'warbowl', label:'Bowling WAR', agg:'war', component:'bwRAR'},
    {key:'warfield', label:'Fielding WAR', agg:'war', component:'fRAR'},
  ],
  // Hessle partnerships, from games with full scorecards (data-detail.json): one row a stand, by pair ("A & B")
  partnerships: [
    {key:'runs', label:'Runs Together', agg:'sum', field:'Runs'},
    {key:'stands', label:'Stands', agg:'count'},
    {key:'avg', label:'Average Stand', agg:'standavg', needsMin:true},
    {key:'highest', label:'Highest Stand', agg:'max', field:'Runs'},
    {key:'fifty', label:'50+ Stands', agg:'threshold', field:'Runs', min:50},
    {key:'hundred', label:'100+ Stands', agg:'threshold', field:'Runs', min:100},
  ],
};

