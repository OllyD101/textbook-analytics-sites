// Turns the site's match data into what a post says. Used by docs/posts.html. Short names come from the pipeline:
// matches: k8 date, k33 XI, k22 opponent, k13 Home/Away, k4 Bat/Field first, k27 W/L/D, k30/k38 ours, k29/k39 theirs
// batting: k5 who, k9 how out, k28 runs, k3 balls, k1 fours, k2 sixes   bowling: k7 who, k23 overs, k17 maidens, k28 runs, k37 wickets
const num = v => v === '-' || v == null || v === '' || isNaN(v) ? null : Number(v);
const FULL_NAME = { 'Sutton': 'Sutton-on-Hull', 'South Cave & Brantingham': 'South Cave' };
const club = n => { const s = String(n).replace(/ C\.?C\.?$/i, '').trim(); return FULL_NAME[s] || s; };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayMonth = d => `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1]}`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
const ORD = { '1st': 0, '2nd': 1, '3rd': 2 };
// A weekend runs Tuesday to Monday, so a bank holiday Monday stays with the days before it
function weekendOf(date) { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 5) % 7); return d.toISOString().slice(0, 10); }
function weekends(data) {
  const by = {}; for (const m of data.matches) (by[weekendOf(m.k8)] = by[weekendOf(m.k8)] || []).push(m);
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
// { word: 'Won'|'Lost'|'Tied'|'', by: 'by 5 wickets', line: 'Hessle won by 5 wickets' }
function outcome(m) {
  const us = num(m.k30), them = num(m.k29), we = num(m.k38), they = num(m.k39), first = m.k4 === 'Bat';
  if (us == null || them == null) return { word: '', by: '', line: '' };
  if (m.k27 === 'D') return us === them ? { word: 'Tied', by: '', line: `Match tied, ${us} each` } : { word: 'Drawn', by: '', line: 'Match drawn' };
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
function resultSpec(m, people) {
  const o = outcome(m);
  return { xi: m.k33, sub: sub(m), word: o.word, by: o.by, opp: club(m.k22), us: total(num(m.k30), m.k38), them: total(num(m.k29), m.k39), people: people.map(p => { const [line, more] = lines(p); return { name: p.name, first: p.first, last: p.last, short: figures(p), line, more }; }) };
}
