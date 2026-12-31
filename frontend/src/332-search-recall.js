// ════ Search: remembering ════
// "When was the last time …", "how many games since …", "have we ever …", "who's the only one to …", "how old is the record for …",
// "what happened on this day". The question is split into how it's asked (the frame) and what happened (the event). Events the rest of
// search can't look up by date are here (QXR_EVENTS); for anything else its own "last time" answer is used. What's left of the words is
// read as usual (club, XI, ground, season), and a word nobody understood still means no answer.
var QXR_FEAT = '(?:(half centur(?:y|ies)|fift(?:y|ies)|50s?|hundreds?|centur(?:y|ies)|tons?|100s?)|(?:(?:5|five) ?(?:wickets?(?: hauls?)?|fers?|fors?)|fivefors?|fifers?))';
function _qxrNorm(v) {
  return qxSaid(v).replace(/\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\b(?! ?fors?\b| ?fers?\b)/g, function(w) { return QX_NUM[w]; })
    .replace(/\bv(?:s|ersus)?\b/g, 'against').replace(/\b(?:ive|weve|hes|theyve) /g, function(m) { return { 'ive ': 'i ', 'weve ': 'we ', 'hes ': 'he ', 'theyve ': 'they ' }[m]; });
}
// how it's asked: { mode, core, unit }
function _qxrFrame(s) {
  var m;
  // "team scores over 300", "times we've scored 250+": more than anyone has made alone, or said to be the team's
  if ((m = s.match(/^ (?:how many |the |our |all |list |show me |number of |times |hessle )*(?:(?:we|weve|hessle) (?:have )?)?(team |our )?(?:totals?|scor(?:es?|ed|ing))(?: of)? (?:over |more than |above |at least )?(\d{3})(?:\+| or more| plus)?(?= )/)) && (m[1] || +m[2] > 201 || / (?:we|weve|our|hessle|team|totals?) /.test(s))) return { mode: 'times', core: s };
  if ((m = s.match(/\b(?:on )?(?:this day|todays? date)(?: in (?:the )?(?:history|past))?\b|\btoday in history\b/))) return { mode: 'day', core: s.replace(m[0], ' ') };
  if ((m = s.match(/^ (?:how old is|how long (?:has|have|had)|how long ago was|when was|when were|how many years (?:has|old is)) (?:the |our |hessles? |his |their )*(?:club )?(?:record|best|highest) ?(.*?)(?: (?:stood|stand|lasted|been standing|been (?:the|a) record|set|record|old))+(?: for| at)? $/)) && /record|stood|stand|set|old/.test(s)) return { mode: 'record', core: ' ' + m[1] + ' ' };
  if ((m = s.match(/^ how old (?:is|are) (?:the |our )?(?:club )?(.*?) ?records? ?(?:for )?(.*) $/))) return { mode: 'record', core: ' ' + m[1] + ' ' + m[2] + ' ' };
  if ((m = s.match(/^ how old (?:is|are) (?:the )?((?:\w+ ){0,3}?(?:highest|best|biggest|lowest|top) .*)$/)) || (m = s.match(/^ how long has ((?:\w+ ){0,3}?(?:highest|best|biggest|lowest|top) .*?) stood(?: for)? $/))) return { mode: 'record', core: ' ' + m[1] };
  if ((m = s.match(/^ (?:so |and )?(?:how many|number of) (games|matches|innings|spells|years|seasons|months|weeks|days) (?:(?:has it been|is it|ago|have (?:we|\w+|\w+ \w+) (?:played|had)|have there been|have (?:gone|passed)) )?since (?:the last time )?(?:that )?(.*)$/))) return { mode: 'since', unit: m[1], core: (' ' + m[2]).replace(/ (?:last|most recently) (?!\d)/, ' ') };
  if ((m = s.match(/^ (?:so |and )?how long (?:is it |has it been |its been |ago |was it )?since (?:the last time )?(?:that )?(.*)$/)) || (m = s.match(/^ how long ago (?:did|was it (?:that|when)?|was the last time) (.*)$/))) return { mode: 'last', core: ' ' + m[1], ago: true };
  if ((m = s.match(/^ (?:so |and )?(?:(?:when|what)(?: was| were| is|s)? )?(?:the )?(last|first) time (?:ever )?(?:that |when |there was |there were )?(.*)$/))) return { mode: m[1], core: ' ' + m[2] };
  if ((m = s.match(/^ (?:so |and )?when (?:did|have|has|was|were) (.*?) ?\b(last|first|most recently)\b (.*)$/))) return { mode: m[2] === 'first' ? 'first' : 'last', core: ' ' + m[1] + ' ' + m[3] };
  if ((m = s.match(/^ (?:have|has|did|were|was|do|does) (.*?)\bever\b (.*)$/))) return { mode: 'ever', core: ' ' + m[1] + m[2] };
  if ((m = s.match(/^ how (?:many times|often) (?:have|has|did|were|was|do|does) (.*)$/))) return { mode: 'times', core: ' ' + m[1] };
  if ((m = s.match(/^ (?:who|which player|whos|what player)(?: is| was| are| were|s)? (?:the )?only (?:hessle )?(?:one|player|person|man|batter|batsman|bowler|people|players)(?: ever)? (?:to(?: have)?|who (?:has|have|had)|whos|that has) (.*)$/))) return { mode: 'only', core: ' ' + m[1] };
  return null;
}
function _qxrNum(op, n, dflt) { return { op: !op ? dflt : /under|less|fewer|below/.test(op) ? '<' : /over|more than|above/.test(op) ? '>' : '>=', n: +n }; }
function _qxrMargin(m) { if ([m.rs, m.rc, m.wl, m.wt].some(function(x) { return x === null || x === undefined; })) return ['', 0]; return m.res === 'W' ? (m.bf ? ['r', m.rs - m.rc] : ['w', 10 - m.wl]) : m.res === 'L' ? (m.bf ? ['w', 10 - m.wt] : ['r', m.rc - m.rs]) : ['', 0]; }
function _qxrGames(q, test) { var g = qxGames(q); return qxData().res.filter(function(m) { return (!g.f || g.f(m)) && test(m); }).map(function(m) { return { m: m }; }); }
function _qxrRows(q, rows) { var g = qxGames(q); return rows.filter(function(r) { return !g.f || g.f(r.m); }); }
var _QXR_OP = '(?:(under|less than|fewer than|below|over|more than|above|at least) )?';
// what happened: [words, function(match, q) → { L: rows with a game (oldest first), what: 'won by …', use, txt(row) }]. q is the rest of the question.
var QXR_EVENTS = [
  // "we scored 300", "won scoring under 100", "team totals over 250": the team's score, not anyone's innings
  [new RegExp('\\b(?:we |hessle |team |our )?(?:with |when |after |by |despite )?(?:only )?(?:a )?(?:totals?|scor(?:es?|ed|ing)|made|making)(?: of)? ' + _QXR_OP + '(\\d{2,3})(\\+| or more| plus)?\\b(?! (?:runs? each|wickets))'), function(x, q) {
    var n = +x[2], team = n > 201 || / (?:we|weve|hessle|team|our|total|totals) /.test(q.rawCore) && !(n < 100 && !q.res && !/under|less|fewer|below/.test(x[1] || '')); if (!team || q.P.length || / (?:who|player|players|anyone|someone|anybody|individual|against us|innings) /.test(q.rawCore + q.text.toLowerCase() + ' ')) return null;
    var c = _qxrNum(x[3] ? 'at least' : x[1], n, '>=');
    return { L: _qxrGames(q, function(m) { return m.rs !== null && qxHas(c.op, m.rs, c.n); }), use: 'res score conds ', what: (q.res === 'W' ? 'won with ' : q.res === 'L' ? 'lost with ' : 'scored ') + qxOpWords(c) };
  }],
  // "won five in a row", "went three games without losing"
  [new RegExp('\\b(won|win|lost|lose)(?: at least)? (\\d+)(?: or more)?(?: games?| match(?:es)?| times)?(?: in a row| on the (?:trot|bounce|spin)| straight(?: games| matches)?| consecutive(?:ly)?(?: games| matches)?| running| in succession| back to back)'), function(x, q) {
    var res = /^w/.test(x[1]) ? 'W' : 'L', n = +x[2], g = qxGames(q), out = [];
    TEAMS.forEach(function(t) { var run = []; qxData().res.concat(null).forEach(function(m) { if (m && (m.t !== t || g.f && !g.f(m))) return; if (m && m.res === res) return void run.push(m); if (run.length >= n) out.push({ m: run[run.length - 1], run: run }); run = []; }); });
    out.sort(function(a, b) { return a.m.i - b.m.i; });
    return { L: out, what: (res === 'W' ? 'won ' : 'lost ') + n + ' or more in a row', runs: true, say: function(r) { return 'The ' + r.m.t + ' XI ' + (res === 'W' ? 'won ' : 'lost ') + r.run.length + ' in a row, from ' + qxDay(r.run[0].d) + ' to ' + qxDay(r.m.d) + '.'; }, txt: function(r) { return r.run.length + (res === 'W' ? ' wins' : ' defeats'); } };
  }],
  // "won by 10 wickets", "lost by over 100 runs", "beat Driffield by 50 runs"
  [new RegExp('\\bby ' + _QXR_OP + '(?:an? )?(\\d+|hundred)(\\+| or more)? (runs?|wickets?)\\b'), function(x, q) {
    if (q.res !== 'W' && q.res !== 'L') return null; var n = x[2] === 'hundred' ? 100 : +x[2], u = x[4][0], c = _qxrNum(x[3] ? 'at least' : x[1], n, u === 'r' && n >= 10 ? '>=' : '=');
    return { L: _qxrGames(q, function(m) { var z = _qxrMargin(m); return z[0] === u && qxHas(c.op, z[1], n); }), use: 'res ', what: (q.res === 'W' ? 'won' : 'lost') + ' by ' + qxOpWords(c) + ' ' + (u === 'r' ? 'runs' : n === 1 ? 'wicket' : 'wickets') };
  }],
  // "we were all out", "we were bowled out for under 100"
  [new RegExp('\\b(?:(?:were|was|got|get|been|be|being) (?:all |bowled |dismissed |skittled )?|all )out(?! for a | of )(?: for ' + _QXR_OP + '(\\d+))?\\b'), function(x, q) {
    if (q.P.length || !/ (?:we|hessle|the \w+|us|our) /.test(q.rawCore) || / (?:they|them|team|anyone|opposition|opponents?) /.test(q.rawCore)) return null; var c = x[2] ? _qxrNum(x[1], x[2], '=') : null;
    return { L: _qxrGames(q, function(m) { return m.wl >= 10 && (!c || m.rs !== null && qxHas(c.op, m.rs, c.n)); }), what: 'were all out' + (c ? ' for ' + qxOpWords(c) : '') };
  }],
  // "we bowled a team out", "we bowled Driffield out for under 50"
  [new RegExp('\\b(?:bowled|bowl|dismissed|skittled|rolled) (?:(an?|the|any|them|they) )?((?:\\w+ ){0,3}?)(?:all )?out(?! for a )(?: for ' + _QXR_OP + '(\\d+))?\\b'), function(x, q) {
    var c = x[4] ? _qxrNum(x[3], x[4], '=') : null;
    return { L: _qxrGames(q, function(m) { return m.wt >= 10 && (!c || m.rc !== null && qxHas(c.op, m.rc, c.n)); }), what: 'bowled a side out' + (c ? ' for ' + qxOpWords(c) : '') };
  }, function(x) { return ' ' + (/^(?:team|side|opponents?|opposition|other (?:team|side)|anyone|someone|everyone|them) $/.test(x[2]) ? '' : 'against ' + x[2]); }],
  // "a 100 partnership", "an opening stand of 50"
  [/\b(?:(\d{2,3}|hundred|century|fifty|half century)(?: run)? )?(opening )?(?:partnership|stand)(?: (?:of|worth|over|above|for)(?: (?:over|more than|at least))? (\d{2,3}))?(?: runs)?\b/, function(x, q) {
    var w = x[1] || x[3], n = { hundred: 100, century: 100, fifty: 50, 'half century': 50 }[w] || +w; if (!n) return null; var two = q.P.slice(); if (two.length > 2) return null;
    return { detail: true, get: function() { var d = qxDetail(); return { L: _qxrRows(q, d.pair).filter(function(r) { return r.runs >= n && (!x[2] || String(r.wk) === '1' || r.wk === '1st') && two.every(function(p) { return r.a === p || r.b === p; }); }).sort(function(a, b) { return a.m.i - b.m.i; }), use: 'P ', what: 'had ' + (x[2] ? 'an opening stand' : 'a stand') + ' of ' + n + ' or more', say: function(r) { return r.a + ' and ' + r.b + ' put on ' + r.runs + (r.no ? '*' : '') + ' for the ' + r.m.t + ' XI v ' + qxShort(r.m.o) + ' on ' + qxDay(r.m.d) + '.'; }, txt: function(r) { return r.runs + (r.no ? '*' : ''); }, who: function(r) { return r.a + ' & ' + r.b; } }; } };
  }, null, /\b(?:put on|putting on|(?:was |were |been )?(?:involved|part) (?:in|of)|shared?(?: in)?|share[sd]?|batted|in|of)\b(?: an?\b)?/g],
  // "an opponent scored a hundred against us", "someone took five wickets against us"
  [new RegExp('\\b(?:score[sd]?|scoring|made|make|hit|got|get|take|took|taken|had) (?:an? )?(?:' + QXR_FEAT + '|(\\d{2,3})|(\\d) wickets?)(?: runs)?(?: in an innings)? against (?:us|hessle)\\b'), function(x, q) {
    var n = x[2] ? +x[2] : x[1] ? (/half|fift|50/.test(x[1]) ? 50 : 100) : 0, wk = x[3] ? +x[3] : 5;
    return { detail: true, get: function() { var d = qxDetail(), bat = n > 0; return { L: _qxrRows(q, bat ? d.obat : d.obowl).filter(function(r) { return bat ? r.runs >= n : r.w >= wk; }).sort(function(a, b) { return a.m.i - b.m.i; }), them: true, use: 'them ', noun: 'someone ' + (bat ? 'scored ' + n : 'took ' + wk + ' wickets') + ' or more against us', nobody: bat ? 'scored ' + n + ' or more against us' : 'taken ' + wk + ' or more against us', say: function(r) { return r.p + ' of ' + qxShort(r.m.o) + (bat ? ' scored ' + r.runs + (r.out ? '' : '*') : ' took ' + r.w + '/' + r.r) + ' against the ' + r.m.t + ' XI on ' + qxDay(r.m.d) + '.'; }, txt: function(r) { return bat ? r.runs + (r.out ? '' : '*') : r.w + '/' + r.r; }, who: function(r) { return r.p; } }; } };
  }, function() { return ' '; }, /\b(?:an?|any|their|the|some|other) (?:opponents?|opposition|opposing|other|player|batter|batsman|bowler)(?: (?:player|batter|batsman|bowler))?\b|\b(?:opponents?|opposition|someone|anyone|anybody|somebody)\b/],
  // "two players scored fifties in the same game", "both openers scored fifties"
  [new RegExp('\\b(\\d+|both)(?: of our| hessle| different| of us)? (players?|people|batters|batsmen|bowlers|openers|lads)?(?: have| has| had| all| both)* ?(?:score[sd]?|made|make|hit|got|get|take|took|taken) (?:an? )?' + QXR_FEAT + '(?: each| apiece)?(?: in (?:the same|1|one|a|an) (?:game|match|innings))?\\b'), function(x, q) {
    var op = x[2] === 'openers', n = x[1] === 'both' ? 2 : +x[1]; if (x[1] === 'both' && !op || n < 2 || q.P.length) return null; var bat = !!x[3], v = bat ? (/half|fift|50/.test(x[3]) ? 50 : 100) : 5, by = {}, d = qxData();
    _qxrRows(q, bat ? d.bat : d.bowl).forEach(function(r) { if ((bat ? r.runs : r.w) >= v && (!op || r.pos === 1 || r.pos === 2)) (by[r.m.k] = by[r.m.k] || { m: r.m, rs: [] }).rs.push(r); });
    return { L: Object.keys(by).map(function(k) { return by[k]; }).filter(function(o) { return o.rs.length >= n; }).sort(function(a, b) { return a.m.i - b.m.i; }), what: 'had ' + (op ? 'both openers' : n + ' players') + ' ' + (bat ? 'scoring ' + v + ' or more' : 'taking five wickets') + ' in the same game', say: function(o) { return qxJoin(o.rs.map(function(r) { return r.p + ' (' + (bat ? r.runs + (r.out ? '' : '*') : r.w + '/' + r.r) + ')'; })) + ', for the ' + o.m.t + ' XI v ' + qxShort(o.m.o) + ' on ' + qxDay(o.m.d) + '.'; }, txt: function(o) { return o.rs.map(function(r) { return qxRowTxt(bat ? 'bat' : 'bowl', r); }).join(', '); }, who: function(o) { return o.rs.map(function(r) { return r.p; }).join(' & '); } };
  }],
  // "Callis and Connell played together"
  [/\b(?:both )?(?:play|played|playing|bat|batted|batting)?(?: in)? ?(?:together|(?:in )?the same (?:team|side|game|match|xi))\b|\bplay(?:ed)? (?:a (?:game|match) )?with\b/, function(x, q) {
    if (q.P.length !== 2) return null; var K = q.P.map(function(p) { return new Set(qxData().play.filter(function(r) { return r.p === p; }).map(function(r) { return r.m.k; })); });
    return { L: _qxrGames(q, function(m) { return K[0].has(m.k) && K[1].has(m.k); }), use: 'P both cmp mates ', subj: qxJoin(q.P), what: 'played together', say: function(r) { return qxJoin(q.P) + ' played together for the ' + r.m.t + ' XI v ' + qxShort(r.m.o) + ' on ' + qxDay(r.m.d) + '.'; } };
  }, function(x) { return / with$/.test(x[0]) ? ' and ' : ' '; }],
  // "Callis was bowled", "Hudson got caught"
  [/\b(?:was|were|got|get|been|being|gets|is|be) (?:out )?(?:clean )?(bowled|caught|lbw|leg before|stumped)\b(?! (?:out|by)\b)/, function(x, q) {
    if (q.P.length !== 1) return null; var h = { bowled: 'Bowled', caught: 'Caught', lbw: 'LBW', 'leg before': 'LBW', stumped: 'Stumped' }[x[1]], p = q.P[0];
    return { L: _qxrRows(q, qxData().bat).filter(function(r) { return r.p === p && r.out && r.how === h; }), use: 'P ', subj: p, what: 'been ' + x[1], past: 'was ' + x[1], say: function(r) { return p + ' was ' + x[1] + ' for ' + r.runs + ', for the ' + r.m.t + ' XI v ' + qxShort(r.m.o) + ' on ' + qxDay(r.m.d) + '.'; }, txt: function(r) { return qxRowTxt('bat', r); } };
  }],
  // "Hudson bowled", "Callis batted", "he kept wicket": not "was bowled", which is how he got out
  [/(?!^)\b(?:(?:did |has |have )?(bowl(?:ed)?|bat(?:ted)?|open(?:ed)?(?: the batting)?)(?! (?:out|by|for|first|second|last|him|around)))(?: an over)?\b/, function(x, q) {
    if (q.P.length !== 1 || new RegExp('\\b(?:was|were|got|get|been|being|clean) ' + x[1]).test(q.rawCore)) return null; var bowl = /^bowl/.test(x[1]), pos = /^open/.test(x[1]) ? [1, 2] : bowl ? null : q.pos, kind = bowl ? 'bowl' : 'bat', p = q.P[0];
    return { L: _qxrRows(q, qxData()[kind]).filter(function(r) { return r.p === p && (!pos || pos.indexOf(r.pos) !== -1); }), use: 'P ' + (bowl ? '' : 'pos '), subj: p, what: bowl ? 'bowled' : /^open/.test(x[1]) ? 'opened the batting' : pos ? 'batted at ' + pos.join(' or ') : 'batted', say: function(r) { return p + (bowl ? ' bowled' : pos ? ' batted at ' + r.pos : ' batted') + ' for the ' + r.m.t + ' XI v ' + qxShort(r.m.o) + ' on ' + qxDay(r.m.d) + ': ' + (bowl ? r.w + '/' + r.r : qxRowTxt('bat', r)) + '.'; }, txt: function(r) { return bowl ? r.w + '/' + r.r : qxRowTxt('bat', r); } };
  }, function(x) { return /^bat/.test(x[1]) && / at (?:no |number |num )?\d/.test(x.input) ? ' batting ' : ' '; }]
];
// "promoted", "relegated": the tables don't say, so it's worked out from the division each XI played in the year after
function _qxrMove(q, s) {
  var up = /\bpromot|\b(?:went|go|gone|moved|going) up\b/.test(s), down = /\brelegat|\b(?:went|go|gone|moved|going) down\b/.test(s); if (!up && !down) return null;
  var level = function(x, y) { var d = _lgDiv(x, y) || '', n = d.match(/\b(\d|one|two|three|four|five)\b/i), k = /holderness/i.test(d) ? 'h' : /^premier$|^division \w+$/i.test(d) ? 'p' : ''; return !k ? null : { k: k, n: /^premier$/i.test(d) ? 0 : n ? QX_NUM[n[1].toLowerCase()] || +n[1] : null, d: d.replace(/^Y&DSCL /, '') }; };
  var out = []; (q.xi.length ? q.xi : ['1st', '2nd', '3rd']).forEach(function(x) { _lgYears().forEach(function(y) { var y0 = String(+y - 1), a = level(x, y0), b = level(x, y); if (!a || !b || a.k !== b.k || a.n === null || b.n === null || a.n === b.n || (b.n < a.n) !== up) return; var R = _lgRows(x, y0), h = R.filter(function(r) { return r.isHessle; })[0]; if (h) out.push({ x: x, y0: y0, y: y, a: a, b: b, pos: h.pos || R.indexOf(h) + 1, of: R.length }); }); });
  if (q.years) out = out.filter(function(o) { return q.years.indexOf(o.y0) !== -1 || q.years.indexOf(o.y) !== -1; }); out.sort(function(a, b) { return a.y < b.y ? 1 : a.y > b.y ? -1 : 0; });
  var note = 'The tables show where everyone finished, not who was promoted or relegated. This is worked out from the division each XI played in the next season, so it may be the league changing shape.', w = up ? 'up' : 'down', z = out[0];
  return qxCard({ use: '*', eye: 'LEAGUE TABLE', title: 'Moves ' + w + ' a division', say: z ? 'The ' + z.x + ' XI moved ' + w + ' for ' + z.y + ', from ' + z.a.d + ' to ' + z.b.d + ', after finishing ' + _lgOrd(z.pos) + ' in ' + z.y0 + '.' : 'No sign of ' + (q.xi.length ? 'the ' + qxJoin(q.xi) + ' XI' : 'any XI') + ' moving ' + w + ' a division in the tables on record.', body: qxMore(out.slice(1).map(function(o) { return qxLi('', o.x + ' XI, for ' + o.y, _lgOrd(o.pos) + ' in ' + o.y0, o.a.d + ' to ' + o.b.d); }), 5), notes: [note], foot: _hbBtn('Open the tables', 'page', 'league') });
}
function _qxrTitle(q) {   // seasons an XI finished top, as something to count from
  var out = []; (q.xi.length ? q.xi : ['1st', '2nd', '3rd']).forEach(function(x) { _lgYears().forEach(function(y) { if (_lgPre(x, y)) return; var R = _lgRows(x, y), h = R.filter(function(r) { return r.isHessle; })[0]; if (h && (h.pos || R.indexOf(h) + 1) === 1) out.push({ x: x, y: y, d: (_lgDiv(x, y) || '').replace(/^Y&DSCL /, '') }); }); });
  return out.sort(function(a, b) { return a.y < b.y ? 1 : -1; });
}
// how long a record has stood
function _qxrRecord(q, s) {
  var g = qxGames(q), d = qxData(), ok = function(r) { return (!g.f || g.f(r.m)) && (!q.P.length || q.P.indexOf(r.p) !== -1); }, best = function(L, f) { return L.reduce(function(b, r) { return !b || f(r, b) ? r : b; }, null); }, r, v, who, tt;
  if (/\bseason\b/.test(s)) return null;
  if (/\b(?:partnership|stand)\b/.test(s)) { if (!DETAIL_READY) return qxWait(); r = best(_qxrRows(q, qxDetail().pair).filter(function(x) { return q.P.every(function(p) { return x.a === p || x.b === p; }); }), function(a, b) { return a.runs > b.runs; }); if (r) { v = r.runs + (r.no ? '*' : ''); who = r.a + ' & ' + r.b; tt = 'Highest stand'; } }
  else if (/\b(?:bowling|figures|wickets?)\b/.test(s)) { r = best(d.bowl.filter(ok), function(a, b) { return a.w > b.w || a.w === b.w && a.r < b.r; }); if (r) { v = r.w + '/' + r.r; who = r.p; tt = 'Best bowling'; } }
  else if (/\b(?:win|victory|winning margin)\b/.test(s) && !q.P.length) { r = best(d.res.filter(function(m) { return m.res === 'W' && m.bf && m.rs !== null && m.rc !== null && (!g.f || g.f(m)); }).map(function(m) { return { m: m, v: m.rs - m.rc }; }), function(a, b) { return a.v > b.v; }); if (r) { v = r.v + ' runs'; who = 'Hessle ' + r.m.t + ' XI'; tt = 'Biggest win'; } }
  else if (/\b(?:team|total)\b/.test(s) && !q.P.length) { var low = /\blow/.test(s); r = best(d.res.filter(function(m) { return m.rs !== null && (!low || m.wl >= 10) && (!g.f || g.f(m)); }).map(function(m) { return { m: m, v: m.rs }; }), function(a, b) { return low ? a.v < b.v : a.v > b.v; }); if (r) { v = r.v + '/' + r.m.wl; who = 'Hessle ' + r.m.t + ' XI'; tt = low ? 'Lowest total' : 'Highest total'; } }
  else if (/\b(?:scores?|innings|runs|individual|batting)\b/.test(s)) { r = best(d.bat.filter(ok), function(a, b) { return a.runs > b.runs || a.runs === b.runs && !a.out && b.out; }); if (r) { v = qxRowTxt('bat', r); who = r.p; tt = 'Highest score'; } }
  else return null;
  if (!r) return qxNone(q, g, '*');
  return qxCard({ use: 'P M sup low score tot conds unit ', title: tt, scope: g.w.length ? g.t : '', say: 'It has stood for ' + _qxrAgo(r.m.d) + ', since ' + qxDay(r.m.d) + '.', body: '<div class="hb-tap" data-mc="' + _esc(qxMk(r.m)) + '">' + qxTop(v, who, r.m.t + ' XI ' + qxGameName(r.m), r.p || '') + '</div>', foot: q.P.length === 1 ? qxProfileBtn(q.P[0]) : _hbBtn('Records', 'page', 'records') });
}
function _qxrDays(d) { return Math.round((_isoDay(hbToday()) - _isoDay(d)) / 864e5); }
function _qxrAgo(d) { var n = _qxrDays(d), y = Math.floor(n / 365.25), mo = Math.round(n / 30.44); return n < 1 ? 'less than a day' : n < 60 ? n + (n === 1 ? ' day' : ' days') : n < 700 ? mo + ' months' : y + (y === 1 ? ' year' : ' years'); }
// what happened on this date in other years
function _qxrDay(q) {
  var md = hbToday().slice(5), g = qxGames(q), L = qxData().list.filter(function(m) { return m.d.slice(5) === md && (!g.f || g.f(m)); }).reverse(), dt = _isoDay('2000-' + md).getDate() + ' ' + QX_MO[+md.slice(0, 2) - 1];
  if (!L.length) { var mo = qxData().res.map(function(m) { return m.mo; }), a = Math.min.apply(null, mo), b = Math.max.apply(null, mo); return qxCard({ use: '*', eye: 'ON THIS DAY', title: dt, say: 'No Hessle game on ' + dt + (+md.slice(0, 2) < a || +md.slice(0, 2) > b ? ': the season runs from ' + QX_MO[a - 1] + ' to ' + QX_MO[b - 1] + '.' : ' in the records.'), foot: _hbBtn('All matches', 'page', 'matches') }); }
  var K = new Set(L), top = qxData().bat.filter(function(r) { return K.has(r.m); }).sort(function(a, b) { return b.runs - a.runs; })[0], bb = qxData().bowl.filter(function(r) { return K.has(r.m) && r.w; }).sort(function(a, b) { return b.w - a.w || a.r - b.r; })[0];
  return qxCard({ use: '*', eye: 'ON THIS DAY', title: dt, body: (top ? qxLi('', top.p, qxRowTxt('bat', top), 'best score, ' + qxGameName(top.m), top.p, qxMk(top.m)) : '') + (bb ? qxLi('', bb.p, bb.w + '/' + bb.r, 'best bowling, ' + qxGameName(bb.m), bb.p, qxMk(bb.m)) : '') + qxMore(L.map(function(m) { return m.off ? qxLi('', m.t + ' XI ' + qxGameName(m), 'Abandoned') : _hbGameRow(m.raw); }), 6), foot: _hbBtn('All matches', 'page', 'matches') });
}
// The answer, or null to leave the question to the rest of search
function qxRecall(v) {
  var s = _qxrNorm(v), mw = QX_CANT.some(function(c) { return c[0].test(s); }) ? null : qxMoreWins(s) || qxPhrase(s); if (mw) return mw; var F = _qxrFrame(s), m, r = null; if (!F) return null;
  // "has he ever …" is about whoever was asked about before, which the rest of search knows
  if (/ (?:he|his|him|she|her) /.test(s)) return null;
  if (F.mode !== 'record' && QX_CANT.some(function(c) { return c[0].test(s); })) return null;
  var read = function(t) { var q = qxRead(t); q.rawCore = ' ' + F.core.trim() + ' '; q.text = v; return q; }, bad = function(q, use) { return q.left.length || q.bad || q.which || q.cant || qxUnused(q, use || '').length; }, done = function(r, q) { return { r: r, q: q }; };
  if (/\bby an innings\b/.test(s)) { var qi = qxRead('last win'); return done(qxCard({ use: '*', eye: 'NOT RECORDED', say: 'Our games are one innings a side, so nobody wins or loses by an innings.' }), qi); }
  if (F.mode === 'day' && new RegExp('\\b(?:' + QX_MON + ')\\b').test(F.core)) return null;
  if (F.mode === 'day') { var qd = read(F.core.replace(/\bwhat (?:happened|did we do)\b|\bhappened\b/g, ' ')); return bad(qd, '') ? null : done(_qxrDay(qd), qd); }
  if (F.mode === 'record') { var qr = read(F.core.replace(/\b(?:highest|best|biggest|lowest|top|record|individual|largest|team|score|scores|total|totals|innings|runs|partnership|stand|bowling|figures|win|victory|winning margin|batting|wickets?)\b/g, ' ')); if (bad(qr, 'P ')) return null; r = _qxrRecord(qr, s); return r ? done(r, qr) : null; }
  if (/\b(?:promot\w*|relegat\w*|(?:went|gone|moved|go) (?:up|down))\b/.test(F.core) && F.mode !== 'times') { var ql = read(F.core.replace(/\b(?:got |get |were |was |been )?(?:promot\w*|relegat\w*|(?:went|gone|moved|go) (?:up|down))(?: a division| a league)?\b/g, ' ')); if (bad(ql, '')) return null; r = _qxrMove(ql, F.core); return r ? done(r, ql) : null; }
  if (F.mode === 'since' && /\b(?:won|win) (?:the |a |our )?(?:league|division|title|championship)\b|\bfinished top\b|\bchampions\b/.test(F.core)) {
    var qt = read(F.core.replace(/\b(?:won|win) (?:the |a |our )?(?:league|division|title|championship)\b|\b(?:finished|were) top\b|\b(?:were )?champions\b/, ' ')), T = bad(qt, '') ? null : _qxrTitle(qt); if (!T) return null; if (!T.length) return done(qxCard({ use: '*', eye: 'LEAGUE TABLE', say: 'Not in the tables on record.', foot: _hbBtn('Open the tables', 'page', 'league') }), qt);
    var ys = +hbToday().slice(0, 4) - T[0].y; return done(qxCard({ use: '*', eye: 'LEAGUE TABLE', body: qxTop(ys, ys === 1 ? 'year' : 'years', 'since the ' + T[0].x + ' XI won ' + T[0].d + ' in ' + T[0].y) + T.slice(1).map(function(t) { return qxLi('', t.x + ' XI', t.y, t.d); }).join(''), foot: _hbBtn('Open the tables', 'page', 'league') }), qt); }
  if (F.mode === 'only') { var qo = qxRead('who has ever ' + F.core), ro = qo.left.length || qo.which || qo.bad ? null : qxEventsFor(qo, F.core); return ro ? done(_qxrOnly(ro, qo), qo) : null; }
  // the events only this part knows
  for (var i = 0; i < QXR_EVENTS.length; i++) {
    var E = QXR_EVENTS[i]; m = F.core.match(E[0]); if (!m) continue;
    var rest = F.core.replace(m[0], E[2] ? E[2](m) : ' '); if (E[3]) rest = rest.replace(E[3], ' '); rest = rest.replace(/\bin the same (?:game|match|innings)\b|\bagain\b|\btogether\b/g, ' ');
    var q = read(rest), e = E[1](m, q); if (!e) continue; if (e.detail) { if (!DETAIL_READY) return done(qxWait(), q); if (!(CRICKET_DATA.opp_batting || []).length) return done(qxNoDetail(), q); e = e.get(); }
    if (bad(q, (e.use || '') + 'recent recentMonth tgt own ')) return null;
    return done(_qxrCard(F, q, e), q);
  }
  if (F.mode !== 'since' && F.mode !== 'ever' && !F.ago) return null;
  // anything else search can date: ask it for the last time, and count from there
  var q3 = qxRead('last time ' + F.core); if (q3.left.length || q3.which || q3.bad || q3.cant) return null; var h = qxEventsFor(q3); if (!h) return null; q3.text = v;
  q3.asIs = true; return done(_qxrCard(F, q3, h), q3);
}
// every time the event in an ordinary question happened, from the answers that go by date (they leave it in QX.hit)
function qxEventsFor(q, only) {
  if (only) { q.when = null; q.never = null; q.times = true; q.howmany = null; } QX.hit = null; var fn = [qxEvents, qxLastGame], r = null;
  for (var i = 0; i < fn.length && !r; i++) { QX.gu = {}; QX.hit = null; r = fn[i](q); if (r && (!QX.hit || r.use !== '*' && qxUnused(q, r.use + ' who howmany').length)) r = null; }
  if (!r) return null; var H = QX.hit; return Object.assign({ use: r.use }, H, { L: H.L.slice().sort(function(a, b) { return a.m.i - b.m.i; }) });
}
function _qxrOnly(h, q) {
  var by = {}; h.L.forEach(function(r) { if (r.p) (by[r.p] = by[r.p] || []).push(r); }); var P = Object.keys(by), z;
  if (!P.length) return qxCard({ use: '*', say: 'Nobody has, in the records.' }); z = by[P[0]][by[P[0]].length - 1];
  return qxCard({ use: '*', say: P.length === 1 ? 'Yes, only ' + P[0] + '.' : 'Not just one: ' + P.length + ' players have.', body: P.length === 1 ? '<div class="hb-tap" data-mc="' + _esc(qxMk(z.m)) + '">' + qxTop(h.txt(z), P[0], z.m.t + ' XI ' + qxGameName(z.m), P[0]) + '</div>' : qxMore(P.sort(function(a, b) { return by[b].length - by[a].length; }).map(function(p) { return qxLi('', p, by[p].length + (by[p].length === 1 ? ' time' : ' times'), '', p); }), 6), foot: P.length === 1 ? qxProfileBtn(P[0]) : '' });
}
function _qxrCard(F, q, e) {
  var g = qxGames(q), L = e.L, d = qxData(), z = F.mode === 'first' ? L[0] : L[L.length - 1], subj = e.subj || (q.P.length ? qxJoin(q.P) : q.xi.length ? 'The ' + qxJoin(q.xi) + ' XI' : 'Hessle'), scope = g.w.length ? g.t : '', foot = q.P.length === 1 ? qxProfileBtn(q.P[0]) : _hbBtn('All matches', 'page', 'matches');
  var g0 = qxGames(q, 'res'), pool = d.res.filter(function(m) { return !g0.f || g0.f(m); });
  if (!L.length) { var no = e.no ? e.no : (e.nobody ? 'Nobody has ' + e.nobody : e.what ? subj + (q.P.length === 1 || q.xi.length ? ' has' : ' have') + ' never ' + e.what.replace(/^were /, 'been ') : 'It hasn’t happened') + (q.P.length ? ' in the records.' : ', in ' + _qxN(pool.length) + ' games on record.'); return qxCard({ use: '*', scope: scope, say: (F.mode === 'ever' ? 'No. ' : '') + no, foot: foot }); }
  var say = e.say ? e.say(z) : 'Hessle ' + z.m.t + ' XI ' + ({ W: 'beat', L: 'lost to', T: 'tied with', D: 'drew with', A: 'had an abandoned game against' }[z.m.res] || 'played') + ' ' + qxShort(z.m.o) + ' ' + (_mcMargin(z.m.raw) ? _mcMargin(z.m.raw) + ' ' : '') + 'on ' + qxDay(z.m.d) + '.';
  var txt = e.txt || null, row = function(r) { return txt ? qxLi('', (e.who ? e.who(r) + ' · ' : r.p && q.P.length !== 1 ? r.p + ' · ' : '') + r.m.t + ' XI ' + qxGameName(r.m), txt(r), '', '', qxMk(r.m)) : r.m.off ? qxLi('', r.m.t + ' XI ' + qxGameName(r.m), 'Abandoned') : _hbGameRow(r.m.raw); };
  var others = (F.mode === 'first' ? L.slice(1) : L.slice(0, -1).reverse()), then = others.length ? '<div class="hb-sec" style="padding-left:0">' + (F.mode === 'first' ? 'THEN' : 'BEFORE THAT') + '</div>' + qxMore(others.map(row), 4) : '', times = _qxN(L.length) + (L.length === 1 ? ' time' : ' times'), ago = _qxrAgo(z.m.d) + ' ago';
  if (F.mode === 'since') {
    var n, u = F.unit.replace(/^match(es)?$/, 'games'), P = q.P.length === 1 && !e.them ? q.P[0] : '', after = function(m) { return m.i > z.m.i; }, days = _qxrDays(z.m.d), un, extra = '';
    if (u === 'games' || u === 'innings' || u === 'spells') {
      if (P) { var kind = u === 'games' ? 'play' : u === 'innings' ? 'bat' : 'bowl'; n = d[kind].filter(function(r) { return r.p === P && after(r.m) && !r.m.off; }).length; }
      else { var g1 = qxGames(q, 'res opp ha situ bf'); u = 'games'; n = d.res.filter(function(m) { return after(m) && (!g1.f || g1.f(m)); }).length;
        if (!q.xi.length && !e.them) extra = TEAMS.map(function(t) { var own = L.filter(function(r) { return r.m.t === t; }), y = own[own.length - 1]; if (!y) return ''; var k = d.res.filter(function(m) { return m.t === t && m.i > y.m.i && (!g1.f || g1.f(m)); }).length; return qxLi('', t + ' XI', k + (k === 1 ? ' game' : ' games'), 'since ' + qxGameName(y.m), '', qxMk(y.m)); }).join(''); }
    } else n = { days: days, weeks: Math.floor(days / 7), months: Math.floor(days / 30.44), years: Math.floor(days / 365.25), seasons: d.years.filter(function(y) { return y > z.m.y; }).length }[u];
    un = u === 'innings' ? 'innings' : n === 1 ? u.replace(/s$/, '') : u;
    return qxCard({ use: '*', scope: scope, say: say || '', body: qxTop(_qxN(n), un, 'since ' + qxDay(z.m.d) + (P || q.xi.length || u !== 'games' ? '' : ', counting every XI')) + (extra ? '<div class="hb-sec" style="padding-left:0">EACH XI</div>' + extra : ''), foot: foot });
  }
  var lead = F.mode === 'ever' ? 'Yes, ' + (L.length === 1 ? 'once' : L.length === 2 ? 'twice' : times) + '. ' + (L.length === 1 ? '' : 'Most recently: ') : F.mode === 'times' ? '' : '';
  if (F.mode === 'times') return qxCard({ use: '*', scope: scope, body: qxTop(_qxN(L.length), L.length === 1 ? 'time' : 'times', (e.noun || (e.past ? subj + ' ' + e.past : e.what ? subj + ' ' + e.what : '')) + '') + qxMore(L.slice().reverse().map(row), 5), foot: foot });
  return qxCard({ use: '*', eye: txt ? 'ANSWER' : 'RESULT', scope: scope, say: lead + say + (F.mode === 'first' ? '' : ' That’s ' + ago + '.'), body: (txt && !e.runs ? '' : e.runs ? '' : _hbGameRow(z.m.raw)) + (txt && !e.runs ? row(z) : '') + then, foot: foot });
}
