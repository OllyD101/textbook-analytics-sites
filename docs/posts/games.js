// Turns the site's match data into what a post says. Used by docs/posts.html. Short names come from the pipeline:
// matches: k8 date, k33 XI, k22 opponent, k13 Home/Away, k4 Bat/Field first, k27 W/L/D, k30/k38 ours, k29/k39 theirs
// batting: k5 who, k9 how out, k28 runs, k3 balls, k1 fours, k2 sixes   bowling: k7 who, k23 overs, k17 maidens, k28 runs, k37 wickets
const num = v => v === '-' || v == null || v === '' || isNaN(v) ? null : Number(v);
const FULL_NAME = { 'Sutton': 'Sutton-on-Hull', 'South Cave & Brantingham': 'South Cave', 'NCCE': 'North Cave Coal Exporters', 'Middleton & ND': 'Middleton & North Dalton', 'Bransholme & Kingswood': 'Bransholme' };
const club = n => { const s = String(n).replace(/ C\.?C\.?$/i, '').replace(/ ?, .*$/, '').trim(); return FULL_NAME[s] || s; };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayMonth = d => `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1]}`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
const ORD = { '1st': 0, '2nd': 1, '3rd': 2 };
// A weekend runs Tuesday to Monday, so a bank holiday Monday stays with the days before it
function weekendOf(date) { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 5) % 7); return d.toISOString().slice(0, 10); }
function weekends(data) {
  const by = {}; for (const m of [...data.matches, ...(data.abandoned || []).map(a => ({ ...a, off: true }))]) (by[weekendOf(m.k8)] = by[weekendOf(m.k8)] || []).push(m);
  return Object.keys(by).sort().map(k => ({ key: k, games: by[k].sort((a, b) => ORD[a.k33] - ORD[b.k33] || (a.k8 < b.k8 ? -1 : 1)) }));
}
function weekendTitle(w) {
  const days = [...new Set(w.games.map(g => g.k8))].sort(), y = days[0].slice(0, 4);
  if (days.length === 1) return `${dayMonth(days[0])} ${y}`;
  const same = days.every(d => d.slice(5, 7) === days[0].slice(5, 7)), list = days.map((d, i) => same && i < days.length - 1 ? String(+d.slice(8)) : dayMonth(d));
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]} ${y}`;
}
const gameId = m => `${m.k8}|${m.k33}|${m.k22}`;
const at = m => (m.k13 === 'Away' ? 'at ' : 'v ') + club(m.k22);
const sub = m => `${at(m)}, ${dayMonth(m.k8)}`;
const total = (r, w) => r == null ? '' : num(w) === 10 || w == null ? String(r) : `${r}/${w}`;
// { word: 'Won'|'Lost'|'Tied'|'Drawn'|'Off'|'', by: 'by 5 wickets', line: 'Hessle won by 5 wickets' }
function outcome(m) {
  if (m.off) return { word: 'Off', by: '', line: 'Match off' }; const us = num(m.k30), them = num(m.k29), we = num(m.k38), they = num(m.k39), first = m.k4 === 'Bat';
  if (us == null || them == null) return { word: '', by: '', line: '' };
  if (m.k27 === 'D') return us === them ? { word: 'Tied', by: `${us} each`, line: `Match tied, ${us} each` } : { word: 'Drawn', by: '', line: 'Match drawn' };
  const won = m.k27 === 'W', runs = Math.abs(us - them), left = won ? 10 - we : 10 - they, by = (won ? first : !first) ? (runs ? 'by ' + plural(runs, 'run') : '') : (left > 0 && left <= 10 ? 'by ' + plural(left, 'wicket') : '');
  return { word: won ? 'Won' : 'Lost', by, line: `${won ? 'Hessle' : club(m.k22)} won ${by}`.trim() };
}
// Everyone who played, best first. Each: { name, first, last, runs, balls, notOut, fours, sixes, wickets, conceded, overs, maidens, motm, rating }
function performers(data, m) {
  const P = {}, mine = r => r.k8 === m.k8 && r.k33 === m.k33 && r.k22 === m.k22, get = n => P[n] = P[n] || { name: n, first: n.split(' ')[0], last: n.split(' ').slice(1).join(' ') || n };
  for (const b of data.batting) if (mine(b)) { const p = get(b.k5), r = num(b.k28); if (r != null) Object.assign(p, { runs: r, balls: b.BallsEstimated ? null : num(b.k3), notOut: /not out/i.test(b.k9), fours: num(b.k1) || 0, sixes: num(b.k2) || 0, known: num(b.k1) != null }); }
  for (const b of data.bowling) if (mine(b)) Object.assign(get(b.k7), { wickets: num(b.k37) || 0, conceded: num(b.k28), overs: num(b.k23), maidens: num(b.k17) || 0 });
  for (const f of data.fielding || []) if (mine(f) && f.k12) get(f.k12);
  const star = (data.motm || []).find(mine); if (star && P[star.k16]) { P[star.k16].motm = true; P[star.k16].rating = star.Rating; }
  return Object.values(P).map(p => Object.assign(p, { worth: (p.runs || 0) + (p.notOut && p.runs ? 5 : 0) + (p.wickets || 0) * 20 - (p.wickets ? (p.conceded || 0) * .1 : 0) + (p.motm ? 1000 : 0) })).sort((a, b) => b.worth - a.worth);
}
const batWords = p => p.runs == null ? '' : p.runs + (p.notOut ? ' not out' : '');
const ballWords = p => p.overs == null ? '' : `${p.wickets} for ${p.conceded}`;
// '5 for 44', '85 not out' or '38 not out, 4 for 36': only what's worth saying
function figures(p) {
  const bat = p.runs != null && (p.runs >= 20 || !(p.wickets >= 1) || p.runs * 1 > p.wickets * 20), ball = p.overs != null && (p.wickets >= 2 || p.wickets >= 1 && !(p.runs >= 20));
  return [bat && batWords(p), ball && ballWords(p)].filter(Boolean).join(', ') || batWords(p) || ballWords(p) || '';
}
const boundaries = p => [p.fours && plural(p.fours, 'four'), p.sixes && plural(p.sixes, 'six', 'sixes')].filter(Boolean).join(' and ');
// Two lines for a post with one player on it
function lines(p) {
  const bat = p.runs >= 20 || p.overs == null || !p.wickets, ball = p.overs != null && p.wickets > 0, over = p.overs == null ? '' : `${plural(p.overs, 'over')}${p.maidens ? ', ' + plural(p.maidens, 'maiden') : ''}`;
  if (bat && ball && p.wickets >= 2) return [batWords(p) + (p.balls ? ` from ${p.balls}` : ''), ballWords(p)];
  if (ball && !(p.runs >= 20 && p.runs > p.wickets * 20)) return [ballWords(p), over];
  return [batWords(p) + (p.balls ? ` from ${plural(p.balls, 'ball')}` : ''), boundaries(p)];
}
// Who goes on a result: anyone who stood out, up to three, and always at least the best one
function standouts(list, has) {
  const can = list.filter(p => has(p.name) && figures(p)), good = can.filter(p => p.motm || p.runs >= 30 || p.wickets >= 3);
  return (good.length ? good : can.slice(0, 1)).slice(0, 3);
}
// Which Man of the Match designs suit what he did, best first
function motmDesigns(p, m) {
  const out = [], n = num(m.k39), runs = num(m.k30), bats = (p.runs || 0) >= 15 && runs, bowls = (p.wickets || 0) >= 1 && n >= p.wickets, b = (p.fours || 0) + (p.sixes || 0);
  const ball = bowls ? ['bridge', 'dots'] : [], bat = bats ? (p.known && b >= 5 ? (p.sixes >= 3 || p.runs < 50 ? ['rays', 'ring'] : ['ring', 'rays']) : ['ring']) : [];
  return out.concat((p.runs || 0) > (p.wickets || 0) * 20 ? [...bat, ...ball] : [...ball, ...bat]);
}
function motmSpec(p, m, design) {
  const t = { '1st': 'red', '2nd': 'blue', '3rd': 'green' }[m.k33], bat = design === 'ring' || design === 'rays', many = p.wickets !== 1, balls = p.balls ? ` ${plural(p.balls, 'ball')}` : '';
  const l3 = design === 'dots' ? `The ${t} ${many ? 'dots are his wickets' : 'dot is his wicket'}` : design === 'bridge' ? `The ${t} ${many ? 'lines are his wickets' : 'line is his wicket'}`
    : design === 'ring' ? `${p.runs} of our ${num(m.k30)} runs, in ${t}.${balls}` : p.sixes ? `${p.fours ? plural(p.fours, 'four') + ', and ' : ''}${plural(p.sixes, 'six', 'sixes')} in ${t}.${balls}` : `${plural(p.fours, 'four')}.${balls}`;
  const also = bat ? (p.wickets >= 2 ? `. He also took ${ballWords(p)}` : '') : (p.runs >= 20 ? `. He also made ${batWords(p)}` : '');
  return { xi: m.k33, design, first: p.first, last: p.last, figure: bat ? String(p.runs) : ballWords(p), notOut: bat && p.notOut, l1: `${m.k33} XI ${sub(m)}`, l2: outcome(m).line, l3: l3.replace(/\.$/, '') + also, wickets: num(m.k39), his: p.wickets, runs: num(m.k30), hisRuns: p.runs, fours: p.fours, sixes: p.sixes };
}
// Won chasing with fewer runs than they made, or lost the other way: the target must have come down for rain
const shortened = m => { const o = outcome(m).word, us = num(m.k30), them = num(m.k29); return o === 'Won' && us < them || o === 'Lost' && us > them; };
function resultSpec(m, people, rain = shortened(m)) {
  const o = outcome(m);
  return { xi: m.k33, sub: sub(m) + (rain ? ', rain-reduced' : ''), word: o.word, by: o.by, opp: club(m.k22), us: total(num(m.k30), m.k38), them: total(num(m.k29), m.k39), people: people.map(p => { const [line, more] = lines(p); return { name: p.name, first: p.first, last: p.last, short: figures(p), line, more }; }) };
}

/* ---------- a match off ---------- */
// m.own is one typed in on the page before it's on Play-Cricket.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function offSpec(m) { return { xi: m.k33, sub: m.k22 ? sub(m) : dayMonth(m.k8), word: 'Match off', line: m.own ? 'Called off' : 'Abandoned', day: `${DAYS[new Date(m.k8 + 'T12:00:00Z').getUTCDay()]} ${dayMonth(m.k8)}`, opp: m.k22 ? club(m.k22) : '' }; }

/* ---------- before the game ---------- */
// Where each club plays [lat, lon], as on the site's weather (frontend/src/292-weather.js)
const GROUNDS = { 'NCCE': [53.775, -0.36], 'Cottingham CC': [53.781, -0.414], 'Sutton': [53.783, -0.3], 'Beverley Town': [53.842, -0.43], 'Welton CC': [53.733, -0.553], 'Driffield Town': [54.006, -0.443], 'Hull Zingari': [53.765, -0.375], 'Patrington CC': [53.684, -0.012], 'South Holderness': [53.745, -0.215], 'Kirkella CC': [53.753, -0.468], 'North Ferriby': [53.721, -0.507], 'Brandesburton CC': [53.912, -0.3], 'Gilberdyke': [53.749, -0.735], 'Middleton & ND': [53.928, -0.567], 'Humbleton': [53.789, -0.145], 'Hornsea CC': [53.911, -0.168], 'Walkington': [53.817, -0.497], 'Newport CC': [53.76, -0.7], 'Skirlaugh': [53.84, -0.27], 'Pelican CC': [53.75, -0.33], 'Drax CC': [53.733, -0.988], 'Hutton Cranswick': [53.956, -0.437], 'Eastrington CC': [53.774, -0.787], 'Carlton Towers CC': [53.708, -1.032], 'Cherry Burton CC': [53.861, -0.502], 'Dalton Holme': [53.893, -0.537], 'Swanland': [53.741, -0.494], 'Hull Strikers CC': [53.76, -0.35], 'Goole Town CC': [53.703, -0.877], 'North Dalton CC': [53.957, -0.583], 'Old Hymerians CC': [53.766, -0.38], 'Airmyn CC': [53.722, -0.9], 'South Cave & Brantingham CC': [53.77, -0.598], 'Hull CC': [53.77, -0.38], 'Hill Top CC': [53.75, -0.4], 'Roos CC': [53.751, -0.04], 'Bransholme': [53.795, -0.325], 'Londesborough Park CC': [53.89, -0.68], 'East Halton CC': [53.66, -0.3], 'Hensall CC': [53.7, -1.11], 'Middleton on the Wolds CC': [53.931, -0.564], 'Newland CC, Yorks': [53.775, -0.365], 'Skidby CC': [53.79, -0.465], 'Pocklington CC': [53.93, -0.778], 'Filey CC': [54.21, -0.289], 'Nafferton CC': [54.017, -0.388], 'Fenner CC': [53.745, -0.27], 'Leven CC': [53.89, -0.312], 'North Cave CC': [53.784, -0.647] };
const groundOf = name => { const k = Object.keys(GROUNDS).find(g => club(g) === club(name)); return k ? GROUNDS[k] : null; };
// docs/fixtures.csv: Date (DD/MM/YYYY or YYYY-MM-DD), XI, Opponent, Home/Away and maybe Time, in any order
function parseFixtures(csv) {
  const rows = String(csv || '').split(/\r?\n/).map(l => l.split(',').map(v => v.replace(/^\uFEFF/, '').replace(/^"|"$/g, '').trim())), head = (rows.shift() || []).map(t => t.toLowerCase()), col = re => head.findIndex(t => re.test(t)), [d, x, o, a, t] = [/date/, /^xi|team/, /oppo/, /home|away|venue/, /time|start/].map(col);
  return d < 0 || x < 0 || o < 0 ? [] : rows.map(r => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(r[d] || ''), k33 = (r[x] || '').replace(/\s*xi$/i, ''); return { k8: m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : r[d] || '', k33, k22: r[o] || '', k13: /^a/i.test(r[a] || '') ? 'Away' : 'Home', time: /^\d{1,2}[:.]\d\d$/.test(r[t] || '') ? r[t].replace('.', ':') : '' }; }).filter(g => /^\d{4}-\d\d-\d\d$/.test(g.k8) && g.k33 in ORD && g.k22);
}
// The next weekend with a game in it
function comingUp(list, today) { const left = list.filter(g => g.k8 >= today), key = left.map(g => weekendOf(g.k8)).sort()[0]; return left.filter(g => weekendOf(g.k8) === key).sort((a, b) => ORD[a.k33] - ORD[b.k33] || (a.k8 < b.k8 ? -1 : 1)).slice(0, 4); }
const clock = t => { const m = /^(\d{1,2}):(\d\d)$/.exec(t || ''); return m ? `${(+m[1] + 11) % 12 + 1}${m[2] === '00' ? '' : '.' + m[2]}${+m[1] < 12 ? 'am' : 'pm'}` : ''; };
const dayOf = d => DAYS[new Date(d + 'T12:00:00Z').getUTCDay()];
function matchSpec(g) { const away = g.k13 === 'Away', when = [`${dayOf(g.k8)} ${dayMonth(g.k8)}`, clock(g.time)].filter(Boolean).join(', '); return { xi: g.k33, away, opp: club(g.k22), line: away ? `${g.k33} XI, ${when}` : when, ground: away ? groundOf(g.k22) : null }; }
const SHORT = ['JAN', 'FEB', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUG', 'SEPT', 'OCT', 'NOV', 'DEC'];
function aheadSpec(games) { return { month: SHORT[+games.map(g => g.k8).sort()[0].slice(5, 7) - 1], top: 'THIS', big: 'WEEKEND', games: games.map(g => ({ xi: g.k33, opp: club(g.k22), when: [`${dayOf(g.k8).slice(0, 3)} ${+g.k8.slice(8)}`, g.k13.toLowerCase(), clock(g.time)].filter(Boolean).join(', ') })) }; }

/* ---------- the weekend ---------- */
function tally(games) { const o = games.map(g => outcome(g).word); return [['Won', 'won'], ['Lost', 'lost'], ['Tied', 'tied'], ['Drawn', 'drawn'], ['Off', 'off']].map(([w, t]) => { const n = o.filter(x => x === w).length; return n ? `${n} ${t}` : ''; }).filter(Boolean).join(', '); }
// people: one for each game, or null
function weekSpec(w, games, people, rain = shortened) {
  return { title: 'THE WEEKEND', dates: weekendTitle(w).replace(/ \d{4}$/, ''), sum: tally(games), games: games.map((m, i) => { const o = outcome(m), p = people[i]; return { xi: m.k33, where: at(m) + (!m.off && rain(m) ? ', rain-reduced' : ''), word: m.off ? 'Match off' : o.word, by: o.by, us: m.off ? '' : total(num(m.k30), m.k38), them: m.off ? '' : total(num(m.k29), m.k39), name: p ? p.name : '', short: p ? figures(p) : '' }; }) };
}

/* ---------- five wickets or more ---------- */
const hauls = list => list.filter(p => p.wickets >= 5);
const COUNT = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const ordinal = n => COUNT[n] || `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'}`;
function haulSpec(data, m, p) {
  const mine = data.bowling.filter(b => b.k7 === p.name), n = mine.filter(b => num(b.k37) >= 5 && (b.k8 < m.k8 || b.k8 === m.k8 && b.k33 === m.k33)).length, name = small(p.wickets);
  // scorecards from before 2017 are patchy, so nobody from back then is told it's his first, or his tenth
  const old = [...mine, ...data.batting.filter(b => b.k5 === p.name)].some(b => b.k8 < '2017');
  return { xi: m.k33, sub: sub(m), word: name[0].toUpperCase() + name.slice(1), under: 'wickets', first: p.first, last: p.last, stats: [[p.conceded, p.conceded === 1 ? 'run' : 'runs'], [p.overs, 'overs'], [p.maidens, p.maidens === 1 ? 'maiden' : 'maidens']], line: `${ballWords(p)} from ${plural(p.overs, 'over')}`, more: old ? outcome(m).line : `His ${ordinal(n)} five-wicket haul for Hessle` };
}

/* ---------- a hundred: drawn like five wickets ---------- */
function hundredSpec(data, m, p) {
  const mine = data.batting.filter(b => b.k5 === p.name), n = mine.filter(b => num(b.k28) >= 100 && (b.k8 < m.k8 || b.k8 === m.k8 && b.k33 === m.k33)).length, old = [...mine, ...data.bowling.filter(b => b.k7 === p.name)].some(b => b.k8 < '2017');
  return { xi: m.k33, sub: sub(m), word: String(p.runs), under: p.notOut ? 'not out' : 'runs', first: p.first, last: p.last, stats: [p.balls && [p.balls, 'balls'], p.known && [p.fours, p.fours === 1 ? 'four' : 'fours'], p.known && p.sixes ? [p.sixes, p.sixes === 1 ? 'six' : 'sixes'] : p.balls && [Math.round(p.runs / p.balls * 100), 'strike rate']].filter(Boolean), cols: p.sixes ? [0, 138, 250] : [0, 128, 222],
    line: outcome(m).line, more: old ? `${batWords(p)} in our ${inFull(m)}` : `His ${ordinal(n)} hundred for Hessle` };
}
const inFull = m => num(m.k38) === 10 || m.k38 == null ? String(num(m.k30)) : `${num(m.k30)} for ${m.k38}`;

/* ---------- a partnership, and how we made it (stands: this game's rows from data-detail.json's partnerships) ---------- */
// k49 which wicket, k28 runs, k52 and k53 who, k54 still going at the end
const bigStand = stands => { const b = stands.slice().sort((a, c) => c.k28 - a.k28)[0]; return b && b.k28 >= 75 ? b : null; };
function standSpec(m, s) {
  const who = n => ({ name: n, first: n.split(' ')[0], last: n.split(' ').slice(1).join(' ') || n });
  return { xi: m.k33, sub: sub(m), figure: String(s.k28), stand: `${ordinal(s.k49)}-wicket stand`, line: `${s.k54 ? 'unbroken, in our' : 'in a total of'} ${inFull(m)}`, people: [who(s.k52), who(s.k53)] };
}
const madeIt = (m, stands) => num(m.k30) >= 200 && stands.length > 2 && stands.reduce((t, s) => t + s.k28, 0) === num(m.k30);
function madeSpec(m, stands) {
  const names = [...new Set(stands.flatMap(s => [s.k52, s.k53]))], last = n => n.split(' ').slice(1).join(' ') || n, short = n => names.filter(o => last(o) === last(n)).length > 1 ? `${n[0]} ${last(n)}` : last(n), top = Math.max(...stands.map(s => s.k28)), o = outcome(m);
  return { xi: m.k33, big: String(num(m.k30)), head: 'HOW WE MADE', total: inFull(m).toUpperCase(), l1: `Every stand from our innings ${at(m)},`, l2: `${dayMonth(m.k8)}. ${o.word === 'Won' || o.word === 'Lost' ? `${o.word} ${o.by}` : o.line}.`, stands: stands.slice().sort((a, b) => a.k49 - b.k49).map(s => ({ runs: s.k28, who: `${short(s.k52)}, ${short(s.k53)}`, hi: s.k28 >= 100 || s.k28 === top })) };
}

/* ---------- a winning run ---------- */
// Wins in a row for that XI up to and including this game, this season. A match off doesn't end a run.
function winningRun(data, m) {
  const year = m.k8.slice(0, 4), games = data.matches.filter(g => g.k33 === m.k33 && g.k8.slice(0, 4) === year && g.k8 <= m.k8 && outcome(g).word).sort((a, b) => a.k8 < b.k8 ? -1 : 1); let n = 0;
  while (n < games.length && games[games.length - 1 - n].k27 === 'W') n++; return { games, n };
}
function runSpec(m, r) {
  const n = r.n, word = small(n).toUpperCase(), show = r.games.slice(-Math.min(n, n > 5 ? 7 : 5));
  return { xi: m.k33, big: word, head: `${word} WINS`, tail: 'IN A ROW', key: 'One line a game, a solid dot for a win', games: r.games.map((g, i) => ({ won: g.k27 === 'W', hi: i >= r.games.length - n })), wins: show.map(g => ({ opp: n > 5 ? club(g.k22).replace(/ Park$/, '') : club(g.k22), by: outcome(g).by })) };
}

/* ---------- a season ---------- */
// Everyone's season, most first: { name, kind: 'runs'|'wickets', year, n, xi, games: [{ n, out, conceded }] }. Every team counts together.
const SEASON = { runs: 100, wickets: 10 };
function seasons(data, year, kind) {
  const P = {}, bat = kind === 'runs';
  for (const r of bat ? data.batting : data.bowling) {
    const name = bat ? r.k5 : r.k7, n = num(bat ? r.k28 : r.k37); if (r.k8.slice(0, 4) !== year || !name || name === 'Unsure' || (bat ? n == null : num(r.k23) == null)) continue;
    const p = P[name] = P[name] || { name, kind, year, n: 0, games: [], in: {} }; p.n += n || 0; p.in[r.k33] = (p.in[r.k33] || 0) + 1;
    p.games.push({ date: r.k8, n: n || 0, notOut: bat && /not out/i.test(r.k9), conceded: num(r.k28), fours: bat ? num(r.k1) : null });
  }
  return Object.values(P).filter(p => p.n >= SEASON[kind]).map(p => ({ ...p, xi: Object.keys(p.in).sort((a, b) => p.in[b] - p.in[a] || ORD[a] - ORD[b])[0], games: p.games.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0) })).sort((a, b) => b.n - a.n || a.games.length - b.games.length);
}
function seasonSpec(p) {
  const bat = p.kind === 'runs', [first, ...rest] = p.name.split(' '), g = p.games, top = Math.max(...g.map(x => x.n)), ink = { '1st': 'Red', '2nd': 'Blue', '3rd': 'Green' }[p.xi], mark = (bat ? [50, 40, 30] : [5, 4, 3]).find(v => top >= v) || 0, best = g.filter(x => x.n === top), sum = k => g.reduce((t, x) => t + (x[k] || 0), 0);
  const outs = g.filter(x => !x.notOut).length, fours = g.every(x => x.fours != null) && sum('fours');
  const stats = bat ? [`${g.length} innings, ${p.year}`, fours ? plural(fours, 'four') : outs ? `${(p.n / outs).toFixed(1)} average` : 'never out', `best ${top}${best.some(x => x.notOut) ? ' not out' : ''}`]
    : [`${plural(g.length, 'game')}, ${p.year}`, `${(sum('conceded') / p.n).toFixed(1)} average`, `best ${top} for ${Math.min(...best.map(x => x.conceded))}`];
  const say = bat ? String(mark) : small(mark), none = !bat && g.some(x => !x.n);
  return { xi: p.xi, kind: p.kind, first, last: rest.join(' ') || first, figure: String(p.n), word: p.kind, s1: stats[0], s2: stats[1], s3: stats[2], marks: g.map(x => ({ n: x.n, hi: !!mark && x.n >= mark })),
    l1: bat ? 'One line an innings, longer for more runs' : 'One dot a wicket, one line a game', l2: [mark && `${ink}${bat ? ' is' : ':'} ${say} or more`, none && 'Hollow: none'].filter(Boolean).join('. ') };
}

/* ---------- milestones ---------- */
// Games are counted as on the rest of the site: anywhere on the scorecard, or on the team sheet of an abandoned or old game.
const MILE = { games: { step: 50, one: 'GAMES', near: 1 }, runs: { step: 1000, one: 'RUNS', near: 50 }, wickets: { step: 50, one: 'WICKETS', near: 3 }, catches: { step: 50, one: 'CATCHES', near: 2 } };
const commas = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
// { hit: [{ name, kind, n, date, xi, opp, away, runs, notOut }], now: { name: { games, runs, wickets, catches, last } } }, oldest first
function milestones(data) {
  const P = {}, add = (name, r, fn) => { if (!name || name === 'Unsure' || !r.k8 || !r.k33) return; const g = (P[name] = P[name] || {}), k = r.k8 + '|' + (ORD[r.k33] || 0), e = g[k] = g[k] || { date: r.k8, xi: r.k33, opp: r.k22, away: r.k13 === 'Away', games: 1, runs: 0, wickets: 0, catches: 0 }; if (fn) fn(e); };
  for (const b of data.batting) add(b.k5, b, e => { const r = num(b.k28); if (r != null) { e.runs += r; e.bat = r; e.notOut = /not out/i.test(b.k9); } });
  for (const b of data.bowling) add(b.k7, b, e => { e.wickets += num(b.k37) || 0; });
  for (const f of data.fielding || []) add(f.k12, f, e => { if (/^caught$/i.test(f.k9)) e.catches++; });
  for (const f of data.keeping || []) add(f.k15, f, e => { if (/^caught$/i.test(f.k9)) e.catches++; });
  for (const a of data.appearances || []) add(a.Player, a);
  const hit = [], now = {};
  for (const name of Object.keys(P)) {
    const t = { games: 0, runs: 0, wickets: 0, catches: 0, last: '' };
    for (const k of Object.keys(P[name]).sort()) { const e = P[name][k]; for (const kind of Object.keys(MILE)) { const was = t[kind], s = MILE[kind].step; t[kind] += e[kind]; if (Math.floor(t[kind] / s) > Math.floor(was / s)) hit.push({ name, kind, n: Math.floor(t[kind] / s) * s, date: e.date, xi: e.xi, opp: e.opp, away: e.away, bat: e.bat, notOut: e.notOut }); } t.last = e.date; }
    now[name] = t;
  }
  return { hit: hit.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : ORD[a.xi] - ORD[b.xi]), now };
}
// Who could reach one next game, of everyone who played this season or last
function nearly(now, latest) {
  const since = String(+latest.slice(0, 4) - (+latest.slice(5, 7) < 4 ? 1 : 0)), out = [];
  for (const [name, t] of Object.entries(now)) if (t.last >= since) for (const kind of Object.keys(MILE)) { const s = MILE[kind].step, n = Math.floor(t[kind] / s) * s + s, left = n - t[kind]; if (left <= MILE[kind].near) out.push({ name, kind, n, left }); }
  return out.sort((a, b) => a.left / MILE[a.kind].near - b.left / MILE[b.kind].near || b.n - a.n);
}
const mileId = e => `${e.name}|${e.kind}|${e.n}`;
function mileSpec(e) {
  const where = `${e.away ? 'at' : 'v'} ${club(e.opp)}, ${dayMonth(e.date)}`, [first, ...rest] = e.name.split(' ');
  return { xi: e.xi, big: commas(e.n), word: MILE[e.kind].one, first, last: rest.join(' ') || first, line: e.kind === 'runs' && e.bat >= 50 ? `Reached with ${e.bat}${e.notOut ? ' not out' : ''} ${where}` : `Reached ${where}` };
}

/* ---------- league tables ---------- */
const PLACE = ['', 'FIRST', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH', 'SIXTH', 'SEVENTH', 'EIGHTH', 'NINTH', 'TENTH', 'ELEVENTH', 'TWELFTH', 'THIRTEENTH', 'FOURTEENTH', 'FIFTEENTH', 'SIXTEENTH', 'SEVENTEENTH', 'EIGHTEENTH', 'NINETEENTH', 'TWENTIETH'];
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'TH' : ['TH', 'ST', 'ND', 'RD'][n % 10] || 'TH');
const small = n => ['nought', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n] || String(n);
// The table for an XI in a season, or null: none kept, none started, or from before the points were kept properly
function leagueTable(league, year, xi) {
  const t = ((league.history || {})[year] || {})[xi], us = t && t.rows.find(r => r.isHessle); if (!us || !(us.P > 0) || +year < 2022) return null;
  return { year, xi, rows: t.rows, us, division: t.division_name, done: t.rows.every(r => !r.rem) };
}
// Twelve clubs at most, with Hessle among them
function tableWindow(rows) { if (rows.length <= 13) return rows; const i = rows.findIndex(r => r.isHessle), from = Math.max(0, Math.min(rows.length - 12, i - 6)); return rows.slice(from, from + 12); }
function tableSpec(t) {
  const u = t.us, cap = s => s[0].toUpperCase() + s.slice(1), at = r => u.pts === r.pts ? `level with ${club(r.short)}` : `${small(r.pts - u.pts)} behind ${club(r.short)}`, above = t.rows.filter(r => r.pos < u.pos).slice(-2).reverse(), under = t.rows.find(r => r.pos === u.pos + 1);
  const gap = above.length === 2 && above[0].pts === above[1].pts ? `${at(above[0])} and ${club(above[1].short)}` : above.length ? above.map(at).join(', ') : under ? (u.pts === under.pts ? `level with ${club(under.short)}` : `${small(u.pts - under.pts)} clear of ${club(under.short)}`) : '', when = t.done ? 'final table' : `after ${plural(u.P, 'game')}`;
  return { xi: t.xi, pos: u.pos, place: nth(u.pos), rows: tableWindow(t.rows).map(r => ({ pos: r.pos, name: club(r.short), P: r.P, W: r.W, L: r.L, pts: r.pts, us: r.isHessle })), caption: `${t.division.replace(/^Y&DSCL /, '')}, ${when}`, division: t.division.replace(/^Y&DSCL /, ''), head: t.done ? 'FINISHED' : `AFTER ${plural(u.P, 'GAME')}`.replace('GAMEs', 'GAMES'), word: PLACE[u.pos] || nth(u.pos), line: `${plural(u.pts, 'point')}.`, gap: gap && cap(gap) + '.' };
}

/* ---------- the caption to paste beside a post ---------- */
// d: the draft (docs/posts/app.js), s: its spec with any changed wording, rain: this game was shortened
function captionFor(d, s, rain) {
  const m = d.m, team = `Hessle ${s.xi} XI`, game = m && m.k22 && `${m.k33} XI ${sub(m)}`, stop = t => t && !/[.!?]$/.test(t) ? t + '.' : t || '', join = (...l) => l.flat().filter(Boolean).join('\n'), man = `${s.first} ${s.last}`;
  const did = (word, by, where, opp) => word === 'Tied' ? `tied with ${opp}, ${by}` : word === 'Drawn' ? `drew with ${opp}` : word === 'Won' || word === 'Lost' ? [word.toLowerCase(), by, where].filter(Boolean).join(' ') : `${where}: match off`;
  const para = (...p) => p.filter(Boolean).join('\n\n');
  if (d.kind === 'result') return para(join(stop(`${team} ${did(s.word, s.by, at(m), s.opp)}`), stop(`Hessle ${s.us}, ${s.opp} ${s.them}`) + (rain ? ' Rain-reduced.' : '')), join(s.people.map(p => `${p.name} ${s.people.length === 1 ? [p.line, p.more].filter(Boolean).join(', ') : p.short}`)));
  if (d.kind === 'motm') return para(stop(`Man of the Match: ${man}`), join(stop(`${figures(d.all.find(p => p.name === d.people[0]))} for the ${game}`), stop(s.l2)));
  if (d.kind === 'five') return para(stop(`${man}: ${s.line}`), join(stop(game), stop(s.more)));
  if (d.kind === '100') return para(stop(`${man}: ${s.word}${s.under === 'not out' ? ' not out' : ''}${d.p.balls ? ` from ${plural(d.p.balls, 'ball')}` : ''}`), join(stop(game), stop(s.line)));
  if (d.kind === 'stand') return para(stop(`${s.people.map(p => p.name).join(' and ')}: a ${s.stand} of ${s.figure}, ${s.line}`), stop(game));
  if (d.kind === 'made') return para(stop(`How we made ${inFull(m)}`), join(stop(game), stop(outcome(m).line)));
  if (d.kind === 'run') return para(stop(`${s.head[0] + s.head.slice(1).toLowerCase()} ${s.tail.toLowerCase()} for ${team}`), join(s.wins.map(w => [w.opp, w.by].filter(Boolean).join(' '))));
  if (d.kind === 'off') return para(stop(`${s.word}: ${team}${m.k22 ? ' ' + at(m) : ''}, ${s.day}`), stop(s.line) === 'Called off.' || stop(s.line) === 'Abandoned.' ? '' : stop(s.line));
  if (d.kind === 'week') return para(stop(`The weekend, ${s.dates}`), join(s.games.map(g => { const opp = g.where.replace(/^(v|at) /, '').replace(/, rain-reduced$/, ''); return !g.us ? stop(`${g.xi} XI ${g.where}: match off`) : [stop(`${g.xi} XI ${did(g.word, g.by, g.where, opp)}`), stop(`${g.us} to ${g.them}`), g.name && stop(`${g.name} ${g.short}`)].filter(Boolean).join(' '); })));
  if (d.kind === 'mile') return para(stop(`${s.big} ${d.e.kind} for ${man}`), stop(s.line));
  if (d.kind === 'season') return para(stop(`${man}: ${s.figure} ${s.word} in ${d.p.year}`), stop([s.s1.replace(/, \d{4}$/, ''), s.s2, s.s3].filter(Boolean).join(', ')));
  if (d.kind === 'table') return para(stop(`${team}${d.t.done ? ' finished' : ':'} ${s.word.toLowerCase()} in ${s.division}${d.t.done ? '' : `, ${s.head.toLowerCase()}`}`), [stop(s.line), s.gap].filter(Boolean).join(' '));
  if (d.kind === 'game') return stop(`${team} ${s.away ? 'at' : 'v'} ${s.opp}${s.away ? '' : ' at home'}, ${s.line.replace(/^\d\w\w XI, /, '')}`);
  if (d.kind === 'ahead') return para(`${s.top[0] + s.top.slice(1).toLowerCase()} ${s.big.toLowerCase()}:`, join(s.games.map(g => `${g.xi} XI v ${g.opp}, ${g.when}`)));
  return '';
}
