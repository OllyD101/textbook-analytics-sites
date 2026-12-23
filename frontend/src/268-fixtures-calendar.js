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

