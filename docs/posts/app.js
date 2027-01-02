// The post maker's screens: signing in, the weekend's posts, checking one, and the photos. Needs games.js, draw.js and photos.js.
const $ = id => document.getElementById(id), main = $('main');
// h('button', { class: 'pill', onclick }, 'Save'): words always go in as text, never as code
function h(tag, a, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(a || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'value' || k === 'checked' || k === 'disabled') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat(9).filter(k => k != null && k !== false)); return e;
}
const ICONS = { tick: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', share: '<path d="M12 15V3M8 7l4-4 4 4M5 11v9h14v-9"/>', save: '<path d="M12 4v11M8 11l4 4 4-4M5 20h14"/>', camera: '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.4"/>', bridge: '<path d="M1 18h22M12 3v18M1 14C7 12 10 8 12 4c2 4 5 8 11 10M6 12v6M18 12v6"/>', dots: '<circle cx="12" cy="13" r="3"/><g fill="currentColor" stroke="none"><circle cx="3.5" cy="15" r="1.4"/><circle cx="5" cy="8" r="1.4"/><circle cx="10" cy="3.8" r="2"/><circle cx="15" cy="4" r="2"/><circle cx="19.5" cy="8.5" r="2"/><circle cx="20.5" cy="15" r="1.4"/></g>', ring: '<circle cx="12" cy="12" r="9" stroke-dasharray="1.6 1.9" stroke-width="3.4"/>', rays: '<path d="M12 17L3 13M12 17L6 6M12 17V4M12 17l6-11M12 17l9-4"/>' };
function icon(n, size = 18) { const s = h('span', { 'aria-hidden': 'true', style: 'display:inline-flex' }); s.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>`; return s; }
const COLOURS = { '1st': '#c8202f', '2nd': '#3d7fe0', '3rd': '#2fa35a' }, DESIGN = { bridge: 'Bridge', dots: 'Dots', ring: 'Ring', rays: 'Sixes' };
const S = { ahead: [], data: null, league: {}, miles: null, weeks: [], week: 0, screen: 'home', post: null, drafts: {}, thumbs: {} };
let saidTimer; function say(t) { clearTimeout(saidTimer); $('said').replaceChildren(h('p', {}, t)); saidTimer = setTimeout(() => $('said').replaceChildren(), 4000); }
const nice = e => e && e.background ? 'This photo still has its background.' : /picture didn|photo couldn/i.test(e && e.message || '') ? e.message : plain(e);
const show = (...kids) => { main.replaceChildren(...kids.flat(9).filter(Boolean)); };
const go = (state, push = true) => { Object.assign(S, state); if (push) history.pushState({ screen: S.screen, post: S.post, week: S.week }, ''); draw(); window.scrollTo(0, 0); main.focus({ preventScroll: true }); };
window.addEventListener('popstate', e => { if ($('sheet').open) { $('sheet').close(); history.pushState({ screen: S.screen, post: S.post, week: S.week }, ''); return; } if (e.state) go(e.state, false); });

/* ---------- opening and signing in ---------- */
async function start() {
  try {
    Store.open(); const user = await Store.who(); if (!user) return signIn();
    if (!await Store.allowed()) return notYou(user.email);
    show(h('p', { class: 'wait' }, 'Getting the scorecards…'));
    const get = f => fetch(f).then(r => { if (!r.ok) throw new Error('fetch'); return r.json(); }), [d, lg, csv] = await Promise.all([get('data.json'), get('league.json').catch(() => ({})), fetch('fixtures.csv', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').catch(() => ''), Store.load()]);
    S.data = d; S.league = lg; S.ahead = typed(); if (!S.ahead.length) S.ahead = comingUp(parseFixtures(csv), today()); S.miles = milestones(d); S.weeks = weekends(d); S.week = S.weeks.length - 1; $('photosBtn').hidden = false;
    // after a reload, back to the same weekend and the same post
    const was = history.state; if (was && S.weeks[was.week]) { S.week = was.week; if (was.screen === 'edit' && was.post) { if (/^(stand|made)/.test(was.post)) await getStands(); try { draft(was.post); S.screen = 'edit'; S.post = was.post; } catch (e) { S.screen = 'home'; } } }
    history.replaceState({ screen: S.screen, post: S.post, week: S.week }, ''); draw(); if (!S.stands) getStands();
  } catch (e) { show(h('section', { class: 'card signin' }, h('h1', {}, 'That didn\u2019t work'), h('p', { class: 'soft', style: 'margin:6px 0 0' }, nice(e)), h('button', { type: 'button', class: 'big', onclick: start }, 'Try again'))); }
}
function signIn(msg) {
  const email = h('input', { type: 'email', autocomplete: 'username', required: true }), pass = h('input', { type: 'password', autocomplete: 'current-password', required: true }), err = h('p', { class: 'bad', role: 'alert', style: 'margin-top:12px' }, msg || ''), b = h('button', { class: 'big' }, 'Sign in');
  show(h('form', { class: 'card signin', onsubmit: async e => { e.preventDefault(); b.disabled = true; err.textContent = ''; try { await Store.signIn(email.value.trim(), pass.value); start(); } catch (x) { err.textContent = plain(x); b.disabled = false; } } },
    h('h1', {}, 'Sign in'), h('p', { class: 'soft', style: 'margin-top:3px' }, 'Use your Fantasy email and password.'), h('label', { class: 'field' }, 'Email', email), h('label', { class: 'field' }, 'Password', pass), err, b, h('p', { class: 'soft', style: 'margin-top:12px' }, 'Forgotten it? Reset it on the ', h('a', { href: 'fantasy.html', style: 'color:#ffc9cd' }, 'Fantasy page'), '.')));
}
function notYou(email) { show(h('section', { class: 'card signin' }, h('h1', {}, 'This page is private'), h('p', { class: 'soft', style: 'margin-top:5px' }, `You\u2019re signed in as ${email}, which can\u2019t open the post maker.`), h('button', { type: 'button', class: 'big', onclick: async () => { await Store.sb.auth.signOut({ scope: 'local' }); signIn(); } }, 'Use another account'))); }
function draw() { ({ home, edit, photos })[S.screen](); document.title = { home: 'Post maker', edit: 'Check the post', photos: 'Photos' }[S.screen]; }

/* ---------- a post: what it says by default, and anything changed on it ---------- */
const findGame = id => S.weeks.flatMap(w => w.games).find(m => gameId(m) === id);
const best = (m, all) => m.off ? null : (standouts(all, n => Store.has(n))[0] || { name: null }).name;
// What's been posted, ticked on this phone or laptop
function posted() { try { return JSON.parse(localStorage.getItem('post-done') || '[]'); } catch (e) { return []; } }
function tick(id, on) { const l = posted().filter(x => x !== id); if (on) l.push(id); try { localStorage.setItem('post-done', JSON.stringify(l.slice(-400))); } catch (e) { /* the tick isn't kept */ } }
// Anything changed on a post is kept on this phone or laptop, so a reload doesn't lose it. The newest thirty.
function kept() { try { return JSON.parse(localStorage.getItem('post-drafts') || '[]'); } catch (e) { return []; } }
function remember(d) {
  const now = [d.people, d.design || null, d.words, d.m && d.m.own ? d.m : null], rest = kept().filter(k => k[0] !== d.id); if (JSON.stringify(now) !== d.first) rest.push([d.id, ...now]);
  try { localStorage.setItem('post-drafts', JSON.stringify(rest.slice(-30))); } catch (e) { /* only kept until the page is closed */ }
}
function draft(id) {
  if (S.drafts[id]) return S.drafts[id];
  const d = fresh(id), k = kept().find(x => x[0] === id); d.id = id; d.first = JSON.stringify([d.people, d.design || null, d.words, d.m && d.m.own ? d.m : null]); if (!k) return d;
  const [, people, design, words, own] = k; if (Array.isArray(people) && people.every(n => !n || Store.has(n)) && (d.kind === 'result' || d.kind === 'motm' || people.length === d.people.length)) d.people = people; if (design) d.design = design; if (words) d.words = words; if (own && d.m && d.m.own && own.k8 >= today()) Object.assign(d.m, own); return d;
}
function fresh(id) {   // id: 'result|date|xi|opponent', 'motm|...', 'off|...' or 'off|own', 'five|...|name', 'week|key', 'mile|name|kind|number', 'five|...|name' and '100|...|name', 'stand|date|xi|opponent', 'made|...', 'run|...', 'season|name|kind|year', 'table|year|xi', 'game|date|xi|opponent' or 'ahead|date' (not played yet)
  if (S.drafts[id]) return S.drafts[id];
  const kind = id.split('|')[0];
  if (kind === 'mile') { const e = S.miles.hit.find(x => 'mile|' + mileId(x) === id); return S.drafts[id] = { kind, e, people: [e.name], words: {}, title: `${commas(e.n)} ${e.kind}`, under: e.name, file: `${slugOf(e.name)}-${e.n}-${e.kind}` }; }
  if (kind === 'season') { const [, name, what, year] = id.split('|'), p = seasons(S.data, year, what).find(x => x.name === name); return S.drafts[id] = { kind, p, people: [name], words: {}, title: `${p.n} ${what}`, under: `${name}, ${year}`, file: `${slugOf(name)}-${year}-${what}` }; }
  if (kind === 'game') { const m = S.ahead.find(g => gameId(g) === id.slice(5)); return S.drafts[id] = { kind, m, people: [], words: {}, title: m.k13 === 'Away' ? 'Away game' : 'Home game', file: `${m.k33}-${slugOf(club(m.k22))}-${m.k8}-matchday` }; }
  if (kind === 'ahead') return S.drafts[id] = { kind, people: [], words: {}, title: 'This weekend', under: weekendTitle({ games: S.ahead }), file: `this-weekend-${id.slice(6)}` };
  if (kind === 'table') { const [, year, xi] = id.split('|'), t = leagueTable(S.league, year, xi); return S.drafts[id] = { kind, t, people: [], design: 'list', words: {}, title: 'League table', under: `${xi} XI, ${year}`, file: `${xi}-${year}-table` }; }
  if (kind === 'week') { const w = S.weeks.find(x => x.key === id.slice(5)), rows = w.games.filter(g => outcome(g).word).slice(0, 4).map(m => ({ m, all: performers(S.data, m) })); return S.drafts[id] = { kind, w, rows, people: rows.map(r => best(r.m, r.all)), words: {}, title: 'The weekend', under: weekendTitle(w), file: `weekend-${w.games[0].k8}` }; }
  if (kind === 'off') { const m = id === 'off|own' ? { k8: today(), k33: '1st', k22: '', k13: 'Home', ...S.ahead[0], off: true, own: true } : findGame(id.slice(4)); return S.drafts[id] = { kind, m, people: [], words: {}, title: 'Match off', under: m.own ? 'Fill in the match, then share it.' : '' }; }
  if (kind === '100') { const at = id.lastIndexOf('|'), m = findGame(id.slice(4, at)), p = performers(S.data, m).find(x => x.name === id.slice(at + 1)); return S.drafts[id] = { kind, m, p, people: [p.name], words: {}, title: batWords(p), under: `${p.name}, ${m.k33} XI ${sub(m)}`, file: `${slugOf(p.name)}-${p.runs}-${m.k8}` }; }
  if (kind === 'stand' || kind === 'made' || kind === 'run') {
    const m = findGame(id.slice(kind.length + 1)), all = S.stands && S.stands[gameId(m)] || [], s = bigStand(all), r = winningRun(S.data, m);
    return S.drafts[id] = { kind, m, s, stands: all, run: r, people: kind === 'stand' ? [s.k52, s.k53] : [], words: {}, title: { stand: 'Partnership', made: 'How we made it', run: `${r.n} in a row` }[kind], under: `${m.k33} XI ${sub(m)}`, file: `${m.k33}-${m.k8}-${{ stand: 'partnership', made: 'how-we-made-it', run: `${r.n}-in-a-row` }[kind]}` };
  }
  if (kind === 'five') { const at = id.lastIndexOf('|'), m = findGame(id.slice(5, at)), all = performers(S.data, m), p = all.find(x => x.name === id.slice(at + 1)); return S.drafts[id] = { kind, m, p, people: [p.name], words: {}, title: `${ballWords(p)}`, under: `${p.name}, ${m.k33} XI ${sub(m)}`, file: `${slugOf(p.name)}-${p.wickets}-wickets-${m.k8}` }; }
  const m = findGame(id.slice(kind.length + 1)), all = performers(S.data, m), star = all.find(p => p.motm);
  return S.drafts[id] = kind === 'result' ? { kind, m, all, people: standouts(all, n => Store.has(n)).map(p => p.name), words: {} } : { kind, m, all, people: star ? [star.name] : [], design: star && motmDesigns(star, m)[0], words: {} };
}
// Shortened by rain? Worked out from the score, unless he's said on the result
const rained = m => { if (m.off) return false; const r = draft('result|' + gameId(m)).words.rain; return r != null ? r : shortened(m); };
function spec(d) {
  const w = d.words; if (d.kind === '100') return { ...hundredSpec(S.data, d.m, d.p), ...w }; if (d.kind === 'stand') return { ...standSpec(d.m, d.s), ...w }; if (d.kind === 'made') return { ...madeSpec(d.m, d.stands), ...w }; if (d.kind === 'run') return { ...runSpec(d.m, d.run), ...w };
  if (d.kind === 'game') return { ...matchSpec(d.m), ...w }; if (d.kind === 'ahead') { const s = { ...aheadSpec(S.ahead), ...w }; s.games.forEach((g, i) => { if (w['when' + i] != null) g.when = w['when' + i]; }); return s; } if (d.kind === 'season') return { ...seasonSpec(d.p), ...w }; if (d.kind === 'mile') return { ...mileSpec(d.e), ...w }; if (d.kind === 'table') return { ...tableSpec(d.t), ...w }; if (d.kind === 'off') return { ...offSpec(d.m), ...w }; if (d.kind === 'five') return { ...haulSpec(S.data, d.m, d.p), ...w };
  if (d.kind === 'week') { const s = { ...weekSpec(d.w, d.rows.map(r => r.m), d.rows.map((r, i) => r.all.find(p => p.name === d.people[i])), rained), ...w }; s.games.forEach((g, i) => { if (w['by' + i] != null) g.by = w['by' + i]; }); return s; }
  const who = d.people.map(n => d.all.find(p => p.name === n));
  if (d.kind === 'motm') { const s = motmSpec(who[0], d.m, d.design); return { ...s, ...(w.figure ? { figure: w.figure } : {}), ...(w.l2 != null ? { l2: w.l2 } : {}), ...(w.l3 != null ? { l3: w.l3 } : {}) }; }
  const s = resultSpec(d.m, who, rained(d.m)); if (w.by != null) s.by = w.by; if (w.sub != null) s.sub = w.sub; s.people.forEach(p => { for (const k of ['short', 'line', 'more']) if (w[k + p.name] != null) p[k] = w[k + p.name]; }); return s;
}
async function render(d, story, scale) {
  const s = spec(d), got = await Promise.all(d.people.map(n => n && Store.photo(n)));
  if (d.kind === 'game') return drawMatchday(s, story, scale, s.away ? await Store.scene(`road-${TEAM[s.xi].key}-${story ? 'story' : 'post'}`) : null); if (d.kind === 'ahead') return drawAhead(s, story, scale, await Store.scene('weekend'));
  if (d.kind === 'season') { s.photo = got[0]; return drawSeason(s, story, scale); } if (d.kind === 'off') return drawOff(s, story, scale); if (d.kind === 'five' || d.kind === '100') { s.photo = got[0]; return drawHaul(s, story, scale); } if (d.kind === 'stand') { s.people.forEach((p, i) => { p.photo = got[i]; }); return drawStand(s, story, scale); } if (d.kind === 'made') return drawMade(s, story, scale); if (d.kind === 'run') return drawWins(s, story, scale); if (d.kind === 'week') { s.games.forEach((g, i) => { g.photo = got[i]; }); return drawWeekend(s, story, scale); }
  if (d.kind === 'table') return (d.design === 'list' ? drawTable : drawBridge)(s, story, scale); if (d.kind === 'mile') { s.photo = got[0]; return drawMilestone(s, story, scale); }
  if (d.kind === 'motm') { s.photo = got[0]; return drawMotm(s, story, scale); }
  s.people.forEach((p, i) => { p.photo = got[i]; }); return drawResult(s, story, scale);
}
// What stops a post being made, in words; '' when it's ready
function missing(d) {
  if (d.kind !== 'result' && d.kind !== 'motm') return '';
  const o = outcome(d.m); if (d.kind === 'result' && !o.word) return 'No score yet';
  if (!d.people.length) return d.kind === 'motm' ? 'No Man of the Match yet' : 'Nobody in this game has a photo'; if (d.kind === 'motm' && !d.design) return 'No figures to draw'; return '';
}

/* ---------- the weekend ---------- */
let thumbRun = 0;
function home() {
  const w = S.weeks[S.week], run = ++thumbRun, jobs = [], done = posted();
  const sum = () => [plural(w.games.length, 'game'), tally(w.games)].filter(Boolean).join(', ');
  const thumb = (kind, m) => card(kind + '|' + gameId(m), kind === 'result' ? 'Result' : 'Man of the Match');
  const card = (id, name) => {
    const d = draft(id), stop = missing(d), need = !stop && d.people.find(n => n && !Store.has(n));
    if (stop) return h('div', { class: 'thumb' }, h('span', { class: 'pic', style: 'padding:8px' }, stop), name);
    if (need) return h('button', { type: 'button', class: 'thumb', onclick: () => editPhoto(need) }, h('span', { class: 'pic add' }, icon('camera', 24), 'Add a photo of ' + need.split(' ')[0]), name);
    const pic = h('span', { class: 'pic' }, 'Drawing…'); jobs.push(async () => { try { const key = id + JSON.stringify([d.people, d.design, d.words, d.rows && d.rows.map(r => rained(r.m))]), c = S.thumbs[key] || await render(d, false, .32); S.thumbs[key] = c; if (run === thumbRun) { const v = canvas(c.width, c.height); v.getContext('2d').drawImage(c, 0, 0); pic.replaceChildren(v); } } catch (e) { pic.textContent = 'Couldn\u2019t load. Tap to try again.'; throw e; } });
    return h('button', { type: 'button', class: 'thumb', onclick: () => go({ screen: 'edit', post: id }) }, pic, done.includes(id) ? h('span', { class: 'done' }, icon('tick', 14), 'Posted') : null, name);
  };
  show(h('div', {}, h('h1', {}, 'The weekend\u2019s posts'), h('p', { class: 'soft' }, 'Tap one to check it, change it and share it.')),
    h('div', { class: 'week' }, h('button', { type: 'button', class: 'round', 'aria-label': 'Earlier weekend', disabled: S.week === 0, onclick: () => step(-1) }, icon('left')), h('div', { 'aria-live': 'polite' }, h('b', {}, weekendTitle(w)), h('span', { class: 'soft' }, sum())), h('button', { type: 'button', class: 'round', 'aria-label': 'Later weekend', disabled: S.week === S.weeks.length - 1, onclick: () => step(1) }, icon('right'))),
    h('div', { class: 'games' }, [S.week === S.weeks.length - 1 && ahead(card), ...w.games.map(m => { const o = outcome(m), star = performers(S.data, m).find(p => p.motm); return h('section', { class: 'card game', style: '--team:' + COLOURS[m.k33] }, h('h2', {}, `${m.k33} XI ${at(m)}`), h('p', { class: 'soft' }, [o.word === 'Won' || o.word === 'Lost' ? `${o.word} ${o.by}` : o.line || 'No score yet', star && star.name + ' was Man of the Match'].filter(Boolean).join('. ')), h('div', { class: 'thumbs' }, m.off ? card('off|' + gameId(m), 'Match off') : [thumb('result', m), thumb('motm', m), special(m, card)])); }), ...more(w, card)]));
  (async () => { for (const j of jobs) { if (run !== thumbRun) return; try { await j(); } catch (e) { if (run === thumbRun) say(nice(e)); } await new Promise(r => setTimeout(r)); } })();
}
// The big things in a game: five wickets, a hundred, a big stand, a big total and a run of wins
function special(m, card) {
  const id = gameId(m), all = performers(S.data, m), st = S.stands && S.stands[id] || [], big = bigStand(st), run = outcome(m).word === 'Won' ? winningRun(S.data, m).n : 0;
  return [hauls(all).map(p => card(`five|${id}|${p.name}`, `${p.last}, ${ballWords(p)}`)), all.filter(p => p.runs >= 100).map(p => card(`100|${id}|${p.name}`, `${p.last}, ${batWords(p)}`)), big && card('stand|' + id, `Stand of ${big.k28}`), madeIt(m, st) && card('made|' + id, `How we made ${num(m.k30)}`), run > 2 && card('run|' + id, `${small(run)[0].toUpperCase() + small(run).slice(1)} in a row`)];
}
// The stands are in the big scorecard file, so they come after the page is showing
async function getStands() {
  try { const r = await fetch('data-detail.json'); if (!r.ok) return; const by = {}; for (const s of (await r.json()).partnerships || []) (by[gameId(s)] = by[gameId(s)] || []).push(s); S.stands = by; if (S.screen === 'home') home(); } catch (e) { /* the other posts still work */ }
}
// Before the games: what's coming up, from fixtures.csv or typed in here (kept on this phone or laptop until it's been played)
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
function typed() { try { const l = JSON.parse(localStorage.getItem('post-ahead') || '[]'); return comingUp(l.filter(g => g && g.k33 in ORD && g.k22 && /^\d{4}-\d\d-\d\d$/.test(g.k8)), today()); } catch (e) { return []; } }
function keep(list) {
  const key = list.map(g => weekendOf(g.k8)).sort()[0]; S.ahead = list.filter(g => weekendOf(g.k8) === key).sort((a, b) => ORD[a.k33] - ORD[b.k33] || (a.k8 < b.k8 ? -1 : 1)); for (const o of [S.drafts, S.thumbs]) for (const k of Object.keys(o)) if (/^(game|ahead|off.own)/.test(k)) delete o[k];
  try { localStorage.setItem('post-drafts', JSON.stringify(kept().filter(k => !/^(game|ahead)/.test(k[0])))); localStorage.setItem('post-ahead', JSON.stringify(S.ahead)); } catch (e) { /* only kept until the page is closed */ }
}
function ahead(card) {
  const l = S.ahead;
  return h('section', { class: 'card game', style: '--team:#d9a441' }, h('h2', {}, 'Before the game'), h('p', { class: 'soft' }, l.length ? weekendTitle({ games: l }) : 'Add the next games to make their posts.'),
    l.map((g, i) => h('div', { class: 'row' }, h('div', {}, h('b', {}, `${g.k33} XI ${at(g)}`), h('span', { class: 'soft' }, [`${dayOf(g.k8)} ${dayMonth(g.k8)}`, clock(g.time)].filter(Boolean).join(', '))), h('button', { type: 'button', class: 'pill', 'aria-label': `Change the ${g.k33} XI game`, onclick: () => fixture(i) }, 'Change'))),
    l.length ? h('div', { class: 'thumbs', style: 'margin:6px 0 14px' }, card('ahead|' + l[0].k8, 'This weekend'), l.map(g => card('game|' + gameId(g), `${g.k33} XI ${at(g)}`))) : null, l.length < 4 && h('button', { type: 'button', class: 'big two', onclick: () => fixture(-1) }, 'Add a game'));
}
// The clubs each team plays this season, offered as he types
function clubs(xi) { const y = Object.keys(S.league.history || {}).sort().reverse().find(k => S.league.history[k][xi]), t = y && S.league.history[y][xi]; return h('datalist', { id: 'clubs' }, t ? t.rows.filter(r => !r.isHessle).map(r => h('option', { value: club(r.short) })) : []); }
function fixture(i, g) {
  const l = S.ahead; g = g || (i < 0 ? { k33: ['1st', '2nd', '3rd'].find(x => !l.some(o => o.k33 === x)) || '1st', k22: '', k13: 'Home', k8: l.length ? l[0].k8 : '', time: '' } : { ...l[i] });
  const again = () => fixture(i, g), err = h('p', { class: 'bad', role: 'alert', style: 'margin-top:10px' });
  sheet(i < 0 ? 'Add a game' : 'Change the game', seg(['1st XI', '2nd XI', '3rd XI'], g.k33 + ' XI', v => { g.k33 = v.slice(0, 3); again(); }, 'Team'), clubs(g.k33),
    h('label', { class: 'field' }, 'Opponent', h('input', { type: 'text', value: g.k22, maxlength: 40, list: 'clubs', autocomplete: 'off', oninput: e => { g.k22 = e.target.value.trim(); } })), h('div', { style: 'margin-top:12px' }, seg(['Home', 'Away'], g.k13, v => { g.k13 = v; again(); }, 'Home or away')),
    h('label', { class: 'field' }, 'Date', h('input', { type: 'date', value: g.k8, min: today(), onchange: e => { g.k8 = e.target.value; } })), h('label', { class: 'field' }, 'Start time, if you know it', h('input', { type: 'time', value: g.time, onchange: e => { g.time = e.target.value; } })), err,
    h('button', { type: 'button', class: 'big', style: 'margin-top:14px', onclick: () => {
      const rest = l.filter((_, k) => k !== i); err.textContent = !g.k22 ? 'Who are they playing?' : !g.k8 ? 'When is it?' : g.k8 < today() ? 'That date has gone.' : rest.length && weekendOf(rest[0].k8) !== weekendOf(g.k8) ? 'That\u2019s a different weekend from the other games. Remove those first.' : rest.some(o => o.k33 === g.k33 && o.k8 === g.k8 && club(o.k22) === club(g.k22)) ? 'That game is already there.' : ''; if (err.textContent) return;
      keep([...rest, g]); $('sheet').close(); home(); } }, 'Save the game'),
    i >= 0 && h('button', { type: 'button', class: 'big two', style: 'margin-top:9px', onclick: () => { keep(l.filter((_, k) => k !== i)); $('sheet').close(); home(); } }, 'Remove it'));
}
// Under the games: anyone who reached something that weekend, the tables at the end of a season (or now), and who's close
function more(w, card) {
  const end = S.week + 1 < S.weeks.length ? S.weeks[S.week + 1].key : '9999', year = w.games[w.games.length - 1].k8.slice(0, 4), next = S.weeks[S.week + 1], out = [];
  if (w.games.filter(g => outcome(g).word).length > 1 && w.games.some(g => !g.off)) out.push(h('section', { class: 'card game', style: '--team:#e8edf3' }, h('h2', {}, 'The weekend'), h('p', { class: 'soft' }, 'Every team on one post.'), h('div', { class: 'thumbs' }, card('week|' + w.key, 'Round-up'))));
  const hit = S.miles.hit.filter(e => weekendOf(e.date) >= w.key && weekendOf(e.date) < end);
  if (hit.length) out.push(h('section', { class: 'card game', style: '--team:#d9a441' }, h('h2', {}, hit.length === 1 ? 'A milestone' : 'Milestones'), h('p', { class: 'soft' }, 'Counted from the site\u2019s records, in every team.'), h('div', { class: 'thumbs' }, hit.map(e => card('mile|' + mileId(e), `${e.name}, ${commas(e.n)} ${e.kind}`)))));
  // the site's scorecards are complete enough to add up a season from 2017
  const last = !next || next.games[0].k8.slice(0, 4) !== year, best = last && year >= '2017' ? ['runs', 'wickets'].map(k => seasons(S.data, year, k)) : [[], []], lead = best.flatMap(l => l.slice(0, 2)), sid = p => `season|${p.name}|${p.kind}|${year}`;
  if (lead.length) out.push(h('section', { class: 'card game', style: '--team:#3d7fe0' }, h('h2', {}, `The ${year} season`), h('p', { class: 'soft' }, 'Most runs and wickets, in every team.'), h('div', { class: 'thumbs' }, lead.map(p => card(sid(p), `${p.name}, ${p.n} ${p.kind}`))),
    h('button', { type: 'button', class: 'big two', style: 'margin-top:14px', onclick: () => sheet(`The ${year} season`, best.flat().map(p => { const open = () => go({ screen: 'edit', post: sid(p) }); return h('button', { type: 'button', class: 'pick', onclick: () => { $('sheet').close(); if (Store.has(p.name)) open(); else editPhoto(p.name, open); } }, face(p.name), h('span', {}, h('b', {}, p.name), h('span', { class: 'soft' }, `${p.n} ${p.kind}`)), Store.has(p.name) ? icon('right', 16) : h('span', { class: 'soft' }, 'No photo')); })) }, 'Choose someone else')));
  const tables = last ? ['1st', '2nd', '3rd'].filter(xi => leagueTable(S.league, year, xi)) : [];
  if (tables.length) out.push(h('section', { class: 'card game', style: '--team:#8d1a28' }, h('h2', {}, 'League tables'), h('p', { class: 'soft' }, tables.every(xi => leagueTable(S.league, year, xi).done) ? `How ${year} finished.` : 'As they are now.'), h('div', { class: 'thumbs' }, tables.map(xi => card(`table|${year}|${xi}`, xi + ' XI')))));
  const close = next ? [] : nearly(S.miles.now, w.games[w.games.length - 1].k8);
  if (close.length) out.push(h('section', { class: 'card game', style: '--team:#56616e' }, h('h2', {}, 'Close to a milestone'), h('p', { class: 'soft' }, 'They could get there in their next game.'), close.slice(0, 8).map(e => h('div', { class: 'row' }, face(e.name), h('div', {}, h('b', {}, e.name), h('span', { class: 'soft' }, e.kind === 'games' ? `His next game is number ${commas(e.n)}` : `Needs ${e.left} ${e.left === 1 ? { runs: 'run', wickets: 'wicket', catches: 'catch' }[e.kind] : e.kind} for ${commas(e.n)}`))))));
  if (!next) out.push(h('section', { class: 'card game', style: '--team:#56616e' }, h('h2', {}, 'Is a match off?'), h('p', { class: 'soft' }, 'Make the post before it reaches Play-Cricket.'), h('button', { type: 'button', class: 'big two', onclick: () => go({ screen: 'edit', post: 'off|own' }) }, 'Make a match off post')));
  return out;
}
const step = n => { S.week += n; history.replaceState({ screen: 'home', post: null, week: S.week }, ''); home(); };

/* ---------- checking a post ---------- */
let drawRun = 0;
function edit() {
  const d = draft(S.post), m = d.m, paper = h('div', { class: 'paper busy', role: 'img', 'aria-label': `The ${d.title || (d.kind === 'result' ? 'result' : 'Man of the Match')} ${S.story ? 'Story' : 'post'} as it will be saved` });
  let file = null, timer, url; thumbRun++;
  const share = h('button', { type: 'button', class: 'big', disabled: true, onclick: async () => { try { await navigator.share({ files: [file] }); mark(true); } catch (e) { if (e.name !== 'AbortError') say('Your phone couldn\u2019t share that. Use Save.'); } } }, icon('share'), 'Share');
  const save = h('button', { type: 'button', class: 'big two', disabled: true, onclick: () => { const a = h('a', { href: url, download: file.name }); document.body.append(a); a.click(); a.remove(); say('Saved to your downloads.'); } }, icon('save'), 'Save');
  const fileName = story => `hessle-${d.file || `${m.k33}-${slugOf(club(m.k22))}-${m.k8}-${{ motm: 'man-of-the-match', off: 'match-off', result: 'result' }[d.kind]}`}${story ? '-story' : ''}.png`;
  const mark = on => { tick(d.id, on); mk.setAttribute('aria-pressed', String(on)); mk.replaceChildren(icon('tick', 16), on ? 'Posted' : 'Mark as posted'); };
  const mk = h('button', { type: 'button', class: 'pill', onclick: () => mark(mk.getAttribute('aria-pressed') !== 'true') });
  // both shapes at once: the other one is drawn when it's asked for, and if that takes the phone too long to still count as his tap, he taps again
  let pair = null; const both = h('button', { type: 'button', class: 'pill', disabled: true, onclick: async () => {
    const run = drawRun; both.textContent = bothName; try {
      if (!pair) { both.disabled = true; both.textContent = 'Drawing both…'; const c = await render(d, !S.story, 1), b = await new Promise(ok => c.toBlob(ok, 'image/png')); if (run !== drawRun) return; const other = new File([b], fileName(!S.story), { type: 'image/png' }); pair = S.story ? [other, file] : [file, other]; both.disabled = false; both.textContent = bothName; }
      if (canShare && navigator.canShare({ files: pair })) { await navigator.share({ files: pair }); mark(true); }
      else { for (const f of pair) { const u = URL.createObjectURL(f), a = h('a', { href: u, download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); await new Promise(r => setTimeout(r, 300)); } say('The post and the Story are in your downloads.'); }
    } catch (e) { if (run !== drawRun) return; both.disabled = false; both.textContent = bothName; if (e.name === 'NotAllowedError' && pair) both.textContent = 'Ready. Tap to share both'; else if (e.name !== 'AbortError') say(nice(e)); }
  } });
  const canShare = (() => { try { return !!navigator.canShare && navigator.canShare({ files: [new File([new Blob(['x'])], 'a.png', { type: 'image/png' })] }); } catch (e) { return false; } })(); if (!canShare) { share.hidden = true; save.className = 'big'; }
  const bothName = canShare ? 'Share Post and Story' : 'Save Post and Story'; both.textContent = bothName; mark(posted().includes(d.id));
  const redraw = (wait = 0) => { const run = ++drawRun; clearTimeout(timer); paper.classList.add('busy'); share.disabled = save.disabled = both.disabled = true; pair = null; both.textContent = bothName; if (d.words.say == null) cap.value = captionFor(d, spec(d), game && rained(m)); timer = setTimeout(async () => {
    try {
      const c = await render(d, !!S.story, 1); if (run !== drawRun) return; c.setAttribute('aria-hidden', 'true'); paper.replaceChildren(c); paper.classList.remove('busy');
      const b = await new Promise(ok => c.toBlob(ok, 'image/png')); if (run !== drawRun) return; file = new File([b], fileName(S.story), { type: 'image/png' }); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); share.disabled = save.disabled = both.disabled = false;
    } catch (e) { if (run === drawRun) { paper.replaceChildren(h('div', { class: 'wait', style: 'padding:60px 20px' }, h('p', {}, nice(e)), h('button', { type: 'button', class: 'pill', style: 'margin-top:14px', onclick: () => redraw() }, 'Try again'))); paper.classList.remove('busy'); } }
  }, wait); };
  const again = () => { remember(d); const a = document.activeElement, g = a && a.closest && a.closest('.seg'), on = g && [g.getAttribute('aria-label'), a.textContent]; edit(); if (on) for (const b of main.querySelectorAll('.seg button')) if (b.textContent === on[1] && b.parentNode.getAttribute('aria-label') === on[0]) b.focus({ preventScroll: true }); };
  const shape = seg(['Post', 'Story'], S.story ? 'Story' : 'Post', v => { S.story = v === 'Story'; again(); }, 'Shape');
  const person = (n, i) => { const g = d.rows && d.rows[i], p = (g || d).all.find(q => q.name === n); if (!p) return g.m.off ? null : h('div', { class: 'row' }, h('div', {}, h('b', {}, `${g.m.k33} XI`), h('span', { class: 'soft' }, 'Nobody in this game has a photo')), h('button', { type: 'button', class: 'pill', 'aria-label': `Add someone from the ${g.m.k33} XI`, onclick: () => swap(d, i, again) }, 'Add')); return h('div', { class: 'row' }, face(n), h('div', {}, h('b', {}, n), h('span', { class: 'soft' }, d.kind === 'motm' && p.rating ? `${figures(p)}. Rated ${p.rating}` : figures(p))), h('button', { type: 'button', class: 'pill', 'aria-label': `Swap ${n}`, onclick: () => swap(d, i, again) }, 'Swap')); };
  const field = (label, key, value) => { const i = h('input', { type: 'text', value, maxlength: 60, oninput: () => { d.words[key] = i.value.trim(); remember(d); redraw(350); } }); return h('label', { class: 'field' }, label, i); };
  const s = spec(d), game = d.kind === 'result' || d.kind === 'motm', have = (d.all || []).filter(p => Store.has(p.name) && figures(p)).length;
  const cap = h('textarea', { rows: 6, maxlength: 2200, 'aria-label': 'Caption', oninput: () => { d.words.say = cap.value; remember(d); } }); cap.value = d.words.say != null ? d.words.say : captionFor(d, s, game && rained(m));
  const copy = h('button', { type: 'button', class: 'big two', onclick: async () => { try { await navigator.clipboard.writeText(cap.value); say('Caption copied.'); } catch (e) { cap.focus(); cap.select(); say('Press and hold the caption to copy it.'); } } }, 'Copy caption');
  const caption = h('section', { class: 'card' }, h('h2', {}, 'Caption'), h('p', { class: 'soft' }, 'Ready to paste. Change anything.'), cap, copy);
  const rain = d.kind === 'result' && h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: rained(m), onchange: e => { d.words.rain = e.target.checked; delete d.words.sub; again(); } }), 'Rain-reduced game');
  const own = d.kind === 'off' && m.own && h('section', { class: 'card' }, h('h2', { style: 'margin-bottom:10px' }, 'Which match'), seg(['1st XI', '2nd XI', '3rd XI'], m.k33 + ' XI', v => { m.k33 = v.slice(0, 3); again(); }, 'Team'),
    clubs(m.k33), h('label', { class: 'field' }, 'Opponent', h('input', { type: 'text', value: m.k22, maxlength: 40, list: 'clubs', autocomplete: 'off', oninput: e => { m.k22 = e.target.value.trim(); remember(d); redraw(350); } })), h('div', { style: 'margin-top:12px' }, seg(['Home', 'Away'], m.k13, v => { m.k13 = v; again(); }, 'Home or away')), h('label', { class: 'field' }, 'Date', h('input', { type: 'date', value: m.k8, onchange: e => { if (e.target.value) { m.k8 = e.target.value; remember(d); redraw(); } } })));
  const who = d.kind === 'week' ? h('section', { class: 'card' }, h('h2', { style: 'margin-bottom:10px' }, 'Who\u2019s in it'), d.people.map(person)) : game && h('section', { class: 'card' }, h('h2', { style: 'margin-bottom:10px' }, 'Who\u2019s in it'), d.kind === 'result' && seg(['One', 'Two', 'Three'], ['One', 'Two', 'Three'][d.people.length - 1], v => { const n = { One: 1, Two: 2, Three: 3 }[v]; d.people = d.people.slice(0, n); for (const p of d.all) if (d.people.length < n && Store.has(p.name) && figures(p) && !d.people.includes(p.name)) d.people.push(p.name); again(); }, 'How many players', t => ({ One: 1, Two: 2, Three: 3 })[t] > have), d.people.map(person));
  const fits = d.kind === 'motm' ? motmDesigns(d.all.find(p => p.name === d.people[0]), m) : [];
  const designs = d.kind === 'table' ? h('section', { class: 'card' }, h('h2', { style: 'margin-bottom:10px' }, 'Design'), seg(['Table', 'Bridge'], d.design === 'list' ? 'Table' : 'Bridge', v => { d.design = v === 'Table' ? 'list' : 'bridge'; d.words = {}; again(); }, 'Design')) : d.kind === 'motm' && h('section', { class: 'card' }, h('h2', {}, 'Design'), h('div', { class: 'designs' }, ['bridge', 'dots', 'ring', 'rays'].map(k => h('button', { type: 'button', 'aria-pressed': String(k === d.design), disabled: !fits.includes(k), onclick: () => { d.design = k; delete d.words.figure; delete d.words.l3; again(); } }, icon(k, 26), DESIGN[k], h('small', {}, !fits.includes(k) ? 'Doesn\u2019t fit' : k === fits[0] ? 'Best fit' : k === 'ring' || k === 'rays' ? 'Runs' : 'Wickets')))));
  const words = h('section', { class: 'card' }, h('h2', {}, 'Wording'), h('p', { class: 'soft' }, `Filled in from the ${d.kind === 'table' ? 'league table' : d.kind === 'mile' ? 'records' : d.kind === 'season' ? 'scorecards' : d.kind === 'off' || d.kind === 'game' || d.kind === 'ahead' ? 'fixture' : 'scorecard'}. Change anything.`),
    d.kind === '100' ? [field('Runs', 'word', s.word), field('Under it', 'under', s.under), field('First line', 'line', s.line), field('Second line', 'more', s.more)] : d.kind === 'stand' ? [field('Runs', 'figure', s.figure), field('Which stand', 'stand', s.stand), field('Under it', 'line', s.line)] : d.kind === 'made' ? [field('Small heading', 'head', s.head), field('Big heading', 'total', s.total), field('First line', 'l1', s.l1), field('Second line', 'l2', s.l2)] : d.kind === 'run' ? [field('Small heading', 'head', s.head), field('Big heading', 'tail', s.tail)] : d.kind === 'game' ? [field('Opponent', 'opp', s.opp), field('When', 'line', s.line)] : d.kind === 'ahead' ? [field('Small heading', 'top', s.top), field('Big heading', 'big', s.big), s.games.map((g, i) => field(`${g.xi} XI v ${g.opp}`, 'when' + i, g.when))] : d.kind === 'season' ? [field('Number', 'figure', s.figure), field('Word', 'word', s.word), field('First line', 's1', s.s1), field('Second line', 's2', s.s2), field('Third line', 's3', s.s3), field('What the chart shows', 'l1', s.l1), field('Colours', 'l2', s.l2)] : d.kind === 'off' ? [field('Big words', 'word', s.word), field('Underneath', 'line', s.line)] : d.kind === 'week' ? [field('Heading', 'title', s.title), field('Dates', 'dates', s.dates), s.games.map((g, i) => g.by ? field(`${g.xi} XI ${g.word.toLowerCase()}`, 'by' + i, g.by) : null), field('Bottom line', 'sum', s.sum)] : d.kind === 'five' ? [field('Big word', 'word', s.word), field('First line', 'line', s.line), field('Second line', 'more', s.more)] : d.kind === 'mile' ? [field('Number', 'big', s.big), field('Word', 'word', s.word), field('Bottom line', 'line', s.line)] : d.kind === 'table' ? (d.design === 'list' ? [field('Top line', 'caption', s.caption)] : [field('Small heading', 'head', s.head), field('Big heading', 'word', s.word), field('Points', 'line', s.line), field('Gap', 'gap', s.gap)]) : d.kind === 'motm' ? [field('Figures', 'figure', s.figure), field('Result', 'l2', s.l2), field('Bottom line', 'l3', s.l3)] : [s.people.length === 1 ? [field('First line', 'line' + s.people[0].name, s.people[0].line), field('Second line', 'more' + s.people[0].name, s.people[0].more)] : s.people.map(p => field(`${p.first}\u2019s figures`, 'short' + p.name, p.short)), field('Won or lost by', 'by', s.by), field('Game', 'sub', s.sub)],
    rain, Object.keys(d.words).length ? h('button', { type: 'button', class: 'pill', style: 'margin-top:14px', onclick: () => { d.words = {}; again(); } }, 'Put the wording back') : null);
  paper.classList.toggle('story', !!S.story);
  show(h('div', {}, h('button', { type: 'button', class: 'pill', onclick: () => history.back() }, icon('left', 14), weekendTitle(S.weeks[S.week]))), h('div', {}, h('h1', {}, d.title || (d.kind === 'result' ? 'Result' : 'Man of the Match')), h('p', { class: 'soft' }, d.under || `${m.k33} XI ${at(m)}`)),
    h('div', { class: 'edit' }, h('div', { class: 'view' }, shape, paper), h('div', { class: 'tools' }, h('div', { class: 'acts' }, share, save), h('div', { class: 'acts small' }, both, mk), caption, own, designs, who, words)));
  redraw();
}
function seg(names, on, pick, label, off) { return h('div', { class: 'seg', role: 'group', 'aria-label': label }, names.map(t => h('button', { type: 'button', 'aria-pressed': String(t === on), disabled: off && off(t), onclick: () => t !== on && pick(t) }, t))); }
function face(n) {
  const e = h('span', { class: 'face', 'aria-hidden': 'true' }, n.split(' ').map(w => w[0]).join('').slice(0, 2));
  if (Store.has(n)) Store.photo(n).then(p => { const c = canvas(80, 80), z = 46 / p.m.head, x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(p.img, 40 - p.m.cx * z, 9 - p.m.top * z, p.img.width * z, p.img.height * z); e.replaceChildren(c); }).catch(() => {}); return e;
}
function sheet(title, ...kids) {
  const d = $('sheet'); d.replaceChildren(h('div', { class: 'top' }, h('h2', { id: 'sheetTitle' }, title), h('button', { type: 'button', class: 'pill', onclick: () => d.close() }, 'Close')), ...kids.flat(9).filter(Boolean)); if (!d.open) d.showModal(); d.scrollTop = 0; return d;
}
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) $('sheet').close(); });
function swap(d, i, done) {
  const list = (d.rows ? d.rows[i] : d).all.filter(p => figures(p) && !d.people.includes(p.name) && (d.kind !== 'motm' || motmDesigns(p, d.m).length));
  sheet(d.people[i] ? `Instead of ${d.people[i].split(' ')[0]}` : 'Who to show', list.length ? list.map(p => h('button', { type: 'button', class: 'pick', onclick: () => { $('sheet').close(); const put = () => { const was = d.people[i], old = (d.rows ? d.rows[i] : d).all.find(q => q.name === was); if (d.words.say != null && old) d.words.say = d.words.say.replace(`${was} ${figures(old)}`, `${p.name} ${figures(p)}`); d.people[i] = p.name; for (const k of Object.keys(d.words)) if (d.kind === 'motm' ? k !== 'l2' : was && k.endsWith(was)) delete d.words[k]; if (d.kind === 'motm') d.design = motmDesigns(p, d.m)[0]; }; if (Store.has(p.name)) { put(); done(); } else editPhoto(p.name, () => { put(); done(); }); } }, face(p.name), h('span', {}, h('b', {}, p.name), h('span', { class: 'soft' }, figures(p))), Store.has(p.name) ? icon('right', 16) : h('span', { class: 'soft' }, 'No photo'))) : h('p', { class: 'soft' }, 'Nobody else did enough to draw.'));
}

/* ---------- photos ---------- */
function photos() {
  thumbRun++; const last = S.data.matches.reduce((a, m) => m.k8 > a ? m.k8 : a, '').slice(0, 4), games = {};
  for (const b of S.data.batting) if (b.k8.startsWith(last)) games[b.k5] = (games[b.k5] || 0) + 1;
  const need = Object.keys(games).filter(n => !Store.has(n)).sort((a, b) => games[b] - games[a]), have = Object.keys(Store.list).sort((a, b) => a.localeCompare(b));
  const row = (n, t, b) => h('div', { class: 'row' }, face(n), h('div', {}, h('b', {}, n), h('span', { class: 'soft' }, t)), h('button', { type: 'button', class: 'pill', 'aria-label': `${b} ${n}\u2019s photo`, onclick: () => editPhoto(n) }, b));
  const other = h('input', { type: 'text', maxlength: 80, autocomplete: 'off' });
  show(h('div', {}, h('button', { type: 'button', class: 'pill', onclick: () => history.back() }, icon('left', 14), 'Posts')), h('div', {}, h('h1', {}, 'Photos'), h('p', { class: 'soft' }, `${plural(have.length, 'player')} ready. Only you can see these.`)),
    need.length ? h('section', { class: 'card' }, h('h2', {}, `Played in ${last}, no photo`), h('div', { class: 'people' }, need.map(n => row(n, plural(games[n], 'game'), 'Add')))) : null,
    h('section', { class: 'card' }, h('h2', {}, 'Someone new'), h('form', { onsubmit: e => { e.preventDefault(); const n = other.value.trim().replace(/\s+/g, ' '); if (n.length > 1 && slugOf(n)) editPhoto(n); } }, h('label', { class: 'field' }, 'Name, as it is on Play-Cricket', other), h('button', { class: 'pill', style: 'margin-top:12px' }, 'Add photo'))),
    have.length ? h('section', { class: 'card' }, h('h2', {}, 'Ready'), h('div', { class: 'people' }, have.map(n => row(n, games[n] ? `${plural(games[n], 'game')} in ${last}` : `Didn\u2019t play in ${last}`, 'Change')))) : null);
}
$('photosBtn').addEventListener('click', () => { if (S.screen !== 'photos') go({ screen: 'photos', post: null }); });
// Adding or changing one photo: pick it, line him up, save
function editPhoto(name, after) {
  const first = name.split(' ')[0], old = Store.list[name]; let now = null;
  const stage = h('div', { class: 'paper', style: 'max-width:280px;margin:0 auto 6px' }), msg = h('div', { role: 'alert' }), tools = h('div', {}), pick = h('input', { type: 'file', accept: 'image/png,image/webp,image/*', hidden: true });
  const choose = h('button', { type: 'button', class: 'big two', onclick: () => pick.click() }, icon('camera'), old ? 'Choose another photo' : 'Choose a photo');
  const help = h('p', { class: 'soft', style: 'margin:10px 0 0' }, 'It needs its background taken out first. On an iPhone, open the photo, press and hold on him, tap Share, then Save Image.'), agree = h('p', { class: 'note', style: 'margin-top:12px' }, 'Only use a photo if the player has agreed to it, and never one of anyone under 18.');
  let t, busy = 0; const preview = () => { clearTimeout(t); t = setTimeout(async () => {
    const me = ++busy; if (!now) return stage.replaceChildren(h('p', { class: 'wait' }, `No photo of ${first} yet`));
    const c = await drawResult({ xi: '1st', sub: '', word: 'Won', by: '', opp: '', us: '', them: '', people: [{ first, last: name.split(' ').slice(1).join(' '), line: '', more: '', photo: { img: now.img, m: now.m, adj: now.m.adj || {} } }] }, false, .5); if (me !== busy) return;
    const x = c.getContext('2d'); x.setLineDash([12, 10]); x.lineWidth = 5; x.strokeStyle = '#fff'; x.beginPath(); x.ellipse(815, 152 + 128, 193 / 2, 128, 0, 0, 7); x.stroke(); if (now.m.logo) { const z = 193 / now.m.head * ((now.m.adj || {}).size || 1), y = 152 + (now.m.logo[0] - now.m.top) * z + ((now.m.adj || {}).y || 0); x.strokeStyle = '#ffd84a'; x.beginPath(); x.moveTo(600, y); x.lineTo(1060, y); x.stroke(); }
    stage.replaceChildren(c);
  }, 60); };
  const range = (label, min, max, stepBy, value, set) => { const i = h('input', { type: 'range', min, max, step: stepBy, value, oninput: () => { set(+i.value); preview(); } }); return h('label', { class: 'field' }, label, i); };
  const fill = () => {
    if (!now) return tools.replaceChildren(); const m = now.m, a = m.adj = m.adj || {}, band = Math.round(m.head * .6);
    const shirt = h('input', { type: 'checkbox', checked: !!m.logo, style: 'width:22px;height:22px;accent-color:var(--red)', onchange: () => { if (shirt.checked) { const y = Math.round(m.top + m.head * 2.6); m.logo = [y, y + band]; } else delete m.logo; fill(); preview(); } });
    const b = h('button', { type: 'button', class: 'big', style: 'margin-top:16px', onclick: async () => { b.disabled = true; b.textContent = 'Saving…'; try { await Store.save(name, m, now.blob); S.thumbs = {}; $('sheet').close(); say(`${first}\u2019s photo is saved.`); if (after) after(); else { if (!old) for (const k of Object.keys(S.drafts)) { const d = S.drafts[k]; if ((d.rows ? d.rows.flatMap(r => r.all) : d.all || []).some(p => p.name === name) && !Object.keys(d.words).length) delete S.drafts[k]; } draw(); } } catch (e) { b.disabled = false; b.textContent = 'Save photo'; msg.replaceChildren(h('p', { class: 'note' }, nice(e))); } } }, 'Save photo');
    tools.replaceChildren(h('p', { class: 'soft', style: 'margin-top:8px' }, 'Match his head to the dotted outline, chin at the bottom.'), range('Size', .6, 1.6, .01, a.size || 1, v => { a.size = v; }), range('Up or down', -120, 120, 1, a.y || 0, v => { a.y = v; }), range('Left or right', -160, 160, 1, a.x || 0, v => { a.x = v; }),
      h('label', { style: 'display:flex;gap:11px;align-items:center;margin-top:12px' }, shirt, 'Hamers is on his shirt'), m.logo ? range('Put the yellow line just above it', Math.round(m.top + m.head * 1.5), Math.max(m.h, Math.round(m.top + m.head * 4)), 2, m.logo[0], v => { m.logo = [v, v + band]; }) : null, b,
      old ? h('button', { type: 'button', class: 'pill', style: 'margin-top:12px', onclick: e => { const btn = e.currentTarget; if (btn.dataset.sure) { btn.disabled = true; Store.remove(name).then(() => { S.thumbs = {}; S.drafts = {}; $('sheet').close(); say(`${first}\u2019s photo is deleted.`); if (S.screen === 'edit') go({ screen: 'home', post: null }); else draw(); }, x => { btn.disabled = false; msg.replaceChildren(h('p', { class: 'note' }, nice(x))); }); } else { btn.dataset.sure = '1'; btn.textContent = 'Tap again to delete it for good'; } } }, 'Delete this photo') : null);
  };
  pick.addEventListener('change', async () => { const f = pick.files[0]; if (!f) return; msg.replaceChildren(h('p', { class: 'soft' }, 'Getting it ready…')); try { const r = await prepare(f); now = { img: r.img, m: r.meta, blob: r.blob }; msg.replaceChildren(); fill(); preview(); } catch (e) { msg.replaceChildren(h('p', { class: 'note' }, nice(e))); } pick.value = ''; });
  sheet(`${first}\u2019s photo`, stage, msg, tools, h('div', { style: 'margin-top:14px' }, choose, help, agree, pick)); preview();
  if (old) Store.photo(name).then(p => { now = { img: p.img, m: structuredClone(p.m), blob: null }; fill(); preview(); }, e => msg.replaceChildren(h('p', { class: 'note' }, nice(e))));
}
start();
