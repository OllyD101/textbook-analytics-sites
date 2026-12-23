// ── Player photos: docs/players/<name>.webp, listed in docs/players/index.json ({"players": {"James Adams": "james-adams.webp"}}).
// Anyone without a photo gets their initials instead.
var PLAYER_PHOTOS = {};
function photoFor(name) { var f = PLAYER_PHOTOS[name]; return f ? 'players/' + f : null; }
// ── Profile badge: the player's photo, else their initials

// the round badge used in the Match Centre and on the Form page
function _mcAv(name) {
  var src = photoFor(name);
  return src ? '<span class="mc2-av mc2-photo"><img src="' + src + '" alt="" loading="lazy"></span>' : '<span class="mc2-av" aria-hidden="true">' + _esc(_mcIni(name)) + '</span>';
}

