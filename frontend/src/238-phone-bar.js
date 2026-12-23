// ── Phone tab bar: highlight the tab for the page on show
var TABBAR_ON = ['overview', 'matches', 'players', 'league'];   // the bottom bar's sections; anything else lights Menu (unlit)
function syncTabbar(name) {
  var t = TABBAR_ON.indexOf(navSectionOf(name)) !== -1 ? navSectionOf(name) : 'menu';
  document.querySelectorAll('#tabbar button').forEach(function(b) {
    var on = b.dataset.page === t && t !== 'menu';
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  name = navHome(name);
  document.querySelectorAll('#mobileNavDrawer .mobile-nav-item').forEach(function(b) {
    var lt = b.getAttribute('data-lgt');   // the League items are one page with three tabs
    b.classList.toggle('active', (b.getAttribute('onclick') || '').indexOf("showPage('" + name + "'") === 0 && (!lt || (typeof LG !== 'undefined' && LG.t === lt)));
  });
}
(function() {
  var _sp = showPage;
  showPage = function(name, btn) { var r = _sp.apply(this, arguments); try { syncTabbar(name); } catch (e) {} return r; };
  syncTabbar((document.querySelector('.page.active') || { id: 'page-overview' }).id.replace('page-', ''));
})();

