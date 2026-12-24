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
  [/\bno[- ]?balls?\b/, 'bowling', 'noballs'],
  [/\bwides?\b/, 'bowling', 'wides'],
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
  'please or so far yet one it its this that these those take takes play played plays hold holds held make makes he she they them been ' +
  'currently now ever against happened wicketkeeper wicketkeepers wicketkeeping gloves').split(' '));
// Things people ask that the scorecards can't answer, or that aren't a count: said plainly, never answered with something close
var ASK_CANT = [
  [/\b(?:expensive|costly|costliest|best|worst|biggest|longest|economical|cheapest) over\b|\b(?:in|off|from) (?:an?|one|a single) over\b/, 'I can’t tell: the scorecards don’t say what happened in each over.'],
  [/\bhat[- ]?tricks?\b/, 'I can’t tell: the scorecards don’t say which balls the wickets came off, so hat-tricks aren’t recorded.'],
  [/\bdropped (?:catch|catches)\b|\bcatches dropped\b|\bmost drops\b/, 'I can’t tell: dropped catches aren’t on the scorecards.'],
  [/\bfastest (?:ball|bowlers?|delivery)\b/, 'I can’t tell: bowling speeds aren’t recorded.']
];
// "what is WAR?"
var ASK_MEANS = {
  'war': 'WAR (wins above replacement) is how many extra wins a player is worth compared with a typical fill-in. It adds up batting, bowling and fielding, season by season. Where balls faced weren’t recorded, batting is judged on runs and how often a player was out.',
  'wincast': 'WinCast is each side’s chance of winning during a live game. It’s worked out from how past games in the same division went from that position.',
  'rating': 'Every player gets a rating out of 10 for each game, from their runs, wickets, economy and catches. The highest rated is Man of the Match.',
  'economy': 'Economy is the runs a bowler gives away per over. Lower is better.',
  'strike rate': 'Strike rate is runs per 100 balls for a batter. It only counts innings where the scorer recorded the balls.',
  'average': 'A batting average is runs divided by times out. A bowling average is runs given away divided by wickets, so lower is better.',
  'net run rate': 'Net run rate is the runs we score an over minus the runs we give away an over.',
  'maiden': 'A maiden is an over with no runs off the bowler.',
  'five-for': 'A five-for is five or more wickets for one bowler in an innings.',
  'golden duck': 'A golden duck is being out first ball without scoring.',
  'duck': 'A duck is being out without scoring.'
};
function askMeaning(text) {
  var m = askNorm(text).trim().match(/^(?:what(?: is| are| does| do)?|whats|explain|define|meaning of) (?:an? |the |your )?(.+?)(?: means?| stand for)?$/); if (!m) return '';
  var k = m[1].replace(/\bwins above replacement\b/, 'war').replace(/^(?:match |player )?ratings?$/, 'rating').replace(/^(?:batting |bowling )?averages?$/, 'average').replace(/^economy rate$/, 'economy').replace(/^nrr$/, 'net run rate')
    .replace(/^(?:five|5)[- ]?(?:wicket )?(?:for|fer|haul)s?$/, 'five-for').replace(/^(maiden|duck|golden duck)s$/, '$1').replace(/^maiden over$/, 'maiden');
  return ASK_MEANS[k] || '';
}
// About the team, not a player: "average score batting first", "lowest total defended". Home answers these.
function askTeamQ(t) {
  return /\baverage (?:team |first innings )?(?:score|total)s?\b/.test(t) ? 'avg'
    : /\b(?:lowest|smallest)\b.*\bdefended\b|\bdefended\b.*\b(?:lowest|smallest)\b/.test(t) ? 'def'
    : /\b(?:highest|biggest|best|record)\b.*\b(?:chased?|run chase)\b/.test(t) && !/\b(?:runs|score|scores|average|batter|batters) (?:when |while )?chasing\b/.test(t) ? 'chase' : '';
}
// A slip in a word it knows ("avrage", "wikets"): read as that word, unless it's somebody's name or a club's
var ASK_SPELL = ['average', 'wickets', 'economy', 'catches', 'hundreds', 'fifties', 'highest', 'lowest', 'partnership', 'partnerships', 'maidens', 'innings', 'stumpings', 'dismissals', 'season', 'strike', 'sixes', 'bowling', 'batting', 'against', 'chasing'];
function askSpell(t, names) {
  return t.split(' ').map(function(w) {
    if (w.length < 5 || ASK_STOP.has(w) || names.has(w) || ASK_SPELL.indexOf(w) >= 0) return w;
    return ASK_SPELL.filter(function(k) { return k[0] === w[0] && askLev(w, k) <= (k.length >= 7 ? 2 : 1) && Math.abs(k.length - w.length) <= 1 && !ASK_MEASURES.some(function(m) { return m[0].test(' ' + w + ' '); }); })[0] || w;
  }).join(' ');
}
var ASK_EXAMPLES = ['most runs for the 1st XI in 2025', 'best batting average since 2020 min 20 innings', 'Jordan Callis average chasing',
  'most wickets v Cottingham', 'best economy at home', 'most sixes in a season', 'every hundred in 2026', 'openers strike rate for the 2nd XI',
  'five-wicket hauls by season', 'most catches in wins', 'highest score batting at number 3', 'WAR last 3 seasons', 'every score of 80+ in 2025'];
var ASK_VOCAB = [
  ['What to count', 'runs, average, strike rate, fifties, hundreds, ducks, golden ducks, balls faced, fours, sixes, highest score, not outs, innings, matches played (or appearances), times bowled / caught / lbw / run out / stumped · wickets, bowling average, economy, maidens, wides, no balls, overs, runs conceded, five-fors, best figures · catches, run outs, stumpings, dismissals · WAR (or batting / bowling / fielding WAR)'],
  ['Who', 'a player’s name or surname (Callis, J Callis), “openers”, “at number 3”'],
  ['Which team', '1st XI, 2nd XI, 3rd XI (or 1sts, 2nds, 3rds)'],
  ['When', 'in 2025 · 2019 to 2022 · since 2020 · before 2018 · last season · last 3 seasons'],
  ['Where / against', 'at home, away, v Cottingham, against Welton'],
  ['Situation', 'chasing, batting first, defending, in wins, in defeats'],
  ['How to show it', 'in a season (best single seasons) · by opponent · every / list (individual innings or spells) · 80+ (scores of at least 80) · min 20 innings (or 100 overs, 50 wickets, 500 runs)']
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
  q.means = askMeaning(text); q.teamq = askTeamQ(t);
  var names = new Set(sqAllPlayers().join(' ').toLowerCase().split(/[^a-z]+/).concat(CRICKET_DATA.matches.map(function(m) { return m.Opponent; }).join(' ').toLowerCase().split(/[^a-z]+/)));
  t = askSpell(t, names);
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
  if (!q.player) {   // a whole name with a slip or two in it ("jorden calis"), when only one player is that close
    var tk2 = t.trim().split(' '), near = function(a, b) { return a === b || (a.length > 2 && askLev(a, b) <= (b.length > 6 ? 2 : 1)); };
    for (var h = 0; h < tk2.length - 1 && !q.player; h++) {
      if (ASK_STOP.has(tk2[h]) || ASK_STOP.has(tk2[h + 1]) || tk2[h + 1].length < 4) continue;
      var alike = players.filter(function(p) { var w = p.toLowerCase().split(' '); return w.length === 2 && near(tk2[h], w[0]) && near(tk2[h + 1], w[1]); });
      if (alike.length === 1) { q.player = alike[0]; t = t.replace(tk2[h] + ' ' + tk2[h + 1], ' '); q.notes.push('I read that as ' + _esc(q.player) + '.'); }
    }
  }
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
  if ((m = take(/\b(?:min(?:imum)?\.?|at least)\s*(\d+)\s*(?:innings|inns|wickets|wkts|spells|stands|games|matches|overs|runs)?\b/))) { q.min = +m[1]; q.minunit = (/(overs|wickets|wkts|runs)\s*$/.exec(m[0]) || [])[1] || ''; if (q.minunit === 'wkts') q.minunit = 'wickets'; }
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
  if (q.category === '?') q.category = hint === 'bowling' || q.minunit === 'overs' || q.minunit === 'wickets' ? 'bowling' : 'batting';
  if (!q.measure && hint) { q.category = hint; q.measure = { batting: 'runs', bowling: 'wickets', fielding: 'catches' }[hint]; q.notes.push('I counted ' + { batting: 'runs', bowling: 'wickets', fielding: 'catches' }[hint] + ', since you didn’t say what to count.'); }
  // "by a keeper": what they did with the gloves on, not everything a keeper has ever caught
  if (q.category === 'fielding' && /\b(?:keepers?|keeping|wicket ?keep(?:ers?|ing))\b/.test(askNorm(text))) {
    if (q.measure === 'catches' && /\bcatch|\bcaught\b/.test(askNorm(text))) q.measure = 'kpct'; else if (q.measure !== 'stumpings' && q.measure !== 'runouts') q.measure = 'kpdis';
    q.notes = q.notes.filter(function(n) { return n.indexOf('I counted catches') !== 0; }); }
  if (q.minunit && (q.minunit === 'runs' ? q.category !== 'batting' : q.category !== 'bowling')) { q.notes.push('I can’t use a minimum of ' + q.min + ' ' + q.minunit + ' for that.'); q.blocked = true; }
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
  ASK_CANT.forEach(function(c) { if (c[0].test(askNorm(text))) { q.notes.push(c[1]); q.blocked = true; q.cant = c[1]; } });
  if (q.means) { q.notes.push(q.means); q.blocked = true; }
  if (q.teamq) { q.notes.push('That’s about the team, not a player, so I can’t answer it here. Ask it in the search on Home.'); q.blocked = true; }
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
  if (q.min) add('Minimum', q.min + (q.minunit ? ' ' + q.minunit : q.category === 'bowling' ? ' spells' : q.category === 'partnerships' ? ' stands' : ' innings'));
  return c.join('');
}
function askHelpHtml(q) {
  var h = '';
  if (q.unknown.length) h += '<p class="ask-unknown">Didn’t understand: ' + q.unknown.map(function(w) { return '<span>' + _esc(w) + '</span>'; }).join(' ') + ' <span class="ask-dim">(left out)</span></p>';
  q.suggest.forEach(function(sg, i) { h += '<p class="ask-suggest">' + _esc(sg.label) + ' ' + sg.options.map(function(o) { return '<button type="button" class="ask-pill" onclick="askPick(' + _esc(JSON.stringify(sg.replace)) + ',' + _esc(JSON.stringify(o)) + ')">' + _esc(o) + '</button>'; }).join(' ') + '</p>'; });
  q.notes.forEach(function(n) { h += '<p class="ask-note">' + n + '</p>'; });
  if (!q.meas && !q.blocked) h += '<p class="ask-note">Add what you’d like to count, for example ' + ['runs', 'wickets', 'average', 'catches', 'sixes', 'economy'].map(function(w) { return '<button type="button" class="ask-pill" onclick="askAdd(\'' + w + '\')">' + w + '</button>'; }).join(' ') + '</p>';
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
  var mn = document.getElementById('sq-min'); if (mn) mn.dataset.unit = q.minunit && q.view !== 'list' ? q.minunit + ' ' + q.min : '';
  set('sq-min', q.view === 'list' ? (q.threshold || '') : (q.min || (q.player ? 1 : 10)));
}
function askRun() {
  var box = document.getElementById('askBox'), v = box.value.trim(), und = document.getElementById('askUnderstood'), ans = document.getElementById('askAnswer');
  clearTimeout(_askTimer); ans.innerHTML = '';
  if (!v) { und.innerHTML = ''; document.getElementById('askHelp').open = true; return; }
  var q = askParse(v);
  // Stat Query's boxes can't hold every question: when they can't, answer it as Home does
  var full = qxReply(v), asked = full.q; if (full.wait || (full.ok && (!asked || (qxFull(asked), !asked.sq)))) {
    und.innerHTML = ''; ans.innerHTML = full.html; qxWire(ans, box, askRun); document.getElementById('askHelp').open = false; try { updateURL({ q: v }); } catch (e) {}
    if (full.wait) { var more = function() { if (box.value.trim() === v) askRun(); }; full.wait().then(more, more); } return; }
  var held = q.suggest.length || q.blocked;
  und.innerHTML = (q.meas ? '<div class="ask-chips"><span class="ask-lead">' + (held ? 'I\u2019ll search for' : 'Searched for') + '</span>' + askChips(q) + '</div>' : '') + askHelpHtml(q);
  try { updateURL({ q: v }); } catch (e) {}
  if (!q.meas) { document.getElementById('askHelp').open = !q.blocked; return; }
  if (q.suggest.length || q.blocked) {   // don't answer a different question from the one meant
    ans.innerHTML = '<p class="ask-note">' + (q.cant || q.means || q.teamq ? '' : q.blocked ? 'Change that part of the question, then search again.' : 'Pick one of the options above to see the answer.') + '</p>'; return;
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
