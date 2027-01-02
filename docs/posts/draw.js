// Draws the club's posts and Stories (docs/posts.html). Everything is painted on a canvas, so what's on the screen is
// exactly what gets saved. The style is written down in the project's graphics guide; the numbers here follow it.
// drawResult(spec, story, scale) and drawMotm(spec, story, scale) return a canvas. scale 1 is full size (1080 wide).
const PW = 1080;
const TEAM = {
  '1st': { name: 'HESSLE 1ST XI', key: 'r', ink: '#c4121f', word: 'red', bar: '#e02a35', foot: [30, 5, 12], lostFoot: [26, 10, 18], glow: '34,4,10' },
  '2nd': { name: 'HESSLE 2ND XI', key: 'b', ink: '#1f5fd6', word: 'blue', bar: '#3f7df0', foot: [5, 10, 34], lostFoot: [9, 15, 32], glow: '4,9,34' },
  '3rd': { name: 'HESSLE 3RD XI', key: 'g', ink: '#0e7a3d', word: 'green', bar: '#1fa862', foot: [4, 26, 18], lostFoot: [8, 24, 22], glow: '3,24,16' }
};
// how the light falls on the players: the shaded side, the sunny side and the edge
const LIGHT = { r: [[232, 206, 204], [268, 244, 222], [255, 176, 116]], b: [[204, 214, 236], [244, 248, 262], [176, 214, 255]], g: [[212, 226, 212], [264, 250, 222], [255, 232, 160]], l: [[212, 214, 218], [236, 237, 240], [206, 209, 214]] };
const CREAM = '#f8f0e2', NAVY = '#1b2a44';

/* ---------- pictures and lettering ---------- */
const FACES = ['125-400', '125-500', '125-800', '125-850', '125-900', '122-850', '118-800', '116-600', '112-500', '110-500', '110-650', '106-600', '102-500', '100-900'];
let fontsReady = null;
function loadLetters() {
  return fontsReady = fontsReady || Promise.all([...FACES.map(f => ['A' + f, `posts/fonts/archivo-${f}.woff2`]), ['Script', 'posts/fonts/pinyon.woff2'], ['Anton', 'posts/fonts/anton.woff2']].map(([n, u]) => new FontFace(n, `url(${u})`).load().then(f => document.fonts.add(f)))).catch(e => { fontsReady = null; throw e; });
}
const PICS = {};
function pic(file) {
  return PICS[file] = PICS[file] || new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { delete PICS[file]; no(new Error('A picture didn\u2019t load. Check your signal and try again.')); }; i.src = 'posts/img/' + file + '.webp'; });
}
// One line of lettering. y is the baseline. Letter by letter when it's tightened, because Safari can't tighten it itself.
function textWidth(c, t, size, tight) { return c.measureText(t).width + tight * size * Math.max(0, t.length - 1); }
const SMALL = 28, NARROW = { '125-900': '100-900', '125-850': '106-600', '125-800': '106-600', '125-500': '102-500', '125-400': '102-500', '122-850': '106-600', '118-800': '106-600', '116-600': '106-600', '112-500': '102-500', '110-650': '106-600', '110-500': '102-500' };
function text(c, t, o) {
  t = String(t); const face = o.script ? 'Script' : o.face === 'Anton' ? 'Anton' : 'A' + o.face, tight = o.tight || 0; let size = o.size;
  let name = face, q = 1; const wide = () => { c.font = `${size}px ${name}`; return textWidth(c, t, size, tight); }, fit = () => { const w = wide(); if (w > o.fit) size *= o.fit / w; }; wide();
  if (o.fit) {
    fit();   // never under 28: narrower lettering first, then up to a seventh squeezed out of it, and only then smaller
    if (size < SMALL && o.size >= SMALL && NARROW[o.face]) { name = 'A' + NARROW[o.face]; size = o.size; fit(); }
    if (size < SMALL && o.size >= SMALL && !o.script && face !== 'Anton') { size = SMALL; q = Math.max(.86, Math.min(1, o.fit / wide())); if (wide() * q > o.fit) size *= o.fit / (wide() * q); }
  }
  const w = wide(); if (q < 1) { const left = o.align === 'right' ? o.x - w * q : o.align === 'center' ? o.x - w * q / 2 : o.x; c.save(); c.translate(left, 0); c.scale(q, 1); text(c, t, { ...o, face: name.slice(1), size, fit: 0, align: 'left', x: 0 }); c.restore(); return { w: w * q, x: left, size }; }
  let x = o.x; if (o.align === 'right') x -= w; if (o.align === 'center') x -= w / 2;
  c.fillStyle = c.strokeStyle = o.color; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  const put = (s, px) => { c.fillText(s, px, o.y); if (o.stroke) { c.shadowColor = 'transparent'; c.lineWidth = o.stroke; c.lineJoin = 'round'; c.strokeText(s, px, o.y); } };
  c.save(); if (o.shadow) { const k = c.getTransform().a; c.shadowColor = o.shadow; c.shadowBlur = 34 * k; c.shadowOffsetY = 4 * k; }
  if (!tight) put(t, x); else for (let i = 0; i < t.length; i++) put(t[i], x + c.measureText(t.slice(0, i + 1)).width - c.measureText(t[i]).width + i * tight * size);
  c.restore(); return { w, x, size };
}
const CAP = .687, SCRIPT_CAP = 1410 / 2048;
const capY = (y, size) => y + CAP * size;                 // the baseline for capitals whose tops are at y
const cssY = (top, size) => top + .834 * size;             // the baseline for a line box that starts at top
const scriptCss = (top, size) => top + .7395 * size;
function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
function picIn(c, i, x, y, w, h) { const s = Math.min(w / i.width, h / i.height); c.drawImage(i, x + (w - i.width * s) / 2, y + (h - i.height * s) / 2, i.width * s, i.height * s); }

/* ---------- placing a player by his head, so everyone comes out the same size ---------- */
// photo: { img, m: { w, h, top, head, cx, solid }, adj: { size, x, y } }
function placed(photo, t) {
  const m = photo.m, a = photo.adj || {}, z = t.head / m.head * (a.size || 1);
  return { z, x: t.cx - m.cx * z + (a.x || 0), y: t.top - m.top * z + (a.y || 0), solid: t.top + (m.solid - m.top) * z + (a.y || 0), logo: m.logo && m.logo.map(v => t.top + (v - m.top) * z + (a.y || 0)) };
}
function paint(c, photo, p) { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(photo.img, p.x, p.y, photo.img.width * p.z, photo.img.height * p.z); }
// Where he fades out: as planned, or sooner if the photo stops short. Never through the sponsor's name on his shirt: that's
// either all there or not there at all. `floor` is where the lettering on the post starts to cover him.
function fadeAt(p, from, to, floor = 1e4) {
  let end = Math.min(to, p.solid - 2), start = end - (to - from);
  if (p.logo && p.logo[1] > Math.min(start + (end - start) * .25, floor) && p.logo[0] < end) { end = p.logo[0] - 2; start = end - 60; }
  return [start, end];
}

/* ---------- the ground at dusk ---------- */
const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function blur(src, w, h, sigma) {   // a soft copy of one channel
  const r = Math.max(1, Math.ceil(sigma * 2.6)), k = []; let sum = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * sigma * sigma)); k.push(v); sum += v; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const mid = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const o = y * w; for (let x = 0; x < w; x++) { let v = 0; for (let i = -r; i <= r; i++) { const q = x + i; v += k[i + r] * src[o + (q < 0 ? 0 : q >= w ? w - 1 : q)]; } mid[o + x] = v; } }
  for (let y = 0; y < h; y++) for (let i = -r; i <= r; i++) { const q = y + i, o = (q < 0 ? 0 : q >= h ? h - 1 : q) * w, f = k[i + r], d = y * w; for (let x = 0; x < w; x++) out[d + x] += f * mid[o + x]; }
  return out;
}
function softBlur(src, w, h, sigma) {   // big blurs at a quarter of the size: no one can tell, and it's sixteen times quicker
  const q = Math.max(1, Math.floor(sigma / 2.5)); if (q === 1) return blur(src, w, h, sigma);
  const sw = Math.ceil(w / q), sh = Math.ceil(h / q), s = new Float32Array(sw * sh);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { let v = 0, n = 0; for (let j = y * q; j < Math.min(h, y * q + q); j++) for (let i = x * q; i < Math.min(w, x * q + q); i++) { v += src[j * w + i]; n++; } s[y * sw + x] = v / n; }
  const b = blur(s, sw, sh, sigma / q), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const fy = Math.max(0, Math.min(sh - 1, (y + .5) / q - .5)), y0 = Math.floor(fy), y1 = Math.min(sh - 1, y0 + 1), ty = fy - y0; for (let x = 0; x < w; x++) { const fx = Math.max(0, Math.min(sw - 1, (x + .5) / q - .5)), x0 = Math.floor(fx), x1 = Math.min(sw - 1, x0 + 1), tx = fx - x0; out[y * w + x] = (b[y0 * sw + x0] * (1 - tx) + b[y0 * sw + x1] * tx) * (1 - ty) + (b[y1 * sw + x0] * (1 - tx) + b[y1 * sw + x1] * tx) * ty; } }
  return out;
}
function noise() { let s = 20270101; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// Does anyone in front cover the lettering across his chest?
function inTheWay(others, at, logo) {
  const c = canvas(108, 192), x = c.getContext('2d', { willReadFrequently: true }); x.scale(.1, .1); others.forEach(([photo, p]) => paint(x, photo, p));
  const l = Math.max(0, Math.round((at.cx - at.head * .64) / 10)), t = Math.max(0, Math.round(logo[0] / 10)), w = Math.min(108 - l, Math.round(at.head * .128)), h = Math.max(1, Math.round((logo[1] - logo[0]) / 10)), d = x.getImageData(l, t, w, h).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 90) return true; return false;
}
// players: back to front, each { photo, at: { head, top, cx }, fade: [from, to], light }
// band: [from, height] draws only that slice of the post, for the weekend round-up
async function dusk(layout, team, lost, players, story, S, band) {
  const H = band ? band[1] : story ? 1920 : 1350, Y0 = band ? -band[0] : story ? 340 : 0, w = Math.round(PW * S), h = Math.round(H * S), k = lost ? 'l' : team.key, solo = layout === 'one';
  const c = canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(await pic(`dusk-${k}-${layout}-${story ? 'story' : 'post'}`), 0, band ? Y0 * S : 0, w, band ? 1350 * S : h);
  const frame = x.getImageData(0, 0, w, h), px = frame.data, n = w * h, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = px[i * 4] / 255; a[i * 3 + 1] = px[i * 4 + 1] / 255; a[i * 3 + 2] = px[i * 4 + 2] / 255; }
  const Y = y => y / S - Y0, X = i => i / S, sx = 560, [sh0, sh1, rim] = LIGHT[k].map(v => v.map(q => q / 255)), colour = lost ? .10 : .88;
  if (solo) for (let y = 0; y < h; y++) { const fy = Math.pow((Y(y) - 690) / 150, 4); for (let i = 0; i < w; i++) { const f = 1 - .38 * Math.exp(-Math.pow((X(i) - 230) / 330, 4) - fy), o = (y * w + i) * 3; a[o] *= f; a[o + 1] *= f; a[o + 2] *= f; } }
  // the soonest anyone fades out decides it for all, or an arm behind him would show through
  const floor = solo ? 1e4 : story ? 745 : 812; const spots = players.map(pl => placed(pl.photo, pl.at)); let soonest = Math.min(...players.map((pl, i) => fadeAt(spots[i], ...pl.fade, floor)[1]));
  // and a teammate standing in front of the sponsor's name on his shirt would cut it, so then it's hidden for everyone
  players.forEach((pl, i) => { const s = spots[i]; if (i < players.length - 1 && s.logo && s.logo[0] < soonest && inTheWay(players.slice(i + 1).map((o, k) => [o.photo, spots[i + 1 + k]]), pl.at, s.logo)) soonest = s.logo[0] - 2; });
  for (let go = 0; go < 3; go++) for (const s of spots) if (s.logo && s.logo[1] > Math.min(soonest - 65, floor) && s.logo[0] < soonest) soonest = s.logo[0] - 2;
  const short = !band && soonest < (solo ? 860 : story ? 790 : 740), drop = short ? Math.min(70, (solo ? 880 : story ? 800 : 770) - soonest) : 0;   // cut off high up? bring everyone down to close the gap
  if (drop > 0) { players = players.map(pl => ({ ...pl, at: { ...pl.at, top: pl.at.top + drop } })); soonest += drop; }
  players.forEach((pl, at) => {
    const l = canvas(w, h), lc = l.getContext('2d', { willReadFrequently: true }); lc.scale(S, S); lc.translate(0, Y0); const p = placed(pl.photo, pl.at); paint(lc, pl.photo, p);
    const q = lc.getImageData(0, 0, w, h).data, f1 = soonest, f0 = f1 - (short ? 55 : 95);
    let al = new Float32Array(n); for (let i = 0; i < n; i++) al[i] = q[i * 4 + 3] / 255;
    const near = blur(al, w, h, Math.max(.45, .9 * S)); for (let y = 0; y < h; y++) { const out = 1 - ease(f0, f1, Y(y)); for (let i = 0; i < w; i++) { const o = y * w + i; al[o] = al[o] > 0 ? Math.min(1, Math.max(0, (near[o] - .42) / .5)) * out : 0; } }
    const edge = blur(al, w, h, Math.max(.6, 2.2 * S)), s15 = softBlur(al, w, h, 15 * S), s9 = softBlur(al, w, h, 9 * S), dx = Math.round(-3 * S), dy = Math.round(2 * S), d6 = Math.round(6 * S), front = at === players.length - 1, lift = pl.light || 1;
    for (let y = 0; y < h; y++) {
      const low = 1 - ease(820, 960, Y(y));
      for (let i = 0; i < w; i++) {
        const o = y * w + i, t = o * 3, v = al[o], up = y - d6 >= 0 ? s9[o - d6 * w] : 0, sh = Math.min(1, s15[o] * .55 + up * .15), dim = at ? 1 - .62 * sh * low : 1 - .22 * sh;
        a[t] *= dim; a[t + 1] *= dim; a[t + 2] *= dim; if (v <= 0) continue;
        const r = q[o * 4] / 255, g = q[o * 4 + 1] / 255, b = q[o * 4 + 2] / 255, lum = .3 * r + .59 * g + .11 * b, side = ease(-260, 300, X(i) - (sx - 330));
        let cr = (lum + (r - lum) * colour) * (sh0[0] * (1 - side) + sh1[0] * side) * lift, cg = (lum + (g - lum) * colour) * (sh0[1] * (1 - side) + sh1[1] * side) * lift, cb = (lum + (b - lum) * colour) * (sh0[2] * (1 - side) + sh1[2] * side) * lift;
        if (!front) { const m = 1 - .13 * ease(.55, .8, .3 * cr + .59 * cg + .11 * cb); cr *= m; cg *= m; cb *= m; }
        if (X(i) > 6 && X(i) < PW - 7) { const ey = y - dy, ex = i - dx, beside = ey >= 0 && ex < w ? edge[ey * w + ex] : 0, e = Math.max(0, v - beside) * (.30 + .70 * ease(.15, .6, lum)) * (lost ? .25 : .42); cr += e * rim[0]; cg += e * rim[1]; cb += e * rim[2]; }
        a[t] = a[t] * (1 - v) + Math.min(1, cr) * v; a[t + 1] = a[t + 1] * (1 - v) + Math.min(1, cg) * v; a[t + 2] = a[t + 2] * (1 - v) + Math.min(1, cb) * v;
      }
    }
  });
  // the dark foot the scores sit on, the corners, and a little grain
  const foot = (lost ? team.lostFoot : team.foot).map(v => v / 255), end = Math.min(980, soonest), d1 = solo ? 1050 - Math.max(0, 1000 - soonest) * .45 : 985 - (980 - end) * .72, d0 = solo ? 830 - Math.max(0, 1000 - soonest) * .55 : 760 - (980 - end) * .6, rnd = noise();
  for (let y = 0; y < h; y++) {
    const yy = Y(y), d = ease(d0, d1, yy) * .91, won = solo ? 0 : .55 * ease(768, 838, yy);
    for (let i = 0; i < w; i++) {
      const o = y * w + i, t = o * 3, xx = X(i), m = won ? 1 - won * Math.exp(-Math.pow((xx - 430) / 430, 4)) : 1, v = 1 - .5 * Math.min(.9, Math.max(0, Math.hypot((xx - 540) / 900, (yy - 600) / 980) - .62)), g = (rnd() + rnd() + rnd() - 1.5) * 8 * S;
      for (let j = 0; j < 3; j++) px[o * 4 + j] = (a[t + j] * m * (1 - d) + foot[j] * d) * v * 255 + g;
    }
  }
  x.putImageData(frame, 0, 0); x.scale(S, S); return { c, x };
}

/* ---------- results ---------- */
// spec: { xi, sub, word: 'Won'|'Lost'|'Tied'|'Drawn', by, opp, us, them, people: [{ first, last, line, more, photo }] } (people: best first)
const SPOTS = {
  one: [{ head: 193, top: 152, cx: 815, fade: [930, 1040] }],
  two: [{ head: 195, top: 200, cx: 300, fade: [870, 980] }, { head: 195, top: 166, cx: 772, fade: [870, 980] }],
  three: [{ head: 178, top: 214, cx: 192, fade: [840, 965] }, { head: 190, top: 170, cx: 535, fade: [835, 950] }, { head: 178, top: 210, cx: 866, fade: [840, 965] }]
};
const STORY_SPOTS = {
  one: [{ head: 225, top: 112, cx: 825, fade: [930, 1060] }],
  two: [{ head: 205, top: 120, cx: 280, fade: [800, 930] }, { head: 210, top: 94, cx: 794, fade: [860, 985] }],
  three: [{ head: 188, top: 146, cx: 192, fade: [870, 985] }, { head: 208, top: 148, cx: 530, fade: [845, 945] }, { head: 188, top: 139, cx: 860, fade: [870, 985] }]
};
async function drawResult(spec, story, S = 1) {
  await loadLetters(); const people = spec.people, lay = ['one', 'two', 'three'][people.length - 1], team = TEAM[spec.xi], lost = spec.word === 'Lost', spots = (story ? STORY_SPOTS : SPOTS)[lay];
  const order = lay === 'two' ? [1, 0] : lay === 'three' ? [0, 2, 1] : [0];   // who stands at the back
  const { c, x } = await dusk(lay, team, lost, order.map(i => ({ photo: people[i].photo, at: spots[i], fade: spots[i].fade, light: people[i].photo.light })), story, S);
  const [crest, ham] = await Promise.all([pic('crest'), pic('hamers-white')]), C = CREAM, glow = lost ? 'rgba(12,14,16,0.62)' : `rgba(${team.glow},0.62)`;
  const wc = lost ? '#d3d6da' : C, L = (t, o) => text(x, t, { color: C, ...o });
  if (!story) {
    L(team.name, { face: '125-850', size: 36, x: 60, y: cssY(50, 36) }); L(spec.sub, { face: '110-500', size: 34, x: 60, y: cssY(97, 34), fit: 820 }); picIn(x, crest, 924, 50, 98, 104);
    const size = lost ? 250 : lay === 'one' ? 290 : 285, top = lay === 'one' ? (lost ? 860 : 838) : (lost ? 800 : 778), at = lay === 'one' ? (lost ? 66 : 56) : (lost ? 206 : 166);
    L(spec.word, { script: true, size, x: at, y: scriptCss(top, size), color: wc, stroke: lost ? 2.6 : 3, shadow: glow });
    L(spec.by, { face: '125-800', size: 38, tight: -.01, x: lost ? at + 450 : lay === 'one' ? 575 : 676, y: cssY(lay === 'one' ? 1012 - (lost ? 2 : 0) : 949, 38), fit: lay === 'one' ? 440 : 345 });
    if (lay === 'one') { const p = people[0]; L(p.first.toUpperCase(), { face: '125-500', size: 48, x: 60, y: cssY(574, 48), fit: 430 }); L(p.last.toUpperCase(), { face: '125-900', size: 80, tight: -.035, x: 57, y: cssY(622, 80), fit: 430 }); [p.line, p.more].filter(Boolean).forEach((t, i) => L(t, { face: '110-650', size: 34, x: 60, y: cssY(718 + 42 * i, 34), fit: 440 })); }
    else people.forEach((p, i) => { const al = lay === 'two' ? ['left', 'right'][i] : ['left', 'center', 'right'][i], px = { left: 60, center: 540, right: 1020 }[al], three = lay === 'three', room = three ? 305 : i || people[1].short.length < 5 ? (people[0].short.length > 14 && i ? 300 : 620) : 620; L(p.first + ' ' + p.last, { face: '110-500', size: three ? 32 : 34, x: px, align: al, y: cssY(1028, three ? 32 : 34), fit: three ? 305 : 465 }); L(p.short, { face: '125-900', size: three ? 46 : 50, tight: -.03, x: px, align: al, y: cssY(1068, three ? 46 : 50), fit: room }); });
    x.fillStyle = 'rgba(248,240,226,0.45)'; x.fillRect(60, 1146, 960, 2); x.fillStyle = team.bar; x.fillRect(60, 1143, 130, 7);
    L(team.name, { face: '125-850', size: 28, x: 60, y: cssY(1172, 28), fit: 350 }); L(spec.us, { face: '125-900', size: 100, tight: -.045, x: 57, y: cssY(1206, 100), fit: 345 });
    L(spec.opp.length > 17 ? spec.opp : spec.opp.toUpperCase(), { face: spec.opp.length > 17 ? '106-600' : spec.opp.length > 14 ? '112-500' : '125-850', size: spec.opp.length > 17 ? 30 : 28, x: 430, y: cssY(1172, 28), fit: 372 }); L(spec.them, { face: '125-900', size: 100, tight: -.045, x: 427, y: cssY(1206, 100), fit: 345 });
    picIn(x, ham, 820, 1208, 200, 79); return c;
  }
  L(team.name, { face: '125-850', size: 44, x: 60, y: capY(266, 44) }); L(spec.sub, { face: '110-500', size: 39, x: 60, y: capY(321, 39), fit: 820 }); picIn(x, crest, 907, 258, 113, 120);
  const one = lay === 'one', wz = (one ? 320 : 296) * (lost ? .87 : 1), wy = one ? 1120 : 1074, won = L(spec.word, { script: true, size: wz, x: one ? 40 : 64, y: wy + SCRIPT_CAP * wz, color: wc, stroke: 3.5, shadow: glow }), by = won.x + won.w + 14;
  L(spec.by, { face: '118-800', size: 40, tight: -.01, x: by, y: capY(wy + wz * .69 - 30, 40), fit: 1020 - by });
  if (one) { const p = people[0]; L(p.first.toUpperCase(), { face: '125-500', size: 54, x: 60, y: capY(838, 54), fit: 455 }); L(p.last.toUpperCase(), { face: '125-900', size: 79, tight: -.035, x: 57, y: capY(894, 79), fit: 455 }); [p.line, p.more].filter(Boolean).forEach((t, i) => L(t, { face: '110-650', size: 40, x: 60, y: capY(974 + 52 * i, 40), fit: 470 })); }
  else people.forEach((p, i) => { const three = lay === 'three', al = three ? ['left', 'center', 'right'][i] : ['left', 'right'][i], px = { left: 60, center: 550, right: 1020 }[al]; L(p.first + ' ' + p.last, { face: '110-500', size: three ? 34 : 38, x: px, align: al, y: capY(1298, three ? 34 : 38), fit: three ? 305 : 465 }); L(p.short, { face: '125-900', size: three ? 54 : 62, tight: -.03, x: px, align: al, y: capY(1342, three ? 54 : 62), fit: three ? 305 : people[1 - i].short.length > 14 ? 300 : 620 }); });
  x.fillStyle = 'rgba(248,240,226,0.45)'; x.fillRect(60, 1408, 960, 3); x.fillStyle = team.bar; x.fillRect(60, 1405, 140, 9);
  L(team.name, { face: '118-800', size: 30, x: 60, y: capY(1440, 30), fit: 340 }); L(spec.us, { face: '122-850', size: 107, tight: -.05, x: 57, y: capY(1484, 107), fit: 335 });
  L(spec.opp.length > 17 ? spec.opp : spec.opp.toUpperCase(), { face: spec.opp.length > 17 ? '106-600' : spec.opp.length > 14 ? '112-500' : '118-800', size: 30, x: 418, y: capY(1440, 30), fit: 370 }); L(spec.them, { face: '122-850', size: 107, tight: -.05, x: 415, y: capY(1484, 107), fit: 345 });
  picIn(x, ham, 806, 1481, 214, 85); return c;
}

/* ---------- Man of the Match ---------- */
// spec: { xi, design: 'dots'|'bridge'|'ring'|'rays', first, last, figure, notOut, l1, l2, l3, photo, wickets, his, runs, his runs, fours, sixes }
const rad = d => d * Math.PI / 180;
function marks(x, spec, ink, story) {
  const line = (x1, y1, x2, y2, col, w) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); }, dot = (px, py, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }, B = story ? [32, 17] : [25, 13];
  if (spec.design === 'dots') { const n = spec.wickets, k = spec.his, a0 = Math.floor((n - k) / 2), o = story ? [540, 862, 455, 440] : [600, 500, 372, 372]; for (let i = 0; i < n; i++) { const a = rad(n === 1 ? -90 : -200 + i * 220 / (n - 1)), hi = i >= a0 && i < a0 + k; dot(o[0] + o[2] * Math.cos(a), o[1] + o[3] * Math.sin(a), hi ? B[0] : B[1], hi ? ink : NAVY); } }
  if (spec.design === 'bridge') {
    const ty = story ? 386 : 170, dk = story ? 960 : 720, f = story ? 110 : 120, sz = story ? [6, 5, 11, 28, 16, 50, 15, 8, 3.5, 30, 17] : [5, 4, 9, 24, 14, 40, 12, 6, 2.5, 24, 13], yy = v => ty + (dk - f - ty) * Math.pow(Math.abs(v - 540) / 540, .86);
    x.strokeStyle = NAVY; x.lineWidth = sz[0]; x.lineJoin = 'miter'; x.beginPath(); for (let v = 0; v <= 1080; v += 12) x[v ? 'lineTo' : 'moveTo'](v, yy(v)); x.stroke(); line(0, dk, 1080, dk, NAVY, sz[1]); line(0, dk + sz[6], 1080, dk + sz[6], NAVY, sz[1]); [-1, 1].forEach(s => line(540 + s * sz[3], ty - sz[4], 540 + s * sz[3], dk + sz[5], NAVY, sz[2]));
    const l = spec.wickets - spec.his, lw = story ? 260 : 270; for (let i = 0; i < spec.wickets; i++) { const hi = i >= l, v = hi ? (spec.his === 1 ? 860 : 700 + (i - l) * 320 / (spec.his - 1)) : 50 + i * lw / Math.max(1, l - 1); line(v, yy(v), v, dk, hi ? ink : NAVY, hi ? sz[7] : sz[8]); dot(v, yy(v), hi ? sz[9] : sz[10], hi ? ink : NAVY); }
  }
  if (spec.design === 'ring') { const n = spec.runs, k = spec.hisRuns, o = story ? [835, 378, 452, 418, 7, 3.5] : [520, 356, 424, 392, 6, 3], thin = Math.min(1, 200 / n); for (let i = 0; i < n; i++) { const a = rad(-90 - 180 * k / n + i * 360 / n), hi = i < k, r1 = hi ? o[2] : o[3]; line(540 + o[1] * Math.cos(a), o[0] + o[1] * Math.sin(a), 540 + r1 * Math.cos(a), o[0] + r1 * Math.sin(a), hi ? ink : NAVY, (hi ? o[4] : o[5]) * thin); } }
  if (spec.design === 'rays') { const s6 = spec.sixes, n = spec.fours + s6, S6 = new Set(); for (let i = 0; i < s6; i++) S6.add(Math.round((i + .5) * n / s6 - .5)); for (let i = 0; i < n; i++) { const a = rad(n === 1 ? -90 : -196 + i * 212 / (n - 1)), hi = S6.has(i), col = hi || !s6 ? ink : NAVY, cy = story ? 905 : 600, rx = story ? (hi ? 480 : 395) : (hi ? 486 : 385), ry = story ? (hi ? 465 : 400) : rx, px = 540 + rx * Math.cos(a), py = cy + ry * Math.sin(a); line(540, cy, px, py, col, story ? (hi ? 8 : 4) : (hi ? 6 : 3)); dot(px, py, story ? (hi ? 26 : 15) : (hi ? 20 : 11), col); } }
}
const MSPOT = { dots: { head: 232, top: 208, cx: 600, fade: [880, 1030] }, bridge: { head: 212, top: 252, cx: 540, fade: [885, 1005] }, ring: { head: 214, top: 248, cx: 540, disc: [540, 520, 342] }, rays: { head: 198, top: 253, cx: 540, fade: [890, 1010] } };
const MSTORY = { dots: { head: 267, top: 470, cx: 540, fade: [930, 1050] }, bridge: { head: 229, top: 434, cx: 540, fade: [1120, 1240] }, ring: { head: 232, top: 537, cx: 540, disc: [540, 835, 362] }, rays: { head: 231, top: 521, cx: 540, fade: [1200, 1330] } };
async function drawMotm(spec, story, S = 1) {
  await loadLetters(); const H = story ? 1920 : 1350, team = TEAM[spec.xi], ink = team.ink, [back, crest, ham] = await Promise.all([pic(story ? 'white-story' : 'white-post'), pic('crest'), pic('hamers-dark')]);
  const c = canvas(PW * S, H * S), x = c.getContext('2d'); x.scale(S, S); x.imageSmoothingQuality = 'high'; x.drawImage(back, 0, 0, PW, H);
  const at = (story ? MSTORY : MSPOT)[spec.design], l = canvas(PW * S, H * S), q = l.getContext('2d'), p = placed(spec.photo, at); q.scale(S, S); paint(q, spec.photo, p); q.globalCompositeOperation = 'destination-in';
  const low = at.disc && at.disc[1] + at.disc[2], f = at.disc ? (p.solid < low || p.logo && p.logo[0] < low && p.logo[1] > low - 50 ? fadeAt(p, low - 90, low, low - 50) : null) : fadeAt(p, ...at.fade);
  if (f) { const g = q.createLinearGradient(0, f[0], 0, f[1]); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(0,0,0,${1 - ease(0, 1, i / 10)})`); q.fillStyle = g; q.fillRect(0, 0, PW, H); }
  if (at.disc) { q.fillStyle = '#000'; q.beginPath(); q.arc(at.disc[0], at.disc[1], at.disc[2], 0, Math.PI); q.lineTo(at.disc[0] - at.disc[2], 0); q.lineTo(at.disc[0] + at.disc[2], 0); q.closePath(); q.fill(); }
  const inFront = spec.design === 'ring'; if (!inFront) marks(x, spec, ink, story); x.drawImage(l, 0, 0, PW, H); if (inFront) marks(x, spec, ink, story);
  const L = (t, o) => text(x, t, { color: NAVY, ...o }), F = spec.first.toUpperCase(), N = spec.last.toUpperCase(), bat = spec.design === 'ring' || spec.design === 'rays';
  if (!story) {
    L(F, { face: '125-400', size: 30, x: 60, y: cssY(57.6, 30), fit: 380 }); L(N, { face: '125-900', size: 44, tight: -.03, x: 59, y: cssY(91.6, 44), fit: spec.design === 'ring' ? 285 : 330 }); picIn(x, crest, 932, 52, 91, 96);
    L('MAN OF', { face: '125-400', size: 36, x: 60, y: cssY(970.8, 36) }); L('THE MATCH', { face: '125-900', size: 45, tight: -.035, x: 59, y: cssY(1011.5, 45) });
    const size = bat ? 236 : 200; if (spec.notOut) { L(spec.figure, { script: true, size, color: ink, x: 860, align: 'right', y: 1110, fit: 430 }); L('not out', { face: '118-800', size: 36, color: ink, x: 1018, align: 'right', y: capY(1092, 36) }); } else L(spec.figure, { script: true, size, color: ink, x: 1015, align: 'right', y: 1110, fit: bat ? 560 : 575 });
    x.fillStyle = NAVY; x.fillRect(60, 1172, 960, 3); L(spec.l1, { face: '122-850', size: 32, tight: -.01, x: 60, y: cssY(1193, 32), fit: 960 }); L(spec.l2, { face: '116-600', size: 30, x: 60, y: cssY(1236, 30), fit: 735 }); L(spec.l3, { face: '112-500', size: 28, x: 60, y: cssY(1280, 28), fit: 735 }); picIn(x, ham, 820, 1240, 200, 79); return c;
  }
  L('MAN OF', { face: '125-400', size: 44, x: 60, y: capY(266, 44) }); L('THE MATCH', { face: '125-900', size: 58, tight: -.035, x: 59, y: capY(314, 58) }); picIn(x, crest, 907, 258, 113, 120);
  const nm = L(N, { face: '125-900', size: 80, tight: -.035, x: 58, y: capY(1334, 80), fit: bat ? 540 : 940 }), room = 1020 - (nm.x + nm.w) - 30; L(F, { face: '125-400', size: 40, x: 60, y: capY(1290, 40) });
  if (bat) { if (spec.notOut) { L(spec.figure, { script: true, size: 190, color: ink, x: 850, align: 'right', y: 1390, fit: room - 170 }); L('not out', { face: '118-800', size: 38, color: ink, x: 1018, align: 'right', y: capY(1362, 38) }); } else L(spec.figure, { script: true, size: 235, color: ink, x: 1018, align: 'right', y: 1382, fit: room }); }
  else { const z = spec.design === 'dots' ? 222 : 178; L(spec.figure, { script: true, size: z, color: ink, x: 1018, align: 'right', y: (spec.design === 'dots' ? 1052 : 1124) + SCRIPT_CAP * z, fit: 720 }); }
  x.fillStyle = NAVY; x.fillRect(60, 1414, 960, 4); L(spec.l1, { face: '118-800', size: 40, tight: -.01, x: 60, y: capY(1436, 40), fit: 960 }); L(spec.l2, { face: '112-500', size: 35, x: 60, y: capY(1494, 35), fit: 690 }); L(spec.l3, { face: '110-500', size: 32, x: 60, y: capY(1545, 32), fit: 690 }); picIn(x, ham, 780, 1487, 240, 95); return c;
}

/* ---------- a partnership ---------- */
// spec: { xi, sub, figure, stand, line, people: [{ first, last, photo }, { ... }] }
async function drawStand(spec, story, S = 1) {
  await loadLetters(); const H = story ? 1920 : 1350, team = TEAM[spec.xi], [back, crest, ham] = await Promise.all([pic(story ? 'white-story' : 'white-post'), pic('crest'), pic('hamers-dark')]), c = canvas(PW * S, H * S), x = c.getContext('2d'), L = (t, o) => text(x, t, { color: NAVY, ...o });
  x.scale(S, S); x.imageSmoothingQuality = 'high'; x.drawImage(back, 0, 0, PW, H);
  const spot = i => story ? { head: 222, top: [500, 420][i], cx: [286, 786][i] } : { head: 200, top: [258, 182][i], cx: [286, 784][i] }, front = placed(spec.people[1].photo, spot(1));
  spec.people.forEach((p, i) => {
    // the number is over them from here down, and the second man stands in front of the first
    const at = spot(i), l = canvas(PW * S, H * S), q = l.getContext('2d'), z = placed(p.photo, at), hide = !i && z.logo && inTheWay([[spec.people[1].photo, front]], at, z.logo), [f0, f1] = hide ? fadeAt(z, z.logo[0] - 62, z.logo[0] - 2) : story ? fadeAt(z, 930, 1040, 975) : fadeAt(z, 850, 960, 828); q.scale(S, S); paint(q, p.photo, z); q.globalCompositeOperation = 'destination-in';
    const g = q.createLinearGradient(0, f0, 0, f1); for (let k = 0; k <= 10; k++) g.addColorStop(k / 10, `rgba(0,0,0,${1 - ease(0, 1, k / 10)})`); q.fillStyle = g; q.fillRect(0, 0, PW, H); x.save(); if (i) { x.shadowColor = 'rgba(20,26,40,.32)'; x.shadowBlur = 40 * S; x.shadowOffsetX = -12 * S; } x.drawImage(l, 0, 0, PW, H); x.restore();
  });
  const [a, b] = spec.people, y = story ? 1244 : 1119;
  if (story) { L(team.name, { face: '125-850', size: 44, x: 60, y: capY(266, 44) }); L(spec.sub, { face: '110-500', size: 39, x: 60, y: capY(321, 39), fit: 820 }); picIn(x, crest, 907, 258, 113, 120); } else { L(team.name, { face: '125-850', size: 36, x: 60, y: cssY(50, 36) }); L(spec.sub, { face: '110-500', size: 34, x: 60, y: cssY(97, 34), fit: 820 }); picIn(x, crest, 932, 52, 91, 96); }
  L(spec.figure, { script: true, size: 300, x: 530, align: 'center', y: story ? 1198 : 1050, color: team.ink, fit: 480 });
  const k = story ? 1.14 : 1; L(a.first.toUpperCase(), { face: '125-400', size: 34 * k, x: 60, y: cssY(y, 34 * k), fit: 420 }); L(a.last.toUpperCase(), { face: '125-900', size: 56 * k, tight: -.035, x: 59, y: cssY(y + 35 * k, 56 * k), fit: story ? 450 : 290 }); L(b.first.toUpperCase(), { face: '125-400', size: 34 * k, x: 1020, align: 'right', y: cssY(y, 34 * k), fit: 420 }); L(b.last.toUpperCase(), { face: '125-900', size: 56 * k, tight: -.035, x: 1020, align: 'right', y: cssY(y + 35 * k, 56 * k), fit: story ? 450 : 290 });
  if (story) { x.fillStyle = NAVY; x.fillRect(60, 1414, 960, 4); L(spec.stand[0].toUpperCase() + spec.stand.slice(1), { face: '118-800', size: 42, color: team.ink, x: 60, y: capY(1456, 42), fit: 690 }); L(spec.line, { face: '112-500', size: 36, x: 60, y: capY(1520, 36), fit: 690 }); picIn(x, ham, 780, 1487, 240, 95); return c; }
  L(spec.stand, { face: '118-800', size: 31, color: team.ink, x: 540, align: 'center', y: cssY(1129.5, 31), fit: 350 }); L(spec.line, { face: '110-500', size: 30, x: 540, align: 'center', y: cssY(1168, 30), fit: 350 }); picIn(x, ham, 820, 1240, 200, 79); return c;
}

/* ---------- on paper with the ground below: a winning run, and how we made it ---------- */
async function paper(story, S, ghost, fit) {
  const H = story ? 1920 : 1350, c = canvas(PW * S, H * S), x = c.getContext('2d'); await loadLetters(); const back = await pic(story ? 'bridge-story' : 'bridge-post'); x.scale(S, S); x.imageSmoothingQuality = 'high'; if (story) { x.fillStyle = 'rgb(46,6,16)'; x.fillRect(0, 0, PW, H); } x.drawImage(back, 0, story ? -50 : 0, PW, H);
  const D = story ? 250 : 0; text(x, ghost, { face: 'Anton', size: 398, x: 540, align: 'center', y: 450 + D, color: '#dccfba', fit }); const g = x.createLinearGradient(0, 930 + D, 0, H); g.addColorStop(0, 'rgba(46,6,16,0)'); g.addColorStop(story ? .3 : .44, 'rgba(46,6,16,.95)'); g.addColorStop(1, 'rgb(46,6,16)'); x.fillStyle = g; x.fillRect(0, 930 + D, PW, H); return { c, x, D, T: D };
}
// spec: { xi, big, head, tail, key, games: [{ won, hi }], wins: [{ opp, by }] }
async function drawWins(spec, story, S = 1) {
  const { c, x, D, T } = await paper(story, S, spec.big, 620), [crest, ham] = await Promise.all([pic('crest'), pic('hamers-white')]), L = (t, o) => text(x, t, { color: '#fff', ...o }), yy = v => D + 430 + 315 * Math.pow(Math.abs(v - 540) / 540, .86), line = (a, b, p, q, w, col = BRICK) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(p, q); x.stroke(); };
  x.strokeStyle = BRICK; x.lineWidth = 5; x.beginPath(); for (let v = 0; v <= 1080; v += 12) x[v ? 'lineTo' : 'moveTo'](v, yy(v)); x.stroke();
  const n = spec.games.length, half = Math.floor(n / 2), put = i => { const left = i < half, k = left ? half : n - half, j = left ? i : i - half; return k === 1 ? (left ? 280 : 800) : left ? 60 + j * 430 / (k - 1) : 590 + j * 430 / (k - 1); };
  spec.games.forEach((g, i) => { const v = put(i), col = g.hi ? '#c41828' : BRICK, r = g.hi ? 15 : 9; line(v, yy(v), v, 800 + D, g.hi ? 6 : 2, col); x.fillStyle = g.won ? col : '#f6f0e4'; x.beginPath(); x.arc(v, yy(v), r, 0, 7); x.fill(); if (!g.won) { x.strokeStyle = BRICK; x.lineWidth = 3; x.stroke(); } });
  [800, 814].forEach(v => line(0, v + D, 1080, v + D, 5)); [525, 555].forEach(v => line(v, 416 + D, v, 905 + D, 8)); [490, 600, 710].forEach(v => line(525, v + D, 555, v + D, 7));
  L(TEAM[spec.xi].name, { face: '125-800', size: story ? 38 : 30, x: 60, y: story ? capY(266, 38) : cssY(53.6, 30), color: INK }); L(spec.key, { face: '102-500', size: story ? 32 : 28, x: 1020, align: 'right', y: story ? capY(268, 32) : cssY(54.9, 28), color: INK, fit: story ? 560 : 500 });
  L(spec.head, { face: '125-400', size: 40, x: 60, y: cssY(950, 40) + T, fit: 820 }); L(spec.tail, { face: '125-900', size: 84, tight: -.035, x: 58, y: cssY(987.8, 84) + T, fit: 820 }); picIn(x, crest, 916, 956 + T, 121, 128);
  const many = spec.wins.length > 5, w = many ? 240 : 330; spec.wins.forEach((g, i) => { const k = many ? 4 : 3, px = 60 + i % k * w, y = 1107.5 + Math.floor(i / k) * 90 + T; L(g.opp, { face: '106-600', size: 31, x: px, y: cssY(y, 31), fit: w - 20 }); L(g.by, { face: '102-500', size: 29, x: px, y: cssY(y + 36, 29), fit: w - 20 }); });
  picIn(x, ham, 820, 1240 + T, 200, 79); return c;
}
// spec: { xi, big, head, total, l1, l2, stands: [{ runs, who, hi }] }
async function drawMade(spec, story, S = 1) {
  const { c, x, D, T } = await paper(story, S, spec.big, 620), [crest, ham] = await Promise.all([pic('crest'), pic('hamers-white')]), L = (t, o) => text(x, t, { color: '#fff', ...o }), all = spec.stands.reduce((t, s) => t + s.runs, 0), rh = Math.min(47, 440 / spec.stands.length), bh = rh - 9; let px = 60;
  spec.stands.forEach((s, i) => {
    const w = Math.max(4, s.runs / all * 960), y = 424 + D + i * rh, end = px + w, inside = w >= (s.runs > 99 ? 84 : 58), label = inside ? s.who : `${s.who}, ${s.runs}`, base = y + bh / 2 + 10; x.fillStyle = s.hi ? '#c41828' : BRICK; x.fillRect(px, y, w, bh); if (i < spec.stands.length - 1) { x.fillStyle = BRICK; x.fillRect(Math.min(1017, end - 1.5), y + bh, 3, rh - bh); }
    if (inside) L(s.runs, { face: '100-900', size: 30, x: px + (w > 110 ? 14 : w / 2), align: w > 110 ? 'left' : 'center', y: base + .5, color: '#f6eee2' });
    const tw = textWidth((x.font = '28px A106-600', x), label, 28, 0), right = end + 14 + tw <= 1020, left = px - 74 >= tw, n = textWidth((x.font = '30px A100-900', x), String(s.runs), 30, 0);
    L(label, { face: '106-600', size: 28, x: right ? end + 14 : left ? px - 14 : px + 28 + n, align: right || !left ? 'left' : 'right', y: base, color: right || left ? INK : '#f6eee2', fit: right || left ? 960 : w - n - 42 }); px = Math.min(1016, end);
  });
  L(TEAM[spec.xi].name, { face: '125-800', size: story ? 38 : 30, x: 60, y: story ? capY(266, 38) : cssY(53.6, 30), color: INK });
  L(spec.head, { face: '125-400', size: 40, x: 60, y: cssY(1034, 40) + T, fit: 820 }); L(spec.total, { face: '125-900', size: 84, tight: -.035, x: 58, y: cssY(1071.8, 84) + T, fit: 820 }); picIn(x, crest, 916, 1040 + T, 121, 128);
  L(spec.l1, { face: '110-500', size: 30, x: 60, y: cssY(1187.8, 30) + T, fit: 745 }); L(spec.l2, { face: '110-500', size: 30, x: 60, y: cssY(1228, 30) + T, fit: 745 }); picIn(x, ham, 820, 1240 + T, 200, 79); return c;
}

/* ---------- a season in runs or wickets ---------- */
// spec: { xi, kind, first, last, figure, word, s1, s2, s3, l1, l2, marks: [{ n, hi }], photo }
async function drawSeason(spec, story, S = 1) {
  await loadLetters(); const H = story ? 1920 : 1350, ink = TEAM[spec.xi].ink, [back, crest, ham] = await Promise.all([pic(story ? 'white-story' : 'white-post'), pic('crest'), pic('hamers-dark')]), c = canvas(PW * S, H * S), x = c.getContext('2d'), L = (t, o) => text(x, t, { color: NAVY, ...o });
  x.scale(S, S); x.imageSmoothingQuality = 'high'; x.drawImage(back, 0, 0, PW, H);
  // a fan round his head: a line for each innings, or a dot for each wicket
  const bat = spec.kind === 'runs', [ox, oy, r, room] = story ? [540, 840, 374, 118] : [590, bat ? 500 : 520, bat ? 322 : 334, 106], M = spec.marks, top = Math.max(1, ...M.map(m => m.n)), step = Math.min(story ? 20 : 17, room / Math.max(1, top - 1)), turn = Math.min(216, 24 * (M.length - 1)), wide = Math.min(story ? 11 : 9, r * rad(turn || 1) / Math.max(1, M.length - 1) * .36);
  const last = spec.last.toUpperCase(), ns = story ? 66 : 44; x.font = `${ns}px A125-900`; const nx = 84 + Math.min(story ? 640 : 370, textWidth(x, last, ns, -.03)), ny = story ? 392 : 152, clear = (u, v, e) => { while (e > r + 4 && oy + e * v < ny && ox + e * u < nx) e -= 3; return e; };
  M.forEach((m, i) => {
    const a = rad(-90 - turn / 2 + (M.length > 1 ? i * turn / (M.length - 1) : 0)), u = Math.cos(a), v = Math.sin(a), col = m.hi ? ink : NAVY; x.strokeStyle = x.fillStyle = col;
    if (bat) { const e = clear(u, v, r + Math.max(3, m.n / top * room)); x.lineCap = 'round'; x.lineWidth = wide; x.beginPath(); x.moveTo(ox + r * u, oy + r * v); x.lineTo(ox + e * u, oy + e * v); x.stroke(); return; }
    const d = Math.min(step * .365, wide * .7); if (!m.n) { x.lineWidth = 2.2; x.beginPath(); x.arc(ox + r * u, oy + r * v, d * .9, 0, 7); x.stroke(); }
    const gap = m.n > 1 ? Math.min(step, (clear(u, v, r + (m.n - 1) * step) - r) / (m.n - 1)) : 0; for (let k = 0; k < m.n; k++) { x.beginPath(); x.arc(ox + (r + k * gap) * u, oy + (r + k * gap) * v, d, 0, 7); x.fill(); }
  });
  const p = placed(spec.photo, story ? { head: 262, top: 528, cx: 540 } : { head: 222, top: 214, cx: 590 }), [f0, f1] = story ? fadeAt(p, 1100, 1240) : fadeAt(p, 910, 1040), l = canvas(PW * S, H * S), q = l.getContext('2d'); q.scale(S, S); paint(q, spec.photo, p); q.globalCompositeOperation = 'destination-in';
  const g = q.createLinearGradient(0, f0, 0, f1); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(0,0,0,${1 - ease(0, 1, i / 10)})`); q.fillStyle = g; q.fillRect(0, 0, PW, H); x.drawImage(l, 0, 0, PW, H);
  const F = spec.first.toUpperCase(), N = spec.last.toUpperCase(), s = [spec.s1, spec.s2, spec.s3];
  if (story) {
    L(F, { face: '125-400', size: 44, x: 60, y: capY(266, 44), fit: 700 }); L(N, { face: '125-900', size: 66, tight: -.035, x: 58, y: capY(316, 66), fit: 640 }); picIn(x, crest, 907, 258, 113, 120);
    L(spec.figure, { script: true, size: 300, color: ink, x: 680, align: 'right', y: 1372, fit: 600 }); L(spec.word, { face: '125-800', size: 50, color: ink, x: 720, y: capY(1206, 50), fit: 300 }); s.forEach((t, i) => L(t, { face: '110-500', size: 35, x: 720, y: capY(1272 + i * 47, 35), fit: 300 }));
    x.fillStyle = NAVY; x.fillRect(60, 1452, 960, 4); L(spec.l1, { face: '110-500', size: 33, x: 60, y: capY(1496, 33), fit: 690 }); L(spec.l2, { face: '110-500', size: 33, x: 60, y: capY(1544, 33), fit: 690 }); picIn(x, ham, 780, 1487, 240, 95); return c;
  }
  L(F, { face: '125-400', size: 30, x: 60, y: cssY(57.6, 30), fit: 380 }); L(N, { face: '125-900', size: 44, tight: -.03, x: 59, y: cssY(91.6, 44), fit: 370 }); picIn(x, crest, 932, 52, 91, 96);
  L(spec.figure, { script: true, size: 270, color: ink, x: 730, align: 'right', y: 1178, fit: 620 }); L(spec.word, { face: '125-800', size: 42, color: ink, x: 768, y: cssY(1028, 42), fit: 252 }); s.forEach((t, i) => L(t, { face: '110-500', size: 30, x: 768, y: cssY(1084 + i * 39, 30), fit: 252 }));
  L(spec.l1, { face: '110-500', size: 28, x: 60, y: cssY(1257.9, 28), fit: 735 }); L(spec.l2, { face: '110-500', size: 28, x: 60, y: cssY(1295.9, 28), fit: 735 }); picIn(x, ham, 820, 1240, 200, 79); return c;
}

/* ---------- milestones ---------- */
// spec: { xi, big: '1,000', word: 'RUNS', first, last, line, photo }
const WALL = { r: ['#a01222', '#b3152a', '70,4,13'], b: ['#0f3379', '#1a47a3', '6,19,47'], g: ['#0c5c37', '#168052', '4,40,24'] };
async function drawMilestone(spec, story, S = 1) {
  await loadLetters(); const H = story ? 1920 : 1350, team = TEAM[spec.xi], [dark, light, foot] = WALL[team.key], [back, crest, ham] = await Promise.all([pic('wall-' + team.key), pic('crest'), pic('hamers-white')]);
  const c = canvas(PW * S, H * S), x = c.getContext('2d'); x.scale(S, S); x.imageSmoothingQuality = 'high'; x.drawImage(back, 0, 0, PW, H); const L = (t, o) => text(x, t, { color: '#fff', ...o });
  // the words running up the wall
  const say = `${spec.big} ${spec.word} `, len = story ? 2800 : 2000; [-30, 186, 402, 618, 834].forEach((cx, i) => { x.save(); x.translate(cx + 115 + 78.8, [-120, -420, -40, -330, -190][i] + len); x.rotate(-Math.PI / 2); x.globalAlpha = .95; text(x, say.repeat(Math.ceil(len / (say.length * 105)) + 1).trim(), { face: '100-900', size: 236, tight: -.03, x: 0, y: 0, color: i % 2 ? light : dark }); x.restore(); });
  const y1 = story ? 352 : 118, wide = story ? 940 : 900; const a = L(spec.big, { face: '125-900', size: story ? 262 : 230, tight: -.045, x: 540, align: 'center', y: 0, fit: story ? 690 : 660, color: 'transparent' }); L(spec.big, { face: '125-900', size: a.size, tight: -.045, x: 540, align: 'center', y: y1 + CAP * a.size });
  const y2 = y1 + CAP * a.size + (spec.big.includes(',') ? .19 * a.size : story ? 30 : 24), w = L(spec.word, { face: '125-900', size: story ? 200 : 179, tight: -.045, x: 540, align: 'center', y: 0, fit: wide, color: 'transparent' }); L(spec.word, { face: '125-900', size: w.size, tight: -.045, x: 540, align: 'center', y: y2 + CAP * w.size });
  // him, in front of the letters. Hamers on his shirt is above the dark foot or hidden behind it, never half there.
  const under = y2 + CAP * w.size, at = { head: story ? 236 : 215, top: under - (story ? 26 : 14), cx: 540 }, cut = story ? 1245 : 1075; let p = placed(spec.photo, at);
  if (p.logo && p.logo[1] > cut && p.logo[0] < cut + 90) { const up = Math.min(1.3, (cut + 92 - at.top) / (p.logo[0] - at.top)); p = placed(spec.photo, { ...at, head: at.head * up }); }
  const [f0, f1] = fadeAt(p, cut, cut + 130, cut + 40), l = canvas(PW * S, H * S), q = l.getContext('2d'); q.scale(S, S); paint(q, spec.photo, p); q.globalCompositeOperation = 'destination-in'; const g = q.createLinearGradient(0, f0, 0, f1); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(0,0,0,${1 - ease(0, 1, i / 10)})`); q.fillStyle = g; q.fillRect(0, 0, PW, H);
  x.save(); x.shadowColor = `rgba(${foot},.72)`; x.shadowBlur = 84 * S; x.shadowOffsetX = -70 * S; x.shadowOffsetY = 44 * S; x.drawImage(l, 0, 0, PW, H); x.shadowBlur = 28 * S; x.shadowOffsetX = -14 * S; x.shadowOffsetY = 10 * S; x.drawImage(l, 0, 0, PW, H); x.restore();
  const fy = story ? 1200 : 1010, fh = H - fy, d = x.createLinearGradient(0, fy, 0, H); d.addColorStop(0, `rgba(${foot},0)`); d.addColorStop(story ? .21 : .6, `rgba(${foot},${story ? .97 : .92})`); d.addColorStop(story ? .27 : 1, `rgb(${foot})`); x.fillStyle = d; x.fillRect(0, fy, PW, fh);
  const F = spec.first.toUpperCase(), N = spec.last.toUpperCase();
  if (story) { L('HESSLE CC', { face: '125-800', size: 38, x: 60, y: capY(266, 38) }); picIn(x, crest, 907, 258, 113, 120); L(F, { face: '125-400', size: 50, x: 60, y: capY(1352, 50), fit: 900 }); L(N, { face: '125-900', size: 112, tight: -.035, x: 57, y: capY(1408, 112), fit: 700 }); L(spec.line, { face: '112-500', size: 36, x: 60, y: capY(1550, 36), fit: 695 }); picIn(x, ham, 780, 1487, 240, 95); }
  else { L('HESSLE CC', { face: '125-800', size: 30, x: 60, y: cssY(52, 30) }); picIn(x, crest, 932, 52, 91, 96); L(F, { face: '125-400', size: 40, x: 60, y: cssY(1140.2, 40), fit: 700 }); L(N, { face: '125-900', size: 92, tight: -.035, x: 58, y: cssY(1176.7, 92), fit: 740 }); L(spec.line, { face: '112-500', size: 30, x: 60, y: cssY(1278, 30), fit: 735 }); picIn(x, ham, 820, 1240, 200, 79); }
  return c;
}

/* ---------- before the game ---------- */
// The little map on an away post: both grounds, the coast and the Humber, top right
function wayThere(x, at, name, down, S) {
  const P = ([lat, lon]) => [(lon + 1.35) / 1.7 * 520, (54.62 - lat) / 1.2 * 624.48], a = P([53.724, -0.436]), b = P(at), dx = b[0] - a[0], dy = b[1] - a[1], up = Math.abs(dy) > Math.abs(dx) * .9, k = Math.min(4, (up ? 126 : 165) / Math.hypot(dx, dy)), ox = up ? Math.min(922 - (a[0] + b[0]) / 2 * k, 922 - a[0] * k) : 908 - (a[0] + b[0]) / 2 * k, oy = 236 + down - (a[1] + b[1]) / 2 * k, h = [a[0] * k + ox, a[1] * k + oy], t = [b[0] * k + ox, b[1] * k + oy];
  const l = canvas(440 * S, 440 * S), q = l.getContext('2d'); q.scale(S, S); q.translate(-690, -10 - down); q.save(); q.translate(ox, oy); q.scale(k, k); q.strokeStyle = 'rgba(255,255,255,.75)'; q.lineWidth = 1.8 / k; q.lineJoin = 'round'; q.stroke(new Path2D(COAST)); q.restore();
  q.globalCompositeOperation = 'destination-in'; const g = q.createRadialGradient(930, 236 + down, 90, 930, 236 + down, 205); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = g; q.fillRect(690, 10 + down, 440, 440); x.drawImage(l, 690, 10 + down, 440, 440);
  x.save(); x.strokeStyle = x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 14 * S; x.lineCap = 'round'; x.lineWidth = 2.6; x.setLineDash([1.6, 7.5]); x.beginPath(); x.moveTo(...h); x.lineTo(...t); x.stroke(); x.setLineDash([]); x.beginPath(); x.arc(h[0], h[1], 6, 0, 7); x.stroke();
  x.translate(t[0], t[1]); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-4, -11, -14, -17, -14, -29); x.arc(0, -29, 14, Math.PI, 0); x.bezierCurveTo(14, -17, 4, -11, 0, 0); x.fill(); x.shadowColor = 'transparent'; x.fillStyle = '#20242c'; x.beginPath(); x.arc(0, -29, 5.4, 0, 7); x.fill(); x.restore();
  const L = (s, o) => text(x, s, { color: '#fff', size: 29, fit: 230, shadow: 'rgba(0,0,0,.6)', ...o }), mid = (s, face, cx, y) => { const w = Math.min(230, textWidth((x.font = `29px A${face}`, x), s, 29, 0)); L(s, { face, x: Math.max(700, Math.min(1036 - w, cx - w / 2)), y }); };
  if (up) { L(name, { face: '106-600', x: t[0] - 24, align: 'right', y: t[1] - 20, fit: 320 }); L('Hessle', { face: '106-600', x: h[0] + 16, y: h[1] + (dy < 0 ? 4 : 8) }); } else { mid(name, '106-600', t[0], t[1] - 56); mid('Hessle', '106-600', h[0], h[1] + 38); }
}
// spec: { xi, away, opp, line, ground: [lat, lon] or null }. scene: the private photo behind an away post, or null for the ground at dusk.
async function drawMatchday(spec, story, S = 1, scene = null) {
  await loadLetters(); const H = story ? 1920 : 1350, D = story ? 250 : 0, team = TEAM[spec.xi], k = team.key, c = canvas(PW * S, H * S), x = c.getContext('2d'), L = (t, o) => text(x, t, { color: '#fff', ...o }), [words, crest, ham, badge] = await Promise.all([pic(spec.away ? 'road-words' : 'home-words'), pic('crest'), pic('hamers-white'), clubPic(spec.opp)]);
  x.scale(S, S); x.imageSmoothingQuality = 'high'; if (spec.away && !scene) { const b = await dusk('three', team, false, [], story, S); x.drawImage(b.c, 0, 0, PW, H); } else x.drawImage(scene || await pic(`home-${k}-${story ? 'story' : 'post'}`), 0, 0, PW, H);
  x.save(); x.shadowColor = `rgba(${team.foot.join()},.55)`; x.shadowBlur = 40 * S; x.drawImage(words, 0, (spec.away ? 740 : 750) + D, 1080, 460); x.restore(); const y = spec.away ? 1114.5 : 1138;
  if (!spec.away) L(team.name, { face: '125-800', size: story ? 40 : 30, x: 60, y: story ? capY(266, 40) : cssY(53.6, 30) }); else if (spec.ground) wayThere(x, spec.ground, spec.opp.replace(/ Town$/, ''), D, S);
  L(spec.opp.toUpperCase(), { face: '125-800', size: 42, x: 540, align: 'center', y: cssY(y, 42) + D, fit: 940 }); L(spec.line, { face: '112-500', size: 33, x: 540, align: 'center', y: cssY(y + 56, 33) + D, fit: 620 });
  const cy = 1264 + D; picIn(x, crest, 60, cy - 42, 79, 84); if (badge) { x.fillStyle = CLUB_BACK[slugName(spec.opp)] || '#f6f1e8'; x.beginPath(); x.arc(200, cy, 42, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2; x.stroke(); picIn(x, badge, 168, cy - 32, 64, 64); } picIn(x, ham, story ? 806 : 820, 1235 + D, story ? 214 : 200, story ? 85 : 79); return c;
}
// spec: { month, top, big, games: [{ xi, opp, when }] }. scene: the two batters walking out, or null for the ground inside the month.
async function drawAhead(spec, story, S = 1, scene = null) {
  await loadLetters(); const H = story ? 1920 : 1350, c = canvas(PW * S, H * S), x = c.getContext('2d'), D = story ? 250 : 0, [back, crest, ham, ground] = await Promise.all([pic(story ? 'table-story' : 'table-post'), pic('crest'), pic('hamers-white'), scene ? null : pic('table-letters')]), L = (t, o) => text(x, t, { color: '#fff', ...o });
  x.scale(S, S); x.imageSmoothingQuality = 'high'; x.drawImage(back, 0, 0, PW, H); x.translate(0, D); const line = (pts, w, al = 1) => { x.globalAlpha = al; x.strokeStyle = BRICK; x.lineWidth = w; x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.stroke(); x.globalAlpha = 1; };
  const base = 612, face = { face: 'Anton', size: 590, x: 540, align: 'center', fit: 990 }; if (scene) text(x, spec.month, { ...face, y: base, color: '#dccfba' });
  line([[206.9, 712], [724, 558], [1042, 708]], 2.4); line([[0, 712], [1080, 712]], 2.4); line([[0, 721], [1080, 721]], 2.4, .5); for (let px = 220; px < 1040; px += 36) { const py = px < 724 ? 712 - (px - 206.9) * .2978 : 558 + (px - 724) * .4717; if (Math.abs(px - 724) > 9) line([[px, py], [px, 712]], 2.4, .5); }
  if (scene) x.drawImage(scene, 0, 0, 1080, 1350);
  else { const l = canvas(PW * S, 1350 * S), q = l.getContext('2d'); q.scale(S, S); text(q, spec.month, { ...face, y: 700, size: 640, color: '#000' }); x.save(); x.globalAlpha = .26; x.shadowColor = '#201418'; x.shadowBlur = 40 * S; x.shadowOffsetX = 3982 * S; x.shadowOffsetY = 16 * S; x.drawImage(l, -4000, 0, PW, 1350); x.restore(); q.globalCompositeOperation = 'source-in'; q.drawImage(ground, 0, 110, 1080, 600); x.drawImage(l, 0, 0, PW, 1350); }
  const g = x.createLinearGradient(0, 840, 0, 1350); g.addColorStop(0, 'rgba(46,6,16,0)'); g.addColorStop(.42, 'rgba(46,6,16,.95)'); g.addColorStop(1, 'rgb(46,6,16)'); x.fillStyle = g; x.fillRect(0, 840, PW, H - D - 840);
  L('HESSLE CC', { face: '125-800', size: story ? 38 : 30, x: 60, y: story ? capY(14, 38) : cssY(53.6, 30), color: INK }); L(spec.top, { face: '125-400', size: 40, x: 60, y: cssY(940.2, 40), fit: 600 }); L(spec.big, { face: '125-900', size: 84, tight: -.035, x: 58, y: cssY(977.8, 84), fit: 820 }); picIn(x, crest, 916, 938, 121, 128);
  const n = spec.games.length, w = (960 - 30 * (n - 1)) / n;
  if (n > 3) spec.games.forEach((m, i) => { const px = 60 + i % 2 * 490, y = 1092 + Math.floor(i / 2) * 76; x.fillStyle = TEAM[m.xi].bar; x.fillRect(px, y, 8, 64); const t = L(`${m.xi} XI`, { face: '110-500', size: 30, x: px + 24, y: cssY(y, 30) }); L(m.opp, { face: '116-600', size: 31, x: t.x + t.w + 12, y: cssY(y, 31), fit: 470 - 36 - t.w }); L(m.when, { face: '110-500', size: 29, x: px + 24, y: cssY(y + 35, 29), fit: 440 }); });
  else spec.games.forEach((m, i) => { const px = 60 + i * (w + 30); x.fillStyle = TEAM[m.xi].bar; x.fillRect(px, 1098, w, 8); L(`${m.xi} XI`, { face: '110-500', size: 30, x: px, y: cssY(1118, 30) }); L(m.opp, { face: '116-600', size: 33, x: px, y: cssY(1154, 33), fit: w }); L(m.when, { face: '110-500', size: 30, x: px, y: cssY(1194, 30), fit: w }); });
  picIn(x, ham, 820, 1246, 200, 79); return c;
}

/* ---------- a match off ---------- */
// spec: { xi, sub, word: 'Match off', line, day, opp }
function rain(x, n, top, low) { const r = noise(); x.strokeStyle = '#fff'; for (let i = 0; i < n; i++) { const px = r() * 1250 - 60, py = top + r() * (low - top), l = 46 + r() * 92; x.globalAlpha = .1 + r() * .28; x.lineWidth = 1.3 + r() * 1.6; x.beginPath(); x.moveTo(px, py); x.lineTo(px - l * .17, py + l); x.stroke(); } x.globalAlpha = 1; }
async function drawOff(spec, story, S = 1) {
  await loadLetters(); const team = TEAM[spec.xi], [{ c, x }, crest, ham, badge] = await Promise.all([dusk('three', team, true, [], story, S), pic('crest'), pic('hamers-white'), spec.opp ? clubPic(spec.opp) : null]), L = (t, o) => text(x, t, { color: CREAM, ...o }), glow = 'rgba(12,14,16,0.7)';
  rain(x, story ? 270 : 190, -60, story ? 1330 : 1010);
  if (story) { L(team.name, { face: '125-850', size: 44, x: 60, y: capY(266, 44) }); L(spec.sub, { face: '110-500', size: 39, x: 60, y: capY(321, 39), fit: 820 }); picIn(x, crest, 907, 258, 113, 120); }
  else { L(team.name, { face: '125-850', size: 36, x: 60, y: cssY(50, 36) }); L(spec.sub, { face: '110-500', size: 34, x: 60, y: cssY(97, 34), fit: 820 }); picIn(x, crest, 924, 50, 98, 104); }
  L(spec.word, { script: true, size: story ? 290 : 272, x: 512, align: 'center', y: story ? 1150 : 880, color: '#e6e8ea', stroke: 2.6, shadow: glow, fit: story ? 880 : 850 }); L(spec.line, { face: '125-800', size: story ? 44 : 38, tight: -.01, x: 540, align: 'center', y: story ? 1306 : 1010, fit: 900 });
  const y = story ? 1408 : 1146, mid = story ? 1510 : 1238, d = story ? 120 : 104, put = (b, cx, back) => { x.fillStyle = back || '#fbf8f2'; x.beginPath(); x.arc(cx, mid, d / 2, 0, 7); x.fill(); picIn(x, b, cx - d * .33, mid - d * .33, d * .66, d * .66); };
  x.fillStyle = 'rgba(248,240,226,0.45)'; x.fillRect(60, y, 960, 2); x.fillStyle = team.bar; x.fillRect(60, y - 3, 130, 7); put(crest, 60 + d / 2); if (badge) put(badge, 76 + d * 1.5, CLUB_BACK[slugName(spec.opp)]);
  const tx = badge ? 102 + d * 2 : 86 + d, room = (story ? 780 : 800) - tx; L(spec.day, { face: '110-500', size: story ? 34 : 30, x: tx, y: capY(mid - (story ? 42 : 38), story ? 34 : 30), fit: room }); L(spec.opp.toUpperCase(), { face: '125-850', size: story ? 40 : 34, x: tx, y: capY(mid + 8, story ? 40 : 34), fit: room });
  if (story) picIn(x, ham, 806, 1470, 214, 85); else picIn(x, ham, 820, 1208, 200, 79); return c;
}

/* ---------- the weekend, a band for each team ---------- */
// spec: { title, dates, sum, games: [{ xi, where, word, by, us, them, name, short, photo }] } (two to four games; photo can be missing)
async function drawWeekend(spec, story, S = 1) {
  await loadLetters(); const H = story ? 1920 : 1350, n = spec.games.length, c = canvas(PW * S, H * S), x = c.getContext('2d'), [crest, ham] = await Promise.all([pic('crest'), pic('hamers-white')]), L = (t, o) => text(x, t, { color: CREAM, ...o });
  x.scale(S, S); x.imageSmoothingQuality = 'high'; x.fillStyle = '#12090c'; x.fillRect(0, 0, PW, H); if (story) { x.drawImage(await pic('dusk-l-three-story'), 0, 0, PW, H); x.fillStyle = 'rgba(18,9,12,.62)'; x.fillRect(0, 0, PW, H); }
  const y0 = story ? 404 : 142, bh = ((story ? 1444 : 1210) - y0 - 6 * (n - 1)) / n, k = Math.min(1.16, bh / 352), from = 150;
  for (const [i, g] of spec.games.entries()) {
    const t = TEAM[g.xi], y = y0 + i * (bh + 6), grey = g.word === 'Lost' || !g.us, foot = (grey ? t.lostFoot : t.foot).join(), cut = from + bh, spot = z => ({ head: 188 * Math.min(1.3, bh / 352) * z, top: from + bh * .063, cx: 856 });
    // Hamers on his shirt is all there or not there
    const z = g.photo && [1, 1.08, 1.16, .92, .84, .76].find(v => { const l = placed(g.photo, spot(v)).logo; return !l || l[1] < cut - 10 || l[0] > cut + 8; }) || 1;
    const b = await dusk('three', t, grey, g.photo ? [{ photo: g.photo, at: spot(z), fade: [1200, 1300], light: g.photo.light }] : [], false, S, [from, bh]); x.drawImage(b.c, 0, y, PW, bh);
    const d = x.createLinearGradient(0, 0, 760, 0); d.addColorStop(0, `rgba(${foot},.93)`); d.addColorStop(.62, `rgba(${foot},.72)`); d.addColorStop(1, `rgba(${foot},0)`); x.fillStyle = d; x.fillRect(0, y, PW, bh); x.fillStyle = t.bar; x.fillRect(0, y, 14, bh);
    const o = y + (bh - 352 * k) / 2, at = v => o + v * k, s = Math.max(28, 32 * k), xi = L(g.xi.toUpperCase() + ' XI', { face: '125-850', size: s, x: 60, y: capY(at(30), s) }); L(g.where, { face: '110-500', size: s, x: xi.x + xi.w + 16, y: capY(at(30), s), fit: 640 - xi.w });
    const w = L(g.word, { script: true, size: (grey ? 142 : 166) * k, x: 58, y: at(g.us ? 186 : 222), color: grey ? '#d3d6da' : CREAM, stroke: 2, fit: 560 }); L(g.by, { face: '125-800', size: s, tight: -.01, x: w.x + w.w + 18, y: at(180), fit: 690 - w.x - w.w }); if (!g.us) continue;
    const big = 78 * k, wide = textWidth((x.font = `${big}px A125-900`, x), g.us + g.them, big, -.045) + 34, q = Math.min(1, 620 / wide) * big, u = L(g.us, { face: '125-900', size: q, tight: -.045, x: 57, y: capY(at(226), q) }); L(g.them, { face: '125-900', size: q, tight: -.045, x: u.x + u.w + 34, y: capY(at(226), q), color: 'rgba(248,240,226,.62)' });
    if (g.name) { const p = L(g.name, { face: '110-500', size: s, x: 60, y: capY(at(300), s), fit: 400 }); L(g.short, { face: '125-850', size: s, x: p.x + p.w + 14, y: capY(at(300), s), fit: 690 - p.x - p.w }); }
  }
  if (story) { L(spec.title, { face: '125-900', size: 64, tight: -.03, x: 58, y: capY(262, 64), fit: 820 }); L(spec.dates, { face: '110-500', size: 38, x: 60, y: capY(330, 38), fit: 820 }); picIn(x, crest, 907, 254, 113, 120); L(spec.sum, { face: '125-800', size: 42, x: 60, y: capY(1508, 42), fit: 690 }); picIn(x, ham, 806, 1481, 214, 85); return c; }
  L(spec.title, { face: '125-900', size: 54, tight: -.03, x: 58, y: capY(34, 54), fit: 820 }); L(spec.dates, { face: '110-500', size: 32, x: 60, y: capY(88, 32), fit: 820 }); picIn(x, crest, 924, 20, 98, 104); L(spec.sum, { face: '125-800', size: 36, x: 60, y: capY(1268, 36), fit: 720 }); picIn(x, ham, 820, 1240, 200, 79); return c;
}

/* ---------- five wickets or more, or a hundred ---------- */
// spec: { xi, sub, word: 'Five', under: 'wickets', first, last, stats: [[44, 'runs'], ...], line, more, photo }
async function drawHaul(spec, story, S = 1) {
  await loadLetters(); const H = story ? 1920 : 1350, team = TEAM[spec.xi], [back, crest, ham] = await Promise.all([pic(story ? 'white-story' : 'white-post'), pic('crest'), pic('hamers-dark')]), c = canvas(PW * S, H * S), x = c.getContext('2d'), L = (t, o) => text(x, t, { color: NAVY, ...o });
  x.scale(S, S); x.imageSmoothingQuality = 'high'; x.drawImage(back, 0, 0, PW, H); const X = story ? 680 : 650, R = 1020 - X, D = story ? 250 : 0, l = canvas(PW * S, H * S), q = l.getContext('2d', { willReadFrequently: true }); let p = placed(spec.photo, story ? { head: 262, top: 470, cx: 330 } : { head: 222, top: 236, cx: 306 }); const [f0, f1] = story ? fadeAt(p, 1230, 1370) : fadeAt(p, 985, 1100);
  // broad shoulders and bats: move him over so nothing runs under his name and figures
  q.scale(S, S); paint(q, spec.photo, p); const ry = Math.round((720 + D) * S), rw = Math.round((PW - X + 16) * S), rh = Math.round((Math.min(980 + D, f1) - 720 - D) * S), rx = Math.round((X - 16) * S), a = rh > 0 ? q.getImageData(rx, ry, rw, rh).data : []; let over = 0;
  for (let i = 3; i < a.length; i += 4) if (a[i] > 40) over = Math.max(over, ((i - 3) / 4 % rw + 1) / S); if (over) { p = { ...p, x: p.x - Math.min(110, over) }; q.clearRect(0, 0, PW, H); paint(q, spec.photo, p); }
  q.globalCompositeOperation = 'destination-in'; const g = q.createLinearGradient(0, f0, 0, f1); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(0,0,0,${1 - ease(0, 1, i / 10)})`); q.fillStyle = g; q.fillRect(0, 0, PW, H);
  if (over > 110) { const e = q.createLinearGradient(X - 90, 0, X - 10, 0); e.addColorStop(0, '#000'); e.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = e; q.fillRect(0, 0, PW, H); } x.drawImage(l, 0, 0, PW, H);
  if (story) { L(team.name, { face: '125-850', size: 44, x: 60, y: capY(266, 44) }); L(spec.sub, { face: '110-500', size: 39, x: 60, y: capY(321, 39), fit: 820 }); picIn(x, crest, 907, 258, 113, 120); }
  else { L(team.name, { face: '125-850', size: 36, x: 60, y: cssY(50, 36) }); L(spec.sub, { face: '110-500', size: 34, x: 60, y: cssY(97, 34), fit: 820 }); picIn(x, crest, 932, 52, 91, 96); }
  L(spec.word, { script: true, size: 330, x: X - 36, y: (/g/.test(spec.word) ? 530 : 592) + D, color: team.ink, fit: R + 30 }); L(spec.under, { face: '125-900', size: 50, tight: -.02, x: X, y: capY(636 + D, 50), color: team.ink, fit: R }); L(spec.first.toUpperCase(), { face: '125-400', size: 42, x: X, y: capY(746 + D, 42), fit: R }); L(spec.last.toUpperCase(), { face: '125-900', size: 66, tight: -.035, x: X - 2, y: capY(788 + D, 66), fit: R + 2 }); x.fillStyle = NAVY; x.fillRect(X, 864 + D, R, 3);
  spec.stats.forEach(([v, t], i) => { const px = X + (spec.cols || [0, 110, 246])[i] * R / 370; L(v, { face: '125-900', size: 46, tight: -.03, x: px, y: capY(894 + D, 46), fit: spec.cols ? 124 : 104 }); L(t, { face: '110-500', size: 30, x: px, y: capY(942 + D, 30), fit: 1020 - px }); });
  x.fillStyle = NAVY; if (story) { x.fillRect(60, 1414, 960, 4); L(spec.line, { face: '118-800', size: 40, tight: -.01, x: 60, y: capY(1452, 40), fit: 960 }); L(spec.more, { face: '112-500', size: 35, x: 60, y: capY(1518, 35), fit: 690 }); picIn(x, ham, 780, 1487, 240, 95); return c; }
  x.fillRect(60, 1200, 960, 3); L(spec.line, { face: '122-850', size: 34, tight: -.01, x: 60, y: capY(1238, 34), fit: 735 }); L(spec.more, { face: '116-600', size: 30, x: 60, y: capY(1286, 30), fit: 735 }); picIn(x, ham, 820, 1240, 200, 79); return c;
}

/* ---------- league tables ---------- */
// spec: { xi, place: '4TH', rows: [{ pos, name, P, W, L, pts, us }], caption, division, head, word, line, gap }
const INK = '#46060f', BRICK = '#8d1a28';
async function drawTable(spec, story, S = 1) {
  await loadLetters(); const H = story ? 1920 : 1350, [back, photo, crest, ham] = await Promise.all([pic(story ? 'table-story' : 'table-post'), pic('table-letters'), pic('crest'), pic('hamers-dark')]), name = TEAM[spec.xi].name;
  const c = canvas(PW * S, H * S), x = c.getContext('2d'); x.scale(S, S); x.imageSmoothingQuality = 'high'; x.drawImage(back, 0, 0, PW, H); const L = (t, o) => text(x, t, { color: INK, ...o });
  // the Humber Bridge in ink, then the ground and the bridge again inside the letters
  const z = story ? .92 : 1, ty = story ? 270 : 0, l = canvas(PW * S, H * S), q = l.getContext('2d'), frame = k => { k.scale(S, S); k.translate(540 * (1 - z), ty); k.scale(z, z); };
  x.save(); frame(x); const ln = (pts, w, al) => { x.globalAlpha = al; x.strokeStyle = BRICK; x.lineWidth = w; x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.stroke(); }, T0 = [524.56, 304.76], sl = (384.14 - 304.76) / (524.56 - 258), sr = (451.76 - 304.76) / (836.2 - 524.56), dk = 455.68;
  x.setTransform(S, 0, 0, S, 0, 0); x.translate(540 * (1 - z), ty); x.scale(z, z); ln([[T0[0] - (dk - T0[1]) / sl, dk], T0, [836.2, 451.76]], 2.4, 1); ln([[-200, dk], [1280, dk]], 2.4, 1); ln([[-200, dk + 9], [1280, dk + 9]], 2.4, .5); for (let k = -30; k < 20; k++) { const px = T0[0] + k * 36, py = T0[1] + (k < 0 ? sl : sr) * Math.abs(px - T0[0]); if (k && px > 0 && px < 1080 && py < dk - 3) ln([[px, py], [px, dk]], 2.4, .5); } x.restore();
  frame(q); const word = text(q, spec.place, { face: 'Anton', size: 590, x: 529, align: 'center', y: 0, fit: 880, color: 'transparent' }), base = 615; text(q, spec.place, { face: 'Anton', size: word.size, x: 529, align: 'center', y: base, color: '#000' });
  x.save(); x.globalAlpha = .26; x.shadowColor = '#46141a'; x.shadowBlur = 40 * S; x.shadowOffsetX = -18 * S + 4000 * S; x.shadowOffsetY = 16 * S; x.drawImage(l, -4000, 0, PW, H); x.restore();
  q.globalCompositeOperation = 'source-in'; q.drawImage(photo, 0, 60, 1080, 600); x.drawImage(l, 0, 0, PW, H);
  if (story) { L(name, { face: '125-800', size: 42, x: 60, y: capY(266, 42) }); L(spec.caption, { face: '110-500', size: 36, x: 60, y: capY(318, 36), fit: 810 }); picIn(x, crest, 907, 258, 113, 120); }
  else { const n = L(name, { face: '125-800', size: 30, x: 60, y: capY(54, 30) }); L(spec.caption, { face: '102-500', size: 28, x: 908, align: 'right', y: capY(55, 28), fit: 908 - n.w - 90 }); picIn(x, crest, 938, 34, 84, 90); }
  const n = spec.rows.length, y0 = story ? 905 : 707, pitch = Math.min(story ? 54 : 48, (story ? 570 : 526) / n), size = Math.min(story ? 33 : 30, pitch * .7), cols = [['P', 700], ['W', 784], ['L', 880], ['Pts', 1020]];
  cols.forEach(([t, px]) => L(t, { face: '106-600', size: 28, x: px, align: 'right', y: capY(y0 - (story ? 42 : 39), 28) }));
  spec.rows.forEach((r, i) => { const top = y0 + i * pitch, y = top + pitch / 2 + CAP * size / 2 - 5, col = r.us ? '#f6eee2' : INK, mid = top + pitch / 2 - 5; if (r.us) { x.fillStyle = '#c41828'; x.fillRect(40, mid - pitch / 2 - 1, 1000, pitch + 2); } else if (i < n - 1 && !spec.rows[i + 1].us) { x.fillStyle = 'rgba(70,6,15,0.22)'; x.fillRect(60, mid + pitch / 2 - .5, 960, 1); }
    L(r.pos, { face: '102-500', size, x: 60, y, color: col }); L(r.name, { face: r.us ? '118-800' : '106-600', size, x: 118, y, color: col, fit: 500 }); [[r.P, 700], [r.W, 784], [r.L, 880]].forEach(([v, px]) => L(v, { face: '102-500', size, x: px, align: 'right', y, color: col })); L(r.pts, { face: '100-900', size, x: 1020, align: 'right', y, color: col }); });
  if (story) picIn(x, ham, 780, 1487, 240, 95); else picIn(x, ham, 820, 1240, 200, 79); return c;
}
// Clubs hung from the bridge by their points
const CLUB_PIC = { 'north-cave-coal-exporters': 'ncce', 'middleton-north-dalton': 'middleton-nd', 'sutton-on-hull': 'sutton', 'north-cave-coal-exporters': 'ncce', 'middleton-on-the-wolds': '', 'driffield': 'driffield-town', 'goole': 'goole-town', 'north-dalton': '' };
const CLUB_BACK = {};
const slugName = n => n.toLowerCase().replace(/&/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function clubPic(name) { const k = slugName(name), f = k in CLUB_PIC ? CLUB_PIC[k] : k; return new Promise(ok => { if (!f) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'crests/' + f + '.webp'; }); }
async function drawBridge(spec, story, S = 1) {
  await loadLetters(); const H = story ? 1920 : 1350, [back, crest, ham, ...badges] = await Promise.all([pic(story ? 'bridge-story' : 'bridge-post'), pic('crest'), pic('hamers-white'), ...spec.rows.map(r => r.us ? pic('crest') : clubPic(r.name))]);
  const c = canvas(PW * S, H * S), x = c.getContext('2d'); x.scale(S, S); x.imageSmoothingQuality = 'high'; x.drawImage(back, 0, 0, PW, H); const L = (t, o) => text(x, t, { color: INK, ...o }), rows = spec.rows, n = rows.length;
  L(spec.place, { face: 'Anton', size: story ? 370 : 338.5, x: 1010, align: 'right', y: story ? 800 : 400, fit: 470, color: '#dccfba' });
  const dk = story ? 1162 : 862, y0 = story ? 612 : 392, drop = story ? 440 : 375, hi = Math.max(...rows.map(r => r.pts)), lo = Math.min(...rows.map(r => r.pts)), Y = p => y0 + (hi - p) / Math.max(1, hi - lo) * drop, gapX = n > 1 ? Math.min(96, 836 / (n - 1)) : 0, X = i => 126 + i * gapX, big = Math.min(66, gapX - 9 || 66);
  const ln = (pts, w, col = BRICK) => { x.strokeStyle = col; x.lineWidth = w; x.lineJoin = 'round'; x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.stroke(); };
  ln([[0, y0 + 34], [62, y0 - 44], ...rows.map((r, i) => [X(i), Y(r.pts)]), [1080, Y(rows[n - 1].pts) + 26]], 5); ln([[0, dk], [1080, dk]], 5); ln([[0, dk + 14], [1080, dk + 14]], 5); ln([[48, y0 - 60], [48, dk + 68]], 7); ln([[76, y0 - 60], [76, dk + 68]], 7); [40, 160, 280].forEach(v => ln([[48, y0 + v], [76, y0 + v]], 7));
  rows.forEach((r, i) => ln([[X(i), Y(r.pts)], [X(i), dk]], r.us ? 7 : 2, r.us ? '#c41828' : BRICK));
  rows.forEach((r, i) => {
    const cx = X(i), cy = Y(r.pts), d = r.us ? big * 1.39 : big, b = badges[i], col = r.us ? '#c41828' : BRICK, k = slugName(r.name);
    x.fillStyle = CLUB_BACK[k] || '#fbf8f2'; x.beginPath(); x.arc(cx, cy, d / 2 - 1, 0, 7); x.fill(); x.strokeStyle = col; x.lineWidth = r.us ? 5 : 3; x.beginPath(); x.arc(cx, cy, d / 2 - x.lineWidth / 2, 0, 7); x.stroke();
    if (b) { const q = d * .64; picIn(x, b, cx - q / 2, cy - q / 2, q, q); } else L(r.name.split(' ').map(w => w[0]).join('').slice(0, 3).toUpperCase(), { face: '100-900', size: 28, x: cx, align: 'center', y: cy + 10, fit: d * .8 });
    x.save(); x.translate(cx + 8 + (r.us ? 6 : 3), cy - d / 2 - 10); x.rotate(-72 * Math.PI / 180); const long = r.name.length > 18 && r.name.indexOf(' ', 8); if (long > 0) [r.name.slice(0, long), r.name.slice(long + 1)].forEach((t, k) => L(t, { face: '102-500', size: 28, x: k * 4, y: k * 27 - 8, fit: story ? 260 : 232 })); else L(r.name, { face: r.us ? '118-800' : '106-600', size: r.us ? 33 : 28, x: 0, y: 6, color: r.us ? '#c41828' : INK, fit: story ? 260 : 232 }); x.restore();
    const size = r.us ? 33 : Math.min(28, gapX * .38), t = cy + d / 2 + 11; x.font = `${size}px A100-900`; const w = x.measureText(String(r.pts)).width; x.fillStyle = '#ede7dc'; x.fillRect(cx - w / 2 - 3, t - 5, w + 6, size * CAP + 10); L(r.pts, { face: r.us ? '100-900' : '106-600', size, x: cx, align: 'center', y: capY(t, size), color: r.us ? '#c41828' : INK });
  });
  const name = TEAM[spec.xi].name, white = { color: '#fff' }, fy = story ? 1230 : 930, g = x.createLinearGradient(0, fy, 0, story ? 1650 : H); g.addColorStop(0, 'rgba(46,6,16,0)'); g.addColorStop(.6, 'rgba(46,6,16,0.92)'); g.addColorStop(1, 'rgb(46,6,16)'); x.fillStyle = g; x.fillRect(0, fy, PW, H - fy);
  if (story) { L(name, { face: '125-800', size: 42, x: 60, y: capY(266, 42) }); L(spec.division, { face: '110-500', size: 36, x: 60, y: capY(318, 36), fit: 820 }); picIn(x, crest, 907, 258, 113, 120); L(spec.head, { face: '125-400', size: 46, x: 60, y: capY(1300, 46), ...white }); L(spec.word, { face: '125-900', size: 104, tight: -.035, x: 57, y: capY(1350, 104), fit: 960, ...white }); L(spec.line, { face: '110-500', size: 36, x: 60, y: capY(1462, 36), fit: 900, ...white }); const two = spec.gap.split(', '); two.forEach((t, i) => L(t + (i < two.length - 1 ? ',' : ''), { face: '110-500', size: 36, x: 60, y: capY(1508 + i * 44, 36), fit: 700, ...white })); picIn(x, ham, 780, 1487, 240, 95); return c; }
  L(name, { face: '125-800', size: 30, x: 60, y: capY(58, 30) }); L(spec.division, { face: '110-500', size: 29, x: 60, y: capY(97, 29), fit: 480 }); L(spec.head, { face: '125-400', size: 40, x: 60, y: cssY(998, 40), ...white }); L(spec.word, { face: '125-900', size: 84, tight: -.035, x: 58, y: cssY(1036, 84), fit: 830, ...white }); picIn(x, crest, 916, 1004, 121, 128);
  const all = spec.line + ' ' + spec.gap, at = all.indexOf(', '); (at > 0 ? [all.slice(0, at + 1), all.slice(at + 2)] : [all]).forEach((t, i) => L(t, { face: '110-500', size: 30, x: 60, y: capY(1160 + i * 41, 30), fit: i ? 735 : 940, ...white })); picIn(x, ham, 820, 1240, 200, 79); return c;
}
