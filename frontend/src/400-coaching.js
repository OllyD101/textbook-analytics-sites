// ════ Coaching: For you (394), Drills (397), Winter plan, Team nets and Match day (403). One page; the view and the open drill are
// in the address (view, drill), so Back works. The plan and drill scores stay on this phone. ════
var CO = { shown: null, skill: 'all', where: 'all' };
var CO_VIEWS = [['you', 'For you'], ['drills', 'Drills'], ['plan', 'Winter plan'], ['nets', 'Team nets'], ['match', 'Match day']];
var CO_SUB = { you: 'Your last five seasons, against the club’s.', drills: 'Short drills for a net, a pair or your living room.', plan: 'Twelve weeks, two short sessions a week.', nets: 'A net session for the whole side.', match: 'What to know before you play.' };
function _coGet(k, or) { try { return JSON.parse(localStorage.getItem('hessle.' + k) || 'null') || or; } catch (e) { return or; } }
function _coPut(k, v) { try { if (v) localStorage.setItem('hessle.' + k, JSON.stringify(v)); else localStorage.removeItem('hessle.' + k); } catch (e) {} }
function _coKey() { return (getURLParam('view') || 'you') + '|' + (getURLParam('drill') || ''); }
function coOpen(view, drill) {
  showPage('coaching'); updateURL({ page: 'coaching', view: view && view !== 'you' ? view : null, drill: drill || null });
  renderCoaching(); window.scrollTo(0, 0);
}
onPageShown(function(name) { if (name !== 'coaching') updateURL({ view: null, drill: null }); else if (CO.shown !== _coKey()) renderCoaching(); });
function renderCoaching() {
  var el = document.getElementById('co'); if (!el || !hnNumbers().list.length) return;
  var v = getURLParam('view') || 'you', d = coDrill(getURLParam('drill')); if (!CO_SUB[v]) v = 'you'; CO.shown = _coKey();
  document.getElementById('co-sub').textContent = CO_SUB[v];
  el.innerHTML = '<nav class="co-views" aria-label="Coaching">' + CO_VIEWS.map(function(x) { return '<button type="button" data-v="' + x[0] + '"' + (x[0] === v ? ' class="on" aria-current="page"' : '') + '>' + x[1] + '</button>'; }).join('') + '</nav><div id="co-b"></div>';
  var nav = el.firstChild, on = nav.querySelector('.on'); nav.scrollLeft = on.offsetLeft - nav.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2;
  nav.querySelectorAll('button').forEach(function(b) { b.onclick = function() { var k = b.dataset.v; coOpen(k); var n = document.querySelector('#co .co-views .on'); if (n) n.focus({ preventScroll: true }); }; });
  var box = document.getElementById('co-b');
  if (v === 'you') { box.innerHTML = '<div id="wo"></div>'; renderWorkOn(); }
  else if (v === 'drills') { if (d) _coOne(box, d); else _coDrills(box); }
  else if (v === 'plan') _coPlan(box);
  else if (v === 'nets') _coNets(box);
  else _coMatch(box);
  _coWire(box);
}
function _coWire(box) { box.querySelectorAll('[data-drill]').forEach(function(b) { b.onclick = function() { coOpen('drills', b.dataset.drill); }; }); }
PAGE_RENDERERS.coaching = ['renderCoaching'];

// ── Drills
var CO_ICO = { home: '<path d="M4 11l8-7 8 7v9H4z"/>', net: '<path d="M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16"/>', pair: '<circle cx="8" cy="8" r="3.2"/><circle cx="16.5" cy="9" r="2.6"/><path d="M2.5 20c0-4 2.5-6 5.5-6s5.5 2 5.5 6M15 14.2c3.5-.6 6.5 1.4 6.5 5.8"/>' };
function _coRow(d, sub) {
  return '<button type="button" class="co-r" data-drill="' + d.id + '"><span class="co-i"><svg viewBox="0 0 24 24" aria-hidden="true">' + CO_ICO[d.where[0]] + '</svg></span><span class="co-t"><b>' + _esc(d.name) + '</b><small>' + _esc(sub || d.aim) + '</small></span><span class="co-m"><b>' + d.mins + '</b><small>min</small></span></button>';
}
function _coMine() {   // [drill, why] for the pointers on For you
  var p = meName(); if (!p) return []; var out = [];
  woFor(p).bad.forEach(function(x) { var d = coFor(x.title)[0]; if (d && !out.some(function(o) { return o[0] === d; })) out.push([d, 'For ' + (x.title === 'LBW' ? 'lbws' : x.title.toLowerCase())]); });
  return out;
}
var CO_CARE = '<p class="wi-note">General drills for club players, not personal coaching. Warm up first, wear a helmet against a hard ball, and stop if anything hurts.</p>';
function _coDrills(box) {
  var mine = _coMine(), chips = function(k, all, o) { return '<div class="co-ch" role="group" aria-label="' + (k === 'skill' ? 'Skill' : 'Where') + '">' + [['all', all]].concat(Object.keys(o).map(function(x) { return [x, o[x]]; })).map(function(x) { return '<button type="button" data-k="' + k + '" data-x="' + x[0] + '" aria-pressed="' + (CO[k] === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>'; };
  var hit = CO_DRILLS.filter(function(d) { return (CO.skill === 'all' || d.skill === CO.skill) && (CO.where === 'all' || d.where.indexOf(CO.where) !== -1); });
  box.innerHTML = (mine.length ? '<section class="wi-red co-mine"><small>Picked for you</small>' + mine.map(function(m) { return _coRow(m[0], m[1]); }).join('') + '</section>' : '') + chips('skill', 'All', CO_SKILL) + chips('where', 'Anywhere', CO_WHERE) +
    '<div class="co-grid">' + Object.keys(CO_SKILL).map(function(k) { var L = hit.filter(function(d) { return d.skill === k; }); return L.length ? '<section class="st-card"><h3>' + CO_SKILL[k] + '</h3>' + L.map(function(d) { return _coRow(d); }).join('') + '</section>' : ''; }).join('') + '</div>' + (hit.length ? '' : '<p class="fx-note">No drill fits both. Try Anywhere.</p>') + CO_CARE;
  box.querySelectorAll('[data-k]').forEach(function(b) { b.onclick = function() { CO[b.dataset.k] = b.dataset.x; _coDrills(box); _coWire(box); var n = box.querySelector('[data-k="' + b.dataset.k + '"][data-x="' + b.dataset.x + '"]'); if (n) n.focus({ preventScroll: true }); }; });
}
function coPitch(kind) {   // the pitch from above, bowler at the bottom
  var T = function(x, y, s) { return '<text x="' + x + '" y="' + y + '">' + s + '</text>'; }, cone = function(x, y) { return '<path d="M' + (x - 7) + ' ' + (y + 7) + 'h14l-5-15h-4z" fill="#f5a53c"/>'; }, ball = '<path d="M178 176L164 82M164 82L163 32" class="p-l"/><circle cx="164" cy="82" r="5.5" fill="#c8202f" stroke="#fff" stroke-width="1.5"/>';
  var X = { gate: ['Two cones make a gate on a good length', cone(134, 86) + cone(192, 86) + ball + T(236, 82, 'Gate, two') + T(236, 97, 'bats wide') + T(236, 186, 'You')],
    spot: ['A flat marker on a good length, just outside off stump', '<circle cx="150" cy="84" r="22" class="p-z"/><circle cx="150" cy="84" r="6" fill="#f5a53c"/><path d="M178 176L150 84" class="p-l"/>' + T(236, 82, 'Land it in') + T(236, 97, 'the circle') + T(236, 186, 'You')],
    line: ['Your front foot lands with some of it behind the popping crease, and a partner watches side-on', '<path d="M103 160h120" stroke="#f5a53c" stroke-width="4"/><rect x="170" y="158" width="11" height="24" rx="5" fill="#fff"/><circle cx="82" cy="160" r="8" fill="#5b93e8"/><path d="M92 160h64" class="p-l"/>' + T(236, 158, 'Front line') + T(236, 173, '(popping') + T(236, 188, 'crease)') + T(6, 142, 'Partner')],
    stump: ['One stump where off stump goes', '<circle cx="155" cy="22" r="6" fill="#f5a53c"/><path d="M178 176L158 80L155 26" class="p-l"/>' + T(236, 28, 'One stump') + T(236, 186, 'You')],
    bat: ['A batter in front of one stump, with a partner throwing from halfway', '<circle cx="163" cy="22" r="6" fill="#f5a53c"/><rect x="156" y="40" width="14" height="6" rx="2" fill="#fff"/><circle cx="163" cy="112" r="8" fill="#5b93e8"/><path d="M163 102V50" class="p-l"/>' + T(236, 28, 'One stump') + T(236, 48, 'You') + T(236, 116, 'Partner')] }[kind];
  return X ? '<svg class="co-p" viewBox="0 0 326 210" role="img" aria-label="' + X[0] + '"><rect x="103" y="8" width="120" height="194" rx="3" fill="#b99b6b"/><path d="M103 32h120M103 180h120" stroke="#fff" stroke-width="2"/>' + (kind === 'stump' || kind === 'bat' ? '' : '<path d="M155 22h16" class="p-s"/>') + '<path d="M155 190h16" class="p-s"/>' + X[1] + '</svg>' : '';
}
function _coYoung() {
  return '<details class="co-young"><summary><b>19 or under and bowl fast?</b> Flat-out balls in nets count towards your limit.</summary><table><thead><tr><th scope="col">Age on the day</th><th scope="col">Overs in a spell</th><th scope="col">In a day</th></tr></thead><tbody>' + CO_LIMITS.map(function(r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td></tr>'; }).join('') + '</tbody></table><p>From the <a href="' + CO_LIMITS_URL + '" target="_blank" rel="noopener">ECB’s safety regulations</a>. After a spell you need a rest before the next one.</p></details>';
}
function _coToday() { return hbToday(); }
function _coOne(box, d) {
  var S = _coGet('drills', {}), mine = (S[d.id] || []).slice(-6), wk = _coWeek(), stage = wk && _coGet('plan', {}).focus.indexOf(d.id) !== -1 ? (wk > 8 ? 2 : wk > 4 ? 1 : 0) : -1;
  var more = function(t, s, on) { return '<div class="co-step' + (on ? ' on' : '') + '"><b>' + t + (on ? ' <small>your plan is here</small>' : '') + '</b><p>' + _esc(s) + '</p></div>'; };
  box.innerHTML = '<button type="button" class="co-back" onclick="coOpen(\'drills\')">All drills</button><div class="co-one"><section class="wi-red"><small>' + CO_SKILL[d.skill] + '</small><h2>' + _esc(d.name) + '</h2><p>' + _esc(d.aim) + '</p>' + coPitch(d.pic) +
    '<div class="co-kit"><span><small>Time</small><b>' + d.mins + ' min</b></span><span><small>Where</small><b>' + d.where.map(function(w) { return CO_WHERE[w].replace(/^(At|In a) /, ''); }).join(' or ') + '</b></span></div><p class="co-need">You need: ' + _esc(d.kit.charAt(0).toLowerCase() + d.kit.slice(1)) + '</p></section>' +
    '<section class="st-card"><h3>How to do it</h3><ol class="co-ol">' + d.steps.map(function(s) { return '<li>' + _esc(s) + '</li>'; }).join('') + '</ol></section>' +
    '<section class="st-card"><h3>When it gets easy</h3>' + more('Harder', d.harder, stage === 1) + more('Like a game', d.game, stage === 2) + '</section>' +
    '<section class="st-card"><h3>Your scores <small>out of ' + d.score[0] + '</small></h3>' + (mine.length ? '<div class="wo-cols co-sc">' + mine.map(function(x, i) { return '<div><b>' + x[1] + '</b><i style="height:' + Math.max(3, Math.round(70 * x[1] / d.score[0])) + 'px"' + (i === mine.length - 1 ? ' class="now"' : '') + '></i><small>' + _shortDate(x[0]).slice(0, 6) + '</small></div>'; }).join('') + '</div>' : '<p class="hn-p">Count the ' + _esc(d.score[1]) + '.</p>') +
    '<form class="co-add"><label for="coS">Today’s score</label><input id="coS" type="number" inputmode="numeric" min="0" max="' + d.score[0] + '" required><button type="submit">Add</button></form>' + (mine.length ? '<button type="button" class="co-undo">Remove the last one</button>' : '') + '</section></div>' +
    (d.fast ? _coYoung() : '') + CO_CARE;
  var again = function() { _coPut('drills', S); _coOne(box, d); };
  box.querySelector('form').onsubmit = function(e) { e.preventDefault(); var v = Math.round(+document.getElementById('coS').value); if (!(v >= 0 && v <= d.score[0])) return; var L = S[d.id] = (S[d.id] || []).filter(function(x) { return x[0] !== _coToday(); }); L.push([_coToday(), v]); if (L.length > 30) L.shift(); again(); };
  var u = box.querySelector('.co-undo'); if (u) u.onclick = function() { S[d.id].pop(); if (!S[d.id].length) delete S[d.id]; again(); };
}

// ── Winter plan: { start: a Monday, focus: [drill ids], done: { '3:0': 1 } } where 3 is the week and 0, 1, 2 the session
function _coMonday(iso) { var d = _isoDay(iso); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function _coPlus(iso, n) { var d = _isoDay(iso); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function _coWeek() { var P = _coGet('plan', null); if (!P || !P.start) return 0; return Math.floor(Math.round((_isoDay(_coToday()) - _isoDay(P.start)) / 864e5) / 7) + 1; }
function coSessions(P, w) {   // two that go round the drills picked, and one for home
  var F = P.focus.map(coDrill).filter(Boolean), home = CO_DRILLS.filter(function(d) { return d.where.indexOf('home') !== -1 && P.focus.indexOf(d.id) === -1; }), sk = F.map(function(d) { return d.skill; }), H = home.filter(function(d) { return sk.indexOf(d.skill) !== -1; }); if (!H.length) H = home;
  return [F[((w - 1) * 2) % F.length], F.length > 1 ? F[((w - 1) * 2 + 1) % F.length] : F[0], H[(w - 1) % H.length]];
}
function _coNet(P, w) { var a = _coPlus(P.start, (w - 1) * 7), z = _coPlus(a, 6); return netsAll().filter(function(d) { return d >= a && d <= z; })[0] || ''; }   // that week's Sunday nets, if there are any
var CO_STAGE = [['1–4', 'Get it right', 'As the drill says, without rushing'], ['5–8', 'Make it harder', 'The harder version, with a score to beat'], ['9–12', 'Like a game', 'A batter, a field or a target']];
function _coPlan(box) {
  var P = _coGet('plan', null); if (!P || !P.focus || !P.focus.filter(coDrill).length) return _coPick(box, null);
  var now = _coWeek(), w = Math.min(12, Math.max(1, now)), net = _coNet(P, w), st = w > 8 ? 2 : w > 4 ? 1 : 0, S = coSessions(P, w), done = function(k, i) { return !!(P.done || {})[k + ':' + i]; }, n = [0, 1].filter(function(i) { return done(w, i); }).length, all = 0;
  for (var k = 1; k <= 12; k++) for (var i = 0; i < 2; i++) if (done(k, i)) all++;
  box.innerHTML = '<div class="co-one"><section class="wi-red"><small>' + (meName() ? _esc(meName().split(' ')[0]) + '’s winter plan' : 'Your winter plan') + '</small><h2>' + (now > 12 ? 'Twelve weeks done' : now < 1 ? 'Starts ' + _shortDate(P.start) : 'Week ' + w + ' of 12') + '</h2><p>' + (now > 12 ? 'You ticked off ' + all + ' of 24 sessions.' : CO_STAGE[st][1] + '. ' + all + ' of 24 sessions ticked off.') + '</p><div class="co-wk" role="img" aria-label="' + all + ' of 24 sessions done">' + Array.from({ length: 12 }, function(_, j) { var c = [0, 1].filter(function(i) { return done(j + 1, i); }).length; return '<i class="' + (c === 2 ? 'all' : c ? 'half' : '') + (j + 1 === now ? ' now' : '') + '"></i>'; }).join('') + '</div></section>' +
    (now > 12 ? '<button type="button" class="cf-go" data-new>Start another</button>' : '<section class="st-card"><h3>' + (now < 1 ? 'The first week' : 'This week') + ' <small>' + n + ' of 2 done</small></h3>' + S.map(function(d, i) { return '<div class="co-do"><button type="button" class="co-tick" role="checkbox" aria-checked="' + done(w, i) + '" data-t="' + i + '" aria-label="' + _esc(d.name) + ' done"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button><button type="button" class="co-dt" data-drill="' + d.id + '"><b>' + _esc(d.name) + '</b><small>' + d.mins + ' min, ' + (i === 2 ? 'at home, if you’ve time' : net ? 'at nets on ' + netsDay(net) : CO_WHERE[d.where[0]].toLowerCase()) + '</small>' + (i < 2 && st ? '<small>' + _esc(st === 1 ? d.harder : d.game) + '</small>' : '') + '</button></div>'; }).join('') + '</section>') +
    '<section class="st-card"><h3>How it builds</h3>' + CO_STAGE.map(function(x, i) { return '<div class="co-stage' + (i === st && now <= 12 ? ' on' : '') + '"><b>' + x[0] + '</b><span><strong>' + x[1] + '</strong><small>' + x[2] + '</small></span></div>'; }).join('') + '</section>' +
    '<section class="st-card co-cal"><span><b>Remind me</b><small>Adds the weeks left to your phone’s calendar, with an alert the evening before nets</small></span><button type="button" data-cal>Add</button></section></div>' + (S.some(function(d) { return d.fast; }) ? _coYoung() : '') +
    '<p class="wi-note">Your ticks and scores are kept on this phone only. <button type="button" class="co-link" data-new>Change what I’m working on</button></p>' + CO_CARE;
  box.querySelectorAll('[data-t]').forEach(function(b) { b.onclick = function() { var key = w + ':' + b.dataset.t; P.done = P.done || {}; if (P.done[key]) delete P.done[key]; else P.done[key] = 1; _coPut('plan', P); _coPlan(box); _coWire(box); box.querySelector('[data-t="' + b.dataset.t + '"]').focus({ preventScroll: true }); }; });
  box.querySelectorAll('[data-new]').forEach(function(b) { b.onclick = function() { _coPick(box, now > 12 ? null : P); window.scrollTo(0, 0); }; });
  var c = box.querySelector('[data-cal]'); if (c) { if (now >= 12 && !(net > _coToday())) c.closest('section').remove(); else c.onclick = function() { coCalendar(P, Math.max(1, now + (net > _coToday() ? 0 : 1))); }; }
}
// choose up to three things to work on; yours are ticked already
function _coPick(box, P) {
  var L = CO_DRILLS.filter(function(d) { return d.fix.length && d.id !== 'runup'; }), mine = _coMine().map(function(m) { return m[0].id; }), on = new Set(P ? P.focus : mine.slice(0, 3)), n0 = netsLeft()[0], late = n0 && n0 === netsAll()[0] && _coMonday(n0) > _coToday() ? n0 : '';   // before nets begin, the plan waits for them
  box.innerHTML = '<section class="wi-red"><h2>' + (P ? 'What are you working on?' : 'Twelve weeks, half an hour a week') + '</h2><p>Pick up to three. ' + (mine.length && !P ? 'Yours are ticked, from what the scorecards say.' : 'You can change them at any time.') + '</p></section><div class="co-grid">' + ['bowl', 'bat'].map(function(k) { return '<section class="st-card"><h3>' + CO_SKILL[k] + '</h3>' + L.filter(function(d) { return d.skill === k; }).map(function(d) { return '<label class="co-pk"><input type="checkbox" value="' + d.id + '"' + (on.has(d.id) ? ' checked' : '') + '><span><b>' + _esc(d.aim) + '</b><small>' + _esc(d.name) + '</small></span></label>'; }).join('') + '</section>'; }).join('') + '</div><button type="button" class="cf-go">' + (P ? 'Save' : late ? 'Start with nets on ' + netsDay(late) : 'Start this week') + '</button>' + (late && !P ? '<button type="button" class="w-more co-wide" data-now>Start this week instead</button>' : '') + (P ? '<button type="button" class="w-more co-wide" data-stop>Stop the plan</button>' : '');
  var B = Array.from(box.querySelectorAll('input')), go = box.querySelector('.cf-go'), sync = function() { var n = B.filter(function(b) { return b.checked; }).length; B.forEach(function(b) { b.disabled = !b.checked && n >= 3; }); go.disabled = !n; var x = box.querySelector('[data-now]'); if (x) x.disabled = !n; };
  B.forEach(function(b) { b.onchange = sync; }); sync();
  var save = function(from) { var f = B.filter(function(b) { return b.checked; }).map(function(b) { return b.value; }); _coPut('plan', P ? Object.assign({}, P, { focus: f }) : { start: _coMonday(from), focus: f, done: {} }); renderCoaching(); window.scrollTo(0, 0); };
  go.onclick = function() { save(late || _coToday()); };
  var s0 = box.querySelector('[data-now]'); if (s0) s0.onclick = function() { save(_coToday()); };
  var s = box.querySelector('[data-stop]'); if (s) s.onclick = function() { _coPut('plan', null); renderCoaching(); };
}
function coIcs(P, from) {   // an all-day note for each week: on the day of nets, with an alert at 6 the evening before, or on the Monday when there are none
  var e = function(s) { return s.replace(/([,;\\])/g, '\\$1'); }, day = function(iso) { return iso.replace(/-/g, ''); }, out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hessle CC//Winter plan//EN'];
  for (var w = from; w <= 12; w++) { var net = _coNet(P, w), m = net || _coPlus(P.start, (w - 1) * 7), S = coSessions(P, w); out.push('BEGIN:VEVENT', 'UID:hessle-plan-' + day(P.start) + '-' + w + '@textbookanalytics.co.uk', 'DTSTAMP:' + day(_coToday()) + 'T000000Z', 'DTSTART;VALUE=DATE:' + day(m), 'DTEND;VALUE=DATE:' + day(_coPlus(m, 1)), 'SUMMARY:' + e((net ? 'Nets, week ' : 'Cricket, week ') + w + ' of 12: ' + (S[0] === S[1] ? S[0].name + ' twice' : S[0].name + ' and ' + S[1].name)), 'URL:https://textbookanalytics.co.uk/?page=coaching&view=plan', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Winter plan', 'TRIGGER:' + (net ? '-PT6H' : 'PT18H'), 'END:VALARM', 'END:VEVENT'); }
  return out.concat('END:VCALENDAR').join('\r\n') + '\r\n';
}
function coCalendar(P, from) {
  var f = new File([coIcs(P, from)], 'hessle-winter-plan.ics', { type: 'text/calendar' }), u = URL.createObjectURL(f), a = document.createElement('a');
  a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function() { URL.revokeObjectURL(u); }, 60000);
  siteToast('Open the file to add the reminders to your calendar.');
}
