// ════ Share cards: tidy images in club colours for WhatsApp, Instagram and the like ════
function _logoImg() { return new Promise(function(res) { var i = new Image(); i.onload = function() { res(i); }; i.onerror = function() { res(null); }; var e = document.querySelector('img[src*="logo"]'); i.src = e ? e.src : 'logo.png'; }); }
function _cardBase(c, ctx, logo, kicker) {
  ctx.fillStyle = '#0c1016'; ctx.fillRect(0, 0, c.width, c.height);
  var g = ctx.createRadialGradient(c.width * 0.85, 0, 50, c.width * 0.85, 0, c.width * 0.9); g.addColorStop(0, 'rgba(214,58,70,0.22)'); g.addColorStop(1, 'rgba(12,16,22,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
  [['#d63a46', 0], ['#3d7fe0', 1], ['#2fa35a', 2]].forEach(function(s) { ctx.fillStyle = s[0]; ctx.fillRect(s[1] * c.width / 3, 0, c.width / 3, 14); });
  if (logo) { var h = 130, w = logo.width * h / logo.height; ctx.drawImage(logo, 70, 70, w, h); }
  ctx.fillStyle = '#e8edf3'; ctx.font = '700 52px Inter, sans-serif'; ctx.fillText('Hessle CC', logo ? 240 : 70, 132);
  ctx.fillStyle = '#8a96a6'; ctx.font = '500 34px Inter, sans-serif'; ctx.fillText(kicker, logo ? 240 : 70, 182);
}
function _fit(ctx, text, max, font, size) { var s = size; do { ctx.font = font.replace('{s}', s); s -= 2; } while (ctx.measureText(text).width > max && s > 20); return text; }
async function _cardFooter(c, ctx) {
  ctx.fillStyle = '#232c38'; ctx.fillRect(70, c.height - 130, c.width - 140, 2);
  ctx.fillStyle = '#8a96a6'; ctx.font = '500 30px Inter, sans-serif';
  ctx.fillText('Stats, live scores & streams: ' + location.host.replace(/^www\./, ''), 70, c.height - 70);
}
async function makeMatchCard(m) {
  try { await document.fonts.load('600 100px "Barlow Condensed"'); await document.fonts.load('700 40px Inter'); } catch (e) {}
  var d = _mcData(m), c = document.createElement('canvas'); c.width = 1080; c.height = 1350; var ctx = c.getContext('2d'), logo = await _logoImg();
  _cardBase(c, ctx, logo, m.Team + ' XI · ' + _shortDate(m.Date) + ' · ' + (m['Home/Away'] === 'Home' ? 'Home' : 'Away'));
  var res = m.Result === 'W' ? ['WON', '#2fa35a'] : m.Result === 'L' ? ['LOST', '#d63a46'] : ['RESULT', '#56606e'];
  ctx.fillStyle = res[1]; var pw = 190; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(70, 270, pw, 70, 35) : ctx.rect(70, 270, pw, 70); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '800 38px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(res[0], 70 + pw / 2, 318); ctx.textAlign = 'left';
  var batFirst = m['Bat/Field First'] === 'Bat';
  var lines = [['Hessle', _mcScore(m['Runs Scored'], m['Wickets Lost']), m['Overs Batted'], m.Result !== 'L'], [m.Opponent, _mcScore(m['Runs Conceded'], m['Wickets Taken']), m['Overs Bowled'], m.Result === 'L']];
  if (!batFirst) lines.reverse();
  lines.forEach(function(L, i) {
    var y = 470 + i * 150;
    ctx.fillStyle = L[3] ? '#e8edf3' : '#8a96a6'; _fit(ctx, L[0], 560, '700 {s}px Inter, sans-serif', 56); ctx.fillText(L[0], 70, y);
    ctx.textAlign = 'right'; ctx.font = '600 128px "Barlow Condensed", sans-serif'; ctx.fillText(L[1], 1010, y + 18);
    ctx.font = '500 30px Inter, sans-serif'; ctx.fillStyle = '#8a96a6'; ctx.fillText('(' + L[2] + ' ov)', 1010, y + 60); ctx.textAlign = 'left';
  });
  var marg = _mcMargin(m);
  ctx.fillStyle = '#e8edf3'; ctx.font = '700 44px Inter, sans-serif';
  ctx.fillText(m.Result === 'W' ? 'Hessle won ' + marg : m.Result === 'L' ? m.Opponent + ' won ' + marg : '', 70, 820);
  ctx.fillStyle = '#232c38'; ctx.fillRect(70, 870, 940, 2);
  ctx.fillStyle = '#8a96a6'; ctx.font = '600 30px Inter, sans-serif'; ctx.fillText('STANDOUT PERFORMERS', 70, 935);
  _mcPerformers(m, d).filter(function(p) { return p.side === 'us'; }).slice(0, 3).forEach(function(p, i) {
    var y = 1005 + i * 66;
    ctx.fillStyle = '#e8edf3'; ctx.font = '600 40px Inter, sans-serif'; ctx.fillText(p.name + (p.name === d.motm ? '  ★' : ''), 70, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#8fb7f0'; ctx.font = '600 40px Inter, sans-serif'; ctx.fillText(p.line.replace(/&middot;/g, '·'), 1010, y); ctx.textAlign = 'left';
  });
  await _cardFooter(c, ctx);
  return c;
}
async function makeProfileCard(player) {
  try { await document.fonts.load('600 100px "Barlow Condensed"'); await document.fonts.load('700 40px Inter'); } catch (e) {}
  var D = CRICKET_DATA, c = document.createElement('canvas'); c.width = 1080; c.height = 1350; var ctx = c.getContext('2d'), logo = await _logoImg();
  var bat = D.batting.filter(function(r) { return r.Batter === player; }), inns = bat.filter(_did), bowl = D.bowling.filter(function(r) { return r.Bowler === player; });
  var runs = inns.reduce(function(a, r) { return a + r.Runs; }, 0), outs = inns.filter(function(r) { return !/not out|retired/i.test(r.Dismissal); }).length;
  var wk = bowl.reduce(function(a, r) { return a + (r.Wickets || 0); }, 0), bRuns = bowl.reduce(function(a, r) { return a + (r.Runs || 0); }, 0);
  var hs = inns.reduce(function(a, r) { return r.Runs > a.r ? { r: r.Runs, no: /not out/i.test(r.Dismissal) } : a; }, { r: 0 });
  var bb = bowl.reduce(function(a, r) { return (r.Wickets || 0) > a.w || ((r.Wickets || 0) === a.w && r.Runs < a.r) ? { w: r.Wickets || 0, r: r.Runs } : a; }, { w: 0, r: 999 });
  var ct = D.fielding.filter(function(r) { return r.Fielder === player && /caught/i.test(r.Dismissal || ''); }).length;
  var mm = D.motm.filter(function(r) { return r.MOTM === player; }).length;
  var games = new Set(bat.map(function(r) { return r.Date + r.Team; }).concat(bowl.map(function(r) { return r.Date + r.Team; }))).size;
  var years = bat.map(function(r) { return r.Date.slice(0, 4); }).concat(bowl.map(function(r) { return r.Date.slice(0, 4); })).sort();
  _cardBase(c, ctx, logo, 'Player profile' + (years.length ? ' · ' + years[0] + (years[years.length - 1] !== years[0] ? '–' + years[years.length - 1] : '') : ''));
  var ini = player.split(/\s+/).map(function(w) { return w[0]; }).slice(0, 2).join('').toUpperCase();
  ctx.fillStyle = '#d63a46'; ctx.beginPath(); ctx.arc(160, 390, 90, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '600 92px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(ini, 160, 422); ctx.textAlign = 'left';
  ctx.fillStyle = '#e8edf3'; _fit(ctx, player, 720, '800 {s}px Inter, sans-serif', 76); ctx.fillText(player, 290, 395);
  ctx.fillStyle = '#8a96a6'; ctx.font = '500 34px Inter, sans-serif'; ctx.fillText(games + ' games' + (mm ? ' · ' + mm + ' × Man of the Match' : ''), 290, 450);
  var tiles = [[runs.toLocaleString('en-GB'), 'Runs'], [outs ? (runs / outs).toFixed(1) : '–', 'Batting avg'], [hs.r + (hs.no ? '*' : ''), 'Highest score'],
               [String(wk), 'Wickets'], [wk ? (bRuns / wk).toFixed(1) : '–', 'Bowling avg'], [bb.w ? bb.w + '/' + bb.r : '–', 'Best bowling']];
  tiles.forEach(function(t, i) {
    var x = 70 + (i % 3) * 320, y = 560 + Math.floor(i / 3) * 230;
    ctx.fillStyle = '#121821'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, 300, 200, 22) : ctx.rect(x, y, 300, 200); ctx.fill();
    ctx.fillStyle = '#e8edf3'; _fit(ctx, t[0], 260, '600 {s}px "Barlow Condensed", sans-serif', 104); ctx.fillText(t[0], x + 26, y + 118);
    ctx.fillStyle = '#8a96a6'; ctx.font = '500 30px Inter, sans-serif'; ctx.fillText(t[1], x + 26, y + 168);
  });
  ctx.fillStyle = '#8fb7f0'; ctx.font = '600 36px Inter, sans-serif'; ctx.fillText(ct + ' catches · ' + (function(n) { return n + (n === 1 ? ' fifty' : ' fifties'); })(inns.filter(function(r) { return r.Runs >= 50; }).length) + ' · ' + (function(n) { return n + ' five-for' + (n === 1 ? '' : 's'); })(bowl.filter(function(r) { return r.Wickets >= 5; }).length), 70, 1080);
  await _cardFooter(c, ctx);
  return c;
}
function _showCard(canvas, fileName, text, link) {
  var url = canvas.toDataURL('image/png');
  var m = document.getElementById('shareModal');
  if (!m) {
    document.body.insertAdjacentHTML('beforeend', '<div id="shareModal" class="yt-overlay" role="dialog" aria-modal="true" aria-labelledby="shH"><div class="yt-box share-box"><div class="yt-head"><b id="shH">Share</b><button type="button" class="yt-close" aria-label="Close" onclick="document.getElementById(\'shareModal\').classList.remove(\'on\')">&times;</button></div><div class="share-body"><img id="shImg" alt="Share card preview"><div class="share-btns"></div></div></div></div>');
    m = document.getElementById('shareModal'); m.addEventListener('click', function(e) { if (e.target === m) m.classList.remove('on'); });
  }
  document.getElementById('shImg').src = url;
  var btns = m.querySelector('.share-btns');
  btns.innerHTML = '<button type="button" class="cal-btn" id="shGo">Share</button><a class="cal-btn ghost" id="shDl" download="' + _esc(fileName) + '" href="' + url + '">Save image</a><button type="button" class="cal-btn ghost" id="shLink">Copy link</button>';
  document.getElementById('shGo').onclick = function() {
    canvas.toBlob(function(b) {
      var f = new File([b], fileName, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], text: text + (link ? ' ' + link : '') }).catch(function() {});
      else if (navigator.share) navigator.share({ title: 'Hessle CC', text: text, url: link || location.href }).catch(function() {});
      else { document.getElementById('shDl').click(); siteToast('Image saved. Share it from your photos or downloads.'); }
    });
  };
  document.getElementById('shLink').onclick = function() { copyShareLink(link); };
  m.classList.add('on');
}
function copyShareLink(link) {
  link = link || location.href;
  (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function() { siteToast('Link copied: it opens this exact page.'); }, function() { prompt('Link to this page:', link); });
}
async function shareMatchCard() {
  var m = _MC; if (!m) return;
  var c = await makeMatchCard(m), marg = _mcMargin(m);
  _showCard(c, 'hessle-' + m.Team + '-xi-v-' + m.Opponent.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + m.Date + '.png',
    (m.Result === 'W' ? 'Hessle ' + m.Team + ' XI beat ' + m.Opponent + ' ' + marg : m.Result === 'L' ? m.Opponent + ' beat Hessle ' + m.Team + ' XI ' + marg : 'Hessle ' + m.Team + ' XI v ' + m.Opponent) + '.', location.href);
}
async function shareProfileCard(player) {
  var c = await makeProfileCard(player);
  var u = new URL(location.href); u.search = ''; u.searchParams.set('page', 'profiles'); u.searchParams.set('player', player);
  _showCard(c, 'hessle-' + player.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.png', player + ' for Hessle CC', u.toString());
}
(function() {
  // result cards open the Match Centre; the old pop-up gets a button to it; profiles get a share button
  var _ro = renderLatestResults;
  renderLatestResults = function() {
    var r = _ro.apply(this, arguments);
    document.querySelectorAll('#latest-results-card .lr-row').forEach(function(row) {
      var go = function(e) { if (e.target.closest('button,a')) return; e.stopImmediatePropagation(); openMatchCentre(row.dataset.date, row.dataset.team, row.dataset.opp); };
      row.addEventListener('click', go, true);
      row.addEventListener('keydown', function(e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopImmediatePropagation(); openMatchCentre(row.dataset.date, row.dataset.team, row.dataset.opp); } }, true);
    });
    return r;
  };
  // every game that's clicked anywhere on the site opens in the Match Centre (the old pop-up scorecard is only a fallback)
  var _om = openMatchDetail;
  openMatchDetail = function(date, opponent, team) {
    if (_mcFind(date, team, opponent)) return openMatchCentre(date, team, opponent);
    return _om.apply(this, arguments);
  };
  var _sp4 = showPage;
  showPage = function(name) { var r = _sp4.apply(this, arguments); if (name !== 'match') updateURL({ d: null, t: null, o: null, tab: null }); return r; };
  var _adl = applyDeepLink;
  applyDeepLink = function() {
    if (getURLParam('page') === 'match' && getURLParam('d') && getURLParam('t')) { openMatchCentre(getURLParam('d'), getURLParam('t'), getURLParam('o'), getURLParam('tab')); return; }
    return _adl.apply(this, arguments);
  };
})();
