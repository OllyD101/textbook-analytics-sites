// ============================================================
// AWARDS — INLINE MATCH SCORECARD
// ============================================================
function openMotmScorecard(date, opponent, team) {
  var match = CRICKET_DATA.matches.find(function(r){
    return r.Date===date && r.Team===team && r.Opponent===opponent;
  });
  if(!match) return;

  document.getElementById('motm-sc-title').textContent = team + ' XI vs ' + opponent;
  document.getElementById('motm-sc-meta').textContent = date + ' · ' + match['Home/Away'];

  var scoresEl = document.getElementById('motm-sc-scores');
  var vsStyle = 'style="font-family:Barlow Condensed,sans-serif;font-weight:700;font-size:1.2rem;color:var(--muted)"';
  scoresEl.innerHTML =
    '<div class="match-score-box"><div class="match-score">' + match['Runs Scored'] + '/' + match['Wickets Lost'] + '</div><div class="match-score-label">Hessle</div></div>' +
    '<div ' + vsStyle + '>VS</div>' +
    '<div class="match-score-box"><div class="match-score">' + match['Runs Conceded'] + '/' + match['Wickets Taken'] + '</div><div class="match-score-label">' + opponent + '</div></div>' +
    '<span class="badge badge-' + (match.Result==='W'?'w':'l') + '" style="font-size:0.9rem;padding:5px 12px">' + (match.Result==='W'?'WIN':'LOSS') + '</span>';

  var motm = getMOTM(date, opponent, team);
  document.getElementById('motm-sc-motm-badge').innerHTML = motm ?
    '<span class="profile-motm-badge">⭐ MoTM: ' + motm + '</span>' : '';

  var batFirst = match['Bat/Field First']==='Bat';
  var batInnings = batFirst ? 1 : 2;
  var batRows = CRICKET_DATA.batting.filter(function(r){
    return r.Date===date && r.Team===team && r.Innings===batInnings;
  });
  if(!batRows.length) {
    batInnings = batFirst ? 2 : 1;
    batRows = CRICKET_DATA.batting.filter(function(r){ return r.Date===date&&r.Team===team&&r.Innings===batInnings; });
  }
  batRows = batRows.sort(function(a,b){return (a.Pos||99)-(b.Pos||99);});

  document.querySelector('#motm-sc-batting tbody').innerHTML = batRows.length ?
    batRows.map(function(r){
      return '<tr><td><strong>'+r.Batter+'</strong></td><td>'+(r.Pos||'-')+'</td>' +
        '<td class="'+((r.Runs||0)>=50?'highlight':'')+'">'+(typeof r.Runs==='number'?r.Runs:'-')+'</td>' +
        '<td>'+(typeof r.Balls==='number'?r.Balls:'-')+'</td>' +
        '<td>'+(typeof r.SR==='number'?r.SR.toFixed(1):'-')+'</td>' +
        '<td>'+(typeof r['4s']==='number'?r['4s']:'–')+'</td><td>'+(typeof r['6s']==='number'?r['6s']:'–')+'</td>' +
        '<td>'+r.Dismissal+'</td></tr>';
    }).join('') :
    '<tr><td colspan="8" class="text-muted" style="text-align:center;padding:12px">No batting data</td></tr>';

  var bowlInnings = batFirst ? 2 : 1;
  var bowlRows = CRICKET_DATA.bowling.filter(function(r){
    return r.Date===date && r.Team===team && r.Innings===bowlInnings;
  });
  document.querySelector('#motm-sc-bowling tbody').innerHTML = bowlRows.length ?
    bowlRows.map(function(r){
      return '<tr><td><strong>'+r.Bowler+'</strong></td>' +
        '<td>'+r.Overs+'</td><td>'+r.Maidens+'</td><td>'+r.Runs+'</td>' +
        '<td class="'+((r.Wickets||0)>=3?'highlight':'')+'">'+r.Wickets+'</td>' +
        '<td>'+(typeof r.Economy==='number'?r.Economy.toFixed(2):'-')+'</td></tr>';
    }).join('') :
    '<tr><td colspan="6" class="text-muted" style="text-align:center;padding:12px">No bowling data</td></tr>';

  var panel = document.getElementById('motm-scorecard-panel');
  panel.style.display = 'block';
  panel.scrollIntoView({behavior:'smooth', block:'start'});
}

function closeMotmScorecard() {
  document.getElementById('motm-scorecard-panel').style.display = 'none';
}




// ============================================================
// SHAREABLE MILESTONE CARDS — renders a Milestone Timeline or
// Recently Broken Records entry as a downloadable/shareable PNG image.
// ============================================================
function shareMilestoneCard(source, idx) {
  try {
    var entry = source === 'timeline'
      ? (window._milestoneTimelineData || [])[idx]
      : (window._recentRecordsData || [])[idx];
    if (!entry) return;

    var card;
    if (source === 'timeline') {
      var spaceIdx = entry.detail.indexOf(' ');
      var statBig = spaceIdx > -1 ? entry.detail.slice(0, spaceIdx) : entry.detail;
      var statRest = spaceIdx > -1 ? entry.detail.slice(spaceIdx + 1) : '';
      card = {
        statBig: statBig,
        statLabel: entry.label,
        player: entry.player,
        subtitle: statRest,
        context: entry.team + ' XI vs ' + entry.opponent,
        dateLabel: entry.date
      };
    } else {
      card = {
        statBig: String(entry.value),
        statLabel: entry.label,
        player: entry.who,
        subtitle: entry.detail,
        context: 'Hessle CC Record',
        dateLabel: entry.date
      };
    }
    renderMilestoneCardCanvas(card);
  } catch (e) {
    console.error('shareMilestoneCard error:', e);
  }
}

function _fitText(ctx, text, maxWidth, startSize, family, weight, minSize) {
  var size = startSize;
  while (size > minSize) {
    ctx.font = weight + ' ' + size + 'px ' + family;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 4;
  }
  ctx.font = weight + ' ' + size + 'px ' + family;
  return size;
}

function renderMilestoneCardCanvas(card) {
  var W = 1080, H = 1080;
  var canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  var ctx = canvas.getContext('2d');

  function draw(logoImg) {
    // Background
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#161b22');
    grad.addColorStop(1, '#0d1117');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Top accent bar
    ctx.fillStyle = '#c5202f';
    ctx.fillRect(0, 0, W, 12);

    ctx.textAlign = 'center';

    // Crest
    if (logoImg) {
      var logoSize = 140;
      ctx.drawImage(logoImg, W/2 - logoSize/2, 60, logoSize, logoSize);
    }

    // Club wordmark
    ctx.fillStyle = '#8b949e';
    ctx.font = '700 30px "Inter", sans-serif';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('HESSLE CRICKET CLUB', W/2, 240);

    // Big stat
    ctx.fillStyle = '#ffffff';
    _fitText(ctx, card.statBig, W - 120, 260, "'Barlow Condensed', sans-serif", '700', 100);
    ctx.fillText(card.statBig, W/2, 470);

    // Stat label
    ctx.fillStyle = '#8b949e';
    ctx.font = '700 32px "Inter", sans-serif';
    ctx.fillText(card.statLabel.toUpperCase(), W/2, 520);

    // Divider
    ctx.strokeStyle = '#30363d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W/2 - 100, 570);
    ctx.lineTo(W/2 + 100, 570);
    ctx.stroke();

    // Player name
    ctx.fillStyle = '#e6edf3';
    _fitText(ctx, card.player, W - 100, 72, "'Inter', sans-serif", '700', 36);
    ctx.fillText(card.player, W/2, 660);

    // Subtitle (detail)
    if (card.subtitle) {
      ctx.fillStyle = '#8b949e';
      _fitText(ctx, card.subtitle, W - 100, 34, "'Inter', sans-serif", '400', 20);
      ctx.fillText(card.subtitle, W/2, 710);
    }

    // Context (opponent / record type)
    ctx.fillStyle = '#c5202f';
    ctx.font = '600 30px "Inter", sans-serif';
    ctx.fillText(card.context, W/2, 770);

    // Date, bottom
    ctx.fillStyle = '#8b949e';
    ctx.font = '500 26px "Inter", sans-serif';
    ctx.fillText(card.dateLabel, W/2, H - 60);

    _downloadCanvasAsImage(canvas, card.player.replace(/\s+/g, '_') + '_' + card.statLabel.replace(/\s+/g, '_'));
  }

  var finish = function() {
    var logo = document.querySelector('.header img');
    if (!logo || !logo.src) { draw(null); return; }
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function() { draw(img); };
    img.onerror = function() { draw(null); };
    img.src = logo.src;
  };

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(finish).catch(finish);
  } else {
    finish();
  }
}

function _downloadCanvasAsImage(canvas, filename) {
  canvas.toBlob(function(blob) {
    if (!blob) return;
    if (navigator.share && navigator.canShare) {
      var file = new File([blob], filename + '.png', { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'Hessle CC' }).catch(function() {
          _triggerDownload(blob, filename);
        });
        return;
      }
    }
    _triggerDownload(blob, filename);
  }, 'image/png');
}

function _triggerDownload(blob, filename) {
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = filename + '.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
}

