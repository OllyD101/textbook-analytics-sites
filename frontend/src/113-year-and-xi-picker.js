// ════ One way to pick a year and an XI ════
// Every page that takes them shows the same line: the XIs, then a year button that opens a sheet of years. Batting, Bowling, Fielding and
// the pages under the shared bar (.filters) follow the site's filters (selYears, selTeams); Season, Squad Depth and League take one of each and hand
// their choice on with yxKeep, so every page keeps the year you pick.
var YX = { on: null, several: false, y: new Set(), t: new Set() };
var _YX_DOWN = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
function yxYears() { return Array.from(new Set(CRICKET_DATA.matches.map(function(m) { return m.Date.slice(0, 4); }))).sort().reverse(); }

// o: { xis, xi: [chosen], all: is "All" a choice, years, y: the chosen year, label, setXi, setY: function names, cls }
function yxPicker(o) {
  var b = function(v, label, on) { return '<button type="button" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '" aria-label="' + (v ? _esc(v) + ' XI' : 'All XIs') + '" onclick="' + o.setXi + '(\'' + _esc(v) + '\')">' + _esc(label) + '</button>'; };
  return '<div class="yx ' + (o.cls || '') + '"><div class="yx-xi" role="group" aria-label="XI">' + (o.all ? b('', 'All', !o.xi.length) : '') + o.xis.map(function(x) { return b(x, x, o.xi.indexOf(x) !== -1); }).join('') + '</div>' +
    '<button type="button" class="yx-y" aria-haspopup="dialog" aria-label="Year: ' + _esc(o.label) + '" data-y="' + _esc(o.y) + '" data-years="' + _esc(o.years.join(',')) + '" data-set="' + o.setY + '"' + (o.all ? ' data-all="1"' : '') + ' onclick="yxOpen(this)"><span>' + _esc(o.label) + '</span>' + _YX_DOWN + '</button></div>';
}
// what's picked, in words ('' when nothing is), and the one season for pages that only make sense a season at a time
function yxLabel() { return [yearFilterLabel(), teamFilterLabel()].filter(Boolean).join(' · '); }
function yxIn() { return [selYears.size ? 'in ' + yearFilterLabel() : '', selTeams.size ? 'for the ' + teamFilterLabel() : ''].filter(Boolean).join(' '); }   // the same, inside a sentence
function yxSeason() { return [...selYears].sort().pop() || yxYears()[0]; }
function yxSitePicker() { return yxPicker({ xis: TEAMS, xi: [...selTeams], all: true, years: yxYears(), y: filterYear, label: yearFilterLabel() || 'All years', setXi: 'yxSetXi', setY: 'yxSetY' }); }
function yxSetXi(v) { setFilters(null, v ? [v] : []); _yxFocus('.yx-xi .on'); }
function yxSetY(v) { setFilters(v ? [v] : [], null); }
// the page is drawn again after a choice: put the keyboard back where it was
function _yxFocus(what) { var e = [].filter.call(document.querySelectorAll('.page.active .yx ' + what + ', .filters .yx ' + what), function(x) { return x.getClientRects().length; })[0]; if (e) e.focus({ preventScroll: true }); }

// Season and League take one year and one XI, so they follow when that's what was picked
function _yxFollow(y, xi) {
  if (typeof SS !== 'undefined') { if (y) SS.y = y; if (xi) SS.xi = xi; }
  if (y && _lgYears().indexOf(y) !== -1) { LG.y = y; LG.picked = true; }
  if (xi) LG.m = xi;
}
// Season or League picked one: the site's filters take it too, if the club played then. The page on screen has drawn itself already.
function yxKeep(y, xi) {
  var has = function(k, v) { return CRICKET_DATA.matches.some(function(m) { return k === 'y' ? m.Date.slice(0, 4) === v : m.Team === v; }); };
  if (y && has('y', y)) selYears = new Set([y]);
  if (xi && has('t', xi)) selTeams = new Set([xi]);
  _yxFollow(y, xi); _filtersChanged();
  var on = document.querySelector('.page.active'); on = on ? on.id.replace('page-', '') : '';
  Object.keys(PAGE_RENDERERS).forEach(function(p) { if (p !== on) _pageStale[p] = true; });
}

// The shared bar sits under the title of whichever page is open. Home doesn't use the filters, but its search does: so it shows there only while they're on.
var YX_OWN = ['season', 'league', 'squad'];
function yxBar(page) {
  var bar = document.querySelector('.filters'), box = document.getElementById('yxBar'); if (!bar || !box) return;
  if (!page) { var a = document.querySelector('.page.active'); page = a ? a.id.replace('page-', '') : 'overview'; }
  var pg = document.getElementById('page-' + page), head = pg && pg.querySelector('.pg-head');
  if (head) { if (head.nextElementSibling !== bar) head.after(bar); } else if (pg && pg.firstElementChild !== bar) pg.prepend(bar);
  box.innerHTML = yxSitePicker();
  bar.style.display = FILTERLESS_PAGES.indexOf(page) !== -1 || (page === 'overview' && !selYears.size && !selTeams.size) ? 'none' : '';
  // nothing to show (a link to a year we didn't play, or an XI that hadn't started): say so, with a way out
  var ng = document.getElementById('noGames');
  if (ng) {
    ng.hidden = !CRICKET_DATA.matches.length || YX_OWN.indexOf(page) !== -1 || getFiltered(CRICKET_DATA.matches).length > 0;
    if (!ng.hidden) ng.querySelector('span').textContent = 'No games for ' + [yearFilterLabel(), teamFilterLabel()].filter(Boolean).join(', ') + '.';
  }
  syncHeaderHeight();
}
onPageShown(yxBar);

// ── A sheet that comes up from the bottom of a phone, or sits in the middle of a bigger screen
function sheetOpen(title, sub, body, cls) {
  sheetClose();
  var d = document.createElement('div'); d.className = 'sh ' + (cls || ''); d.id = 'sheet';
  d.innerHTML = '<div class="sh-bk"></div><div class="sh-box" role="dialog" aria-modal="true" aria-labelledby="sheetT"><div class="sh-h"><div><h2 id="sheetT">' + _esc(title) + '</h2><p>' + _esc(sub) + '</p></div><button type="button" class="sh-x" aria-label="Close"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="sh-b">' + body + '</div></div>';
  document.body.appendChild(d);
  d.querySelector('.sh-bk').onclick = d.querySelector('.sh-x').onclick = sheetClose;
  return d.querySelector('.sh-b');
}
function sheetClose() { var d = document.getElementById('sheet'); if (d) d.remove(); }
document.addEventListener('keydown', function(e) { if (e.key === 'Escape' && document.getElementById('sheet')) { sheetClose(); e.stopPropagation(); } }, true);
onPageShown(sheetClose);

function yxOpen(btn) {
  YX.on = { years: btn.dataset.years.split(','), y: btn.dataset.y, set: btn.dataset.set, all: !!btn.dataset.all };
  YX.y = new Set(selYears); YX.t = new Set(selTeams); YX.several = YX.on.all && (selYears.size > 1 || selTeams.size > 1);
  sheetOpen('Which year?', 'Every page keeps the year you pick', ''); _yxDraw();
}
function _yxDraw() {
  var o = YX.on, box = document.querySelector('#sheet .sh-b'); if (!box) return;
  var b = function(k, v, label, on, cls) { return '<button type="button" class="' + (on ? 'on ' : '') + (cls || '') + '" aria-pressed="' + on + '" data-k="' + k + '" data-v="' + _esc(v) + '">' + _esc(label) + '</button>'; };
  var isOn = function(y) { return YX.several ? YX.y.has(y) : o.y === y; };
  box.innerHTML = '<div class="sh-g">' + (o.all ? b('y', '', 'All years', YX.several ? !YX.y.size : !o.y && !selYears.size, 'all') : '') + o.years.map(function(y) { return b('y', y, y, isOn(y)); }).join('') + '</div>' +
    (YX.several ? '<div class="sh-g sh-xis">' + b('t', '', 'All XIs', !YX.t.size) + TEAMS.map(function(t) { return b('t', t, t, YX.t.has(t)); }).join('') + '</div><button type="button" class="sh-go">Show these</button>'
      : o.all ? '<button type="button" class="sh-link">Pick more than one</button>' : '');
  box.querySelectorAll('[data-k]').forEach(function(e) { e.onclick = function() {
    var v = e.dataset.v, set = e.dataset.k === 'y' ? YX.y : YX.t;
    if (!YX.several) { sheetClose(); window[o.set](v); _yxFocus('.yx-y'); return; }
    if (!v) set.clear(); else if (!set.delete(v)) set.add(v);
    _yxDraw(); var again = document.querySelector('#sheet [data-k="' + e.dataset.k + '"][data-v="' + v + '"]'); if (again) again.focus({ preventScroll: true });
  }; });
  var more = box.querySelector('.sh-link'), go = box.querySelector('.sh-go');
  if (more) more.onclick = function() { YX.several = true; _yxDraw(); var f = box.querySelector('button'); if (f) f.focus({ preventScroll: true }); };
  if (go) go.onclick = function() { var all = function(s, n) { return s.size === n ? [] : [...s]; }; sheetClose(); setFilters(all(YX.y, o.years.length), all(YX.t, TEAMS.length)); _yxFocus('.yx-y'); };
}
