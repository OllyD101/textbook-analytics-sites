// ════ This is me: pick your name once, and Home opens with your numbers and the leaderboards mark you ════
// The name is kept on this phone only (localStorage 'hessle.me'; '-' means "not a player, don't ask"). A name that isn't in the
// club's list any more counts as nobody.
var ME = { name: '' };
try { ME.name = localStorage.getItem('hessle.me') || ''; } catch (e) {}
function meName() {
  if (!ME.name || ME.name === '-') return '';
  if (ME.ok !== ME.name && CRICKET_DATA && CRICKET_DATA.matches && CRICKET_DATA.matches.length) ME.ok = clubPlayers().indexOf(ME.name) !== -1 ? ME.name : '';
  return ME.ok === ME.name ? ME.name : '';
}
function meSet(n) {
  ME.name = n; ME.ok = null;
  try { if (n) localStorage.setItem('hessle.me', n); else localStorage.removeItem('hessle.me'); } catch (e) {}
  sheetClose(); topBar(); renderAll();
}
// For lists of players
function isMe(n) { return !!n && n === meName(); }
function meCls(n) { return isMe(n) ? ' me-row' : ''; }
function meTag(n) { return isMe(n) ? '<span class="me-tag">You</span>' : ''; }
function meMarkTable(tbody) {   // a table with a player column: the rows with your name in a cell of its own
  var n = meName();
  tbody.querySelectorAll('tr').forEach(function(r) {
    var td = n && [].find.call(r.cells, function(c) { return c.textContent.replace(/You$/, '').trim() === n; });
    r.classList.toggle('me-tr', !!td); var tag = r.querySelector('.me-tag');
    if (td && !tag) (td.querySelector('a,button,.player-link') || td).insertAdjacentHTML('beforeend', meTag(n)); else if (!td && tag) tag.remove();
  });
}

// Three numbers: this season's runs (or wickets, for a bowler), average and place in the club. For a week after a game, that game first.
function meNums(n) {
  var D = CRICKET_DATA, season = _hbSeason(), yy = '’' + season.slice(2), out = /^(not out|retired not out)$/i;
  var ours = function(k) { return function(r) { return r[k] === n && r.Dismissal !== 'DNB'; }; }, inS = function(r) { return r.Date.slice(0, 4) === season; };
  var bat = D.batting.filter(ours('Batter')), bowl = D.bowling.filter(ours('Bowler'));
  var sum = function(rows, f) { return rows.reduce(function(a, r) { return a + (+r[f] || 0); }, 0); };
  var tot = function(b, w) { var runs = sum(b, 'Runs'), wk = sum(w, 'Wickets'), outs = b.filter(function(r) { return !out.test(r.Dismissal || ''); }).length;
    var bowler = wk > 0 && wk * 20 >= runs, avg = bowler ? sum(w, 'Runs') / wk : outs ? runs / outs : null;
    return { bowler: bowler, v: bowler ? wk : runs, what: bowler ? 'wickets' : 'runs', avg: avg === null ? '–' : avg.toFixed(1) }; };
  var sb = bat.filter(inS), sw = bowl.filter(inS), num = function(v) { return v.toLocaleString('en-GB'); };
  if (!sb.length && !sw.length) { var c = tot(bat, bowl); return [[num(c.v), 'career ' + c.what], [c.avg, 'average'], [num(Object.keys(gamesByPlayer()[n] || {}).length), 'games']]; }
  var s = tot(sb, sw), all = {};
  (s.bowler ? D.bowling : D.batting).filter(inS).forEach(function(r) { var k = s.bowler ? r.Bowler : r.Batter; if (!NOT_PLAYERS.has(k)) all[k] = (all[k] || 0) + (+(s.bowler ? r.Wickets : r.Runs) || 0); });
  var place = 1 + Object.keys(all).filter(function(k) { return all[k] > s.v; }).length;
  var line = [[num(s.v), s.what + ' ' + yy], [s.avg, 'average'], [place + sdOrd(place), 'in the club']];
  var last = sb.concat(sw).sort(function(a, b) { return a.Date < b.Date ? 1 : -1; })[0], ago = (Date.now() - new Date(last.Date + 'T12:00:00').getTime()) / 86400000;
  if (ago < 7.5) {
    var on = function(r) { return r.Date === last.Date && r.Team === last.Team; }, b = sb.filter(on)[0], w = sw.filter(on)[0];
    var useW = w && (!b || (w.Wickets || 0) * 20 >= (b.Runs || 0));
    line = [[useW ? (w.Wickets || 0) + '/' + (w.Runs || 0) : (b.Runs || 0) + (out.test(b.Dismissal || '') ? '*' : ''), 'v ' + String(last.Opponent).replace(/ CC$/, '')], line[0], line[2]];
  }
  return line;
}
function meStrip() {
  var n = meName(), go = '<svg class="me-go" aria-hidden="true" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>';
  if (ME.name === '-') return '';
  if (!n) return '<div class="mestrip me-ask"><button type="button" class="me-in" onclick="mePick()">' + _hbIco(HB_I.users) + '<span class="me-t"><b>Play for Hessle?</b><small>Pick your name, see your numbers</small></span>' + go + '</button>' +
    '<button type="button" class="me-x" aria-label="I don’t play: hide this" onclick="meSet(\'-\')"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg></button></div>';
  var p = photoFor(n), k = meNums(n);
  return '<button type="button" class="mestrip' + (p ? ' cut' : '') + '" onclick="sdOpenProfile(meName())" aria-label="' + _esc(n + ': ' + k.map(function(x) { return x[0] + ' ' + x[1]; }).join(', ') + '. Your profile') + '">' +
    (p ? '<img class="me-cut" src="' + p + '" alt="">' : _hbFace(n, 'me-face')) + '<span class="me-n">' + k.map(function(x) { return '<span><b>' + _esc(x[0]) + '</b><small>' + _esc(x[1]) + '</small></span>'; }).join('') + '</span>' + go + '</button>';
}
// Pick your name: this season's players first, then everyone, by games played
function mePick() {
  var box = sheetOpen('Which one’s you?', 'Kept on this device only. No account needed.', '<label class="sr-only" for="meQ">Find your name</label><input id="meQ" type="search" autocomplete="off" placeholder="Type your name"><div class="me-list"></div>', 'me-sh');
  var g = gamesByPlayer(), s = _hbSeason(), now = {}, q = box.querySelector('input');
  Object.keys(g).forEach(function(n) { now[n] = Object.keys(g[n]).some(function(k) { return k.slice(0, 4) === s; }) ? 1 : 0; });
  var names = clubPlayers().sort(function(a, b) { return (now[b] || 0) - (now[a] || 0) || Object.keys(g[b] || {}).length - Object.keys(g[a] || {}).length; });
  var draw = function() {
    var w = q.value.trim().toLowerCase(), hit = names.filter(function(n) { return n.toLowerCase().indexOf(w) !== -1; }).slice(0, 30);
    box.querySelector('.me-list').innerHTML = hit.map(function(n) { var c = Object.keys(g[n] || {}).length; return '<button type="button" data-n="' + _esc(n) + '">' + _hbFace(n) + '<b>' + _esc(n) + '</b><small>' + c + ' game' + (c === 1 ? '' : 's') + '</small></button>'; }).join('') || '<p>No player matches that.</p>';
    box.querySelectorAll('[data-n]').forEach(function(b) { b.onclick = function() { meSet(b.dataset.n); }; });
  };
  q.oninput = draw; draw();
}
// on a player's profile: say it's you, or that it isn't any more
function meProfileBtn(p) {
  return isMe(p) ? '<button type="button" class="me-btn on" aria-pressed="true" onclick="meSet(\'\')">✓ This is you</button>' : '<button type="button" class="me-btn" aria-pressed="false" data-me="' + _esc(p) + '" onclick="meSet(this.dataset.me)">This is me</button>';
}
