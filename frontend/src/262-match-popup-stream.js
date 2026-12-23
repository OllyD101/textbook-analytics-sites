// ════ The old pop-up scorecard gets a "Watch the stream" button ════
(function() {
  var _omd = openMatchDetail;
  openMatchDetail = function(date, opponent, team) {
    var r = _omd.apply(this, arguments);
    try {
      var v = streamFor(date, team), res = document.querySelector('.mc-result');
      if (v && res && !document.querySelector('.mc-watch')) {
        res.insertAdjacentHTML('afterend', '<button type="button" class="mc-watch">&#9654; Watch the stream of this game</button>');
        document.querySelector('.mc-watch').addEventListener('click', function() { openStream(v.id, _streamLabel(v)); });
      }
    } catch (e) {}
    return r;
  };
})();

