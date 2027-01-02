// Player photos for the post maker: the private store they live in, measuring a new one, and getting it ready.
const SUPA = { url: 'https://jsnjgqhkicsyjvwvazah.supabase.co', key: 'sb_publishable_USgXnIdIfYaxxczewEUPNw_j8eGWavx' };
const slugOf = n => n.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const plain = e => { const m = String(e && (e.message || e.error_description) || e); if (/invalid login/i.test(m)) return 'That email and password don\u2019t match an account.'; if (/rate|too many/i.test(m)) return 'Too many tries. Wait a few minutes, then try again.'; if (/fetch|network/i.test(m)) return 'Couldn\u2019t connect. Check your signal and try again.'; if (/relation|does not exist|could not find|PGRST20|Bucket/i.test(m)) return 'The post maker isn\u2019t set up yet: run fantasy/post_maker.sql in Supabase.'; console.warn('Post maker:', m); return 'Something went wrong. Try again in a moment.'; };
const Store = {
  sb: null, list: {}, got: {},
  open() { this.sb = this.sb || window.supabase.createClient(SUPA.url, SUPA.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }); },
  async who() { const { data } = await this.sb.auth.getSession(); return data.session && data.session.user; },
  async signIn(email, password) { const { error } = await this.sb.auth.signInWithPassword({ email, password }); if (error) throw error; },
  // the database decides, not this page: without this the photos can't be read at all
  async allowed() { const { data, error } = await this.sb.rpc('post_maker_ok'); if (error) throw error; return data === true; },
  async load() { const { data, error } = await this.sb.from('post_photos').select('name,file,meta,updated_at').order('name'); if (error) throw error; this.list = Object.fromEntries(data.map(r => [r.name, r])); },
  has(n) { return !!this.list[n]; },
  photo(n) {   // { img, m, adj }, kept once it's been fetched
    const r = this.list[n]; if (!r) return Promise.reject(new Error('No photo'));
    return this.got[n] = this.got[n] || (async () => { const { data, error } = await this.sb.storage.from('post-photos').download(r.file); if (error) throw error; return { img: await picture(data), m: r.meta, adj: r.meta.adj || {} }; })().catch(e => { delete this.got[n]; throw e; });
  },
  // the pictures with players' backs in them, kept in the same private store. null until they're put there: the post has another design for that.
  scenes: {}, scene(f) { return this.scenes[f] = this.scenes[f] || (async () => { const { data, error } = await this.sb.storage.from('post-photos').download('scene-' + f + '.webp'); if (error || !data) return null; return picture(data); })().catch(() => null); },
  async save(n, meta, blob) {
    const old = this.list[n], file = blob ? slugOf(n) + (blob.type === 'image/png' ? '.png' : '.webp') : old.file;
    if (blob) { const { error } = await this.sb.storage.from('post-photos').upload(file, blob, { upsert: true, contentType: blob.type, cacheControl: '0' }); if (error) throw error; }
    const row = { name: n, file, meta, updated_at: new Date().toISOString() }, { error } = await this.sb.from('post_photos').upsert(row, { onConflict: 'name' }); if (error) throw error;
    if (blob && old && old.file !== file) await this.sb.storage.from('post-photos').remove([old.file]);
    this.list[n] = row; if (blob) delete this.got[n]; else if (this.got[n]) { const p = await this.got[n]; p.m = meta; p.adj = meta.adj || {}; }
  },
  async remove(n) { const r = this.list[n], { error } = await this.sb.from('post_photos').delete().eq('name', n); if (error) throw error; await this.sb.storage.from('post-photos').remove([r.file]); delete this.list[n]; delete this.got[n]; }
};
function picture(blob) { return new Promise((ok, no) => { const u = URL.createObjectURL(blob), i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That photo couldn\u2019t be opened.')); i.src = u; }); }

// Where his head is: its top, how wide it is and its middle, and how far down the photo is solid
function measure(d, w, h) {
  const A = (x, y) => d[(y * w + x) * 4 + 3], run = y => { let best = [0, w / 2], from = -1; for (let x = 0; x <= w; x++) { const on = x < w && A(x, y) > 128; if (on && from < 0) from = x; if (!on && from >= 0) { if (x - from > best[0]) best = [x - from, (from + x) / 2]; from = -1; } } return best; };
  const mid = L => { const s = L.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)] || 0; }, rows = (a, b) => { const o = []; for (let y = Math.max(0, Math.round(a)); y < Math.min(h, b); y++) o.push(run(y)); return o; };
  let top = 0; while (top < h - 1 && run(top)[0] < 3) top++;
  const w0 = mid(rows(top + .03 * h, top + .08 * h).map(r => r[0])), head = rows(top + .3 * w0, top + .95 * w0), hw = Math.round(mid(head.map(r => r[0]))) || Math.round(w * .3), cx = Math.round(mid(head.map(r => r[1]))) || Math.round(w / 2);
  let solid = h; while (solid > top + hw) { let on = 0, n = 0; for (let x = Math.max(0, Math.round(cx - hw / 2)); x < Math.min(w, cx + hw / 2); x += 2) { n++; if (A(x, solid - 1) > 245) on++; } if (on > n * .5) break; solid--; }
  return { w, h, top, head: hw, cx, solid };
}
// A photo picked from the phone or laptop: its background must already be gone. Trimmed, sized and its whites evened out.
async function prepare(file) {
  const img = await picture(file), z0 = Math.min(1, 2600 / Math.max(img.width, img.height)), c = canvas(img.width * z0, img.height * z0), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height; let clear = 0, l = W, r = 0, t = H, b = 0;
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { if (d[(y * W + i) * 4 + 3] < 20) clear++; else { if (i < l) l = i; if (i > r) r = i; if (y < t) t = y; if (y > b) b = y; } }
  if (clear < W * H * .05) throw Object.assign(new Error('background'), { background: true });
  const z = Math.min(1, 1300 / (b - t + 1)), o = canvas((r - l + 1) * z, (b - t + 1) * z), q = o.getContext('2d', { willReadFrequently: true }); q.imageSmoothingQuality = 'high'; q.drawImage(c, l, t, r - l + 1, b - t + 1, 0, 0, o.width, o.height);
  const f = q.getImageData(0, 0, o.width, o.height), p = f.data, ch = [[], [], []];
  for (let y = Math.round(o.height * .22); y < o.height; y += 3) for (let i = 0; i < o.width; i += 3) { const k = (y * o.width + i) * 4, mx = Math.max(p[k], p[k + 1], p[k + 2]), mn = Math.min(p[k], p[k + 1], p[k + 2]); if (p[k + 3] > 242 && mx - mn < 75 && mx > 105) for (let j = 0; j < 3; j++) ch[j].push(p[k + j]); }
  if (ch[0].length > 200) { const g = ch.map((v, j) => [204, 204, 202][j] / v.sort((a, e) => a - e)[v.length >> 1]), m = (g[0] + g[1] + g[2]) / 3, gain = g.map(v => v / m * (1 + (Math.min(1.5, m) - 1) * .8)); for (let k = 0; k < p.length; k += 4) for (let j = 0; j < 3; j++) p[k + j] = Math.min(255, p[k + j] * gain[j]); q.putImageData(f, 0, 0); }
  const meta = measure(p, o.width, o.height), blob = await new Promise(ok => o.toBlob(ok, 'image/webp', .9));   // Safari makes a PNG instead, which is fine
  return { blob, meta, img: o };
}
