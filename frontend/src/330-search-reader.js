// ════ Search, part 2 of 3: reading the question ════
// Works along the words, taking out each part it understands (who, when, where, against whom, what to count, how to show it).
// Whatever is left over is something it didn't understand, and then there's no answer: search never quietly drops half a question.
var QX_NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, sixty: 60, seventy: 70, eighty: 80 };
var QX_ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, '1st': 1, '2nd': 2, '3rd': 3, '4th': 4, '5th': 5, '6th': 6, '7th': 7, '8th': 8, '9th': 9, '10th': 10 };
// words that carry no meaning of their own here
var QX_FILL = new Set(('a an the of for in on at to by from with and or is are was were be been being am do does did done has have had having will would can could should may might ' +
  'who whos whom whose what whats which when whens where wheres how hows why me my i im ive we weve our ours us you your tell show give find get got gets getting see look up list display please thanks thank hi hello hey ok okay ' +
  'player players person people anyone anybody someone somebody everyone everybody man men lad lads boy boys guy guys bloke blokes member members ' +
  'hessle club cricket cc team teams side sides it its this that these those there their theirs them they he hes his him she her hers ' +
  'ever all time history record records stat stats statistic statistics number numbers figure total totals overall career careers currently current now so far yet still just only really actually exactly also any some every each per ' +
  'score scores scored scoring make makes made making take takes taken took taking hit hits hitting play plays played playing hold holds held holding claim claimed bag bagged pick picked ' +
  'game games match matches season seasons year years innings inning spell spells ground weekend cricketer cricketers name named called about like as if then good great highest leader leaders ' +
  'bat bats batted batting batter batters batsman batsmen bowl bowls bowled bowling bowler bowlers field fielder fielders fielding keeper keepers wicketkeeper wicketkeepers go goes went gone come came been one ones ' +
  'time times amount count many much long often big large during within single individual whole entire complete full official usually normally typically generally regularly regular maybe perhaps please doing done fare fared perform performed performing performance performances alongside ball different').split(' '));
// not on any scorecard
var QX_CANT = [
  [/\b(expensive|costly|costliest|best|worst|biggest|longest|economical|cheapest) over\b|\b(in|off|from) (an?|one|a single) over\b|\bin 1 over\b|\bdot balls?\b|\bdots\b/, 'I can’t tell: the scorecards don’t say what happened in each over.'],
  [/\bhat ?tricks?\b/, 'I can’t tell: the scorecards don’t say which balls the wickets came off, so hat-tricks aren’t recorded.'],
  [/\bdropped (catch|catches)\b|\bcatches dropped\b|\bmost drops\b|\bdrops? (the )?most\b|\bmisfields?\b/, 'I can’t tell: dropped catches aren’t on the scorecards.'],
  [/\bfastest (ball|bowlers?|bowling|delivery)\b|\bmph\b|\bbowling speed\b/, 'I can’t tell: bowling speeds aren’t recorded.'],
  [/\b(youngest|oldest|how old|birthday|date of birth|age of|teenagers?|born)\b/, 'I can’t tell: the scorecards don’t give anyone’s age.'],
  [/\b(left|right) ?(hand|arm)(ed|ers?)?\b|\blefties\b|\b(spin|spinners?|seam|seamers?|pace|leg ?spin|off ?spin|swing|yorkers?|bouncers?|googl(y|ies))\b/, 'I can’t tell: the scorecards don’t say how anyone bats or bowls.'],
  [/\b(?:open(?:s|ed|ing)?|take|takes|took|given|gets?|share[sd]?) the (?:bowling|new ball)\b|\bopening bowlers?\b|\bbowl(?:s|ed)? (?:the )?(?:first|last|1st|final) over\b|\bbowling partnerships?\b|\bbowl(?:s|ed|ing)? (?:together|in tandem)\b/, 'I can’t tell: the scorecards don’t say who bowled when, or who bowled with whom.'],
  [/\bwinning runs?\b|\blast (?:ball|over) (?:finish|win|victory|thriller)(?:e?s)?\b/, 'I can’t tell: the scorecards don’t say how the last over went.'],
  [/\bconceded (?:games?|match(?:es)?)\b|\b(?:games?|match(?:es)?) (?:\w+ ){0,3}(?:been )?conceded\b|\b(?:conceded|forfeited) (?:a|the|any) (?:games?|match(?:es)?)\b|\bforfeit(?:s|ed)?\b/, 'I can’t tell: games a side conceded before play aren’t in these records.'],
  [/\b(?:who|whos) (?:is |are |will be )?(?:playing|in the (?:team|side|squad)|picked|selected) (?:on |this |for )*(?:saturday|sunday|weekend|next|tomorrow|today)\b|\bteam ?sheets?\b/, 'I can’t tell: teams aren’t on this site before a game. They’re on the scorecard afterwards.'],
  [/\bwhat time (?:do|does|is|are|will)\b|\b(?:start|starting) times?\b/, 'I can’t tell you here. The Fixtures page has the games, with start times when the league gives them.'],
  [/\bwhere (?:do|does) (?:we|hessle|the club|you) play\b/, 'That isn’t on this site. Hessle CC’s own pages have where the ground is and who to contact.'],
  [/\b(captain|captains|captained|captaincy|skipper|skippers|vice captain)\b/, 'I can’t tell: the site doesn’t have a record of who was captain.'],
  [/\b(umpires?|crowd|attendance|teas?|beers?|pub|nationality|height|weight|wife|girlfriend|job|phone|address|salary|married)\b/, 'That isn’t on the scorecards, so I can’t tell you.'],
  [/\b(training|nets night|how (do|can) i join|join the club|membership|subs cost|sign up to play|trial)\b/, 'That isn’t something the scorecards cover. The best people to ask are the club, through Hessle CC’s own pages.'],
  [/\b(?:where (?:is|are) (?:the|your|our) (?:ground|club|pitch)|postcode|directions|parking|how do i get (?:to|there))\b/, 'That isn’t on this site. Hessle CC’s own pages have where the ground is and who to contact.'],
  [/\b(cover drives?|pull shots?|reverse sweeps?|ramp|wagon wheel|where .* hit(s)? his|leg side|off side|dls|duckworth)\b/, 'I can’t tell: the scorecards don’t say where or how the runs were scored.']
];
function qxNorm(s) {
  return ' ' + String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[‘’`]/g, "'").replace(/[–—]/g, '-').replace(/(\d),(\d{3})\b/g, '$1$2').replace(/\b(\d+)k\b/g, '$1000')
    .replace(/'s\b/g, '').replace(/s'(?=\s|$)/g, 's').replace(/'/g, '').replace(/(\d)\s*-\s*(\d)/g, '$1~$2').replace(/\b(\d)-(?=[a-z])/g, '$1 ').replace(/-/g, ' ').replace(/~/g, '-')
    .replace(/[^a-z0-9+/&\- ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
}
// the way people type it, put the way the rest of search expects. Before anything else is read
var QX_SAID = [
  [/\b(\d{2,3}) (?:partnerships|stands)\b(?! (?:between|of))/g, 'partnerships over $1'], [/\bclose to (?=\d)/g, 'closest to '], [/\bhow many players (?:(?:have|had|did|were|has|do) )?(?:we |hessle )?(?:have )?used?\b(?: by us)?/g, 'how many different players'],
  [/\blowest (?:ever )?(?:all out (?:total|score)|(?:total|score) (?:when )?(?:we were |were )?all out)\b/g, 'lowest total'],
  [/^ (how many )?(games |matches |innings |spells )?since (?:our|his|the|my) last /, function(m, a, b) { return ' how many ' + (b || 'games ') + 'since '; }],
  [/\byrs?\b/g, function(m) { return m === 'yr' ? 'year' : 'years'; }], [/\bhigh scores?\b/g, 'highest score'], [/\b(fastest|quickest) (?:(50|fifty|half century)|(?:100|hundred|ton|century))s?\b/g, function(m, a, b) { return 'fastest ' + (b ? 'fifties' : 'hundreds'); }],
  [/\b(a|an|his|our|my|last) (?:50|fifty)\b(?! (?:games?|innings|matches|runs|spells|appearances|wickets|catches|partnership|stand|plus|or))/g, '$1 fifties'], [/\b(a|an|his|our|my|last) (?:100|hundred|ton)\b(?! (?:games?|innings|matches|runs|spells|appearances|wickets|catches|partnership|stand|plus|or))/g, '$1 hundreds'],
  [/ (last fifties|last hundreds) $/, ' when did he $1 '],
  [/\b(?:what|which) position (?:are|is|were|was|did|do|will) (the (?:1|2|3)(?:st|nd|rd)?s?|the (?:first|second|third)s|we|hessle)(?: (?:in|finish|finished|come|came))?\b/g, 'where are $1 in the league table'],
  [/\b(?:team|club|side|opponent)s? (?:that )?(?:we|weve|we have|hessle) (?:have )?(beat|beaten|lost to) (?:the )?most(?: often)?\b/g, function(m, a) { return 'which opponent have we ' + (a === 'beat' ? 'beaten' : a) + ' most'; }],
  [/\bscored (?:the )?most (?=for |in |against |v |at |on |this |last |when |$)/g, 'scored most runs '], [/\b(?:gets?|got|getting|is|been) out (lbw|bowled|caught|stumped) (?:the )?most\b/g, 'been out $1 most'],
  [/^ how often (?:is|does|has|did|was) (.+?) (?:get |got |been |gets )?(?:out )?(bowled|caught|lbw|stumped) $/, ' how many times has $1 been $2 '],
  // "top scorer for Cottingham": their players, which is what they've done in games against us
  [/\b((?:top|best|leading|highest|most) (?:run )?(?:scorers?|wicket ?takers?|batters?|batsm[ae]n|bowlers?|runs|wickets))( (?:for|at|from|in) (?!the |our |us |we |hessle|1st|2nd|3rd|all|any|a |each|every|this|last|20|january|april|may|june|july|august|september|home|away|wins?|defeats?|losses)[a-z ]+?)(?= (?:in |since |this |last )*(?:20\d\d|season|year)| $)/, function(m, a, b) { return qxIsClub(b) ? a + ' against us' + b.replace(/ (?:for|at|from|in) /, ' for ') : m; }],
  [/^ ([a-z ]+?) ((?:top|best|leading|highest|most) (?:run )?(?:scorers?|wicket ?takers?|batters?|batsm[ae]n|bowlers?|runs|wickets))(?= )/, function(m, a, b) { return qxIsClub(a) ? ' ' + b + ' against us for ' + a : m; }],
  [/^ who (?:plays|played|has played) for ([a-z ]+?) $/, function(m, a) { return qxIsClub(a) ? ' most runs against us for ' + a + ' ' : m; }]
];
function qxIsClub(t) { var w = ' ' + qxNorm(t).trim() + ' '; return qxNames().clubs.some(function(c) { return c.k && w === ' ' + c.k + ' ' || w === ' ' + c.f + ' ' || w === ' ' + c.k + ' town ' || w.replace(/ (?:for|at|from|in) /, ' ') === ' ' + c.k + ' ' || w.replace(/ (?:for|at|from|in) /, ' ') === ' ' + c.f + ' ' || w.replace(/ (?:for|at|from|in) /, ' ') === ' ' + c.k + ' town '; }); }
function qxSaid(v) { var s = qxNorm(v); QX_SAID.forEach(function(r) { s = s.replace(r[0], r[1]); }); return s.replace(/\s+/g, ' '); }
// different ways of saying one thing, brought to one spelling first
var QX_SAME = [
  [/\bnewland cc yorks\b/, 'newland'], [/\b(?:average )?runs per wicket\b/g, 'bowling average'], [/\b(?:scores?|scored|scoring) (?:runs )?(?:the )?(?:quickest|fastest)\b|\b(?:fastest|quickest) (?:run )?(?:scorers?|batters?|batsm[ae]n)\b/g, 'best strike rate'], [/\bslowest (?:run )?(?:scorers?|batters?|batsm[ae]n)\b|\bscores? (?:the )?slowest\b/g, 'worst strike rate'], [/\b(?:takes?|taken|gets?) wickets (?:the )?(?:quickest|fastest)\b/g, 'best bowling strike rate'],
  [/\b(?:gives?|gave|given|giving) (?:away|up)\b|\bconced(?:es?|ing)\b|\bleaks?\b/g, 'conceded'], [/\bmost expensive (?:spells?|figures)\b/g, 'most runs conceded by a bowler inagame'], [/\b(?:most expensive|priciest)\b/g, 'worst economy'], [/\b(?:cheapest|tightest|meanest|most economical)\b/g, 'best economy'],
  [/\b(?:keeps?|kept|keeping) (?:wickets?|wkt)\b/g, 'keeper'], [/\b(win|wins|won|victory|victories|triumphs?) over (?=[a-z])/g, '$1 v '], [/\b(?:apart|aside) from\b|\bother than\b|\bexcept(?: for)?\b|\bexcluding\b|\bnot (?:including|counting)\b|\bignoring\b|\bleaving out\b/g, 'excluding'], [/\bnumber (?:1|one) (?=(?:run|wicket|bowler|batter|batsman|player|all|scorer))/g, 'top '],
  [/\brecent (?=results|games|matches)/g, 'last 5 '], [/\bbest (?:ever )?(?:individual |single )?(batting|bowling|fielding) seasons?\b/g, 'most $1 inaseason'],
  [/\b(best|highest|top|biggest|lowest|worst|most) ever\b(?! $)/g, '$1'], [/\b(?:(?:gets?|got|getting|been|be|was) )?out for a (golden )?duck\b/g, '$1duck'], [/\b(?:didnt|did not|failed to|hasnt) (?:score|get|make)(?: an?y?)?(?: single)?(?: runs?)?\b(?! (?:hundred|fift|cent|ton|\d))/g, 'got a duck'], [/\b(?:hardest|toughest) to (?:get out|dismiss|bowl)\b/g, 'best batting average'], [/\b(?:(?:gets?|got|been) )?out first ball\b/g, 'goldenduck'],
  [/\bhow many (?:runs )?do (?:we|hessle) (?:normally |usually |typically )?(score|concede|conceded)(?: on average| normally| usually| per game| a game)?\b/g, function(m, v) { return v === 'score' ? 'our average score' : 'average score conceded'; }], [/\bwhat (?:score|total) do we need(?: to win)?\b|\bwhats? (?:is )?a good (?:score|total)\b/g, 'what total is safe'],
  [/\b(score|total)s? to (win|lose)(?: a (?:game|match))?(?: with)?\b/g, function(m, a, b) { return a + (b === 'win' ? ' in wins' : ' in defeats'); }], [/\b(?:both (?:teams|sides)|(?:match )?aggregate(?: (?:score|total))?s?|two teams)\b/g, 'aggregate'], [/\bonly (?:ever )?played (?:one|1|once)\b(?: (?:game|match))?/g, 'with exactly 1 games'],
  [/\bhow many (?:seasons|years)\b/g, 'how many seasonsplayed'], [/\b(?:in the )?most (?:seasons|years)\b|\blongest serving\b/g, 'most seasonsplayed'], [/\bbest (?:ever )?(?:individual |all ?round |single )*performances?\b/g, 'highest match rating inagame'], [/\b(?:ever ?present|played (?:in )?(?:every|all the|all) (?:games?|match(?:es)?))\b/g, 'everpresent'],
  [/\bfirst ball\b/g, 'firstball'], [/\b(?:came|finished|was) (second|third|2nd|3rd) (?:in|for) (?:the )?(?:most )?(?=runs|wickets|catches|sixes|fours)/g, '$1 most '], [/\bbowled (?:us|hessle) out\b/g, 'we all out'], [/\bcatch(?:es)? rate\b/g, 'catches per game'], [/\bsingle figures?(?: scores?)?\b/g, 'scores under 10'], [/\b(?:turns?|turned|converts?|converted|converting) (?:\w+ )?(?:50s|fifties) (?:in)?to (?:100s|hundreds|tons|centuries)\b|\bconversion(?: rate)?(?: (?:of |from |for )?(?:50s|fifties) (?:in)?to (?:100s|hundreds|tons|centuries))?\b/g, 'conversion'],
  [/\bin a losing (cause|effort|side)\b/g, 'in defeats'], [/\bin a winning (cause|effort|side)\b/g, 'in wins'], [/\b(?:beat|beats|beaten|beating|hammered|thrashed|won v|won against|wins? against|wins? v|defeated) (?:us|hessle)\b(?! by)/g, 'we lost'], [/\b(?:lost|lose|loses) to (?:us|hessle)\b/g, 'we won'], [/\bdouble (hundreds?|tons?|centur(y|ies))\b/g, 'score of 200 or more'], [/\b(most common|commonest|main) (dismissals?|way (of getting |to get |we get )?out|modes? of dismissal)\b/g, 'how getsout'], [/\bbest (xi|11|eleven|team|side)( of| in| for)?(?= (the |20|last|this|season|$))/g, 'team of the season'], [/\bworst (bowling )?(figures|spells?|bowling)\b/g, 'most runs conceded by a bowler inagame'], [/\bplayer of the match\b|\bman of match\b|\bmotms?\b|\bmoms?\b/g, 'man of the match'], [/\b(5|five) ?(fers?|fors?|wicket hauls?|wkt hauls?|wicket fors?)\b(?! (?:\d|the|hessle|us|our|xi\d|[1-3](?:st|nd|rd)))|\bfifers?\b|\bfive for\b|\bmichelles?\b/g, 'fivefor'],
  [/\b(?:best|top) fivefor\b/g, 'best figures'], [/\b(4|four) ?(fers?|fors?|wicket hauls?)\b(?! (?:\d|the|hessle|us|our|xi\d|[1-3](?:st|nd|rd)))/g, 'fourfor'], [/\b(3|three) ?(fers?|fors?|wicket hauls?)\b(?! (?:\d|the|hessle|us|our|xi\d|[1-3](?:st|nd|rd)))/g, 'threefor'], [/\b(wkts?|wicks|scalps|poles)\b/g, 'wickets'],
  [/\b(avg|avge|ave|avgs|averages|averaged|averaging)\b/g, 'average'], [/\b(sr|s\/r|strikerate|scoring rate|run rate of)\b/g, 'strike rate'], [/\becon(omy)?( rates?)?\b|\beconomical\b|\brpo\b|\bruns per over\b|\bruns an over\b/g, 'economy'],
  [/\binns\b|\bknocks?\b|\bdigs?\b/g, 'innings'], [/\b(tons?|centur(y|ies)|centurions?|100s|three figures)\b/g, 'hundreds'], [/\bhalf (centur(y|ies)|hundreds?|tons?)\b|\bhalf hundreds\b|\b50s\b|\bfift(y|ies)\b/g, 'fifties'],
  [/\b(maximums?|6s|6ers|6 hits)\b/g, 'sixes'], [/\b4s\b/g, 'fours'], [/\bwicket keepers?\b|\bwk\b|\bkeepers\b|\bwicketkeepers?\b|\bwicket keeping\b|\bwicketkeeping\b|\bbehind the stumps\b|\bwith the gloves\b|\bglovem[ae]n\b/g, 'keeper'],
  [/\bopposition\b|\boppo\b|\bopponents\b|\bother (teams?|sides?|clubs?)\b/g, 'opponent'], [/\b(1st|first) (xi|11|team|eleven|string)\b|\b(1sts|firsts|1s|ones)\b/g, 'xi1'], [/\b(2nd|second) (xi|11|team|eleven|string)\b|\b(2nds|seconds|2s|twos)\b/g, 'xi2'],
  [/\b(3rd|third) (xi|11|team|eleven|string)\b|\b(3rds|thirds|3s|threes)\b/g, 'xi3'], [/\b(4th|fourth) (xi|11|team|eleven|string)\b|\b4ths\b/g, 'xi4'], [/\b(all three|all 3|every|all) (xis|teams|elevens)\b|\beach (xi|team)\b/g, ' allxi '],
  [/\b(vs|versus|against|facing|v)\b/g, 'v'], [/\bchas(e|es|ed)\b(?! (down )?(over|under|more|less|\d))/g, 'chasing'], [/\bbat(ting|ted)? (second|2nd|last)\b(?! (?:weekends?|weeks?|seasons?|years?|months?|summer|saturday|sunday|time|games?|match|innings|\d))/g, 'chasing'], [/\b(second|2nd) innings\b/g, 'chasing'], [/\b(bat|batted) (first|1st)\b|\bset(ting)? (a |the )?(target|total)s?\b/g, 'batting first'],
  [/\b(first|1st) innings\b/g, 'batting first'], [/\bbowl(ed|ing)? (second|2nd|last)\b(?! (?:weekends?|weeks?|seasons?|years?|months?|summer|saturday|sunday|time|games?|match|\d))|\bfield(ed|ing)? (second|2nd)\b|\bdefend(ing)? (a |the )?(target|total|score)s?\b/g, 'defending'], [/\b(bowl|bowled|fielding|field|fielded) (first|1st)\b(?! ball)/g, 'bowling first'],
  [/\bconsecutively\b|\bback to back\b|\b(on|in) the (trot|bounce|spin)\b|\bin succession\b|\bsuccessive\b|\bstraight (games|wins|matches|innings|defeats|losses|ducks|fifties)\b/g, function(m) { return /^straight/.test(m) ? m.replace('straight', 'consecutive') : 'consecutive'; }], [/\bin a row\b|\brunning\b/g, 'consecutive'],
  [/\bin the (same|one) (game|match|innings)\b|\bin one (game|match)\b|\bin an? (single |individual )?(game|match)\b|\bin a single match\b|\bsame (game|match)\b/g, 'inagame'], [/\bin (an?|one|the same|any|a single|an individual|a single|1) (innings|spell)\b/g, 'inagame'],
  [/\b(in|during) (a|one|any|any one|a single|the same|1|one single) (seasons?|years?|summers?|campaigns?)\b|\bbest (individual )?seasons?\b|\bsingle seasons?\b|\bseasons? ever\b/g, 'inaseason'], [/\bin (a|one|any|a single|a calendar) month\b/g, 'inamonth'],
  [/\b(win|winning) (percentage|percent|rate|record|ratio|perc)s?\b|\bwin ?%|\bpercentage of (games|wins)( won)?\b|\bpercent of games\b/g, 'winrate'],
  [/\bdismiss(ed|es|al of|ing)?\b/g, 'getout'], [/\b(?:most )?capped\b(?: player)?/g, 'most appearances'], [/\b(?:a )?successful(?:ly)?\b(?= (?:\w+ )?(?:chas|defen))|\brun(?= chas)/g, ' '], [/\b(get|got|gets|getting|gotten|knock|knocked) ((?!out\b|the\b|run\b|caught\b|bowled\b|stumping\b|lbw\b)[a-z]+(?: [a-z]+)?) out\b/g, 'getout $2'], [/\b(get|got|gets|getting) out\b/g, 'getsout'],
  [/\brun ?outs?\b/g, 'runout'], [/\bstumpings?\b|\bstumped\b/g, 'stumping'], [/\bcaught\b(?! behind)/g, 'caught'], [/\bleg before( wicket)?\b|\blbws\b/g, 'lbw'], [/\bcatch\b|\bcatchers?\b|\bpouched\b/g, 'catches'],
  [/\bstands?\b|\bpartnerships\b|\bpartner ?ships?\b/g, 'partnership'], [/\bno ?balls?\b/g, 'noballs'], [/\bmaiden overs?\b|\bmaiden\b(?! (hundreds|fifties|fivefor|wicket))/g, 'maidens'], [/\bappearances?\b|\bapps\b|\bcaps\b/g, 'appearances'],
  [/\bducks\b/g, 'duck'], [/\b(golden|first ball|firstball|1st ball|king) duck\b/g, 'goldenduck'], [/\bfirst ever\b|\bmaiden\b/g, 'first'], [/\bmost recent(ly)?\b|\blatest\b/g, 'last'], [/\bleague table\b|\bstandings\b|\bthe table\b/g, 'leaguetable']
];
function qxEsc(s) { return s.replace(/[.*+?^${}()|[\]\\&/-]/g, '\\$&'); }
// ---- names
function qxNames() {
  if (QX.names) return QX.names;
  var d = qxData(), all = Object.keys(d.games).filter(function(p) { return d.games[p]; }), full = {}, sur = {}, fst = {};
  all.forEach(function(p) { var w = qxNorm(p).trim().split(' '); full[w.join(' ')] = p; if (w.length < 2) return; var s = w[w.length - 1]; (sur[s] = sur[s] || []).push(p); if (w[0].length > 1) (fst[w[0]] = fst[w[0]] || []).push(p); });
  var by = function(a, b) { return d.games[b] - d.games[a]; }; [sur, fst].forEach(function(o) { Object.keys(o).forEach(function(k) { o[k].sort(by); }); });
  var clubs = Array.from(new Set(d.list.map(function(m) { return m.o; }))).filter(function(o) { return o !== 'Unknown opponent'; }).map(function(o) {
    return { o: o, f: qxNorm(o).trim(), k: qxNorm(o.replace(/\b(CC|Cricket Club|Town|Yorks|& ND)\b/g, ' ')).trim() }; });
  return QX.names = { all: all, full: full, sur: sur, fst: fst, clubs: clubs };
}
// one of these is clearly who's meant: far more games than the next
function qxClear(list) { var g = qxData().games; return list.length === 1 || g[list[0]] >= 4 * g[list[1]]; }
// short names and long ones for the same first name
var QX_NICK = ['steve steven stephen ste stevie', 'matt matthew matty mat', 'chris christopher', 'andy andrew drew', 'dave david davey', 'mike michael mick mikey', 'tom thomas tommy', 'dan daniel danny', 'ben benjamin benji', 'joe joseph joey', 'sam samuel sammy', 'rob robert bob robbie bobby bert', 'jim james jamie jimmy', 'tony anthony ant',
  'nick nicholas nicky', 'alex alexander al', 'will william bill billy', 'ed edward eddie ted', 'greg gregory gregg', 'phil philip phillip', 'pete peter', 'jon jonathan jonny john johnny jonathon', 'gaz gary gareth garry', 'ollie oliver olly', 'jake jacob', 'josh joshua', 'tim timothy', 'rich richard rick ricky', 'ken kenneth kenny', 'pat patrick paddy',
  'charlie charles', 'luke lucas', 'harry henry', 'lewis louis lou', 'stu stuart stewart', 'kev kevin', 'baz barry', 'daz darren', 'jase jason jay', 'zak zach zachary', 'nath nathan', 'geoff jeff geoffrey jeffrey', 'ron ronald ronnie', 'ray raymond', 'len leonard', 'fred frederick freddie', 'max maxwell', 'mo mohammad mohammed muhammad'].map(function(x) { return x.split(' '); });
function qxSameFirst(a, b) { return a === b || QX_NICK.some(function(g) { return g.indexOf(a) !== -1 && g.indexOf(b) !== -1; }); }
// "steve cooper", "chris inglis": a first name (or a short form of it) and a surname are one person, never two
function qxReadPairs(T, q) {
  var N = qxNames(), W = T.t.split(' ');
  for (var i = 0; i + 1 < W.length; i++) {
    var a = W[i], b = W[i + 1], poss = !N.sur[b] && /s$/.test(b) && N.sur[b.slice(0, -1)]; if (poss) b = b.slice(0, -1);
    if (a.length < 2 || !N.sur[b] || /^(and|or|v)$/.test(a) || !(N.fst[a] || QX_NICK.some(function(g) { return g.indexOf(a) !== -1; }))) continue;
    if (/^(will|mark|bill|may|drew|al|rich)$/.test(a) && !N.sur[b].some(function(p) { return qxSameFirst(a, qxNorm(p).trim().split(' ')[0]); })) continue;
    var L = N.sur[b].filter(function(p) { return qxSameFirst(a, qxNorm(p).trim().split(' ')[0]); }), at = T.t.indexOf(' ' + a + ' ' + W[i + 1] + ' ');
    if (!L.length) { if (qxNames().clubs.some(function(c) { return (' ' + c.f + ' ').indexOf(' ' + b + ' ') !== -1; })) continue; q.which = q.which || { label: 'Which ' + b.charAt(0).toUpperCase() + b.slice(1) + '?', options: N.sur[b].slice(0, 6), replace: a + ' ' + b }; W[i] = W[i + 1] = ''; continue; }
    if (!qxClear(L) && !(QX.pick && L.indexOf(QX.pick[b]) !== -1)) { q.which = q.which || { label: 'Which ' + b.charAt(0).toUpperCase() + b.slice(1) + '?', options: L.slice(0, 6), replace: a + ' ' + b }; W[i] = W[i + 1] = ''; continue; }
    var p = QX.pick && L.indexOf(QX.pick[b]) !== -1 ? QX.pick[b] : L[0]; if (W[i - 1] === 'excluding') { q.notP.push(p); W[i - 1] = ''; } else q.P.push([at, p]); W[i] = W[i + 1] = ''; i++;
  }
  T.t = W.join(' ').replace(/\s+/g, ' '); if (T.t[0] !== ' ') T.t = ' ' + T.t; if (T.t.slice(-1) !== ' ') T.t += ' ';
}
function qxReadPlayers(T, q) {
  var N = qxNames(), words;
  Object.keys(N.full).sort(function(a, b) { return b.length - a.length; }).forEach(function(k) { if (k.indexOf(' ') > 0 && T.t.indexOf(' ' + k + 's ') !== -1) T.t = T.t.replace(' ' + k + 's ', ' ' + k + ' '); if (k.indexOf(' ') > 0 && T.t.indexOf(' ' + k + ' ') !== -1) { if (T.t.indexOf(' excluding ' + k + ' ') !== -1) { q.notP.push(N.full[k]); T.t = T.t.replace(' excluding ' + k + ' ', ' '); return; } q.P.push([T.t.indexOf(' ' + k + ' '), N.full[k]]); T.t = T.t.replace(' ' + k + ' ', ' \u00a7' + ' '.repeat(k.length) + ' '); } });
  var pick = function(list, w, i, n) {   // n words from position i
    var word = w.charAt(0).toUpperCase() + w.slice(1);
    if (qxClear(list) || QX.pick && list.indexOf(QX.pick[w]) !== -1) { var p = QX.pick && list.indexOf(QX.pick[w]) !== -1 ? QX.pick[w] : list[0]; if (list.length > 1) q.alts.push({ w: w, pick: p, rest: list.filter(function(x) { return x !== p; }).slice(0, 3) }); return p; }
    q.which = q.which || { label: 'Which ' + word + '?', options: list.slice(0, 6), replace: w }; return null;
  };
  qxReadPairs(T, q);
  words = T.t.split(' ');
  for (var i = 0; i < words.length; i++) {
    var w = words[i], list = N.sur[w], prev = words[i - 1] || ''; if (!w || w.length < 3) continue;
    if (!list && w.length > 4 && /s$/.test(w) && N.sur[w.slice(0, -1)] && !N.fst[w]) { w = w.slice(0, -1); list = N.sur[w]; }   // "callis average", typed "calliss" or "connells"
    if (list) {
      if (/^(page|easter|snow|miles|scott|michael|ali|ellis|southern|best|long)$/.test(w) && q.P.length) continue;
      if (w === 'easter' && /^(monday|weekend|sunday)$/.test(words[i + 1] || '')) continue;
      if (prev.length === 1 && prev !== 'v' && prev !== 'a') { var ini = list.filter(function(p) { return p[0].toLowerCase() === prev; }); if (ini.length) { list = ini; words[i - 1] = ''; } }
      var p1 = pick(list, w, i); words[i] = '\u00a7'; if (p1 && prev === 'excluding') { q.notP.push(p1); words[i - 1] = ''; continue; } if (p1) q.P.push([T.t.indexOf(w), p1]); continue;
    }
    var fl = N.fst[w] || (w.length > 3 && /s$/.test(w) && N.fst[w.slice(0, -1)] && N.fst[w = w.slice(0, -1)]); if (!fl || QX_FILL.has(w) || /^(drew|will|rich|may|rob|miles|berry|southern)$/.test(w) || (w === 'mark' && /^(run|runs|wicket|wickets|the|\d+)$/.test(prev))) continue;
    var p2 = pick(fl, w, i); words[i] = '\u00a7'; if (p2 && prev === 'excluding') { q.notP.push(p2); words[i - 1] = ''; continue; } if (p2) q.P.push([T.t.indexOf(w), p2]);
  }
  T.t = words.join(' ').replace(/\u00a7/g, ' ').replace(/\s+/g, ' ');
  q.P = q.P.sort(function(a, b) { return a[0] - b[0]; }).map(function(x) { return x[1]; }).filter(function(p, j, a) { return a.indexOf(p) === j; });
}
function qxReadClubs(T, q) {
  var C = qxNames().clubs, hit = function(re, o) { var mt = T.t.match(re); if (mt) { if (/^ (?:at|away (?:at|to)) /.test(mt[0])) q.ha = 'Away'; T.t = T.t.replace(re, ' '); if (q.opp.indexOf(o) === -1) q.opp.push(o); return true; } return false; };
  C.slice().sort(function(a, b) { return b.f.length - a.f.length; }).forEach(function(c) { hit(new RegExp(' (?:v |at |away at |away to )?' + qxEsc(c.f) + '(?= )'), c.o); });
  C.slice().sort(function(a, b) { return b.k.length - a.k.length; }).forEach(function(c) {
    if (!c.k) return; var same = C.filter(function(x) { return x.k === c.k || x.k.indexOf(c.k + ' ') === 0; });
    var re = new RegExp(' (?:v |at |away at |away to )?' + qxEsc(c.k) + '(?: town| cc)?(?= )');
    if (same.length > 1 && re.test(T.t) && !q.which) { q.which = { label: 'Which ' + c.k.replace(/\b\w/g, function(x) { return x.toUpperCase(); }) + '?', options: same.map(function(x) { return x.o; }), replace: c.k }; T.t = T.t.replace(re, ' '); return; }
    hit(re, c.o);
  });
  // the first word on its own, when only one club has it ("v hutton", "beverley")
  T.t.split(' ').forEach(function(w, i, a) {
    if (w.length < 4 || QX_FILL.has(w) || QX_UNITWORD.test(w)) return; var L = C.filter(function(c) { return c.k.split(' ')[0] === w; }), v = a[i - 1] === 'v';
    if (!L.length || (!v && (qxNames().sur[w] || qxNames().fst[w])) || /^(north|south|east|hill|park|town|old)$/.test(w) && L.length === 0) { if (!L.length && w.length > 4 && !/^(north|south|east|west|hill|park|town|cricket)$/.test(w)) { var E1 = C.filter(function(c) { return c.k.split(' ').slice(1).indexOf(w) !== -1; }); if (E1.length === 1 && !qxNames().sur[w] && !qxNames().fst[w]) hit(new RegExp(' (?:v |at |away at |away to )?' + w + '(?= )'), E1[0].o); } return; }
    if (L.length === 1) hit(new RegExp(' (?:v |at |away at |away to )?' + w + '(?= )'), L[0].o);
    else if (!q.which) { q.which = { label: 'Which ' + w.charAt(0).toUpperCase() + w.slice(1) + '?', options: L.map(function(x) { return x.o; }), replace: w }; T.t = T.t.replace(' ' + w + ' ', ' '); }
  });
}
var QX_UNITWORD = /^(january|february|march|april|may|june|july|august|september|october|november|december|home|away|season|seasons|month|months|hill top)$/;
var QX_MON = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
function qxMon(s) { return ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(s.slice(0, 3)) + 1; }
function qxPad(n) { return ('0' + n).slice(-2); }
// "this season" is the newest one with games; "last season" is the one before only while a season is on
function qxSeasons() { var Y = qxData().years, last = Y[Y.length - 1], t = hbToday(), on = t.slice(0, 4) === last && +t.slice(5, 7) <= 9; return { now: last, last: on ? String(+last - 1) : last }; }
function qxReadWhen(T, q) {
  var Y = qxData().years, S = qxSeasons(), first = Y[0], lastY = Y[Y.length - 1], m, range = function(a, b) { q.years = q.years || []; for (var y = +a; y <= +b; y++) if (q.years.indexOf(String(y)) === -1) q.years.push(String(y)); };
  if (T.take(/\b(?:in )?last (?:season|year)s? (?:v|or|and|than|to|compared (?:to|with)) (?:in )?this (?:season|year)s?\b/)) { range(+lastY - 1, lastY); q.pairY = [String(+lastY - 1), lastY]; q.cmp = true; }
  if (T.take(/\b(?:in |for )*this (?:season|year)s?\b(?=.*\blast (?:season|year)\b)/)) { T.take(/\b(?:compared (?:to|with)|than|v|or|and|to|with)? ?(?:in )?last (?:season|year)s?\b/); range(+lastY - 1, lastY); q.pairY = [String(+lastY - 1), lastY]; q.cmp = true; T.take(/\bcompared?(?: to| with)?\b/); }
  var y4 = function(s) { return s.length === 2 ? '20' + s : s; };
  if ((m = T.take(new RegExp('\\b(?:on |the )*(\\d{1,2})(?:st|nd|rd|th)? (?:of )?(' + QX_MON + ')(?: (20\\d\\d))?\\b'))) || (m = T.take(new RegExp('\\b(?:on )?(' + QX_MON + ') (?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: (20\\d\\d))?\\b(?! (?:runs|wickets))')))) {
    var dd = /^\d/.test(m[1]) ? m[1] : m[2], mm = qxMon(/^\d/.test(m[1]) ? m[2] : m[1]); q.day = { md: qxPad(mm) + '-' + qxPad(dd), y: m[3] || '' };
  } else if ((m = T.take(/\b(?:on )?(\d{1,2})\/(\d{1,2})\/(\d{4}|\d\d)\b/))) q.day = { md: qxPad(m[2]) + '-' + qxPad(m[1]), y: y4(m[3]) };
  // not in ...
  if ((m = T.take(/\b(?:not|except|excluding|without|apart from|other than|outside|ignoring|bar)(?: in| for)? (20\d\d)\b/))) q.notYears = [m[1]];
  // since / before a month
  if ((m = T.take(new RegExp('\\b(?:since|after|from) (?:the )?(?:start of |end of )?(' + QX_MON + ') (20\\d\\d)\\b')))) q.from = m[2] + '-' + qxPad(qxMon(m[1])) + '-01';
  if ((m = T.take(new RegExp('\\b(?:before|until|up to) (' + QX_MON + ') (20\\d\\d)\\b')))) q.to = m[2] + '-' + qxPad(qxMon(m[1])) + '-01';
  if ((m = T.take(/\b(?:between |from |in |during )?(20\d\d) ?(?:-|to|and|until|through|till) ?(20\d\d|\d\d)\b(?! runs| wickets)/))) {
    var b = y4(m[2]); if (/ and /.test(m[0]) && !/between/.test(m[0])) { range(m[1], m[1]); range(b, b); q.pairY = [m[1], b]; } else range(m[1], b);
  }
  if ((m = T.take(/\b(20\d\d) (?:v|or|compared (?:to|with)|(?:a )?(?:better|worse|more successful)(?: \w+)? than) (20\d\d)\b/))) { range(m[1], m[1]); range(m[2], m[2]); q.pairY = [m[1], m[2]]; q.cmp = true; }
  if ((m = T.take(/\b(?:the )?(20[0-3])0s\b/))) range(m[1] + '0', m[1] + '9');
  if ((m = T.take(/\b(?:since|from) (?:the )?(?:start of )?(20\d\d)(?: season| onwards| on)?\b/) || T.take(/\b(20\d\d) onwards\b/))) range(m[1], lastY);
  if ((m = T.take(/\bafter (20\d\d)\b/))) range(+m[1] + 1, lastY);
  if ((m = T.take(/\b(?:before|pre|prior to) (20\d\d)\b/))) range(first, +m[1] - 1);
  if ((m = T.take(/\b(?:until|up to|by) (20\d\d)\b/))) range(first, m[1]);
  if ((m = T.take(/\b(?:the |in |over |of )*(?:last|past|previous|final) (\d+) (?:seasons|years|summers)\b/))) range(+lastY - m[1] + 1, lastY);
  if ((m = T.take(/\b(?:the |in |over |of |their |our )*first (\d+) (?:seasons|years|summers)\b/))) range(first, +first + +m[1] - 1);
  if (T.take(/\b(?:in |from |of |for |during )*(?:this|the current|current|the present) (?:season|year|summer|campaign)s?\b/) || T.take(/\bthis summer\b|\bso far this\b/)) range(S.now, S.now);
  if (T.take(/\b(?:in |from |of |for |during )*(?:the )?(?:last|previous) (?:season|year|summer|campaign)\b/)) range(S.last, S.last);
  while ((m = T.take(/\b(?:in |during |for |of |from |and |the )*(20\d\d)(?: season| summer| campaign)?\b/))) range(m[1], m[1]);
  if ((m = T.take(/\b(1[89]\d\d)\b/))) q.bad = 'There’s no data for ' + m[1] + ': the records run ' + first + '–' + lastY + '.';
  if (q.day && !q.day.y && q.years && q.years.length === 1) { q.day.y = q.years[0]; }
  if (q.day && q.day.y) q.years = null;
  if (q.years) {
    var out = q.years.filter(function(y) { return Y.indexOf(y) === -1; }); q.years = q.years.filter(function(y) { return Y.indexOf(y) !== -1; });
    if (!q.years.length) q.bad = 'There’s no data for ' + (out.length > 1 ? out[0] + '–' + out[out.length - 1] : out[0]) + ': the records run ' + first + '–' + lastY + '.';
  }
  // months and days
  if ((m = T.take(new RegExp('\\b(?:between |from |in |during )*(' + QX_MON + ')s? (?:to|until|through|-) (' + QX_MON + ')s?\\b')))) for (var i = qxMon(m[1]); i <= qxMon(m[2]); i++) q.months.push(i);
  if ((m = T.take(new RegExp('\\bbetween (' + QX_MON + ') and (' + QX_MON + ')\\b')))) for (i = qxMon(m[1]); i <= qxMon(m[2]); i++) q.months.push(i);
  while ((m = T.take(new RegExp('\\b(?:in |during |of |every |and |for |by |the month of )*(january|february|april|june|july|august|september|october|november|december|jan|feb|apr|jun|jul|aug|sept?|oct|nov|dec)s?\\b')) || T.take(/\b(?:in|during|of|every|and|for|or) (march|may)s?\b/) || T.take(/\b(may)(?= $)/))) { var mn = qxMon(m[1]); if (q.months.indexOf(mn) === -1) q.months.push(mn); }
  if (T.take(/\beaster mondays?\b/)) q.easter = true; else if (T.take(/\bbank holidays?(?: mondays?| weekends?)?\b/)) { q.dow.push(1); q.bank = true; }
  var recent = T.take(/\b(?:the |at the |on |over the )*(?:last|this|past) (?:weekends?|weeks?|saturday|sunday|weekends games|round)(?: games?)?\b/) || T.take(/\b(?:at|over|on) the weekend\b|\byesterday\b/);
  if (recent) q.recent = true;
  while ((m = T.take(/\b(?:on |on a |a |every |and )*(sunday|monday|tuesday|wednesday|thursday|friday|saturday)s?(?: games?)?\b/))) { var dn = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].indexOf(m[1]); if (q.dow.indexOf(dn) === -1) q.dow.push(dn); if (/\bon (?:the )?\w+day /.test(q.said) && /^ (?:did|was|were|what|whats|how did|score|who (?:won|played|scored|did|got|took))\b/.test(q.said) && !q.years && !q.months.length) q.recent = true; }
  if (T.take(/\b(?:in the |the )*last month\b/) || T.take(/\bthis month\b/)) q.recentMonth = true;
  if ((m = T.take(/\b(?:in |over |during |from )*(?:his |her |their |the |my |our )*(?:last|past|previous|final) (\d+)( home| away)? ?(innings|games|matches|appearances|spells|times|xi1 games|outings)?\b/))) { q.lastN = { n: +m[1], u: /innings/.test(m[3]) ? 'bat' : /spells/.test(m[3]) ? 'bowl' : 'play', said: !!m[3] }; if (m[2]) q.ha = m[2].trim() === 'home' ? 'Home' : 'Away'; }
  if ((m = T.take(/\b(?:in |over |during )*(?:his |her |their |the )*first (\d+) (innings|games|matches|appearances|spells)\b/))) q.firstN = { n: +m[1], u: /innings/.test(m[2]) ? 'bat' : /spells/.test(m[2]) ? 'bowl' : 'play' };
}
// ---- what to count. Most particular first: [words, measure]
var QX_WORDS = [
  [/\b(?:batting )?(?:wins above replacement|war)\b/, 'war'], [/\bgoldenduck\b/, 'gd'], [/\bduck\b/, 'dk'],
  [/\b(?:highest|best|top|biggest|record|opening|average|longest|largest|big)? ?partnership(?: runs)?\b|\b(?:runs|scored|batted|bat) together\b/, 'pair'],
  [/\bman of the match(?: awards?)?\b/, 'mom'], [/\bplayer of the (?:season|year)(?: awards?)?\b|\bpots\b/, 'pots'], [/\bplayer of the month(?: awards?)?\b|\bpotms?\b/, 'potm'], [/\bteam of the (?:season|year)\b/, 'tots'],
  [/\bfivefor\b/, 'w5'], [/\bfourfor\b/, 'w4'], [/\bthreefor\b/, 'w3'], [/\bwicketless(?: spells?)?\b/, 'w0'],
  [/\bbowling strike rate\b|\bballs per wicket\b/, 'bsr'], [/\bstrike rate\b|\bfastest scorers?\b|\bquickest scorers?\b/, 'sr'], [/\bbowling average\b|\baverage with the ball\b/, 'bavg'], [/\bbatting average\b|\baverage with the bat\b/, 'avg'], [/\b(?:match |average )*ratings?\b|\brated\b/, 'rate'],
  [/\bconversion\b/, 'conv'], [/\bruns (?:\w+ )*?in (?:boundar(?:y|ies)|fours and sixes)\b/, 'bdr'], [/(?:\b(?:best|top) )?(?:\bbowling )?\bfigures\b|\bbest bowling\b(?! average| economy| strike)|\bbbi\b|\bbest spells?\b/, 'best'], [/\beconomy\b|\bcheapest\b|\btightest\b|\bmost expensive\b/, 'econ'], [/\bmaidens\b/, 'md'], [/\bwides and noballs\b|\bextras\b/, 'ex'], [/\bwides?\b/, 'wd'], [/\bnoballs\b/, 'nb'],
  [/\bruns conceded\b|\bconceded(?: (?:the )?(?:most )?runs)?\b|\bgone for\b/, 'rc'], [/\bovers(?: bowled)?\b/, 'ov'], [/\bspells(?: bowled)?\b/, 'sp'], [/\bbowlers? wickets\b|\bwickets?(?: takers?| taken| taker)?\b/, 'wk'],
  [/\b(?:highest|best|top|biggest|record) (?:individual )?(?:scores?|innings)\b|\bhs\b/, 'hs'], [/\bfours and sixes\b|\bsixes and fours\b|\bboundar(?:y|ies)\b/, 'bd'], [/\bsixes\b|\bsix hitters?\b|\bsix\b/, 'f6'], [/\bfours\b/, 'f4'], [/\bhundreds?\b/, 'f100'], [/\bfifties\b/, 'f50'], [/\bnineties\b|\b90s\b/, 'n90'],
  [/\bballs?(?: \w+)? faced\b|\bfaced (?:the )?(?:most )?balls\b|\blongest innings\b/, 'balls'], [/\bnot outs?\b|\bunbeaten innings\b/, 'no'], [/\b(?:out |been |times |given )*lbw\b/, 'outlbw'], [/\b(?:been|times|out|gets|getsout|clean) bowled\b|\bbowled out\b/, 'outbowled'], [/\b(?:been|times|out|gets|getsout) caught\b/, 'outcaught'], [/\b(?:been|times|gets) (?:out )?runout\b/, 'outrunout'], [/\b(?:been|times|out|gets) stumping\b/, 'outstumped'],
  [/\bcatches\b/, 'ct'], [/\brunout\b/, 'ro'], [/\bstumping\b/, 'st'], [/\b(?:fielding )?dismissals\b/, 'dis'], [/\bwinrate\b/, 'winp'], [/\bappearances\b|\b(?:games|matches) played\b|\bplayed (?:the )?(?:most )?(?:games|matches)\b/, 'gm'], [/\binnings played\b/, 'bi'],
  [/\bseasonsplayed\b/, 'ys'], [/\brun (?:scorers?|getters?|makers?)\b|\bruns\b|\bpoints scored\b|\btop scorers?\b/, 'runs'], [/\ball ?rounders?\b/, 'ar'], [/\baverage\b/, 'avg?']
];
var QX_MORE = '(?:over|more than|above|greater than|better than|exceeding|north of|upwards of)', QX_LEAST = '(?:at least|minimum(?: of)?|min(?: of)?|no fewer than|no less than|or more than)', QX_LESS = '(?:under|less than|fewer than|below|lower than)', QX_MOST = '(?:at most|up to|no more than|max(?:imum)?(?: of)?)';
function qxOp(w) { return !w || w === 'exactly' ? '=' : new RegExp('^' + QX_MORE).test(w) ? '>' : new RegExp('^' + QX_LEAST).test(w) ? '>=' : new RegExp('^' + QX_LESS).test(w) ? '<' : '<='; }
function qxHas(op, v, n, n2) { return v !== null && v !== undefined && (op === '>' ? v > n : op === '>=' ? v >= n : op === '<' ? v < n : op === '<=' ? v <= n : op === '..' ? v >= n && v <= n2 : v === n); }
var QX_CW = { runs: 'runs', run: 'runs', wickets: 'wk', wicket: 'wk', catches: 'ct', games: 'gm', matches: 'gm', appearances: 'gm', innings: 'bi', sixes: 'f6', fours: 'f4', hundreds: 'f100', fifties: 'f50', fivefor: 'w5', duck: 'dk', overs: 'ov', maidens: 'md', stumping: 'st', runout: 'ro', wides: 'wd', noballs: 'nb', balls: 'balls', wins: 'won', spells: 'sp', average: 'avg?', 'strike rate': 'sr', economy: 'econ', 'bowling average': 'bavg', 'batting average': 'avg' };
function qxReadMin(T, q) {
  var m;
  // a qualifier for an average: "min 20 innings"
  if ((m = T.take(new RegExp('\\b(?:with |from |and |having |qualifying |qualification )*' + QX_LEAST + ' (\\d+) (?:completed )?(innings|spells|games|matches|overs|wickets|runs|balls|partnership)?\\b')))) { q.min = { n: +m[1], u: m[2] || '' }; }
}
// target sizes, for the team or while batting
function qxReadTargets(T, q) {
  var op = '(' + [QX_MORE, QX_LEAST, QX_LESS, QX_MOST, 'exactly'].join('|') + ')', m;
  if ((m = T.take(new RegExp('\\b(?:games |matches )?(?:we |hessle )?(wins?|won|win|victor(?:y|ies)|beat(?:en)?|lost|lose|loss(?:es)?|defeats?|decided|games|matches)(?: them| us)? by (?:' + op + ' )?(?:just |only )?(\\d+)(\\+| or more| plus)?(?: or (?:less|fewer))? ?(runs?|wickets?)\\b')))) { q.mg = { op: / or (?:less|fewer)/.test(m[0]) ? '<=' : m[4] ? '>=' : m[2] ? qxOp(m[2]) : '=', n: +m[3], u: m[5][0] }; q.mr = /^(?:lo|de(?!c))/.test(m[1]) ? 'L' : /^(?:dec|gam|mat)/.test(m[1]) ? '' : 'W'; }
  if ((m = T.take(new RegExp('\\b(?:when |while )?chas(?:ing|ed|e)(?: down)? (?:a (?:target|total|score) (?:of )?)?(?:' + op + ' )?(\\d{2,3})(\\+| or more| plus)?(?: or less| runs)?\\b')))) { q.bf = false; q.tgt = { op: m[3] ? '>=' : m[1] ? qxOp(m[1]) : '>=', n: +m[2] }; }
  if ((m = T.take(new RegExp('\\b(?:when |while )?(?:defending|defended|defend) (?:a (?:target|total|score) (?:of )?)?(?:' + op + ' )?(\\d{2,3})(\\+| or more| plus)?(?: or less| runs)?\\b')))) { q.bf = true; q.own = { op: m[3] ? '>=' : m[1] ? qxOp(m[1]) : '=', n: +m[2] }; }
  if ((m = T.take(new RegExp('\\b(?:when |if |after |games )?(?:we|hessle|the team|xi1|xi2|xi3)(?: have| has| last| first| ever)*(?: score| scored| scoring| make| made| get| got| post| posted| pass| passed)(?: a total of)? (?:' + op + ' )?(\\d{2,3})(\\+| or more| plus)?(?: runs)?\\b')))) { if (!/\b(xi\d)\b/.test(m[0])) {} else T.t += (m[0].match(/xi\d/) || [''])[0] + ' '; q.own = { op: m[3] ? '>=' : m[1] ? qxOp(m[1]) : '>=', n: +m[2] }; q.we = true; if (/ (?:last|first) /.test(m[0])) T.t += m[0].match(/last|first/)[0] + ' '; }
  if ((m = T.take(new RegExp('\\b(?:bowled|all) out (?:for )?(?:' + op + ' )?(\\d{2,3})\\b')))) { q.own = { op: m[1] ? qxOp(m[1]) : '=', n: +m[2] }; q.allout = true; q.we = true; }
}
function qxReadConds(T, q) {
  var W = Object.keys(QX_CW).sort(function(a, b) { return b.length - a.length; }).join('|'), op = '(' + [QX_MORE, QX_LEAST, QX_LESS, QX_MOST, 'exactly'].join('|') + ')', m, add = function(k, o, n, n2) { q.conds.push({ k: k, op: o, n: +n, n2: n2 && +n2 }); };
  // '8 for 22', '7/21'
  if ((m = T.take(/\b(\d|10)(?: for |-|\/)(\d{1,3})\b/))) { add('wk', '=', m[1]); add('rc', '=', m[2]); q.unit = 'game'; }
  // 'most 40s'
  if ((m = T.take(/\b([1-8])0s\b/))) { add('runs', '..', m[1] + '0', m[1] + '9'); q.score = true; }
  // scores between two numbers
  if ((m = T.take(/\b(?:scores? |scored |innings |out )*(?:of )?between (\d+) and (\d+)( runs| wickets)?\b/))) { add(m[3] === ' wickets' ? 'wk' : 'runs', '..', m[1], m[2]); q.score = m[3] !== ' wickets'; }
  // "averages over 30 with the bat", "average under 20", "economy below 4"
  // 'over 30 with the bat and under 20 with the ball'
  if (/\baverag/.test(q.said)) while ((m = T.take(new RegExp('\\b(?:and |has |have |an? |with |average |averaging |of |is )*' + op + ' (\\d+)(?: average)? with the (bat|ball)\\b')))) add(m[3] === 'ball' ? 'bavg' : 'avg', qxOp(m[1]), m[2]);
  while ((m = T.take(new RegExp('\\b(?:has |have |an? |with )*(bowling average|batting average|average|strike rate|economy)(?: of| is| was| rate)* (?:' + op + ' )?(\\d+)(\\+| or more)?(?! innings| games)(?: with the (bat|ball))?\\b')))) add(m[1] === 'average' ? (m[5] === 'ball' ? 'bavg' : m[5] === 'bat' ? 'avg' : 'avg?') : QX_CW[m[1]], m[4] ? '>=' : m[2] ? qxOp(m[2]) : '>=', m[3]);
  // "more than 100 games", "1000 runs", "50+ wickets", "5 or more catches"
  while ((m = T.take(new RegExp('\\b(?:' + op + ' )?(\\d+)(\\+| or more| plus)?(?: or fewer| or less)? (?:first class )?(' + W + ')\\b(?! (?:average|economy))')))) add(QX_CW[m[4]], m[3] ? '>=' : m[1] ? qxOp(m[1]) : 'n', m[2]);
  // scores on their own: "scores over 80", "80+", "out for 99", "score of 0", "scored 150"
  if ((m = T.take(new RegExp('\\b(?:(?:individual )?(?:scores?|innings|knock)|scored|scoring|made|hit|out|getsout|getout)(?: of| for| on)*(?: a)? (?:' + op + ' )?(\\d+)(\\+| or more| plus| or over)?(?: runs)?\\b')))) add('runs', m[3] ? '>=' : m[1] ? qxOp(m[1]) : /\bout\b|getsout|getout| of | on /.test(m[0]) || +m[2] % 5 || !+m[2] ? '=' : '>=', m[2]), q.score = true;
  while ((m = T.take(/\b(\d+)(\+| plus| or more)(?= )/))) { add('?', '>=', m[1]); }
  if ((m = T.take(new RegExp('\\b' + QX_MORE + ' (\\d+)\\b')))) add('?', '>', m[1]); if ((m = T.take(new RegExp('\\b' + QX_LESS + ' (\\d+)\\b')))) add('?', '<', m[1]);
}
function qxRead(text, prev) {
  var q = { text: text, notP: [], P: [], alts: [], which: null, opp: [], xi: [], years: null, months: [], dow: [], M: [], conds: [], left: [], notes: [], rank: null };
  var T = { t: qxSaid(text), take: function(re) { var m = T.t.match(re); if (m) T.t = (T.t.slice(0, m.index) + ' ' + T.t.slice(m.index + m[0].length)).replace(/\s+/g, ' '); return m; } };
  if (T.t[0] !== ' ') T.t = ' ' + T.t; q.raw = T.t;
  QX_CANT.some(function(c) { if (c[0].test(T.t)) { q.cant = c[1]; return true; } return false; }); if (q.cant) return q;
  // small words for numbers, leaving "one of", "no one"
  T.t = T.t.replace(/\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|sixty|seventy|eighty)\b(?= (?!hit|hitters?|hits\b))/g, function(w, x, i) { return /\b(most|many|hit|the|a|an|no|every|any|for)\s$/.test(T.t.slice(0, i)) && w === 'six' ? w : QX_NUM[w]; });
  // full names before anything else can take part of one
  var C0 = qxNames();
  QX_SAME.forEach(function(s) { T.t = T.t.replace(s[0], s[1]); }); T.t = ' ' + T.t.replace(/\s+/g, ' ').trim() + ' ';
  q.said = T.t; var has = function(re) { return re.test(q.said); }; q.has = has;
  qxReadWhen(T, q);
  qxReadClubs(T, q);
  qxReadPlayers(T, q);
  // a bare "Walkington" is a club and two players: taken as the club, with the players offered
  q.opp.forEach(function(o) { var w = qxNorm(o).trim().split(' ')[0]; if (C0.sur[w] && !new RegExp(' v ' + w).test(q.said)) q.alts.push({ w: w, pick: o, rest: C0.sur[w].slice(0, 3) }); });
  var m;
  // ---- which XI
  while ((m = T.take(/\b(?:for the |the |by the |in the )*xi([1-4])\b/))) { var x = ['1st', '2nd', '3rd', '4th'][m[1] - 1]; if (TEAMS.indexOf(x) === -1) q.bad = 'There’s no ' + x + ' XI data.'; else if (q.xi.indexOf(x) === -1) q.xi.push(x); }
  if (T.take(/\ballxi\b/)) q.allxi = true;
  if ((m = T.take(/\b(?:for the |for |the )(1st|2nd|3rd)(?= $)/) || T.take(/\b(1st|2nd|3rd)(?= (?:20|in |at |since|this|last|$))/))) q.xi.push(m[1]);
  if (!q.xi.length && (m = T.take(/^ (1st|2nd|3rd) (?=(?:xi|results|record|runs|wickets))/))) q.xi.push(m[1]);
  // ---- comparing two sides of something
  if (T.take(/\b(?:at )?home (?:or|v|and|than|compared (?:to|with)) (?:at )?away\b|\baway (?:or|v|than) (?:at )?home\b|\bbetter (?:at )?home\b(?= $)/)) q.cmpBy = 'ha';
  else if (T.take(/\b(?:in )?(?:wins|winning|winrate) (?:or|v|and|compared (?:to|with)) (?:in )?(?:losses|losing|defeats?)\b/)) q.cmpBy = 'res';
  else if (T.take(/\b(?:when )?batting first (?:or|v|and|than|compared (?:to|with)) (?:when )?(?:chasing|bowling first|bowling|fielding|second|2nd|defending)\b|\bchasing (?:or|v|and|than|compared (?:to|with)) (?:when )?(?:batting first|defending|setting)\b|\bbat or (?:bowl|field|chasing|bowling first)(?: first)?\b|\bbowling first or batting first\b|\bwin the toss (?:and )?(?:bat|bowl|field)\b|\bshould we (?:batting first|bowling first|chasing)\b|\bwhat should we do (?:at|if we win) the toss\b/)) q.cmpBy = 'bf';
  qxReadTargets(T, q);
  // ---- where, result, innings, toss
  if (T.take(/\baway from home\b/)) q.ha = 'Away'; else if (T.take(/\b(?:at |on )?(?:our )?home(?: ground| games?| matches| soil)?\b|\blivingstone road\b/)) q.ha = 'Home'; else if (T.take(/\baway(?: from home| games?| matches| days?)?\b|\bon the road\b/)) q.ha = 'Away';
  if ((m = T.take(/\b(?:when |after |if )?(?:we |hessle |they )?(?:win|won|winning|lose|lost|losing) the toss\b/))) q.toss = /win|won/.test(m[0]) ? 'W' : 'L';
  if (T.take(/\b(?:when |while |if we |whilst )?(?:chasing)\b/)) q.situ = 'chase'; else if (T.take(/\b(?:when |while |if we )?batting first\b/)) q.situ = 'set'; else if (T.take(/\b(?:when |while )?defending\b/)) q.situ = 'defend'; else if (T.take(/\b(?:when |while |if we )?bowling first\b/)) q.situ = 'bowlfirst';
  // ---- the weather
  [['rain', /\b(?:in the |in |when it )?(?:rain(?:s|y|ed|ing)?|wet(?: weather| days?| conditions)?|damp)\b/], ['dry', /\b(?:in the |in |on )?dry(?: weather| days?| conditions)?\b/], ['hot', /\b(?:in the |in |on |when it )?(?:is )?(?:heat|hot|warm|sun|sunny|sunshine|hottest)(?: weather| days?| conditions)?\b/], ['cold', /\b(?:in the |in |on |when it )?(?:is )?(?:cold|chilly|freezing|coldest)(?: weather| days?| conditions)?\b/], ['wind', /\b(?:in the |in |on |when it )?(?:is )?(?:wind|windy|gusty)(?: weather| days?| conditions)?\b/]].forEach(function(w) { if (T.take(w[1])) q.wx = w[0]; });
  // ---- batting position
  if (T.take(/\b(?:as an? |as )?(?:openers?|opening(?: batters?| batsm[ae]n| the batting| pair)?)\b/) || T.take(/\bopen(?:s|ed)? (?:the batting|for)\b|\bopens\b/)) q.pos = [1, 2];
  else if ((m = T.take(/\b(?:batting |bats |bat |batted |from |in |play )*(?:at |the )*(?:number|no|position|spot|slot|#) ?(\d{1,2})\b/)) || (m = T.take(/\b(?:batting|bats|bat|batted) (?:at |in )?(?:at )?(\d{1,2})\b(?! runs| wickets| innings)/)) || (m = T.take(/\bat (\d{1,2})(?= $| in | for | next| this)/))) { if (+m[1] >= 1 && +m[1] <= 11) q.pos = [+m[1]]; }
  else if (T.take(/\b(?:the |in the )?(?:lower order|tail(?: ?enders?)?|tailender)\b/)) q.pos = [8, 9, 10, 11]; else if (T.take(/\b(?:the |in the )?middle order\b/)) q.pos = [4, 5, 6, 7]; else if (T.take(/\b(?:the |in the )?top order\b|\bin the top (?:3|three)\b/)) q.pos = [1, 2, 3];
  // ---- the wicket a stand was for
  if ((m = T.take(/\b(?:for (?:the )?)?(1st|2nd|3rd|[4-9]th|10th|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last|final) wickets?\b(?! (?:takers?|for))/))) { if (/last|final/.test(m[1])) { if (has(/partnership/)) q.wkt = 10; else { q.when = 'last'; q.M.push('wk'); } } else if (has(/partnership/) || /for/.test(m[0])) q.wkt = QX_ORD[m[1]]; else if (QX_ORD[m[1]] === 1) { q.when = 'first'; q.M.push('wk'); } else q.wkt = QX_ORD[m[1]]; }
  if (q.pos && q.pos.length === 2 && has(/opening (?:pair|partnership)|openers? partnership/)) { q.wkt = 1; q.pos = null; if (!has(/partnership/)) T.t += 'partnership '; }
  // ---- how to show it
  if ((m = T.take(/\btop (\d+)\b|\b(\d+) (?:best|highest|leading|top)\b/))) q.top = +(m[1] || m[2]);
  if ((m = T.take(/\b(second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|2nd|3rd|[4-9]th|10th)(?: |-)?(?=(?:most|highest|best|biggest|lowest|worst|leading|top|fewest|all time|in the))/))) q.nth = QX_ORD[m[1]];
  if (T.take(/\binaseason\b/)) q.unit = 'season'; else if (T.take(/\binamonth\b/)) q.unit = 'monthof'; else if (T.take(/\binagame\b/)) q.unit = 'game';
  // "graph of callis runs", "as a chart", "over the years"
  if (T.take(/\b(?:(?:show|draw|give|make|plot)(?: me| us)? )?(?:(?:that|this|it) )?(?:(?:as|on|in) )?(?:an? |the )?(?:bar |line )?(?:graph|chart)(?:s|ed)?(?: (?:of|for|showing|that|it))?\b|\bplot(?:ted)?\b/)) q.graph = true;
  if (T.take(/\b(?:over|through|across|down) (?:the |all the )?(?:years|seasons|time)\b/)) q.over = true;
  var BY = [['season', '(?:seasons?|years?|season by season|year by year|annual|yearly)'], ['opp', '(?:opponents?|opponent|clubs?|teams?|sides?)'], ['month', 'months?'], ['pos', '(?:batting )?positions?'], ['dow', '(?:days?(?: of the week)?|weekdays?)'], ['xi', '(?:xis?|elevens?)'], ['ha', '(?:venues?|grounds?|home away)'], ['game', '(?:games?|match(?:es)?)'], ['res', 'results?']];
  if (T.take(/\b(?:season by season|year by year|each season|each year|yearly|every season|every year)\b/)) q.by = 'season'; else if (T.take(/\bgame by game|match by match\b/)) q.by = 'game';
  if ((m = T.take(/\b(?:per|each|every|for each) (game|match|innings|spell)\b/)) && !has(/\bin (?:every|each) (?:game|match|innings)\b/)) q.per = { game: 'g', match: 'g', innings: 'bi', spell: 'sp' }[m[1]];
  else if (m) q.gone = true;
  BY.some(function(b) { if (!q.by && T.take(new RegExp('\\b(?:by|per|for each|in each|v each|v every|across) (?:the )?' + b[1] + '\\b'))) { q.by = b[0]; return true; } return false; });
  if (!q.by && q.P.length && T.take(/\bbatting positions?\b|\bwhere (?:does|do|did|has) (?=.*\bbat)/)) { q.by = 'pos'; q.M.push('runs'); }
  BY.some(function(b) { if (!q.ask && b[0] !== 'game' && T.take(new RegExp('\\b(?:which|what|whats) (?:' + (b[0] === 'season' ? '' : '') + 'is the |was the |is |was |our |his |their )*(?:best |worst |favourite |favorite |most successful |toughest |hardest |easiest )?' + b[1] + '\\b(?! (?:table|average))'))) { q.ask = b[0]; return true; } return false; });
  if ((m = !q.ask && T.take(/\b(?:his |her |their |our |my )?(?:best|worst|favourite|favorite|toughest|hardest|easiest|bogey|most successful) (season|year|opponent|club|side|month|position|day|ground|venue)s?\b/)) || (m = !q.ask && T.take(/\b(bogey) (?:team|side)\b/))) { q.ask = { season: 'season', year: 'season', opponent: 'opp', club: 'opp', side: 'opp', bogey: 'opp', month: 'month', position: 'pos', day: 'dow', ground: 'ha', venue: 'ha' }[m[1]]; if (/worst|toughest|hardest|bogey/.test(m[0])) q.low = true; }
  if (has(/\b(?:unbeaten|undefeated|winning|losing|winless|scoring) (?:run|streak|sequence)\b/)) { T.take(/\b(?:run|streak|sequence)\b/); q.streak = true; if (has(/\bare we on\b|\bcurrently\b/)) q.cur = true; }
  if (T.take(/\b(?:the )?(?:longest|biggest|best|record) (?:run|streak|sequence|time|period)(?: (?:of|with|for))?\b/)) q.streak = true;
  if (T.take(/\bconsecutive(?:ly)?\b|\bstreaks?\b|\bunbeaten (?:run|streak)\b/)) q.streak = true; if (has(/\bcurrent (?:run|streak|form|winning|losing|unbeaten)\b|\bon a run\b/) && (q.streak || has(/run|streak/))) { q.streak = q.streak || has(/\brun\b/); q.cur = true; }
  if (q.streak) { if (T.take(/\bunbeaten\b|\bwithout (?:defeat|losing|a defeat|a loss|loss)\b|\bundefeated\b/)) q.sk = 'nl'; else if (T.take(/\bwithout (?:a win|winning|victory)\b|\bwinless\b/)) q.sk = 'nw'; T.take(/\brun\b/); }
  if ((m = T.take(/\bwithout (?:a |an |any |getting |scoring |taking |ever |being |making |hitting )*(?=(?:duck|fifties|hundreds?|wicket|catches|out|getsout|getout|fivefor|sixes|six|fours?|boundary|maidens?|goldenduck|runs|single|play))/))) q.without = true;
  if (T.take(/\b(?:when was the |when did .* |when was |date of |the )?(?:last|previous)(?: ever)?(?: time)?\b/)) q.when = 'last'; else if (T.take(/\b(?:the |his |her |their )?first(?: ever)?(?: time)?\b/)) q.when = 'first'; else if (T.take(/\bmade? (?:his |her |their )?debuts?\b|\bdebut(?:s|ed|ant|ants)?\b|\bfirst (?:game|match|appearance|played|play)\b|\b(?:join|joined|start|started|begin|began)(?: playing| hessle)?\b|\bnew players?\b|\bnewcomers\b/)) q.debut = true;
  if (T.take(/\bdebuts?\b|\bdebutants?\b/)) q.debut = true;
  if (q.P.length && has(/\bhow long\b.*\bsince\b/)) { T.take(/\bsince\b/); q.when = 'last'; }
  if (T.take(/\bhow long (?:ago|since|is it since|has it been(?: since)?)\b|\bago\b/)) q.when = q.when || 'last';
  if (/^ (?:when|what date)\b/.test(q.said) || has(/\bwhen (?:did|was|were|has|have)\b/)) q.askWhen = true;
  if (has(/\b(?:needs?|requires?|reach(?:ed)?|to go|get to|away from|short of|until|close to|closest|nearest|milestones?|pass(?:ed)?|far|how close)\b/) && (m = T.take(/\b(?:needs?|require|requires|away|short|off|to go|left)?(?: to| for| from| until| of| before)? ?(?:reach|reaching|get to|gets to|pass|passing|hit|bring up|complete|get)? ?(?:his |her |the |a )?(\d{2,5})(?= (?:career )?(?:runs|wickets|catches|games|appearances)?)/))) { q.goal = +m[1]; T.take(/\b(?:close|far)(?: away| off)?\b/); }
  if (T.take(/\bmilestones?\b/)) q.mile = true;
  if (T.take(/\b(?:close|closest|closing|near|nearest)(?: up| in| on)?(?: to)?(?: reaching| reach| getting| get)?\b(?= (?:\d|a |the |milestone|$))|\bnext (?=milestone)/) || q.goal && T.take(/\bnext\b(?= $)|\bnext to\b/)) q.close = true;
  if (q.goal && T.take(/\b(?:fastest|quickest)\b/)) { q.fast = true; T.take(/\b(?:reach|reached)\b/); }
  if (T.take(/\b(?:fastest|quickest|fewest (?:games|innings|matches)|least (?:games|innings|matches)) (?:to|for)?(?: reach| get| get to)?\b/)) q.fast = true;
  if (T.take(/\b(?:compare|comparison(?: of)?|head to head|h2h|compared (?:to|with)|difference between)\b/)) q.cmp = true;
  if (q.P.length >= 2 && has(/ (?:v|or) /)) q.cmp = true;
  if (T.take(/\b(?:most )?out of (?:form|nick)\b|\bout of touch\b/)) { q.form = true; if (!q.P.length) q.low = true; } else if (T.take(/\bin form\b|\b(?:current |recent |best |on )?form\b|\bin (?:good|great|the best) nick\b|\bhot streak\b/)) q.form = true;
  if (T.take(/\bhow many (?:different )?(?:players|people|batters|bowlers|lads|men|of us)\b|\bnumber of (?:different )?players\b/)) q.howmany = true;
  if (has(/\b(?:every|list|show me (?:all|every|the)|all (?:the |of |his |our )*(?:hundreds|fifties|fivefor|duck|games|wins|results|scores)|which (?:games|matches|innings)|what (?:games|matches))\b/)) q.list = true;
  if (T.take(/\bhow many times\b|\bnumber of times\b|\bhow often\b|\bhow regularly\b/)) q.times = true;
  if (has(/\bhow many\b|\btotal\b|\bcombined\b|\baltogether\b|\bbetween (?:us|them)\b/)) q.sum = true;
  if (has(/\b(?:we|weve|our|us|hessle|the club|club|team|teams|side)\b/)) q.we = true;
  if (has(/\b(?:who|whos|whose|which (?:player|batter|bowler|fielder|keeper)|what player|players?|anyone|anybody|someone|everyone|batters?|bowlers?|batsm[ae]n|fielders?|scorers?|takers?)\b/)) q.who = true;
  if (T.take(/\b(?:in the |of the |across the |throughout the |our |in our |in |the )*(?:league|division)\b/)) q.lg = true; if (T.take(/\bleaguetable\b|\bleague position\b/) || !q.P.length && !has(/\bbat/) && T.take(/\bposition\b/)) q.tab = true;
  if (T.take(/\bv (?:us|hessle)\b/) || (has(/\bopponent\b/) && T.take(/\b(?:by |for |from )?(?:an |any |the )?(?:opponent|opposing)(?: (?:player|batter|bowler|batsman))?\b/))) q.them = true;
  // ---- numbers, then what to count
  qxReadMin(T, q); qxReadConds(T, q);
  var LOW = /\b(?:fewest|least|lowest|worst|smallest|bottom|poorest|weakest)\b/, SUP =
 /\b(?:most|highest|best|top|biggest|largest|greatest|leading|record(?= (?:\w+ )?(?:scores?|totals?|partnership|run|streak|wins?|defeats?|innings|figures|chasing|chase|margin|opening|runs|wickets|catches))|goat|better|more|heaviest|longest|max(?:imum)?)\b/; if (LOW.test(T.t)) q.low = true; if (SUP.test(T.t)) q.sup = true;
  var bowlish = has(/\b(?:bowl|bowls|bowler|bowlers|bowling|ball)\b/) && !has(/bowling first/), batish = has(/\b(?:bat|bats|batter|batters|batting|batsm[ae]n)\b/) && !has(/batting first/), k;
  q.bowlish = bowlish; q.batish = batish; q.keepish = has(/\bkeeper\b/);
  var keepT; do { keepT = T.t; for (k = 0; k < QX_WORDS.length; k++) { if (T.take(QX_WORDS[k][0])) { if (q.M.indexOf(QX_WORDS[k][1]) === -1) q.M.push(QX_WORDS[k][1]); break; } } } while (T.t !== keepT);
  while (T.take(LOW) || T.take(SUP)) {}
  if (q.M.indexOf('n90') !== -1) T.take(/\bout\b/); if (!q.M.length && !q.unit && !q.lastN && (q.sup || has(/how many/)) && has(/\binnings\b/) && !q.conds.length) q.M.push('bi');
  if (has(/\b(?:wins?|victory|victories|defeats?|loss|losses|beating) by (?:the )?(?:most )?wickets\b/)) q.M = q.M.filter(function(x) { return x !== 'wk'; });
  if (q.low && !q.M.length && !q.P.length && has(/\bscores?\b/)) q.tot = true;
  if (T.take(/\bruns\b/) && q.M.indexOf('runs') === -1 && q.M.indexOf('hs') === -1) q.M.push('runs');
  var fix = function(key) { return key === 'avg?' ? (bowlish && !batish || q.conds.some(function(c) { return c.k === 'wk'; }) && !q.conds.some(function(c) { return c.k === 'runs'; }) || q.min && /overs|wickets|spells/.test(q.min.u) || q.M.indexOf('wk') !== -1 && q.M.indexOf('runs') === -1 ? 'bavg' : 'avg') : key; };
  q.M = q.M.map(fix); q.conds.forEach(function(c) { c.k = fix(c.k); });
  if (q.keepish) q.M = q.M.map(function(x) { return x === 'ct' && !has(/\bstumping\b/) ? 'kct' : x === 'dis' ? 'kdis' : x; });
  // the words for a result, once "games won" and the like have been read
  if (!q.res && (m = T.take(/\b(?:when |whenever |if |in |from |for )?(?:we |hessle |the team |they )?(win|wins|won|winning|victory|victories|victorious|beat|beats|beaten|beating)\b/))) q.res = 'W';
  if ((m = T.take(/\b(?:when |whenever |if |in |from |for )?(?:we |hessle |the team |they )?(lose|loses|losing|losses|loss|lost|defeats?|defeated)\b/))) q.res = q.res ? 'WL' : 'L';
  if (T.take(/\b(?:draw|draws|drew|drawn|drawing)\b/)) q.res = q.res ? q.res : 'D'; if (T.take(/\b(?:tie|ties|tied)\b/)) q.res = q.res && q.res !== 'D' ? q.res : 'T'; if (T.take(/\b(?:abandoned|abandonments?|washed out|washouts?|called off|cancelled|rained off)\b/)) { q.res = 'A'; q.wx = null; }
  [['got', /\bgetout\b/], ['how', /\bgetsout\b/], ['mates', /\b(?:team ?mates?|partners?|bats? with|played? with|plays? (?:the )?(?:most )?(?:games )?with)\b/], ['pred', /\b(?:predict|prediction|going to win|will win|who will|chances|odds|likely)\b/], ['margin', /\b(?:margins?|closest|narrowest|tightest|closely)\b/], ['nem', /\b(?:nemesis|bunny|bunnies|bogey bowler|rabbit|victims?|troubles?|struggles?)\b/], ['never', /\bnever\b/], ['happened', /\b(?:what happened|happened|scorecards?|report|results?|how did .* (?:do|get on)|get on|got on|did we do|summary)\b/],
    ['next', /\b(?:next|upcoming|coming up|tomorrow|fixtures?|today|tonight)\b/], ['finish', /\b(?:finish|finished|finishing|finishes|come|came|promoted|promotion|relegated|relegation|champions?|title|went up|gone up|went down|gone down|points|cup)\b/], ['danger', /\b(?:danger ?m[ae]n|dangerman|threats?|(?:should we )?watch(?: out)?(?: for)?|(?:should we )?look out(?: for)?|key (?:man|men|players?)|should we worry about)\b/], ['dfd', /\b(?:defend|defended|chase|chased)\b/], ['safe', /\b(?:safe|enough|par|winning total|competitive|good (?:score|total))\b/], ['only', /\bboth\b/], ['about', /\b(?:profile|info|information|details)\b/], ['tot', /\b(?:totals?|team)\b/]].forEach(function(x) { while (T.take(x[1])) q[x[0]] = true; });
  if (q.M.some(function(x) { return x === 'ex' || x === 'wd' || x === 'nb'; })) q.M = q.M.filter(function(x) { return x !== 'rc'; });
  if (q.M.indexOf('rc') !== -1) q.M = q.M.filter(function(x) { return x !== 'runs'; });
  if (q.per && q.M.length > 1) q.M = q.M.filter(function(x) { return x !== 'avg' && x !== 'bavg'; });
  if (q.per === 'g' && q.M[0] === 'gm') q.per = null;
  if (q.M.indexOf('wk') !== -1 && (m = q.said.match(/\bwickets (?:(?:has|have|did|does) .*(?:taken|got|had|get|take) |\w+ )?(?:by |via |out |were |are |have been |from )*(lbw|bowled|caught|stumping)\b|\b(lbw|bowled|caught|stumping) wickets\b/))) { q.whow = { lbw: 'LBW', bowled: 'Bowled', caught: 'Caught', stumping: 'Stumped' }[m[1] || m[2]]; q.M = ['wk']; T.take(/\b(?:lbw|bowled|caught|stumping)\b/); }
  if (q.P.length === 1 && has(/\bcaught\b.*\boff\b/)) { T.take(/\bcaught\b/); T.take(/\boff\b/); q.M = ['ct']; }
  if (q.without && has(/\bgone\b.*\bwithout\b/)) q.streak = true;
  if (q.never && q.sup && q.M.length > 1) { q.never = false; q.without = true; }
  if (q.P.length === 1 && !q.we && q.M.length && (q.sup || q.who) && has(/ without /) && !q.streak && T.take(/\bwithout\b/)) { q.notP = q.P; q.P = []; }
  if (q.pos && !q.M.length && !q.sup && !q.low && (has(/^ who/) || !q.P.length)) { q.M = ['bi']; q.sup = true; }
  if (T.take(/\b(?:squad|used|line ?ups?|team ?sheets?|starting xi\d?)\b/) || !q.M.length && !q.sup && !q.low && !q.res && !q.conds.length && !q.howmany && !q.P.length && !q.pos && !q.debut && !q.next && !q.allxi && has(/^ who(?:s| is| was| has| have| have we)? (?:plays?|played|playing|in the|turned out)\b/)) q.squad = true;
  if (has(/\baverage opponent\b|\baverage (?:score|total) v (?:us|hessle)\b/)) { q.them = false; q.tot = true; }
  if (q.pos && !q.M.length && (q.sup || q.low)) { if (has(/\b(?:open(?:s|ed)?|bats?|batted) (?:\w+ )*(?:most|often)\b/)) q.M = ['bi']; else q.batish = true; }
  var p2 = q.P.length;
  if (p2 >= 2 && T.take(/\bthan\b/)) q.cmp = true;
  if (p2 >= 2 && T.take(/\b(?:combined|plus|altogether|between them|added)\b/) || p2 >= 2 && has(/\btotal\b/)) { q.comb = q.cmp = true; }
  if (p2 === 1 && has(/^ (?:does|do|is|has|did) .*\b(?:more|better|higher|best)\b/) && !q.cmpBy && !q.ask) { if (q.ha && !q.situ) { q.cmpBy = 'ha'; q.ha = null; } else if (q.situ && !q.ha) { q.cmpBy = 'bf'; q.situ = null; } }
  if (p2 === 1 && q.M[0] === 'rate' && (q.sup || q.low)) q.unit = q.unit || 'game';
  if (!q.M.length && !q.res && !p2 && !q.conds.length && !q.ask && !q.streak && q.sup && !(q.we && !q.who) && has(/\bmost (?:games|matches)\b|\bplay(?:ed|s)?\b.*\bmost\b/) && !(q.we && has(/^ who (?:do|have|did) we\b/))) q.M = ['gm'];
  if (T.take(/\baggregate\b/)) { q.agg = true; q.tot = true; q.unit = null; q.M = []; }
  if (T.take(/\beverpresent\b/)) q.ever = true;
  if (q.safe) q.good = false;
  // clubs: "how many clubs have we played", "who have we never beaten", "teams we've only played once"
  if (!p2 && !q.opp.length && !q.M.length && (q.never && (q.res === 'W' || q.res === 'L') && (q.we || q.ask === 'opp') || has(/\bhow many (?:different )?(?:clubs|opponents?|opponent|teams|sides)\b|\bnumber of (?:different )?(?:clubs|opponents?|teams)\b/) || has(/\b(?:clubs|teams|opponents?) we (?:have )?(?:only )?(?:play|played|with)\b.*\b(?:once|1)\b/))) { q.clubs = q.never ? q.res : has(/\bonce\b|exactly 1\b/) ? '1' : q.res === 'W' || q.res === 'L' ? q.res.toLowerCase() : 'n'; q.never = false; q.res = null; q.ask = null; q.them = false; q.conds = []; T.take(/\b(?:clubs|teams|opponents?|sides)\b/); T.take(/\bonce\b/); }
  if (!p2 && q.who && !q.M.length && !q.sup && !q.low && !q.res && !q.conds.length && !q.squad && /\bplayers? stats\b/.test(q.raw)) q.sup = true;
  if (has(/\blongest innings\b/)) q.unit = q.unit || 'game';
  if (q.without && q.M.indexOf('hs') !== -1) { q.unit = 'game'; q.M = q.M.map(function(x) { return x === 'hs' ? 'runs' : x; }); }
  if (q.M.length > 1) { var at = function(k) { var w = QX_M[k] ? ' ' + QX_M[k].n.replace(/^(?:scores|batting|bowling|five-wicket|average) /, '').split(' ')[0] : '', i = w ? q.said.indexOf(w.slice(0, 5)) : -1; return i < 0 ? 999 : i; }; q.M.sort(function(a, b) { return at(a) - at(b); }); }
  if (q.unit === 'season' && !q.M.length && !q.conds.length && has(/inaseason/)) q.sup = true;
  if (/\baverages\b/.test(q.raw) && !q.P.length) q.sup = true;
  if (!q.P.length && !q.M.length && !q.conds.length && (q.batish || q.bowlish || has(/\bfielding\b/)) && /\b(?:stats?|statistics|numbers)\b/.test(q.raw)) { q.M = q.bowlish ? ['wk', 'bavg', 'econ'] : q.batish ? ['runs', 'avg', 'hs'] : ['ct', 'ro', 'st']; q.multi = q.sup = true; }
  if (q.unit === 'season' && !q.P.length && !q.we && !q.xi.length && !q.M.length && !q.conds.length && !q.batish && !q.bowlish) { q.M = ['runs', 'wk']; q.multi = true; }
  if (!q.M.length && T.take(/\b(?:season )?awards?\b/)) q.M = ['pots'];
  if (q.form) T.take(/\bguide\b/); if (T.take(/\bscout(?:ing|ed)?\b/)) q.danger = true;
  if (!q.goal && !q.close && has(/\b(?:will|gonna|going to)\b/)) { q.pred = q.pred || true; T.take(/\bgoing\b/); }
  if (has(/\bseason (?:starts?|begins?)\b|\bstart of (?:the|next) season\b/)) { q.debut = false; q.next = true; }
  if (has(/\bare (?:we|hessle|the xi\d|xi\d) playing\b|\bwho(?:s| is| are) (?:playing|we playing)\b/) && !q.P.length) { q.next = true; q.recent = false; }
  if (q.next && q.bad) { q.bad = ''; q.years = null; }
  if (has(/\b(?:each|every|by|per) wicket\b/) && q.M.indexOf('pair') !== -1) { q.eachw = true; q.M = ['pair']; }
  if (q.allxi && q.M.length && !q.P.length && !q.conds.length) { q.by = 'xi'; q.allxi = false; }
  if (q.goal || q.close) q.margin = false;
  if (q.next && (q.goal || q.who && q.conds.length === 1 && q.conds[0].op === 'n')) { if (!q.goal) { q.goal = q.conds[0].n; q.M.push(q.conds[0].k); q.conds = []; } q.next = false; q.close = true; }
  if (q.without && (q.streak || q.never)) T.take(/\bout\b/);
  if (T.take(/\b(?:worked out|calculated|formula|calculation)\b/)) q.calc = true;
  if (has(/\bwhat(?:s| is| counts as| would be)? an? (?:good|decent|average|normal|typical)\b/)) q.good = true;
  if (!q.ask && !q.P.length && !q.opp.length && has(/^ who (?:do|does|did|have|has) (?:we|hessle|the xi\d|xi\d) .*\bv $/)) q.ask = 'opp';
  if (has(/\bmost (?:often|frequently|regularly)\b/) && !q.ask && !q.per && q.M.length === 1 && QX_M[q.M[0]] && !QX_M[q.M[0]].rate && ['bi', 'sp', 'g'].indexOf(QX_M[q.M[0]].base) !== -1 && q.M[0] !== 'bi') { q.per = QX_M[q.M[0]].base; T.take(/\bfrequently\b/); }
  var p1 = q.P.length === 1;
  if (p1 && !q.ask && !q.opp.length && !q.got && has(/^ who (?:does|do|did|has|have|is|was) .*\bv $/)) q.ask = 'opp';
  if (p1 && q.ask && !q.M.length && has(/\bscor(?:e|es|ed)\b/)) q.M.push('runs');
  if (p1 && has(/^ who\b.*\bbat(?:s|ted|ting)?\b.*\bwith\b/)) { q.mates = true; if (q.M.indexOf('pair') === -1) q.M = ['pair']; }
  else if (p1 && has(/\bplay(?:ed|s)?\b.*\b(?:with|alongside)\b/) && has(/^ (?:who|which)\b/)) { q.mates = true; q.M = q.M.filter(function(x) { return x !== 'gm'; }); }
  if (p1 && !q.M.length && has(/\bhow many (?:\w+ )?(?:games|matches)\b/) && !q.conds.length && !q.we) { q.M.push(q.res === 'W' ? 'won' : q.res === 'L' ? 'lost' : 'gm'); q.res = null; }
  if (p1 && q.we && T.take(/\bwithout\b/)) q.without = true;
  if (p1 && has(/\bcatches\b.*\boff\b/)) T.take(/\boff\b/);
  if (q.P.length === 2 && T.take(/\btogether\b|\bboth\b/)) q.both = true;
  if (!q.P.length && !q.who && has(/\baverage (?:\w+ )?(?:scores?|totals?)\b/)) { q.tot = true; q.M = q.M.filter(function(x) { return x !== 'avg'; }); }
  if (q.nem && q.we && !q.P.length) { q.low = true; q.ask = q.ask || 'opp'; }
  if (!q.ask && !q.by && !q.cmpBy && !q.streak && !q.P.length && !q.M.length && !q.opp.length && !q.conds.length && q.we && has(/^ who (?:do|have|did|has|are) (?:we|hessle|xi\d|the)\b/) && (q.sup || q.low) && (q.res || has(/\bplay(?:ed)?\b/)) || !q.ask && !q.P.length && !q.M.length && !q.opp.length && (q.sup || q.low) && has(/^ who (?:\w+ )?we (?:lost|won)\b/)) q.ask = 'opp';
  if (!q.ask && !q.by && !q.cmpBy && !q.streak && !q.we && !q.P.length && !q.M.length && !q.conds.length && !q.mg && !q.unit && q.who && (q.sup || q.low) && (q.res === 'W' || q.res === 'L')) { q.M = [q.res === 'W' ? 'won' : 'lost']; q.res = null; }
  if (has(/\b(?:what was|whats) the scores?\b|^ scores? /)) q.happened = q.happened || !!(q.recent || q.day);
  // 'most runs without a hundred': a condition on the player, not a run of games
  if (q.without && !q.streak && !q.P.length && q.M.length > 1) { var wo = has(/\bnever\b/) ? 1 : q.said.indexOf('without'), wk0 = q.M.filter(function(k) { return QX_M[k] && (QX_M[k].test || QX_M[k].v); })[0]; if (wk0 && wo > 0) { q.M = q.M.filter(function(k) { return k !== wk0; }); q.conds.push({ k: wk0, op: '<', n: 1 }); q.without = false; } }
  if (q.res === 'W' && !q.conds.length && q.M.some(function(k) { return k === 'mom' || k === 'pots' || k === 'potm'; }) && !has(/\b(?:in|when|we|hessle) (?:we )?(?:wins?|won|winning|victor)/)) q.res = null;
  if (q.unit === 'season' && !q.M.length && !q.conds.length && !q.ask && has(/inaseason/) && (q.P.length === 1 || q.we || q.xi.length) && !q.batish && !q.bowlish) { q.ask = 'season'; q.unit = null; }
  if (has(/\bshould\b.*\b(?:bat|open|bowl|play|keep|batting|pick|select|drop|be)\b|\bwho would\b/) && !q.cmpBy && !q.danger && !q.opp.length) q.pred = 'pick';
  if (q.over && !q.by && !q.ask && !q.cmpBy && !q.unit && !q.sup && !q.low && !q.lastN) q.by = 'season';
  q.bits = T.t.trim();
  if (/^ (?:whos? |who (?:does|is|are|plays?|do) |best )/.test(q.said) && !q.M.length && (q.opp.length || q.ha || q.wx || q.situ)) { if (T.take(/\bwell\b/)) q.sup = true; }
  q.left = T.t.trim().split(' ').filter(function(w) { return w && w.length > 1 && w !== 'v' && !QX_FILL.has(w); });
  // 'most runs by a wicketkeeper': the scorecards don't give anyone a role, so that can't be used to narrow a list
  if ((m = q.said.match(/\bby (?:an? |our |the |any )?(bowler|keeper|batter|batsm[ae]n|fielder)s?\b/)) && q.M.some(function(k) { return QX_M[k] && ({ bowler: 'Bowling', keeper: 'Fielding', fielder: 'Fielding' }[m[1]] || 'Batting') !== QX_M[k].c && QX_M[k].c !== 'Fielding'; })) q.left.push('by a ' + m[1]);
  if (q.gone) q.left.push('every game');
  var nums = T.t.trim().split(' ').filter(function(w) { return /^\d+$/.test(w); }); if (nums.length && !q.left.length) q.left = nums;
  return q;
}
