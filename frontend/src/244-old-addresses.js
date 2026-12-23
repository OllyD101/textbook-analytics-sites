// ── Overview: leaders (top three in each headline stat) and milestones within reach




// ── Profile: debut, appearances and career span; batting form over time (moved from Batting)



// ── Old addresses for the merged pages still work
(function() {
  var ALIAS = { seasonawards: ['awards', 'season'], warleaderboard: ['awards', 'war'] };
  var _sp2 = showPage;
  showPage = function(name, btn) {
    var a = ALIAS[name];
    if (!a) {
      var r0 = _sp2.apply(this, arguments);
      if (name === 'awards') { var act = document.querySelector('#page-awards .sub-page.active'), fb0 = document.querySelector('.filters');
        if (act && fb0 && /awards-(season|war)$/.test(act.id)) fb0.style.display = 'none'; }
      return r0;
    }
    var r = _sp2.call(this, a[0], null);
    var tb = document.querySelector('#page-awards .tab[onclick*="\'' + a[1] + '\'"]');
    showTab(a[0], a[1], tb);
    return r;
  };
  // Season Awards and WAR have their own season pickers, so the Years/Team bar hides on those tabs
  var _st = showTab;
  showTab = function(page, tab, btn) {
    var r = _st.apply(this, arguments);
    if (page === 'awards') { var fb = document.querySelector('.filters'); if (fb) { fb.style.display = (tab === 'season' || tab === 'war') ? 'none' : ''; if (typeof syncHeaderHeight === 'function') syncHeaderHeight(); } }
    return r;
  };
})();

// ── Overview: the latest season at a glance, per XI and its leading players


