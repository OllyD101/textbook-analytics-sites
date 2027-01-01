// ============================================================
// DEEP LINKS
// ============================================================
function updateURL(params) {
  try {
    var url = new URL(window.location.href);
    Object.keys(params).forEach(function(k) {
      if(params[k]) url.searchParams.set(k, params[k]);
      else url.searchParams.delete(k);
    });
    var u = url.toString();
    if (_navKey(u) !== _navKey(location.href) && !_navRestoring && Date.now() - _navLastPush > 500) _navPush(u);
    else window.history.replaceState(history.state, '', u);
    clearTimeout(pageTitle.t); pageTitle.t = setTimeout(pageTitle, 0);   // once the page has its heading
  } catch(e) {}
}

// ── Back: every move to a new page, player, opponent or game is a step in the browser's history, so the Back
// button (and the phone's back gesture) returns to exactly where you were: same page, same filters, same scroll.
var _navRestoring = true, _navLastPush = 0, _navHere = '';   // _navHere: the name of the page now showing, for the next Back label   // held until the first page has been shown (see the end of init)
try { history.scrollRestoration = 'manual'; } catch (e) {}
function _navKey(u) {
  try { var q = new URL(u).searchParams; return ['page', 'player', 'opponent', 'd', 't', 'o', 'who', 'view', 'drill'].map(function(k) { return q.get(k) || ''; }).join('|'); } catch (e) { return u; }
}
function _navLabel() {
  var a = document.querySelector('.page.active'); if (!a) return '';
  if (a.id === 'page-match' && typeof _MC !== 'undefined' && _MC) return _MC.Team + ' XI v ' + _MC.Opponent;
  var pl = getURLParam('player'); if (a.id === 'page-profiles' && pl) return pl;
  var op = getURLParam('opponent'); if (a.id === 'page-opponents' && op) return op;
  var kid = NAV_KIDS[a.id.replace('page-', '')]; if (kid) return kid.name;
  var h = a.querySelector('.pg-head h1, h1, h2'); var t = h ? h.textContent.trim() : '';
  return t.length > 30 ? t.slice(0, 28) + '…' : t;
}
// The browser tab says which page, player, club or game it is
function pageTitle() {
  var a = document.querySelector('.page.active'), l = a && a.id !== 'page-overview' ? _navLabel() : '';
  document.title = (l ? l + ' · ' : '') + 'Hessle CC Stats';
}
function _navPush(u) {
  var cur = history.state || {};
  if (typeof _mnavStep !== 'undefined' && _mnavStep) {   // leaving from the phone menu: its history step becomes the new page
    _mnavStep = false;
    history.replaceState({ depth: (cur.depth || 0) + 1, from: cur.fromBelow || '' }, '', u);
  } else {
    history.replaceState(Object.assign({}, cur, { scroll: _navY() }), '', location.href);
    history.pushState({ depth: (cur.depth || 0) + 1, from: _navHere || _navLabel() }, '', u);
  }
  _navLastPush = Date.now();
  _navSyncBack(); _navSettle();
}
// where you were scrolled when you tapped (pages scroll to the top as they change, so reading scrollY later is too late)
var _navTapY = 0, _navTapT = 0;
document.addEventListener('click', function() { _navTapY = window.scrollY; _navTapT = Date.now(); }, true);
function _navY() { return Date.now() - _navTapT < 1500 ? _navTapY : window.scrollY; }
function _navSettle() { clearTimeout(_navSettle.t); _navSettle.t = setTimeout(function() { _navHere = _navLabel(); pageTitle(); }, 600); }
function _navSyncBack() {
  var b = document.getElementById('navBack'); if (!b) return;
  var st = history.state || {};
  var show = (st.depth || 0) > 0 && !st.mnav;
  b.hidden = !show;
  if (show) b.querySelector('span').textContent = st.from ? 'Back to ' + (st.from === 'What do you want to know?' ? 'Home' : st.from) : 'Back';
}
function navBack() { history.back(); }
function _navRestore(st) {
  _navRestoring = true;
  var page = getURLParam('page');
  try {
    if (page === 'match' && getURLParam('d') && getURLParam('t')) openMatchCentre(getURLParam('d'), getURLParam('t'), getURLParam('o'), getURLParam('tab'));
    else if (!page && !getURLParam('player') && !getURLParam('opponent')) showPage('overview');
    else applyDeepLink();
  } catch (e) {}
  _navSyncBack();
  var y = (st && st.scroll) || 0;
  var go = function() { try { window.scrollTo({ top: y, behavior: 'instant' }); } catch (e) { window.scrollTo(0, y); } };
  setTimeout(go, 380); setTimeout(go, 800);   // again once tables and charts have filled in
  setTimeout(function() { _navRestoring = false; _navSyncBack(); _navSettle(); var tb = document.getElementById('tabbar'); if (tb) tb.classList.remove('tb-small'); }, 900);
}

function getURLParam(key) {
  try { return new URL(window.location.href).searchParams.get(key); }
  catch(e) { return null; }
}

function applyDeepLink() {
  var page     = getURLParam('page') || (getURLParam('demo') === 'live' ? 'watch' : null);   // ?demo=live opens Watch with a made-up game
  var player   = getURLParam('player');
  var ptab     = getURLParam('ptab'), withP = getURLParam('with');   // the profile's tab, and who he's being compared with
  var opponent = getURLParam('opponent');
  var year     = getURLParam('year');
  var team     = getURLParam('team');

  var yearTo   = getURLParam('to');
  var ys = year ? year.split(',') : null;
  if (ys && ys.length === 1 && yearTo) { ys = []; for (var y = +year; y <= +yearTo; y++) ys.push(String(y)); }
  if(year||team) setFilters(ys, team ? team.split(',') : null);

  function findNavBtn(pageName) {
    var found = null;
    document.querySelectorAll('.nav-btn').forEach(function(b){
      var oc = b.getAttribute('onclick')||'';
      if(oc.indexOf("'"+pageName+"'") > -1) found = b;
    });
    return found;
  }

  if(player) {
    showPage('profiles', findNavBtn('profiles'));
    setTimeout(function(){
      var sel = document.getElementById('profileSelect');
      if(sel){
        var low = player.toLowerCase(), hit = clubPlayers().filter(function(n) { return n === player; })[0] || clubPlayers().filter(function(n) { return n.toLowerCase() === low; })[0];
        sel.value = hit || ''; PF2G.miss = hit ? '' : player; PF2.tab = ['matches', 'stats', 'career', 'compare'].indexOf(ptab) !== -1 ? ptab : 'profile'; renderProfile();
        if (hit && withP && PF2.tab === 'compare' && clubPlayers().indexOf(withP) !== -1) { PF2.cmp = withP; pf2Render(); }
      }
    }, 200);
  } else if(opponent) {
    showPage('opponents', findNavBtn('opponents'));
    setTimeout(function(){ openOppDetail(opponent); }, 200);
  } else if(page) {
    if (page === 'opponents' && OP.sel) { OP.sel = null; _pageStale.opponents = true; }   // back from a club: the list, not that club again
    showPage(page, findNavBtn(page));
  }
}



