// ════ Fixtures calendar: subscribe once, every fixture appears and stays up to date ════
function openCalendar() {
  var base = new URL('calendar/', location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, '')).href;
  var pick = function(xi) { return base + 'hessle-' + xi + '.ics'; };
  var m = document.getElementById('calModal');
  if (!m) {
    document.body.insertAdjacentHTML('beforeend', '<div id="calModal" class="yt-overlay" role="dialog" aria-modal="true" aria-labelledby="calH"><div class="yt-box cal-box">' +
      '<div class="yt-head"><b id="calH">Fixtures in your calendar</b><button type="button" class="yt-close" aria-label="Close" onclick="document.getElementById(\'calModal\').classList.remove(\'on\')">&times;</button></div>' +
      '<div class="cal-body"><p>Subscribe once and every Hessle fixture appears in your phone’s calendar, with start times and the ground. Rearranged games move by themselves, and results are added after each game.</p>' +
      '<div class="tabs cal-xis" role="group" aria-label="Which games"></div><div class="cal-btns"></div><p class="cal-note"></p></div></div></div>');
    m = document.getElementById('calModal');
    m.addEventListener('click', function(e) { if (e.target === m) m.classList.remove('on'); });
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape') m.classList.remove('on'); });
  }
  var draw = function(xi) {
    var url = pick(xi), web = url.replace(/^https?:/, 'webcal:'), name = xi === 'all' ? 'Hessle CC fixtures' : 'Hessle CC ' + xi + ' XI fixtures';
    m.querySelector('.cal-xis').innerHTML = ['all', '1st', '2nd', '3rd'].map(function(x) { return '<button type="button" class="tab' + (x === xi ? ' active' : '') + '" data-xi="' + x + '">' + (x === 'all' ? 'All XIs' : x + ' XI') + '</button>'; }).join('');
    m.querySelectorAll('.cal-xis .tab').forEach(function(b) { b.onclick = function() { draw(b.dataset.xi); }; });
    m.querySelector('.cal-btns').innerHTML =
      '<a class="cal-btn" href="' + _esc(web) + '">iPhone / Mac (Apple Calendar)</a>' +
      '<a class="cal-btn" href="https://calendar.google.com/calendar/render?cid=' + encodeURIComponent(web) + '" target="_blank" rel="noopener">Google Calendar (Android)</a>' +
      '<a class="cal-btn" href="https://outlook.live.com/calendar/0/addfromweb?url=' + encodeURIComponent(url) + '&name=' + encodeURIComponent(name) + '" target="_blank" rel="noopener">Outlook</a>' +
      '<button type="button" class="cal-btn ghost" id="calCopy">Copy the link</button>';
    m.querySelector('#calCopy').onclick = function() { (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function() { siteToast('Calendar link copied.'); }, function() { prompt('Calendar link:', url); }); };
    m.querySelector('.cal-note').textContent = 'Fixtures appear once Play-Cricket publishes them for the season. Calendar apps check for changes every few hours.';
  };
  draw('all');
  m.classList.add('on');
}

// ════ Notification choices: which teams, and which kinds of notification ════
var ALERT_DEFAULTS = { xis: ['1st', '2nd', '3rd'], gameday: true, results: true, stream: true, breaks: true, milestones: true, wickets: false, overs: false, news: true };
var ALERT_KINDS = [
  ['gameday', 'Match day', 'The morning of a game: who we’re playing, where, and a link to their scouting report'],
  ['results', 'Results round-up', 'After the weekend’s games: the result, margin, score and Man of the Match'],
  ['stream', 'Stream starting', '“Live now” when a home game’s stream begins'],
  ['breaks', 'Innings breaks, tight finishes and the final score', 'The target at the break, a close chase, and the result as it happens'],
  ['milestones', 'Milestones', '50s, 100s and five-wicket hauls, ours and theirs'],
  ['wickets', 'Every wicket', 'Who’s out, how, and the score'],
  ['overs', 'Score every 10 overs', 'A quick update as the game goes on'],
  ['news', 'Club news', 'Now and then, out of season too: the season preview, fixtures out, the first game coming']
];
function _alertPrefs() {
  var p = JSON.parse(JSON.stringify(ALERT_DEFAULTS));
  // keeps every saved choice, including the fantasy game's reminders (fantasy, fantasy_user), which are set on fantasy.html
  try { var s = JSON.parse(localStorage.getItem('hessle.alertPrefs') || 'null'); if (s) Object.keys(s).forEach(function(k) { p[k] = s[k]; }); } catch (e) {}
  return p;
}
var _prefTimer = null;
function _setAlertPrefs(p) {
  try { localStorage.setItem('hessle.alertPrefs', JSON.stringify(p)); } catch (e) {}
  clearTimeout(_prefTimer);
  _prefTimer = setTimeout(async function() {
    try {
      var sub = await _alertSub();
      if (sub && _alertsSaved()) { await _alertsRpc('push_set_prefs', { p_endpoint: sub.endpoint, p_prefs: p }); siteToast('Saved.', 1500); }
    } catch (e) { siteToast('Couldn’t save your choices just now. Please try again.'); }
  }, 600);
}
function openAlertSettings(focusXI) {
  var m = document.getElementById('alertModal');
  if (!m) {
    document.body.insertAdjacentHTML('beforeend', '<div id="alertModal" class="yt-overlay" role="dialog" aria-modal="true" aria-labelledby="alH"><div class="yt-box cal-box">' +
      '<div class="yt-head"><b id="alH">Notifications</b><button type="button" class="yt-close" aria-label="Close" onclick="document.getElementById(\'alertModal\').classList.remove(\'on\')">&times;</button></div>' +
      '<div class="cal-body" id="alBody"></div></div></div>');
    m = document.getElementById('alertModal');
    m.addEventListener('click', function(e) { if (e.target === m) m.classList.remove('on'); });
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape') m.classList.remove('on'); });
  }
  m._focus = focusXI || null;
  _drawAlertSettings(); m.classList.add('on');
}
async function _drawAlertSettings() {
  var m = document.getElementById('alertModal'); if (!m) return;
  var body = document.getElementById('alBody'), p = _alertPrefs();
  var on = false; try { on = !!(await _withTimeout(_alertSub(), 4000, 'Checking')) && Notification.permission === 'granted' && _alertsSaved(); } catch (e) {}
  var needsHome = _isIOS() && !_isInstalled(), focus = m._focus;
  body.innerHTML =
    (needsHome ? '<div class="al-ios"><b>On iPhone, add Hessle CC to your Home Screen first</b><ol>' +
      '<li>In Safari, tap the <b>Share</b> button</li><li>Choose <b>Add to Home Screen</b></li>' +
      '<li>Open Hessle CC from your Home Screen and tap the bell again to turn notifications on</li></ol>' +
      '<small>Pick your teams below now and they’ll be ready.</small></div>' : '') +
    '<p>' + (on ? '<b class="al-on">Notifications are on</b> for this ' + (_isIOS() || /Android/i.test(navigator.userAgent) ? 'phone' : 'browser') + '. Changes save as you make them.'
               : 'Choose the teams and the notifications you want, then turn them on.') + '</p>' +
    (focus && p.xis.indexOf(focus) < 0 ? '<p class="al-hint">Tick the <b>' + focus + ' XI</b> below to follow its games.</p>' : '') +
    '<div class="al-h">Teams</div><div class="al-xis">' + ['1st', '2nd', '3rd'].map(function(x) {
      return '<button type="button" class="al-xi' + (p.xis.indexOf(x) >= 0 ? ' on' : '') + (x === focus ? ' focus' : '') + '" aria-pressed="' + (p.xis.indexOf(x) >= 0) + '" data-xi="' + x + '">' + x + ' XI</button>';
    }).join('') + '</div>' +
    '<div class="al-h">Tell me about</div><div class="al-list">' + ALERT_KINDS.map(function(k) {
      return '<label class="al-row"><input type="checkbox" data-k="' + k[0] + '"' + (p[k[0]] ? ' checked' : '') + '><span><b>' + k[1] + '</b><small>' + k[2] + '</small></span></label>';
    }).join('') + '</div>' +
    '<p class="cal-note">Live updates for a game share one notification, headed with the latest score. Live scores need the scorers to be using the Play-Cricket app.</p>' +
    (needsHome ? ''
      : on ? '<button type="button" class="cal-btn ghost" id="alOff">Turn off all notifications</button>'
           : '<button type="button" class="cal-btn" id="alOn">Turn on notifications</button>');
  body.querySelectorAll('.al-xi').forEach(function(b) {
    b.onclick = function() {
      var q = _alertPrefs(), x = b.dataset.xi, i = q.xis.indexOf(x);
      if (i >= 0) { if (q.xis.length === 1) { siteToast('Keep at least one team, or turn notifications off.'); return; } q.xis.splice(i, 1); } else q.xis.push(x);
      q.xis.sort(); _setAlertPrefs(q); _drawAlertSettings();
    };
  });
  body.querySelectorAll('.al-row input').forEach(function(c) {
    c.onchange = function() { var q = _alertPrefs(); q[c.dataset.k] = c.checked; _setAlertPrefs(q); };
  });
  var bOn = document.getElementById('alOn'), bOff = document.getElementById('alOff');
  if (bOn) bOn.onclick = async function() { await toggleResultAlerts(bOn); _drawAlertSettings(); };
  if (bOff) bOff.onclick = async function() { await toggleResultAlerts(bOff); _drawAlertSettings(); };
}

