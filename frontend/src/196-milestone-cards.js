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

