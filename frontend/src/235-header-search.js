// ── The search box at the top: Home answers it, so it's the same answer wherever you ask
function headerAsk(e) {
  if (e) e.preventDefault();
  var box = document.getElementById('hdrAsk'), v = box.value.trim();
  box.value = ''; box.blur(); openSearch(v);
}
document.addEventListener('keydown', function(e) {
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K') && document.getElementById('hdrAsk')) {
    e.preventDefault(); e.stopImmediatePropagation(); document.getElementById(document.body.classList.contains('home-search') ? 'hbQ' : 'hdrAsk').focus();
  }
}, true);

