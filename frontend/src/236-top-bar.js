// ════ The top bar: the badge (which goes Home), where each XI sits in its league, and you ════
// Your photo opens your profile; before you've picked a name it's a button to pick one. If you've said you don't play, alerts take its
// place on a phone (.me-none). What shows where is in the styles: a phone has room for the name or the search box, not both.
function topBar() {
  var sub = document.getElementById('hdSub'), me = document.getElementById('hdMe'), n = meName(); if (!sub || !me) return;
  sub.textContent = _hbPos() || 'Stats since ' + firstSeason();
  document.body.classList.toggle('me-none', ME.name === '-');
  me.innerHTML = n ? '<button type="button" class="hd-me" onclick="sdOpenProfile(meName())" aria-label="Your profile">' + _hbFace(n) + '</button>'
    : ME.name === '-' ? '' : '<button type="button" class="hd-b" onclick="mePick()" aria-label="Pick your name">' + _hbIco(HB_I.users) + '<span>This is me</span></button>';
}
