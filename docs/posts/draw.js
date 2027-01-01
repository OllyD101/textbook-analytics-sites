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
function text(c, t, o) {
  t = String(t); const face = o.script ? 'Script' : o.face === 'Anton' ? 'Anton' : 'A' + o.face, tight = o.tight || 0; let size = o.size;
  c.font = `${size}px ${face}`;
  if (o.fit) { const w = textWidth(c, t, size, tight); if (w > o.fit) { size = size * o.fit / w; c.font = `${size}px ${face}`; } }
  const w = textWidth(c, t, size, tight); let x = o.x; if (o.align === 'right') x -= w; if (o.align === 'center') x -= w / 2;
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
// players: back to front, each { photo, at: { head, top, cx }, fade: [from, to], light }
async function dusk(layout, team, lost, players, story, S) {
  const H = story ? 1920 : 1350, Y0 = story ? 340 : 0, w = Math.round(PW * S), h = Math.round(H * S), k = lost ? 'l' : team.key, solo = layout === 'one';
  const c = canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(await pic(`dusk-${k}-${layout}-${story ? 'story' : 'post'}`), 0, 0, w, h);
  const frame = x.getImageData(0, 0, w, h), px = frame.data, n = w * h, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = px[i * 4] / 255; a[i * 3 + 1] = px[i * 4 + 1] / 255; a[i * 3 + 2] = px[i * 4 + 2] / 255; }
  const Y = y => y / S - Y0, X = i => i / S, sx = 560, [sh0, sh1, rim] = LIGHT[k].map(v => v.map(q => q / 255)), colour = lost ? .10 : .88;
  if (solo) for (let y = 0; y < h; y++) { const fy = Math.pow((Y(y) - 690) / 150, 4); for (let i = 0; i < w; i++) { const f = 1 - .38 * Math.exp(-Math.pow((X(i) - 230) / 330, 4) - fy), o = (y * w + i) * 3; a[o] *= f; a[o + 1] *= f; a[o + 2] *= f; } }
  // the soonest anyone fades out decides it for all, or an arm behind him would show through
  const floor = solo ? 1e4 : story ? 745 : 812; const spots = players.map(pl => placed(pl.photo, pl.at)); let soonest = Math.min(...players.map((pl, i) => fadeAt(spots[i], ...pl.fade, floor)[1]));
  for (let go = 0; go < 3; go++) for (const s of spots) if (s.logo && s.logo[1] > Math.min(soonest - 65, floor) && s.logo[0] < soonest) soonest = s.logo[0] - 2;
  const short = soonest < (solo ? 860 : story ? 790 : 740), drop = short ? Math.min(70, (solo ? 880 : story ? 800 : 770) - soonest) : 0;   // cut off high up? bring everyone down to close the gap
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
// spec: { xi, sub, word: 'Won'|'Lost', by, opp, us, them, people: [{ first, last, line, more, photo }] } (people: best first)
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
    L(spec.opp.toUpperCase(), { face: spec.opp.length > 14 ? '112-500' : '125-850', size: 28, x: 430, y: cssY(1172, 28), fit: 372 }); L(spec.them, { face: '125-900', size: 100, tight: -.045, x: 427, y: cssY(1206, 100), fit: 345 });
    picIn(x, ham, 820, 1208, 200, 79); return c;
  }
  L(team.name, { face: '125-850', size: 44, x: 60, y: capY(266, 44) }); L(spec.sub, { face: '110-500', size: 39, x: 60, y: capY(321, 39), fit: 820 }); picIn(x, crest, 907, 258, 113, 120);
  const one = lay === 'one', wz = (one ? 320 : 296) * (lost ? .87 : 1), wy = one ? 1120 : 1074, won = L(spec.word, { script: true, size: wz, x: one ? 40 : 64, y: wy + SCRIPT_CAP * wz, color: wc, stroke: 3.5, shadow: glow }), by = won.x + won.w + 14;
  L(spec.by, { face: '118-800', size: 40, tight: -.01, x: by, y: capY(wy + wz * .69 - 30, 40), fit: 1020 - by });
  if (one) { const p = people[0]; L(p.first.toUpperCase(), { face: '125-500', size: 54, x: 60, y: capY(838, 54), fit: 455 }); L(p.last.toUpperCase(), { face: '125-900', size: 79, tight: -.035, x: 57, y: capY(894, 79), fit: 455 }); [p.line, p.more].filter(Boolean).forEach((t, i) => L(t, { face: '110-650', size: 40, x: 60, y: capY(974 + 52 * i, 40), fit: 470 })); }
  else people.forEach((p, i) => { const three = lay === 'three', al = three ? ['left', 'center', 'right'][i] : ['left', 'right'][i], px = { left: 60, center: 550, right: 1020 }[al]; L(p.first + ' ' + p.last, { face: '110-500', size: three ? 34 : 38, x: px, align: al, y: capY(1298, three ? 34 : 38), fit: three ? 305 : 465 }); L(p.short, { face: '125-900', size: three ? 54 : 62, tight: -.03, x: px, align: al, y: capY(1342, three ? 54 : 62), fit: three ? 305 : people[1 - i].short.length > 14 ? 300 : 620 }); });
  x.fillStyle = 'rgba(248,240,226,0.45)'; x.fillRect(60, 1408, 960, 3); x.fillStyle = team.bar; x.fillRect(60, 1405, 140, 9);
  L(team.name, { face: '118-800', size: 30, x: 60, y: capY(1440, 30), fit: 340 }); L(spec.us, { face: '122-850', size: 107, tight: -.05, x: 57, y: capY(1484, 107), fit: 335 });
  L(spec.opp.toUpperCase(), { face: spec.opp.length > 14 ? '112-500' : '118-800', size: 30, x: 418, y: capY(1440, 30), fit: 370 }); L(spec.them, { face: '122-850', size: 107, tight: -.05, x: 415, y: capY(1484, 107), fit: 345 });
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
const MSTORY = { dots: { head: 267, top: 503, cx: 540, fade: [1040, 1230] }, bridge: { head: 229, top: 434, cx: 540, fade: [1120, 1240] }, ring: { head: 232, top: 537, cx: 540, disc: [540, 835, 362] }, rays: { head: 231, top: 521, cx: 540, fade: [1200, 1330] } };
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
const CLUB_PIC = { 'sutton-on-hull': 'sutton', 'north-cave-coal-exporters': 'ncce', 'middleton-on-the-wolds': '', 'driffield': 'driffield-town', 'goole': 'goole-town', 'north-dalton': '' };
const CLUB_BACK = { 'north-ferriby': '#5d0f1f' };
function clubPic(name) { const k = name.toLowerCase().replace(/&/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), f = k in CLUB_PIC ? CLUB_PIC[k] : k; return new Promise(ok => { if (!f) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'crests/' + f + '.webp'; }); }
async function drawBridge(spec, story, S = 1) {
  await loadLetters(); const H = story ? 1920 : 1350, [back, crest, ham, ...badges] = await Promise.all([pic(story ? 'bridge-story' : 'bridge-post'), pic('crest'), pic('hamers-white'), ...spec.rows.map(r => r.us ? pic('crest') : clubPic(r.name))]);
  const c = canvas(PW * S, H * S), x = c.getContext('2d'); x.scale(S, S); x.imageSmoothingQuality = 'high'; x.drawImage(back, 0, 0, PW, H); const L = (t, o) => text(x, t, { color: INK, ...o }), rows = spec.rows, n = rows.length;
  L(spec.place, { face: 'Anton', size: story ? 370 : 338.5, x: 1010, align: 'right', y: story ? 800 : 400, fit: 470, color: '#dccfba' });
  const dk = story ? 1162 : 862, y0 = story ? 612 : 392, drop = story ? 440 : 375, hi = Math.max(...rows.map(r => r.pts)), lo = Math.min(...rows.map(r => r.pts)), Y = p => y0 + (hi - p) / Math.max(1, hi - lo) * drop, gapX = n > 1 ? Math.min(96, 836 / (n - 1)) : 0, X = i => 126 + i * gapX, big = Math.min(66, gapX - 9 || 66);
  const ln = (pts, w, col = BRICK) => { x.strokeStyle = col; x.lineWidth = w; x.lineJoin = 'round'; x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.stroke(); };
  ln([[0, y0 + 34], [62, y0 - 44], ...rows.map((r, i) => [X(i), Y(r.pts)]), [1080, Y(rows[n - 1].pts) + 26]], 5); ln([[0, dk], [1080, dk]], 5); ln([[0, dk + 14], [1080, dk + 14]], 5); ln([[48, y0 - 60], [48, dk + 68]], 7); ln([[76, y0 - 60], [76, dk + 68]], 7); [40, 160, 280].forEach(v => ln([[48, y0 + v], [76, y0 + v]], 7));
  rows.forEach((r, i) => ln([[X(i), Y(r.pts)], [X(i), dk]], r.us ? 7 : 2, r.us ? '#c41828' : BRICK));
  rows.forEach((r, i) => {
    const cx = X(i), cy = Y(r.pts), d = r.us ? big * 1.39 : big, b = badges[i], col = r.us ? '#c41828' : BRICK, k = r.name.toLowerCase().replace(/ /g, '-');
    x.fillStyle = CLUB_BACK[k] || '#fbf8f2'; x.beginPath(); x.arc(cx, cy, d / 2 - 1, 0, 7); x.fill(); x.strokeStyle = col; x.lineWidth = r.us ? 5 : 3; x.beginPath(); x.arc(cx, cy, d / 2 - x.lineWidth / 2, 0, 7); x.stroke();
    if (b) { const q = d * .64; picIn(x, b, cx - q / 2, cy - q / 2, q, q); } else L(r.name.split(' ').map(w => w[0]).join('').slice(0, 3).toUpperCase(), { face: '100-900', size: d * .3, x: cx, align: 'center', y: cy + d * .1 });
    x.save(); x.translate(cx + 8 + (r.us ? 6 : 3), cy - d / 2 - 10); x.rotate(-72 * Math.PI / 180); L(r.name, { face: r.us ? '118-800' : '106-600', size: r.us ? 33 : 28, x: 0, y: 6, color: r.us ? '#c41828' : INK, fit: story ? 260 : 232 }); x.restore();
    const size = r.us ? 33 : Math.min(28, gapX * .38), t = cy + d / 2 + 11; x.font = `${size}px A100-900`; const w = x.measureText(String(r.pts)).width; x.fillStyle = '#ede7dc'; x.fillRect(cx - w / 2 - 3, t - 5, w + 6, size * CAP + 10); L(r.pts, { face: r.us ? '100-900' : '106-600', size, x: cx, align: 'center', y: capY(t, size), color: r.us ? '#c41828' : INK });
  });
  const name = TEAM[spec.xi].name, white = { color: '#fff' }, fy = story ? 1230 : 930, g = x.createLinearGradient(0, fy, 0, story ? 1650 : H); g.addColorStop(0, 'rgba(46,6,16,0)'); g.addColorStop(.6, 'rgba(46,6,16,0.92)'); g.addColorStop(1, 'rgb(46,6,16)'); x.fillStyle = g; x.fillRect(0, fy, PW, H - fy);
  if (story) { L(name, { face: '125-800', size: 42, x: 60, y: capY(266, 42) }); L(spec.division, { face: '110-500', size: 36, x: 60, y: capY(318, 36), fit: 820 }); picIn(x, crest, 907, 258, 113, 120); L(spec.head, { face: '125-400', size: 46, x: 60, y: capY(1300, 46), ...white }); L(spec.word, { face: '125-900', size: 104, tight: -.035, x: 57, y: capY(1350, 104), fit: 960, ...white }); L(spec.line, { face: '110-500', size: 36, x: 60, y: capY(1462, 36), fit: 900, ...white }); const two = spec.gap.split(', '); two.forEach((t, i) => L(t + (i < two.length - 1 ? ',' : ''), { face: '110-500', size: 36, x: 60, y: capY(1508 + i * 44, 36), fit: 700, ...white })); picIn(x, ham, 780, 1487, 240, 95); return c; }
  L(name, { face: '125-800', size: 30, x: 60, y: capY(58, 30) }); L(spec.division, { face: '110-500', size: 29, x: 60, y: capY(97, 29), fit: 480 }); L(spec.head, { face: '125-400', size: 40, x: 60, y: cssY(998, 40), ...white }); L(spec.word, { face: '125-900', size: 84, tight: -.035, x: 58, y: cssY(1036, 84), fit: 830, ...white }); picIn(x, crest, 916, 1004, 121, 128);
  const all = spec.line + ' ' + spec.gap, at = all.indexOf(', '); (at > 0 ? [all.slice(0, at + 1), all.slice(at + 2)] : [all]).forEach((t, i) => L(t, { face: '110-500', size: 30, x: 60, y: capY(1160 + i * 41, 30), fit: i ? 735 : 940, ...white })); picIn(x, ham, 820, 1240, 200, 79); return c;
}
