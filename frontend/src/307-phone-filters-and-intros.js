// ── page intros show one line on phones; tap to read the rest
function _pgHeadMore() {
  if (!window.matchMedia || !matchMedia('(max-width: 640px)').matches) return;
  document.querySelectorAll('.page.active .pg-head p').forEach(function(p) {
    if (p.dataset.more || !p.offsetWidth) return;
    p.dataset.more = 1; p.classList.add('pg-clamp');
    if (p.scrollHeight <= p.clientHeight + 2) { p.classList.remove('pg-clamp'); return; }
    p.addEventListener('click', function() { p.classList.toggle('pg-open'); });
  });
}
onPageShown(function() { setTimeout(_pgHeadMore, 30); });

// ── jump links along the top of a player profile



