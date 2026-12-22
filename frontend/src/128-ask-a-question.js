// ============================================================
// ASK A QUESTION: a plain-words reader for Stat Query (no AI, runs in the page)
// ============================================================
// It reads a question piece by piece, fills in the Stat Query builder and runs it, so every answer is the same
// calculation as setting the filters by hand. Anything it doesn't recognise is shown back to the user with
// suggestions, and "How to phrase questions" lists the words it knows.
var _sqPlayersCache = null;
function sqAllPlayers() {
  if (_sqPlayersCache) return _sqPlayersCache;
  var s = new Set();
  [['batting', 'Batter'], ['bowling', 'Bowler'], ['fielding', 'Fielder'], ['keeping', 'Keeper']].forEach(function(p) {
    (CRICKET_DATA[p[0]] || []).forEach(function(r) { if (r[p[1]] && !NOT_PLAYERS.has(r[p[1]])) s.add(r[p[1]]); });
  });
  _sqPlayersCache = [...s].sort();
  return _sqPlayersCache;
}
var ASK_NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
// what to count: most specific phrases first. [pattern, category, measure key]
var ASK_MEASURES = [
  // partnerships first, so "highest partnership" and "runs together" aren't read as batting
  [/\b(?:highest|biggest|best|top|largest) (?:partnership|stand)s?\b/, 'partnerships', 'highest'],
  [/\baverage (?:partnership|stand)s?\b/, 'partnerships', 'avg'],
  [/\b(?:fifty|50) (?:partnership|stand)s?\b|\b50\+? stands?\b/, 'partnerships', 'fifty'],
  [/\b(?:hundred|century|100) (?:partnership|stand)s?\b/, 'partnerships', 'hundred'],
  [/\b(?:runs|scored) together\b|\bpartnership runs\b/, 'partnerships', 'runs'],
  [/\bpartnerships?\b|\bstands\b/, 'partnerships', 'stands'],
  // before plain "ducks" and the highest-score words
  [/\b(?:golden|first[- ]ball|1st[- ]ball|king) ducks?\b/, 'batting', 'goldenducks'],
  [/\b(?:most )?balls? faced\b|\blongest innings\b|\bmost balls\b(?! bowled)/, 'batting', 'balls'],
  [/\bbatting war\b/, 'war', 'warbat'], [/\bbowling war\b/, 'war', 'warbowl'], [/\bfielding war\b/, 'war', 'warfield'],
  [/\bwins above replacement\b|\bwar\b/, 'war', 'wartotal'],
  [/\bbowling (?:average|avg)s?\b/, 'bowling', 'avg'],
  [/\bbest (?:bowling )?figures\b|\bbest bowling\b|\bbbi\b/, 'bowling', 'bestfigs'],
  [/\b(?:five|5)[- ]?(?:wicket|wkt)?[- ]?(?:fors?|fers?|hauls?)\b|\b5wi\b/, 'bowling', 'fivewkts'],
  [/\bruns conceded\b|\bconceded\b|\bmost expensive\b/, 'bowling', 'runsconceded'],
  [/\beconomy(?: rates?)?\b|\becon\b|\beconomical\b|\bcheapest\b|\bruns per over\b/, 'bowling', 'econ'],
  [/\bmaidens?\b/, 'bowling', 'maidens'],
  [/\bovers(?: bowled)?\b/, 'bowling', 'overs'],
  [/\bspells?(?: bowled)?\b/, 'bowling', 'spells'],
  [/\bbowling (?:average|avg)s?\b/, 'bowling', 'avg'],
  [/\bwicket[- ]?takers?\b|\bwickets?\b|\bwkts?\b|\bscalps\b/, 'bowling', 'wickets'],
  [/\bhighest (?:individual )?(?:score|innings)\b|\b(?:top|best|biggest) (?:score|innings)\b|\bhs\b/, 'batting', 'highscore'],
  [/\bstrike[- ]?rates?\b|\bsr\b|\bfastest scor\w*\b|\bquickest scor\w*\b/, 'batting', 'sr'],
  [/\bbatting (?:average|avg)s?\b/, 'batting', 'avg'],
  [/\b(?:hundreds?|centuries|century|tons?|100s)\b|\b100\+/, 'batting', 'hundreds'],
  [/\b(?:fifties|fifty|half[- ]centuries|half[- ]century|50s)\b|\b50\+/, 'batting', 'fifties'],
  [/\bducks?\b/, 'batting', 'ducks'],
  [/\b(?:sixes|six|6s|maximums)\b/, 'batting', 'sixes'],
  [/\b(?:fours|4s|boundaries)\b/, 'batting', 'fours'],
  [/\bnot outs?\b/, 'batting', 'notout'],
  [/\b(?:times |been |got |gets |getting )?(?:out )?lbw\b|\blbws\b|\bleg before\b/, 'batting', 'lbw'],
  [/\b(?:times|been|got|gets|getting) bowled\b/, 'batting', 'bowled'],
  [/\b(?:times|been|got|gets|getting) caught\b/, 'batting', 'caught'],
  [/\b(?:times|been|got|gets|getting) run out\b/, 'batting', 'runout'],
  [/\b(?:times|been|got|gets|getting) stumped\b/, 'batting', 'stumped'],
  [/\bcatches\b|\bcatch\b|\bcaught\b/, 'fielding', 'catches'],
  [/\brun[- ]?outs?\b/, 'fielding', 'runouts'],
  [/\bstumpings?\b|\bstumped\b/, 'fielding', 'stumpings'],
  [/\b(?:keeping |wicketkeeping |fielding )?dismissals\b/, 'fielding', 'dismissals'],
  [/\b(?:averages?|avg)\b/, '?', 'avg'],
  [/\bappearances?\b|\bapps\b|\b(?:games|matches) played\b|\bcaps\b|\bmost (?:games|matches)\b/, 'batting', 'matches'],
  [/\binnings played\b|\bmost innings\b/, 'batting', 'innings'],
  [/\brun[- ]?scorers?\b|\btop scorers?\b|\bruns\b|\bscored\b/, 'batting', 'runs']
];
var ASK_STOP = new Set(('most top best highest lowest fewest least who whos who\'s whose has have had the a an in for of by at on with and to me show ' +
  'what whats what\'s which is are was were did do does get got scored taken took hit made ever all time alltime all-time career club hessle cc ' +
  'player players leaderboard record records stat stats total number many how much games matches match game team teams xi than per over ' +
  'from up there any been out list every each find give tell our we us his their score scores scorer scorers season seasons year years ' +
  'bowl bowler bowlers bowling bowled bat batter batters batting batsman batsmen field fielder fielders fielding keeper keepers ' +
  'please or so far yet one it its this that these those').split(' '));
var ASK_EXAMPLES = ['most runs for the 1st XI in 2025', 'best batting average since 2020 min 20 innings', 'Jordan Callis average chasing',
  'most wickets v Cottingham', 'best economy at home', 'most sixes in a season', 'every hundred in 2026', 'openers strike rate for the 2nd XI',
  'five-wicket hauls by season', 'most catches in wins', 'highest score batting at number 3', 'WAR last 3 seasons', 'every score of 80+ in 2025'];
var ASK_VOCAB = [
  ['What to count', 'runs, average, strike rate, fifties, hundreds, ducks, golden ducks, balls faced, fours, sixes, highest score, not outs, innings, matches played (or appearances), times bowled / caught / lbw / run out / stumped · wickets, bowling average, economy, maidens, overs, runs conceded, five-fors, best figures · catches, run outs, stumpings, dismissals · WAR (or batting / bowling / fielding WAR)'],
  ['Who', 'a player’s name or surname (Callis, J Callis), “openers”, “at number 3”'],
  ['Which team', '1st XI, 2nd XI, 3rd XI (or 1sts, 2nds, 3rds)'],
  ['When', 'in 2025 · 2019 to 2022 · since 2020 · before 2018 · last season · last 3 seasons'],
  ['Where / against', 'at home, away, v Cottingham, against Welton'],
  ['Situation', 'chasing, batting first, defending, in wins, in defeats'],
  ['How to show it', 'in a season (best single seasons) · by opponent · every / list (individual innings or spells) · 80+ (scores of at least 80) · min 20 innings']
];

function askNorm(s) { return ' ' + String(s || '').toLowerCase().replace(/[‘’`]/g, "'").replace(/'s\b/g, '').replace(/'/g, '').replace(/[?!,;:()]/g, ' ').replace(/\s+/g, ' ').trim() + ' '; }
function askLev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  var d = []; for (var i = 0; i <= a.length; i++) { d[i] = [i]; for (var j = 1; j <= b.length; j++) d[i][j] = i ? Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : j; }
  return d[a.length][b.length];
}
function askOppKey(o) { return o.toLowerCase().replace(/\b(cc|cricket club)\b/g, '').replace(/[^a-z& ]/g, ' ').replace(/\s+/g, ' ').trim(); }

function askParse(text) {
  var t = askNorm(text).replace(/\bwins above replacement\b/, ' war '), q = { understood: [], notes: [], suggest: [] }, years = [...new Set(CRICKET_DATA.matches.map(function(m) { return m.Date.slice(0, 4); }))].sort();
  var take = function(re) { var m = t.match(re); if (m) t = t.replace(m[0], ' '); return m; };
  // --- opponent after v / vs / against
  var opps = [...new Set(CRICKET_DATA.matches.map(function(m) { return m.Opponent; }))].map(function(o) { return { o: o, k: askOppKey(o) }; }).sort(function(a, b) { return b.k.length - a.k.length; });
  // a club's whole name as written ("Hull CC", as picking it from "Which Hull?" gives) is that club, even where the
  // short name ("hull") is shared with other clubs
  var fulls = opps.map(function(x) { return { o: x.o, f: x.o.toLowerCase().replace(/[^a-z& ]/g, ' ').replace(/\s+/g, ' ').trim() }; }).sort(function(a, b) { return b.f.length - a.f.length; });
  var findOpp = function(after) {
    for (var j = 0; j < fulls.length; j++) { if (!fulls[j].f) continue;
      var whole = new RegExp('\\b' + after + fulls[j].f.replace(/[.*+?^${}()|[\]\\&]/g, '\\$&') + '\\b');
      if (whole.test(t)) { t = t.replace(whole, ' '); return fulls[j].o; } }
    for (var i = 0; i < opps.length; i++) { var k = opps[i].k; if (!k) continue;
      var words = k.split(' ');
      for (var n = words.length; n >= 1; n--) { var pre = words.slice(0, n).join(' '); if (pre.length < 4 && n < words.length) continue;
        var re = new RegExp('\\b' + after + pre.replace(/[.*+?^${}()|[\]\\&]/g, '\\$&') + '\\b');
        if (re.test(t)) {
          var same = opps.filter(function(x) { return x.k.split(' ').slice(0, n).join(' ') === pre; });
          if (same.length > 1 && n < words.length) { q.suggest.push({ label: 'Which ' + pre.replace(/\b\w/g, function(c) { return c.toUpperCase(); }) + '?', options: same.map(function(x) { return x.o; }), replace: pre }); t = t.replace(re, ' '); return null; }
          t = t.replace(re, ' '); return opps[i].o; } } }
    return null;
  };
  var vs = t.match(/\b(?:v|vs|versus|against)\.? /);
  if (vs) { var asked = q.suggest.length; q.opponent = findOpp('(?:v|vs|versus|against)\\.? '); if (!q.opponent && q.suggest.length === asked) { var after = t.slice(t.indexOf(vs[0]) + vs[0].length).trim().split(' ')[0];
      if (after) { var near = opps.filter(function(x) { return askLev(x.k.split(' ')[0], after) <= 2; }).slice(0, 3);
        q.notes.push('I don’t know an opponent called “' + after + '”.'); q.dropped = (q.dropped || []).concat(after); if (near.length) q.suggest.push({ label: 'Did you mean', options: near.map(function(x) { return x.o; }), replace: after }); t = t.replace(after, ' '); }
      t = t.replace(/\b(?:v|vs|versus|against)\.? /, ' '); } }
  // --- player: full name, initial + surname, or a surname only one player has
  var players = sqAllPlayers(), lowered = players.map(function(p) { return p.toLowerCase(); });
  for (var i = 0; i < players.length && !q.player; i++) { var rx = new RegExp('\\b' + lowered[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b'); if (rx.test(t)) { q.player = players[i]; t = t.replace(rx, ' '); } }
  var apps = {}; [['batting', 'Batter'], ['bowling', 'Bowler']].forEach(function(p) { (CRICKET_DATA[p[0]] || []).forEach(function(r) { apps[r[p[1]]] = (apps[r[p[1]]] || 0) + 1; }); });
  var byApps = function(a, b) { return (apps[b] || 0) - (apps[a] || 0); };
  if (!q.player) {
    var bySur = {}; players.forEach(function(p) { var sn = p.toLowerCase().split(' ').pop(); (bySur[sn] = bySur[sn] || []).push(p); });
    var toks = t.trim().split(' ');
    for (var k = 0; k < toks.length && !q.player; k++) {
      var w = toks[k]; if (w.length < 3 || ASK_STOP.has(w)) continue;
      var list = bySur[w]; if (!list) continue;
      var init = k > 0 && toks[k - 1].length === 1 ? toks[k - 1] : null;
      var hits = init ? list.filter(function(p) { return p[0].toLowerCase() === init; }) : list;
      if (hits.length === 1) { q.player = hits[0]; t = t.replace(new RegExp('\\b' + (init ? init + ' ' : '') + w + '\\b'), ' '); }
      else if (hits.length > 1) { q.suggest.push({ label: 'Which ' + w.charAt(0).toUpperCase() + w.slice(1) + '?', options: hits.slice().sort(byApps), replace: (init ? init + ' ' : '') + w }); t = t.replace(new RegExp('\\b' + w + '\\b'), ' '); }
    }
  }
  // --- opponent named without v / vs ("most runs cottingham")
  if (!q.opponent) q.opponent = findOpp('');
  // --- seasons
  var last = years[years.length - 1], m;
  var yr = function(s) { s = String(s); return s.length === 2 ? '20' + s : s; };
  if ((m = take(/\b(20\d\d)\s*(?:-|–|to|until|through)\s*(20\d\d|\d\d)\b/))) { q.yearfrom = m[1]; q.yearto = yr(m[2]); }
  else if ((m = take(/\b(?:since|from) (20\d\d)\b/))) q.yearfrom = m[1];
  else if ((m = take(/\bafter (20\d\d)\b/))) q.yearfrom = String(+m[1] + 1);
  else if ((m = take(/\b(?:before) (20\d\d)\b/))) q.yearto = String(+m[1] - 1);
  else if ((m = take(/\b(?:until|up to|to) (20\d\d)\b/))) q.yearto = m[1];
  else if ((m = take(/\b(?:last|past|previous) (\d+|one|two|three|four|five|six|seven|eight|nine|ten) (?:seasons|years|summers)\b/))) { var n = +m[1] || ASK_NUM[m[1]] || 1; q.yearfrom = String(+last - n + 1); q.yearto = last; }
  else if ((m = take(/\b(?:last|this|latest|most recent|current) (?:season|year|summer)\b/))) { q.yearfrom = q.yearto = last; }
  else if ((m = take(/\b(?:in |during )?(20\d\d)(?: season)?\b/))) { q.yearfrom = q.yearto = m[1]; }
  if (q.yearfrom && q.yearfrom === q.yearto && years.indexOf(q.yearfrom) < 0) { q.notes.push('There\u2019s no data for ' + q.yearfrom + ': the records run ' + years[0] + '\u2013' + last + '.'); q.blocked = true; }
  else ['yearfrom', 'yearto'].forEach(function(f) { if (q[f] && years.indexOf(q[f]) < 0) { q.notes.push('There’s no data for ' + q[f] + ' (records run ' + years[0] + '–' + last + '), so I’ve ' + (f === 'yearfrom' ? 'started from ' + years[0] : 'gone up to ' + last) + '.'); q[f] = f === 'yearfrom' ? (q[f] < years[0] ? years[0] : null) : (q[f] > last ? last : null); } });
  take(/\b(?:all[- ]time|ever|career)\b/);
  // --- minimum sample, and thresholds like 80+
  if ((m = take(/\b(?:min(?:imum)?\.?|at least)\s*(\d+)\s*(?:innings|inns|wickets|wkts|spells|stands|games|matches|overs)?\b/))) q.min = +m[1];
  if ((m = take(/\b(\d{1,3})\s*(?:\+|or more|plus)(?=\s)|\b(?:over|more than) (\d{1,3})\b/))) q.threshold = +(m[1] || m[2]) + (m[2] ? 1 : 0);
  take(/\btop \d+\b/);
  // --- the wicket a stand was for: "for the 1st wicket", "third wicket", "opening stand" (before the team and position,
  // which would read "1st" as the 1st XI and "opening" as the openers)
  var WK = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
  if ((m = take(/\b(?:for the )?(1st|2nd|3rd|[4-9]th|10th|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)[- ](?:wicket|wkt)\b/))) q.wicket = String(/^\d/.test(m[1]) ? parseInt(m[1], 10) : WK.indexOf(m[1]) + 1);
  else if (/\bopening (?:stand|partnership)s?\b/.test(t)) { t = t.replace(/\bopening (?=(?:stand|partnership))/, ''); q.wicket = '1'; }
  // --- batting position
  if (take(/\b(?:openers?|opening(?: batters?| pair)?)\b/)) q.position = 'open';
  else if ((m = take(/\b(?:batting at|at number|number|no\.?|position|#)\s*(\d{1,2})\b/)) && +m[1] >= 1 && +m[1] <= 11) q.position = m[1];
  // --- innings situation (resolved once we know batting or bowling)
  if (take(/\b(?:when |while )?(?:chasing|chase|chases|batting second|batting 2nd|(?:2nd|second) innings|run chases?)\b/)) q.situ = 'chase';
  else if (take(/\b(?:setting (?:a )?(?:total|target)|batting first|batting 1st|(?:1st|first) innings)\b/)) q.situ = 'set';
  else if (take(/\b(?:defending(?: a total)?|bowling second|bowling 2nd)\b/)) q.situ = 'defend';
  else if (take(/\b(?:bowling first|bowling 1st)\b/)) q.situ = 'bowlfirst';
  // --- team
  if ((m = take(/\b(?:(1st|first|2nd|second|3rd|third)\s*(?:xi|11|team|eleven)|(1sts|firsts|1s|2nds|seconds|2s|3rds|thirds|3s))\b/) || take(/\b(1st|2nd|3rd)\b(?![- ]ball)/))) {
    var tk = (m[1] || m[2] || '').replace(/s$/, ''); q.team = /^(1|first)/.test(tk) ? '1st' : /^(2|second)/.test(tk) ? '2nd' : '3rd';
    if (TEAMS.indexOf(q.team) < 0) { q.notes.push('There’s no ' + q.team + ' XI data.'); q.team = null; }
  }
  // --- where and result
  if (take(/\b(?:at )?home\b/)) q.homeaway = 'Home'; else if (take(/\baway(?: from home)?\b/)) q.homeaway = 'Away';
  if (take(/\b(?:in |when we )?(?:wins|won|winning|victories|victory)\b/)) q.result = 'W'; else if (take(/\b(?:in |when we )?(?:losses|lost|losing|defeats?)\b/)) q.result = 'L';
  // --- how to show it
  if (take(/\b(?:by|per|each|every|in a|in one|single|one|best|in any one) seasons?\b|\bseason by season\b/)) q.groupby = 'season';
  else if (take(/\b(?:by|per|each|every|against each|v each|against one|v one|vs one) (?:opponents?|teams?|clubs?|sides?)\b/)) q.groupby = 'opponent';
  var longest = /\blongest innings\b/.test(t);       // the longest single innings: a list, most balls first
  var wantsList = !!take(/\b(?:list(?: of)?|every|each|all the|all of the|show me the|which (?:innings|games|matches|spells))\b/);
  // --- what to count
  var hint = /\b(?:bowl|bowler|bowlers|bowling|bowled)\b/.test(t) ? 'bowling' : /\b(?:field|fielder|fielders|fielding|keeper|keepers|keeping|wicketkeepers?)\b/.test(t) ? 'fielding' : /\b(?:bat|batter|batters|batting|batsm[ae]n)\b/.test(t) ? 'batting' : null;
  for (var j = 0; j < ASK_MEASURES.length; j++) {
    if (ASK_MEASURES[j][0].test(t)) { t = t.replace(new RegExp(ASK_MEASURES[j][0].source, 'g'), ' '); q.category = ASK_MEASURES[j][1]; q.measure = ASK_MEASURES[j][2]; break; }
  }
  if (q.category === '?') q.category = hint === 'bowling' ? 'bowling' : 'batting';
  if (!q.measure && hint) { q.category = hint; q.measure = { batting: 'runs', bowling: 'wickets', fielding: 'catches' }[hint]; q.notes.push('I counted ' + { batting: 'runs', bowling: 'wickets', fielding: 'catches' }[hint] + ', since you didn’t say what to count.'); }
  if (!q.measure && q.threshold !== undefined) { q.category = 'batting'; q.measure = 'runs'; }
  if (q.wicket && q.category !== 'partnerships') { q.notes.push('A wicket only applies to partnerships, so I\u2019ve left it out.'); q.wicket = null; }
  if (q.category && q.category !== 'batting' && q.position) { q.notes.push('Batting position only applies to batting, so I’ve left it out.'); q.position = null; }
  if (q.category === 'war' && (q.opponent || q.homeaway || q.result || q.situ || q.position)) q.notes.push('WAR is worked out per season, so the opponent, home/away, result, innings and position parts don’t apply to it.');
  // innings: Hessle batting innings 1 = set a total, 2 = chase. Bowling/fielding innings 1 = bowling first (we then chase).
  if (q.situ) q.innings = q.category === 'batting' || !q.category ? (q.situ === 'chase' ? '2' : q.situ === 'set' ? '1' : q.situ === 'defend' ? '1' : '2')
    : (q.situ === 'chase' || q.situ === 'bowlfirst' ? '1' : '2');
  // view: individual innings/spells
  var meas = q.measure && RQ_MEASURES[q.category] ? RQ_MEASURES[q.category].find(function(x) { return x.key === q.measure; }) : null;
  if (meas && (wantsList || (longest && q.measure === 'balls') || (q.threshold !== undefined && ['sum', 'max'].indexOf(meas.agg) >= 0))) {
    if (meas.needsMin || meas.leaderboardOnly || meas.agg === 'war') q.notes.push('There’s no list of individual innings for ' + meas.label.toLowerCase() + ', so here’s the leaderboard.');
    else { q.view = 'list'; q.groupby = null; }
  }
  if (meas && q.threshold !== undefined && q.view === 'list' && meas.field === 'Runs' && q.measure === 'highscore') q.measure = 'runs';
  q.meas = meas;
  // a year before the records begin ("most runs 1990"): say so, rather than drop it and answer for every season
  if ((m = take(/\b(1[89]\d\d)\b/))) { q.notes.push('There\u2019s no data for ' + m[1] + ': the records run ' + years[0] + '\u2013' + last + '.'); q.blocked = true; q.dropped = (q.dropped || []).concat(m[1]); }
  // catches can't be split by who kept wicket: say so, rather than count every fielder's catches
  if (q.category === 'fielding' && q.measure === 'catches' && /\b(?:keeper|keepers|keeping|wicketkeepers?|wicket keepers?)\b/.test(askNorm(text))) {
    q.notes.push('Catches can\u2019t be split by who kept wicket yet, so I can\u2019t answer that one.'); q.blocked = true; q.dropped = (q.dropped || []).concat('kept wicket'); }
  // leftover words: what wasn't understood (and close spellings of player names)
  var left = t.trim().split(' ').filter(function(w) { return w && w.length > 1 && !ASK_STOP.has(w) && !/^\d+$/.test(w); });
  q.unknown = left;
  if (left.length && !q.player) {
    var sur = {}; players.forEach(function(p) { var sn = p.toLowerCase().split(' ').pop(); (sur[sn] = sur[sn] || []).push(p); });
    left.forEach(function(w) { if (w.length < 4) return; var cands = Object.keys(sur).filter(function(sn) { return askLev(sn, w) <= (w.length > 6 ? 2 : 1); });
      var opts = [].concat.apply([], cands.map(function(c) { return sur[c]; })).sort(byApps).slice(0, 4);
      if (opts.length) q.suggest.push({ label: 'Did you mean', options: opts, replace: w }); });
  }
  return q;
}

function askChips(q) {
  var c = [], add = function(k, v) { c.push('<span class="ask-chip"><b>' + k + '</b> ' + _esc(v) + '</span>'); };
  if (q.meas) add({ batting: 'Batting', bowling: 'Bowling', fielding: 'Fielding', partnerships: 'Partnerships', war: 'WAR' }[q.category], q.meas.label);
  if (q.player) add('Player', q.player);
  if (q.team) add('Team', q.team + ' XI');
  if (q.opponent) add('Against', q.opponent);
  if (q.yearfrom || q.yearto) add('Seasons', q.yearfrom === q.yearto ? q.yearfrom : (q.yearfrom || 'start') + '–' + (q.yearto || 'now'));
  if (q.homeaway) add('Where', q.homeaway);
  if (q.result) add('Result', q.result === 'W' ? 'Wins' : 'Defeats');
  if (q.situ) add('Situation', { chase: 'Chasing', set: 'Batting first', defend: 'Defending', bowlfirst: 'Bowling first' }[q.situ]);
  if (q.wicket) add('Wicket', q.wicket === '1' ? '1st' : q.wicket === '2' ? '2nd' : q.wicket === '3' ? '3rd' : q.wicket + 'th');
  if (q.position) add('Position', q.position === 'open' ? 'Openers (1–2)' : 'Number ' + q.position);
  if (q.groupby === 'season') add('Show', 'best single seasons'); else if (q.groupby === 'opponent') add('Show', 'by opponent');
  if (q.view === 'list') add('Show', 'every ' + (q.category === 'bowling' ? 'spell' : q.category === 'partnerships' ? 'stand' : 'innings') + (q.threshold !== undefined ? ' of ' + q.threshold + '+' : ''));
  if (q.min) add('Minimum', q.min + (q.category === 'bowling' ? ' spells' : q.category === 'partnerships' ? ' stands' : ' innings'));
  return c.join('');
}
function askHelpHtml(q) {
  var h = '';
  if (q.unknown.length) h += '<p class="ask-unknown">Didn’t understand: ' + q.unknown.map(function(w) { return '<span>' + _esc(w) + '</span>'; }).join(' ') + ' <span class="ask-dim">(left out)</span></p>';
  q.suggest.forEach(function(sg, i) { h += '<p class="ask-suggest">' + _esc(sg.label) + ' ' + sg.options.map(function(o) { return '<button type="button" class="ask-pill" onclick="askPick(' + _esc(JSON.stringify(sg.replace)) + ',' + _esc(JSON.stringify(o)) + ')">' + _esc(o) + '</button>'; }).join(' ') + '</p>'; });
  q.notes.forEach(function(n) { h += '<p class="ask-note">' + n + '</p>'; });
  if (!q.meas) h += '<p class="ask-note">Add what you’d like to count, for example ' + ['runs', 'wickets', 'average', 'catches', 'sixes', 'economy'].map(function(w) { return '<button type="button" class="ask-pill" onclick="askAdd(\'' + w + '\')">' + w + '</button>'; }).join(' ') + '</p>';
  return h;
}
function askPick(from, to) {   // replace a word the user typed with the suggestion they picked
  var box = document.getElementById('askBox'), re = new RegExp('\\b' + from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
  box.value = re.test(box.value) ? box.value.replace(re, to) : box.value + ' ' + to; askRun();
}
function askAdd(w) { var box = document.getElementById('askBox'); box.value = (w + ' ' + box.value).trim(); askRun(); }
var _askTimer = null;
function askPreview() {
  clearTimeout(_askTimer);
  _askTimer = setTimeout(function() {
    var v = document.getElementById('askBox').value.trim(), el = document.getElementById('askUnderstood');
    if (!v) { el.innerHTML = ''; return; }
    var q = askParse(v); el.innerHTML = (q.meas ? '<div class="ask-chips"><span class="ask-lead">I’ll search for</span>' + askChips(q) + '</div>' : '') + askHelpHtml(q);
  }, 180);
}
function askApply(q) {
  var set = function(id, v) { var e = document.getElementById(id); if (e) e.value = v === undefined || v === null ? '' : v; return !e || e.value === String(v === undefined || v === null ? '' : v); };
  set('sq-category', q.category); set('sq-view', q.view || 'leaderboard'); sqUpdateOptions();
  set('sq-measure', q.measure); sqToggleMinField();
  set('sq-groupby', q.groupby || 'player');
  set('sq-player', q.player); set('sq-team', q.team); set('sq-opponent', q.opponent); set('sq-homeaway', q.homeaway); set('sq-result', q.result);
  set('sq-innings', q.innings); set('sq-position', q.position); set('sq-wicket', q.wicket); set('sq-yearfrom', q.yearfrom); set('sq-yearto', q.yearto);
  set('sq-min', q.view === 'list' ? (q.threshold || '') : (q.min || (q.player ? 1 : 10)));
}
function askRun() {
  var box = document.getElementById('askBox'), v = box.value.trim(), und = document.getElementById('askUnderstood'), ans = document.getElementById('askAnswer');
  clearTimeout(_askTimer); ans.innerHTML = '';
  if (!v) { und.innerHTML = ''; document.getElementById('askHelp').open = true; return; }
  var q = askParse(v);
  var held = q.suggest.length || q.blocked;
  und.innerHTML = (q.meas ? '<div class="ask-chips"><span class="ask-lead">' + (held ? 'I\u2019ll search for' : 'Searched for') + '</span>' + askChips(q) + '</div>' : '') + askHelpHtml(q);
  try { updateURL({ q: v }); } catch (e) {}
  if (!q.meas) { document.getElementById('askHelp').open = true; return; }
  if (q.suggest.length || q.blocked) {   // don't answer a different question from the one meant
    ans.innerHTML = '<p class="ask-note">' + (q.blocked ? 'Change the season to one in the records, then search again.' : 'Pick one of the options above to see the answer.') + '</p>'; return;
  }
  askApply(q); runStatQuery();
  var rows = function() { var sel = q.view === 'list' ? '#tblStatQueryList tbody tr' : '#tblStatQuery tbody tr'; return [...document.querySelectorAll(sel)].filter(function(r) { return r.cells.length > 2; }); };
  var lowered = '';
  if (!rows().length && q.view !== 'list' && q.meas.needsMin && !q.min) {   // nobody qualified: relax the minimum
    [5, 3, 1].some(function(n) { document.getElementById('sq-min').value = n; runStatQuery(); if (rows().length) { lowered = n; return true; } return false; });
  }
  var r = rows(), scopeNote = (yearFilterLabel() || teamFilterLabel()) ? '<p class="ask-note">The Years and Team filters at the top also apply (' + _esc([yearFilterLabel(), teamFilterLabel()].filter(Boolean).join(' · ')) + '). <button type="button" class="ask-pill" onclick="setFilters([],[]);askRun()">Clear them</button></p>' : '';
  if (!r.length && window._SQ_LOADING) { ans.innerHTML = '<p class="ask-note">Loading scorecards\u2026</p>'; return; }
  if (!r.length) { ans.innerHTML = '<p class="ask-none">No results for that question. Try fewer conditions or a wider range of seasons.</p>' + scopeNote; return; }
  var cell = function(row, i) { return row.cells[i] ? row.cells[i].textContent.trim() : ''; };
  var NICE = { sixes: 'sixes', fours: 'fours', ducks: 'ducks', fifties: 'fifties', hundreds: 'hundreds', bestfigs: 'best figures', fivewkts: 'five-wicket hauls', lbw: 'times out lbw', notout: 'not outs', innings: 'innings', matches: 'matches played', runsconceded: 'runs conceded', econ: 'economy rate' };
  var label = NICE[q.measure] || (q.category === 'war' ? q.meas.label.replace(/^Total /, '') : q.meas.label.replace(/^Total /, '').toLowerCase()), html;
  if (q.view === 'list') html = '<b>' + r.length + (r.length === 100 ? '+' : '') + '</b> ' + (q.category === 'bowling' ? 'spells' : q.category === 'fielding' ? 'records' : q.category === 'partnerships' ? 'stands' : 'innings') + ' found. The full list is below.';
  else if (q.player && q.groupby !== 'season' && q.groupby !== 'opponent' && !(q.category === 'partnerships' && q.player.indexOf(' & ') === -1)) html = '<b>' + _esc(q.player) + '</b>: <b>' + _esc(cell(r[0], 2)) + '</b> ' + _esc(label) + (cell(r[0], 3) ? ' <span class="ask-dim">(' + _esc(cell(r[0], 3)) + ' ' + _esc((document.querySelector('#sq-thead th:nth-child(4)') || {}).textContent || '').toLowerCase() + ')</span>' : '');
  else html = '<b>' + _esc(cell(r[0], 1)) + '</b> ' + (r.length > 1 ? 'leads with' : 'has') + ' <b>' + _esc(cell(r[0], 2)) + '</b> ' + _esc(label) + '.' + (r.length > 1 ? ' <span class="ask-dim">Then ' + r.slice(1, 3).map(function(x) { return _esc(cell(x, 1)) + ' (' + _esc(cell(x, 2)) + ')'; }).join(', ') + '. Full table below.</span>' : '');
  ans.innerHTML = '<p class="ask-result">' + html + '</p>' + (lowered ? '<p class="ask-note">Nobody had 10 innings or spells here, so I lowered the minimum to ' + lowered + '.</p>' : '') + scopeNote;
}
function askInit() {
  var ex = document.getElementById('askExamples'); if (!ex || ex.dataset.ready) return;
  ex.innerHTML = ASK_EXAMPLES.map(function(e) { return '<button type="button" class="ask-pill" onclick="document.getElementById(\'askBox\').value=this.textContent;askRun()">' + _esc(e) + '</button>'; }).join('');
  document.getElementById('askVocab').innerHTML = '<table class="ask-vocab-t"><tbody>' + ASK_VOCAB.map(function(v) { return '<tr><th>' + v[0] + '</th><td>' + v[1] + '</td></tr>'; }).join('') + '</tbody></table>';
  ex.dataset.ready = '1';
  var q = getURLParam('q'); if (q && getURLParam('page') === 'statquery') { document.getElementById('askBox').value = q; askRun(); }
}

function sqPopulateOpponents() {
  const opps = new Set();
  CRICKET_DATA.matches.forEach(m => opps.add(m.Opponent));
  const sel = document.getElementById('sq-opponent');
  if (!sel) return;
  sel.innerHTML = '<option value="">Any opponent</option>' +
    [...opps].sort().map(o => `<option value="${o}">${o}</option>`).join('');
  const dl = document.getElementById('sq-players');
  if (dl) dl.innerHTML = sqAllPlayers().map(n => `<option value="${_esc(n)}">`).join('');
}

function sqPopulateYears() {
  const years = new Set();
  CRICKET_DATA.matches.forEach(m => years.add(m.Date.slice(0, 4)));
  const sorted = [...years].sort();
  const fromSel = document.getElementById('sq-yearfrom');
  const toSel = document.getElementById('sq-yearto');
  if (!fromSel || !toSel) return;
  fromSel.innerHTML = '<option value="">Any</option>' + sorted.map(y => `<option value="${y}">${y}</option>`).join('');
  toSel.innerHTML = '<option value="">Any</option>' + sorted.map(y => `<option value="${y}">${y}</option>`).join('');
}

function sqUpdateOptions() {
  const catEl = document.getElementById('sq-category');
  const viewEl = document.getElementById('sq-view');
  const cat = (catEl && catEl.value) || 'batting';
  const view = (viewEl && viewEl.value) || 'leaderboard';
  const sel = document.getElementById('sq-measure');
  if (!sel || !RQ_MEASURES[cat]) return;

  // Rate-based career measures (batting/bowling average, strike rate, economy)
  // need a minimum-sample floor to mean anything, which doesn't translate to
  // a single innings/spell — so they're leaderboard-only.
  const measures = RQ_MEASURES[cat].filter(m => view === 'leaderboard' || !(m.needsMin || m.leaderboardOnly));
  const was = sel.value;
  sel.innerHTML = measures.map(m => `<option value="${m.key}">${m.label}</option>`).join('');
  if (measures.some(m => m.key === was)) sel.value = was;      // keep the measure when it still applies (e.g. on to Every innings)
  sel.onchange = sqToggleMinField;

  // Position filter only makes sense for batting
  const posWrap = document.getElementById('sq-posWrap');
  if (posWrap) posWrap.style.display = cat === 'batting' ? '' : 'none';
  const wkWrap = document.getElementById('sq-wicketWrap');
  if (wkWrap) wkWrap.style.display = cat === 'partnerships' ? '' : 'none';

  // Group-by only applies to the leaderboard view
  const groupWrap = document.getElementById('sq-groupbywrap');
  if (groupWrap) groupWrap.style.display = view === 'leaderboard' ? '' : 'none';

  sqToggleMinField();
}

function sqToggleMinField() {
  const catEl = document.getElementById('sq-category');
  const viewEl = document.getElementById('sq-view');
  const measureEl = document.getElementById('sq-measure');
  const wrap = document.getElementById('sq-minwrap');
  const label = document.getElementById('sq-minlabel');
  if (!catEl || !viewEl || !measureEl || !wrap) return;
  const cat = catEl.value || 'batting';
  const view = viewEl.value || 'leaderboard';
  const measure = RQ_MEASURES[cat] && RQ_MEASURES[cat].find(m => m.key === measureEl.value);
  if (!measure) { wrap.style.display = 'none'; return; }

  if (view === 'leaderboard') {
    wrap.style.display = measure.needsMin ? '' : 'none';
    const minEl = document.getElementById('sq-min');
    if (measure.needsMin && minEl && !String(minEl.value).trim()) minEl.value = 10;
    if (label) label.textContent = (cat === 'bowling') ? 'Min spells' : (cat === 'partnerships') ? 'Min stands' : 'Min innings';
  } else {
    // Innings/spell list — the same field doubles as a raw threshold filter
    // on the chosen measure's own value (e.g. "Min 50" for Runs).
    const listable = ['sum', 'max'].includes(measure.agg);
    wrap.style.display = listable ? '' : 'none';
    if (label) label.textContent = 'Min value';
  }
}

function sqReset() {
  ['sq-player','sq-team','sq-opponent','sq-homeaway','sq-result','sq-innings','sq-position','sq-wicket','sq-yearfrom','sq-yearto'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  document.getElementById('sq-view').value = 'leaderboard';
  document.getElementById('sq-category').value = 'batting';
  document.getElementById('sq-min').value = 10;
  document.getElementById('sq-measure').value = '';    // a reset starts from the first measure, not the one carried over
  sqUpdateOptions();
  document.querySelector('#tblStatQuery tbody').innerHTML = '';
  document.getElementById('sq-thead').innerHTML = '';
  document.querySelector('#tblStatQueryList tbody').innerHTML = '';
  document.getElementById('sq-list-thead').innerHTML = '';
}

function getGamesPlayedMap(filteredBat, filteredBowl) {
  const map = {};
  filteredBat.forEach(r => {
    if (!map[r.Batter]) map[r.Batter] = new Set();
    map[r.Batter].add(r.Date + '|' + r.Team);
  });
  filteredBowl.forEach(r => {
    if (!map[r.Bowler]) map[r.Bowler] = new Set();
    map[r.Bowler].add(r.Date + '|' + r.Team);
  });
  const counts = {};
  Object.keys(map).forEach(name => { counts[name] = map[name].size; });
  return counts;
}

// Shared filter step used by both the leaderboard and the list view —
// applies every standard query filter (team, opponent, H/A, result,
// innings, position, year range) to a category's rows.
// WAR as a Stat Query measure — reuses the same per-scope computation as the
// dedicated WAR Leaderboard page, but respects only Team and Year here since
// WAR's replacement-level baselines are computed once per team+season, not
// per innings, so opponent/home-away/innings/position filters don't apply.
function renderStatQueryWar(cat, measure) {
  const teamFilter = document.getElementById('sq-team').value;
  const yearFrom = document.getElementById('sq-yearfrom').value;
  const yearTo = document.getElementById('sq-yearto').value;
  const groupBy = document.getElementById('sq-groupby').value || 'player';

  const allYears = [...new Set(CRICKET_DATA.matches.map(m => m.Date.slice(0,4)))].sort();
  let years;
  if (yearFrom && yearTo) years = allYears.filter(y => y >= yearFrom && y <= yearTo);
  else if (yearFrom) years = allYears.filter(y => y >= yearFrom);
  else if (yearTo) years = allYears.filter(y => y <= yearTo);
  else years = allYears; // no year filter set -> full career, matching "All Time" on the WAR page

  const teams = teamFilter ? [teamFilter] : TEAMS.slice();
  const RPW = getWarRPW();

  function componentValue(perPlayerEntry) {
    if (measure.component === 'total') return (perPlayerEntry.bRAR||0) + (perPlayerEntry.bwRAR||0) + (perPlayerEntry.fRAR||0);
    return perPlayerEntry[measure.component] || 0;
  }

  const warPlayer = ((document.getElementById('sq-player') || {}).value || '').trim();
  let results;
  if (groupBy === 'season') {
    // One row per player and season, NOT summed across years, so the single best season anyone ever had can
    // surface ("highest Batting WAR in a season"). A season is a season: a player's XIs that year are added up.
    const bySeason = {};
    years.forEach(year => {
      teams.forEach(team => {
        const scope = computeWarForScope(year, team);
        Object.keys(scope.perPlayer).forEach(p => {
          const k = p + '—' + year, e = bySeason[k] || (bySeason[k] = { name: p + ' — ' + year, playerOnly: p, v: 0, xis: [] });
          e.v += componentValue(scope.perPlayer[p]); e.xis.push(team);
        });
      });
    });
    results = Object.values(bySeason).map(e => ({ name: e.name, playerOnly: e.playerOnly, value: (e.v / RPW).toFixed(2), count: e.xis.join(', ') }));
  } else {
    // Player: summed across the whole selected year range, matching the WAR Leaderboard page's career/range figures.
    // (WAR is worked out per season, so there is no by-opponent version: the page doesn't offer one.)
    const totals = {}, seasons = {};
    years.forEach(year => {
      teams.forEach(team => {
        const scope = computeWarForScope(year, team);
        Object.keys(scope.perPlayer).forEach(p => {
          totals[p] = (totals[p] || 0) + componentValue(scope.perPlayer[p]);
          (seasons[p] = seasons[p] || new Set()).add(year);
        });
      });
    });
    results = Object.keys(totals).map(p => ({ name: p, playerOnly: p, value: (totals[p] / RPW).toFixed(2), count: seasons[p].size }));
  }
  if (warPlayer) results = results.filter(r => r.playerOnly === warPlayer);   // before the top 25, so anyone can be looked up
  results.sort((x, y) => parseFloat(y.value) - parseFloat(x.value));
  window._SQ_LB_ALL = results;
  results = results.slice(0, 25);
  window._SQ_LB = results;

  const scopeLabel = (teamFilter ? teamFilter + ' XI' : allXisLabel()) + ', ' +
    (groupBy === 'season' ? 'by season' : (yearFrom || yearTo ? (yearFrom||allYears[0]) + '\u2013' + (yearTo||allYears[allYears.length-1]) : 'All Time'));

  document.getElementById('sq-thead').innerHTML =
    `<th>Rank</th><th>${groupBy === 'season' ? 'Player \u2014 Season' : 'Player'}</th><th>${measure.label}</th><th>${groupBy === 'season' ? 'XIs' : 'Seasons'}</th>`;
  document.querySelector('#tblStatQuery tbody').innerHTML =
    `<tr><td colspan="4" style="font-size:0.72rem;color:var(--muted);padding:6px 10px;background:var(--surface2)">Showing ${scopeLabel} \u2014 opponent, home/away, innings and position filters don't apply to WAR</td></tr>` +
    (results.map((r, i) => `
    <tr>
      <td>${i+1}</td>
      <td style="cursor:pointer;color:var(--accent)" onclick="goToPlayer(${_jsArg(r.playerOnly)})">${r.name}</td>
      <td><strong>${r.value}</strong></td>
      <td>${r.count}</td>
    </tr>
  `).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:24px;">No results for this selection</td></tr>');
}

function sqApplyFilters(rows, cat, keepDNB) {   // keepDNB: a did-not-bat still played the game (matches played)
  const team = document.getElementById('sq-team').value;
  const opponent = document.getElementById('sq-opponent').value;
  const homeAway = document.getElementById('sq-homeaway').value;
  const result = document.getElementById('sq-result').value;
  const innings = document.getElementById('sq-innings').value;
  const position = document.getElementById('sq-position') ? document.getElementById('sq-position').value : '';
  const yearFrom = document.getElementById('sq-yearfrom').value;
  const yearTo = document.getElementById('sq-yearto').value;

  if (cat === 'batting' && !keepDNB) rows = rows.filter(r => r.Dismissal !== 'DNB');
  if (team) rows = rows.filter(r => r.Team === team);
  if (opponent) rows = rows.filter(r => r.Opponent === opponent);
  if (homeAway) rows = rows.filter(r => r['Home/Away'] === homeAway);
  if (result) {
    // Fielding (and any other category without its own W/L column) doesn't
    // carry a result on the row itself — look it up from the match record
    // instead of silently excluding every row, which is what happens when
    // r['W/L'] is undefined for an entire category.
    if (!_sqMatchResultLookup) {
      _sqMatchResultLookup = {};
      CRICKET_DATA.matches.forEach(function(m) {
        _sqMatchResultLookup[m.Date + '|' + m.Team + '|' + m.Opponent] = m.Result;
      });
    }
    rows = rows.filter(function(r) {
      var wl = r['W/L'] !== undefined ? r['W/L'] : _sqMatchResultLookup[r.Date + '|' + r.Team + '|' + r.Opponent];
      return wl === result;
    });
  }
  if (innings) rows = rows.filter(r => String(r.Innings) === innings);
  if (cat === 'batting' && position) rows = rows.filter(r => position === 'open' ? (r.Pos >= 1 && r.Pos <= 2) : String(Math.round(r.Pos)) === position);
  const wicket = cat === 'partnerships' ? ((document.getElementById('sq-wicket') || {}).value || '') : '';
  if (wicket) rows = rows.filter(r => String(r.Wicket) === wicket);
  const player = ((document.getElementById('sq-player') || {}).value || '').trim();
  if (player && cat === 'partnerships') rows = rows.filter(r => player.indexOf(' & ') !== -1 ? r.Pair === player : (r.Batter1 === player || r.Batter2 === player));
  else if (player) { const nf = {batting:'Batter', bowling:'Bowler', fielding:'Fielder', appearances:'Player'}[cat]; rows = rows.filter(r => r[nf] === player); }
  if (yearFrom) rows = rows.filter(r => r.Date.slice(0, 4) >= yearFrom);
  if (yearTo) rows = rows.filter(r => r.Date.slice(0, 4) <= yearTo);
  return rows;
}
var _sqMatchResultLookup = null;

// out first ball: no runs, one (really counted) ball, and out
function sqGoldenDuck(r) { return r.Runs === 0 && r.Balls === 1 && realBalls(r) && !['not out','retired not out'].includes((r.Dismissal||'').toLowerCase()); }
function runStatQuery() {
  window._SQ_LOADING = false;                     // only a partnerships run that is waiting for the scorecards sets it again
  const cat = document.getElementById('sq-category').value || 'batting';
  const view = document.getElementById('sq-view').value || 'leaderboard';
  const leaderboardWrap = document.getElementById('sq-leaderboard-wrap');
  const listWrap = document.getElementById('sq-list-wrap');
  leaderboardWrap.style.display = view === 'leaderboard' ? '' : 'none';
  listWrap.style.display = view === 'list' ? '' : 'none';

  if (view === 'leaderboard') runStatQueryLeaderboard(cat);
  else runStatQueryList(cat);
}

// "Fielding" as a category should mean every way a fielder can be involved
// in a dismissal — catches and run-outs live in CRICKET_DATA.fielding, but
// stumpings are recorded separately in CRICKET_DATA.keeping under a
// 'Keeper' field. Build one merged, normalized row set so measures like
// Stumpings and Total Dismissals actually see everything.
var _sqFieldingRowsCache = null;
function getSqFieldingRows() {
  if (_sqFieldingRowsCache) return _sqFieldingRowsCache;
  var fromFielding = CRICKET_DATA.fielding;
  var fromKeeping = CRICKET_DATA.keeping.map(function(r) {
    var copy = Object.assign({}, r);
    copy.Fielder = copy.Keeper;
    delete copy.Keeper;
    return copy;
  });
  _sqFieldingRowsCache = fromFielding.concat(fromKeeping);
  return _sqFieldingRowsCache;
}

// Partnerships as Stat Query rows: the match's home/away, result and innings (1 when Hessle batted first) looked up,
// and the pair named "A & B" in alphabetical order. Stands with "Unsure" or "Extras" as a batter are left out.
var _sqPshipCache = null;
function sqPartnershipRows() {
  var src = CRICKET_DATA.partnerships || [];
  if (_sqPshipCache && _sqPshipCache.src === src) return _sqPshipCache.rows;
  var M = {}; CRICKET_DATA.matches.forEach(function(m) { M[m.Date + '|' + m.Team] = m; });
  var rows = src.filter(function(r) { return r.Batter1 && r.Batter2 && !NOT_PLAYERS.has(r.Batter1) && !NOT_PLAYERS.has(r.Batter2); }).map(function(r) {
    var m = M[r.Date + '|' + r.Team] || {};
    return { Date: r.Date, Team: r.Team, Opponent: r.Opponent || m.Opponent, 'Home/Away': m['Home/Away'], 'W/L': m.Result,
      Innings: m['Bat/Field First'] === 'Bat' ? 1 : 2, Wicket: r.Wicket, Runs: r.Runs || 0, Unbroken: !!r.Unbroken,
      Batter1: r.Batter1, Batter2: r.Batter2, Pair: [r.Batter1, r.Batter2].sort().join(' & ') };
  });
  _sqPshipCache = { src: src, rows: rows };
  return rows;
}

// Matches played: one game per date and XI for every player on the scorecard (batted, did not bat,
// bowled, fielded or kept, or on an old team sheet / abandoned game's team sheet), the same count as the player pages. The filters apply to each part of the scorecard.
// Games each player (or player and season, or player and opponent) played under the current filters: batted, did not
// bat, bowled, fielded, kept, or on an old or abandoned game's team sheet. The same count as the player pages.
function sqGamesPlayed(groupBy) {
  const parts = [['batting', getFiltered(CRICKET_DATA.batting), 'Batter'], ['bowling', getFiltered(CRICKET_DATA.bowling), 'Bowler'],
                 ['fielding', getFiltered(getSqFieldingRows()), 'Fielder'], ['appearances', getFiltered(CRICKET_DATA.appearances || []), 'Player']];
  const games = {};
  parts.forEach(([cat, rows, nameField]) => {
    sqApplyFilters(rows, cat, true).forEach(r => {
      const name = r[nameField];
      if (!name || NOT_PLAYERS.has(name) || !r.Date || !r.Team) return;
      const key = groupBy === 'opponent' ? name + ' \u2014 vs ' + r.Opponent : groupBy === 'season' ? name + ' \u2014 ' + r.Date.slice(0, 4) : name;
      (games[key] = games[key] || new Set()).add(r.Date + '|' + r.Team);
    });
  });
  const out = {}; Object.keys(games).forEach(k => { out[k] = games[k].size; });
  return out;
}

function renderStatQueryGames(measure, groupBy) {
  const parts = [['batting', getFiltered(CRICKET_DATA.batting), 'Batter'], ['bowling', getFiltered(CRICKET_DATA.bowling), 'Bowler'],
                 ['fielding', getFiltered(getSqFieldingRows()), 'Fielder'], ['appearances', getFiltered(CRICKET_DATA.appearances || []), 'Player']];
  const agg = {};
  parts.forEach(([cat, rows, nameField]) => {
    sqApplyFilters(rows, cat, true).forEach(r => {
      const name = r[nameField];
      if (!name || NOT_PLAYERS.has(name) || !r.Date || !r.Team) return;
      const key = groupBy === 'opponent' ? name + ' \u2014 vs ' + r.Opponent : groupBy === 'season' ? name + ' \u2014 ' + r.Date.slice(0, 4) : name;
      const a = agg[key] || (agg[key] = { games: new Set(), seasons: new Set() });
      a.games.add(r.Date + '|' + r.Team); a.seasons.add(r.Date.slice(0, 4));
    });
  });
  const all = Object.entries(agg).map(([name, a]) => ({ name, value: a.games.size, count: a.seasons.size }))
    .sort((x, y) => y.value - x.value || x.name.localeCompare(y.name));
  window._SQ_LB_ALL = all;
  const results = all.slice(0, 25);
  window._SQ_LB = results;
  const groupLabel = groupBy === 'opponent' ? 'Player \u2014 Opponent' : groupBy === 'season' ? 'Player \u2014 Season' : 'Player';
  document.getElementById('sq-thead').innerHTML = `<th>Rank</th><th>${groupLabel}</th><th>${measure.label}</th><th>Seasons</th>`;
  document.querySelector('#tblStatQuery tbody').innerHTML = results.map((r, i) => `
    <tr>
      <td>${i+1}</td>
      <td style="cursor:pointer;color:var(--accent)" onclick="goToPlayer(${_jsArg(r.name.split(' \u2014')[0])})">${r.name}</td>
      <td><strong>${r.value}</strong></td>
      <td>${r.count}</td>
    </tr>
  `).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:24px;">No results for this combination</td></tr>';
}

function runStatQueryLeaderboard(cat) {
  const measureKey = document.getElementById('sq-measure').value;
  const groupBy = document.getElementById('sq-groupby').value || 'player';
  const minInnings = parseInt(document.getElementById('sq-min').value, 10) || 1;
  if (!RQ_MEASURES[cat]) return;
  const measure = RQ_MEASURES[cat].find(m => m.key === measureKey) || RQ_MEASURES[cat][0];
  if (!measure) return;

  // WAR is a season-level aggregate, not a per-innings stat — it can't be
  // built from the same row-by-row loop as everything else here, since its
  // replacement-level baselines depend on the whole team+season, not
  // individual records. Only Team and Year filters apply to it; opponent,
  // home/away, innings and position are meaningless for a value computed
  // once per season.
  if (measure.agg === 'war') {
    renderStatQueryWar(cat, measure);
    return;
  }
  if (measure.agg === 'games') {
    renderStatQueryGames(measure, groupBy);
    return;
  }
  // partnerships come with the scorecard detail, which loads after the page: ask for it, and the page redraws when it lands
  window._SQ_LOADING = cat === 'partnerships' && !DETAIL_READY;
  if (window._SQ_LOADING) {
    window._SQ_LB = []; window._SQ_LB_ALL = [];
    document.getElementById('sq-thead').innerHTML = '<th>Rank</th><th>Pair</th><th>' + measure.label + '</th><th>Stands</th>';
    document.querySelector('#tblStatQuery tbody').innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:24px;">Loading scorecards\u2026</td></tr>';
    if (typeof _loadDetailData === 'function') _loadDetailData();
    return;
  }

  const dataMap = {
    batting: getFiltered(CRICKET_DATA.batting),
    bowling: getFiltered(CRICKET_DATA.bowling),
    fielding: getFiltered(getSqFieldingRows()),
    partnerships: cat === 'partnerships' ? getFiltered(sqPartnershipRows()) : []
  };
  const nameField = {batting:'Batter', bowling:'Bowler', fielding:'Fielder', partnerships:'Pair'}[cat];

  let rows = sqApplyFilters(dataMap[cat], cat);

  const groupKeyFn = groupBy === 'opponent'
    ? (r) => r[nameField] + ' \u2014 vs ' + r.Opponent
    : groupBy === 'season'
    ? (r) => r[nameField] + ' \u2014 ' + r.Date.slice(0, 4)
    : (r) => r[nameField];

  if (measure.realBalls) rows = rows.filter(realBalls);
  const agg = {};
  rows.forEach(r => {
    const key = groupKeyFn(r);
    if (!agg[key]) agg[key] = {value:0, best:null, count:0, runsSum:0, ballsSum:0, outsSum:0, wktsSum:0, ballsBowledSum:0, maxUn:false};
    const a = agg[key];
    a.count++;
    if (measure.agg === 'sum') {
      // "Overs Bowled" needs base-6 ball arithmetic, not a raw decimal sum —
      // see oversToBalls/ballsToOvers for why (4.3 + 3.4 must be 8.1, not 7.7).
      if (measure.field === 'Overs') a.ballsBowledSum += oversToBalls(r.Overs);
      else a.value += (r[measure.field] || 0);
    } else if (measure.agg === 'count') {
      a.value++;
    } else if (measure.agg === 'threshold') {
      if ((r[measure.field]||0) >= measure.min) a.value++;
    } else if (measure.agg === 'duck') {
      if (r.Runs === 0 && !['not out','retired not out'].includes((r.Dismissal||'').toLowerCase())) a.value++;
    } else if (measure.agg === 'goldenduck') {
      if (sqGoldenDuck(r)) a.value++;
    } else if (measure.agg === 'dismissal') {
      if (r.Dismissal === measure.match) a.value++;
    } else if (measure.agg === 'max') {
      if ((r[measure.field]||0) > a.value || (cat === 'partnerships' && (r[measure.field]||0) === a.value && r.Unbroken)) { a.value = r[measure.field]; a.maxUn = !!r.Unbroken; }
    } else if (measure.agg === 'bestbowl') {
      const w = r.Wickets||0, ru = r.Runs||0;
      if (!a.best || w > a.best.w || (w === a.best.w && ru < a.best.r)) {
        a.best = {w, r: ru};
        a.value = w + '/' + ru;
      }
    } else if (measure.agg === 'strikerate') {
      // Only innings with balls recorded — otherwise runs get counted without their balls and SR inflates
      if (realBalls(r)) { a.runsSum += (r.Runs || 0); a.ballsSum += r.Balls; }
    } else if (measure.agg === 'battingavg') {
      a.runsSum += (r.Runs || 0);
      if (!['not out','retired not out'].includes((r.Dismissal||'').toLowerCase())) a.outsSum++;
    } else if (measure.agg === 'economy') {
      a.runsSum += (r.Runs || 0);
      a.ballsBowledSum += oversToBalls(r.Overs);
    } else if (measure.agg === 'bowlingavg') {
      a.runsSum += (r.Runs || 0);
      a.wktsSum += (r.Wickets || 0);
    } else if (measure.agg === 'standavg') {
      // average stand: runs over the stands that ended (an unbroken one adds its runs but isn't a completed stand)
      a.runsSum += (r.Runs || 0);
      if (!r.Unbroken) a.outsSum++;
    }
  });

  // Finalise rate-based and ball-summed measures, applying the minimum floor
  Object.keys(agg).forEach(key => {
    const a = agg[key];
    if (measure.field === 'Overs' && measure.agg === 'sum') { a.value = ballsToOvers(a.ballsBowledSum); return; }
    if (measure.agg === 'max' && a.maxUn) { a.value = a.value + '*'; return; }
    if (!['strikerate','battingavg','economy','bowlingavg','standavg'].includes(measure.agg)) return;
    if (a.count < minInnings) { a.value = null; return; }
    if (measure.agg === 'strikerate') a.value = a.ballsSum > 0 ? parseFloat((a.runsSum / a.ballsSum * 100).toFixed(1)) : null;
    else if (measure.agg === 'battingavg') a.value = a.outsSum > 0 ? parseFloat((a.runsSum / a.outsSum).toFixed(1)) : null;
    else if (measure.agg === 'economy') { const trueOvers = a.ballsBowledSum/6; a.value = trueOvers > 0 ? parseFloat((a.runsSum / trueOvers).toFixed(2)) : null; }
    else if (measure.agg === 'bowlingavg') a.value = a.wktsSum > 0 ? parseFloat((a.runsSum / a.wktsSum).toFixed(1)) : null;
    else if (measure.agg === 'standavg') a.value = a.outsSum > 0 ? parseFloat((a.runsSum / a.outsSum).toFixed(1)) : null;
  });

  // fielding: per game, counting every game played (as the player pages do), not only the games a catch was taken in
  const gamesPlayedMap = cat === 'fielding' ? sqGamesPlayed(groupBy) : null;

  let results = Object.entries(agg)
    .map(([name, a]) => ({
      name,
      value: a.value,
      count: (gamesPlayedMap && gamesPlayedMap[name] !== undefined) ? gamesPlayedMap[name] : a.count
    }))
    .filter(r => r.value !== null && r.value !== undefined)
    // golden ducks: nobody with none (in a season filter most players have none); a chosen player keeps his zero seasons
    .filter(r => measure.agg !== 'goldenduck' || r.value > 0 || !!(document.getElementById('sq-player') || {}).value);

  if (measure.agg === 'bestbowl') {
    results.sort((x,y) => {
      const [xw,xr] = String(x.value).split('/').map(Number);
      const [yw,yr] = String(y.value).split('/').map(Number);
      return yw - xw || xr - yr;
    });
  } else if (measure.agg === 'economy' || measure.agg === 'bowlingavg') {
    results.sort((x,y) => (parseFloat(x.value)||9999) - (parseFloat(y.value)||9999));
  } else {
    results.sort((x,y) => (parseFloat(y.value)||0) - (parseFloat(x.value)||0));
  }
  window._SQ_LB_ALL = results;
  results = results.slice(0, 25);
  window._SQ_LB = results;

  let countLabel;
  if (cat === 'partnerships') countLabel = 'Stands';
  else if (measure.needsMin) countLabel = (cat === 'bowling') ? 'Spells' : 'Innings';
  else if (cat === 'fielding') countLabel = 'Games';
  else if (cat === 'bowling') countLabel = 'Spells';
  else countLabel = 'Innings';
  const who = cat === 'partnerships' ? 'Pair' : 'Player';
  const groupLabel = groupBy === 'opponent' ? who + ' \u2014 Opponent' : groupBy === 'season' ? who + ' \u2014 Season' : who;
  document.getElementById('sq-thead').innerHTML =
    `<th>Rank</th><th>${groupLabel}</th><th>${measure.label}</th><th>${countLabel}</th>`;

  document.querySelector('#tblStatQuery tbody').innerHTML = results.map((r, i) => `
    <tr>
      <td>${i+1}</td>
      <td style="cursor:pointer;color:var(--accent)" onclick="goToPlayer(${_jsArg(r.name.split(' \u2014')[0])})">${r.name}</td>
      <td><strong>${r.value}</strong></td>
      <td>${r.count}</td>
    </tr>
  `).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:24px;">No results for this combination</td></tr>';
}

function runStatQueryList(cat) {
  const measureKey = document.getElementById('sq-measure').value;
  const minVal = parseFloat(document.getElementById('sq-min').value);
  if (!RQ_MEASURES[cat]) return;
  const measure = RQ_MEASURES[cat].find(m => m.key === measureKey) || RQ_MEASURES[cat][0];
  if (!measure) return;

  // WAR has no individual match-level record to list — it's one number per
  // player per season, not an event that happened in a specific innings.
  if (measure.agg === 'war') {
    document.getElementById('sq-list-thead').innerHTML = '<th>WAR is a season total, not a per-match event</th>';
    document.querySelector('#tblStatQueryList tbody').innerHTML =
      '<tr><td style="text-align:center;color:var(--muted);padding:24px;">Switch to Leaderboard view to see WAR \u2014 there\'s no individual match record to list for a season-level stat.</td></tr>';
    return;
  }

  window._SQ_LOADING = cat === 'partnerships' && !DETAIL_READY;
  if (window._SQ_LOADING) { window._SQ_LIST = { cat: cat, rows: [] }; if (typeof _loadDetailData === 'function') _loadDetailData(); return; }
  const dataMap = {
    batting: getFiltered(CRICKET_DATA.batting),
    bowling: getFiltered(CRICKET_DATA.bowling),
    fielding: getFiltered(getSqFieldingRows()),
    partnerships: cat === 'partnerships' ? getFiltered(sqPartnershipRows()) : []
  };
  let rows = sqApplyFilters(dataMap[cat], cat);

  // Apply the measure's own criterion to select which individual rows qualify
  if (measure.realBalls) rows = rows.filter(realBalls);
  if (measure.agg === 'goldenduck') {
    rows = rows.filter(sqGoldenDuck);
  } else if (measure.agg === 'threshold') {
    rows = rows.filter(r => (r[measure.field]||0) >= measure.min);
  } else if (measure.agg === 'duck') {
    rows = rows.filter(r => r.Runs === 0 && !['not out','retired not out'].includes((r.Dismissal||'').toLowerCase()));
  } else if (measure.agg === 'dismissal') {
    rows = rows.filter(r => r.Dismissal === measure.match);
  } else if ((measure.agg === 'sum' || measure.agg === 'max') && !isNaN(minVal) && minVal > 0) {
    rows = rows.filter(r => (r[measure.field]||0) >= minVal);
  }

  // Sort
  if (measure.agg === 'bestbowl') {
    rows = [...rows].sort((a,b) => (b.Wickets||0)-(a.Wickets||0) || (a.Runs||0)-(b.Runs||0));
  } else if (measure.field) {
    rows = [...rows].sort((a,b) => (b[measure.field]||0)-(a[measure.field]||0));
  } else {
    rows = [...rows].sort((a,b) => a.Date < b.Date ? 1 : -1);
  }
  rows = rows.slice(0, 100);
  window._SQ_LIST = { cat: cat, rows: rows };

  var thead, tbody = document.querySelector('#tblStatQueryList tbody');
  if (cat === 'batting') {
    document.getElementById('sq-list-thead').innerHTML =
      '<th>Date</th><th>Team</th><th>Player</th><th>Opponent</th><th>Pos</th><th>Runs</th><th>Balls</th><th>SR</th><th>Dismissal</th><th>Result</th>';
    tbody.innerHTML = rows.map(r => `<tr>
      <td>${r.Date}</td><td><span class="badge badge-${xiClass(r.Team)}">${r.Team}</span></td>
      <td style="cursor:pointer;color:var(--accent)" onclick="goToPlayer(${_jsArg(r.Batter)})">${r.Batter}</td>
      <td>${r.Opponent}</td><td>${r.Pos||'-'}</td>
      <td class="highlight">${r.Runs}${r.Dismissal==='Not Out'?'*':''}</td>
      <td>${r.Balls||'-'}</td><td>${typeof r.SR==='number'?r.SR.toFixed(1):'-'}</td>
      <td>${r.Dismissal}</td><td><span class="badge badge-${r['W/L']==='W'?'w':'l'}">${r['W/L']}</span></td>
    </tr>`).join('') || '<tr><td colspan="10" style="text-align:center;color:var(--muted);padding:24px;">No results for this combination</td></tr>';
  } else if (cat === 'bowling') {
    document.getElementById('sq-list-thead').innerHTML =
      '<th>Date</th><th>Team</th><th>Player</th><th>Opponent</th><th>Overs</th><th>Runs</th><th>Wickets</th><th>Econ</th><th>Result</th>';
    tbody.innerHTML = rows.map(r => `<tr>
      <td>${r.Date}</td><td><span class="badge badge-${xiClass(r.Team)}">${r.Team}</span></td>
      <td style="cursor:pointer;color:var(--accent)" onclick="goToPlayer(${_jsArg(r.Bowler)})">${r.Bowler}</td>
      <td>${r.Opponent}</td><td>${r.Overs}</td><td>${r.Runs||0}</td>
      <td class="highlight">${r.Wickets||0}</td><td>${typeof r.Economy==='number'?r.Economy.toFixed(2):'-'}</td>
      <td><span class="badge badge-${r['W/L']==='W'?'w':'l'}">${r['W/L']}</span></td>
    </tr>`).join('') || '<tr><td colspan="9" style="text-align:center;color:var(--muted);padding:24px;">No results for this combination</td></tr>';
  } else {
    document.getElementById('sq-list-thead').innerHTML =
      '<th>Date</th><th>Team</th><th>Player</th><th>Opponent</th><th>Dismissal</th><th>Bowler</th><th>Result</th>';
    tbody.innerHTML = rows.map(r => {
      const m = CRICKET_DATA.matches.find(mm => mm.Date === r.Date && mm.Team === r.Team && mm.Opponent === r.Opponent);
      const res = m ? m.Result : null;
      const resBadge = res ? '<span class="badge badge-' + (res==='W'?'w':'l') + '">' + res + '</span>' : '-';
      return '<tr>' +
        '<td>' + r.Date + '</td><td><span class="badge badge-' + xiClass(r.Team) + '">' + r.Team + '</span></td>' +
        '<td style="cursor:pointer;color:var(--accent)" onclick="goToPlayer(' + _jsArg(r.Fielder) + ')">' + _esc(r.Fielder) + '</td>' +
        '<td>' + r.Opponent + '</td><td>' + r.Dismissal + '</td><td>' + (r.Bowler||'-') + '</td>' +
        '<td>' + resBadge + '</td>' +
      '</tr>';
    }).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:24px;">No results for this combination</td></tr>';
  }
}





