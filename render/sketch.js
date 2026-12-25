/* From line to room. A Sheet shows one photo in three stages that share the same geometry:
   a few guide lines in drafting blue, the main architectural lines (assets/draw/<name>.svg), then the photo soaking in by itself.
   d = how much is drawn, c = how much has colour. Both run from 0 to 1. */
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const span = (p, a, b) => clamp((p - a) / (b - a));
const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const soft = t => t * t * (3 - 2 * t);
const PAPER = '#f5f6f6', INK = '#1d2126', GUIDE = '#7fb0cc';

/* ---------- animation ---------- */
const running = new Map();
function tween(o, key, to, ms, step, fn = ease) {
  const id = o.id + key, from = o[key]; running.get(id)?.();
  if (still || from === to) { o[key] = to; step(); return Promise.resolve(true); }
  return new Promise(done => {
    let on = true, t0; running.set(id, () => { on = false; done(false); });
    requestAnimationFrame(function go(t) {
      if (!on) return; t0 ??= t; const k = clamp((t - t0) / ms); o[key] = lerp(from, to, fn(k)); step();
      if (k < 1) requestAnimationFrame(go); else { running.delete(id); done(true); }
    });
  });
}

/* ---------- strokes ---------- */
const N = 60, WEIGHT = { a: 1.7, b: .95 }, cache = {};
function strokes(name) {
  const get = () => fetch(`assets/draw/${name}.svg`);
  return cache[name] ??= get().catch(() => new Promise(r => setTimeout(r, 900)).then(get)).then(r => { if (!r.ok) throw 0; return r.text(); }).then(t => {
    const h = +t.match(/viewBox="0 0 2000 (\d+)/)[1], S = [];
    for (const m of t.matchAll(/class="(\w)" d="([^"]+)"/g)) {
      const v = m[2].match(/-?[\d.]+/g).map(Number); let x = 0, y = 0, len = 0; const p = [];
      for (let i = 0; i < v.length; i += 2) { x += v[i]; y += v[i + 1]; if (i) len += Math.hypot(v[i], v[i + 1]); p.push(x, y); }
      S.push({ w: m[1], p, len });
    }
    const size = Math.ceil(S.length / N), groups = [];
    for (let i = 0; i < S.length; i += size) {
      const list = S.slice(i, i + size), path = {};
      for (const s of list) { const q = path[s.w] ??= new Path2D(); q.moveTo(s.p[0], s.p[1]); for (let k = 2; k < s.p.length; k += 2) q.lineTo(s.p[k], s.p[k + 1]); }
      groups.push({ list, path });
    }
    /* the longest ruled lines, run right across the page */
    const guides = [];
    for (const s of [...S].filter(s => s.p.length === 4 && s.len > 150).sort((a, b) => b.len - a.len)) {
      const [x, y, X, Y] = s.p, a = Math.atan2(Y - y, X - x), u = (X - x) / s.len, v = (Y - y) / s.len, off = x * v - y * u;
      if (guides.some(g => Math.abs(g.off - off) < 260 && Math.abs(Math.sin(g.a - a)) < .12)) continue;
      guides.push({ a, off, x: (x + X) / 2, y: (y + Y) / 2, u, v }); if (guides.length === 5) break;
    }
    return { h, groups, guides };
  });
}
function partial(c, s, t) {
  let left = s.len * t, p = s.p; c.moveTo(p[0], p[1]);
  for (let k = 2; k < p.length && left > 0; k += 2) {
    const dx = p[k] - p[k - 2], dy = p[k + 1] - p[k - 1], l = Math.hypot(dx, dy) || 1, q = Math.min(1, left / l);
    c.lineTo(p[k - 2] + dx * q, p[k - 1] + dy * q); left -= l;
  }
}
/* the context is already scaled to the drawing's units; px = one screen pixel in those units */
function pen(c, L, d, px, ink, guide) {
  if (guide && d > 0) {
    c.strokeStyle = guide; c.lineWidth = .8 * px; c.globalAlpha = lerp(.9, 0, span(d, .5, 1)); c.beginPath();
    L.guides.forEach((g, i) => { const r = 5200 * ease(span(d, i * .012, .22 + i * .014)); c.moveTo(g.x - g.u * r, g.y - g.v * r); c.lineTo(g.x + g.u * r, g.y + g.v * r); });
    c.stroke(); c.globalAlpha = 1;
  }
  const D = span(d, .12, 1); if (!D) return;
  c.strokeStyle = ink; c.lineCap = c.lineJoin = 'round';
  L.groups.forEach((g, i) => {
    const t = (D - i / L.groups.length * .7) / .3; if (t <= 0) return;
    if (t >= 1) for (const w in g.path) { c.lineWidth = WEIGHT[w] * px; c.stroke(g.path[w]); }
    else for (const w in g.path) { c.lineWidth = WEIGHT[w] * px; c.beginPath(); g.list.forEach((s, j) => { if (s.w === w) partial(c, s, soft(clamp(t * 1.5 - j % 5 * .1))); }); c.stroke(); }
  });
}

/* ---------- watercolour edge ---------- */
const GRAIN = (() => { const n = 64, a = Array.from({ length: n * n }, (_, i) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); });
  return (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = soft(x - X), v = soft(y - Y), g = (i, j) => a[((j % n + n) % n) * n + (i % n + n) % n];
    return lerp(lerp(g(X, Y), g(X + 1, Y), u), lerp(g(X, Y + 1), g(X + 1, Y + 1), u), v); }; })();
class Wash {
  constructor(ar, focus, dir) {
    const w = this.w = 200, h = this.h = Math.round(200 / ar); this.f = new Float32Array(w * h);
    let lo = 9, hi = 0;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const u = x / w, v = y / h, n = GRAIN(u * 5, v * 5 / ar) * .55 + GRAIN(u * 14 + 9, v * 14 / ar) * .25 + GRAIN(u * 38, v * 38 / ar + 5) * .13 + GRAIN(u * 90 + 3, v * 90 / ar) * .07;
      const far = dir === 'x' ? u * 3.2 : Math.hypot((u - focus[0]) * Math.min(ar, 1.3), v - focus[1]) * 1.25;
      const f = this.f[i] = far + n * .5; lo = Math.min(lo, f); hi = Math.max(hi, f);
    }
    for (let i = 0; i < this.f.length; i++) this.f[i] = (this.f[i] - lo) / (hi - lo);
    this.cv = document.createElement('canvas'); this.cv.width = w; this.cv.height = h; this.cx = this.cv.getContext('2d'); this.im = this.cx.createImageData(w, h);
  }
  make(c) {
    const { f, im } = this, e = .08;
    for (let i = 0; i < f.length; i++) im.data[i * 4 + 3] = soft(clamp((c * (1 + e) - f[i]) / e)) * 255;
    this.cx.putImageData(im, 0, 0); return this.cv;
  }
}

/* ---------- one picture at any size, position and stage ---------- */
const off = document.createElement('canvas'), ox = off.getContext('2d');
function paint(c, P, x, y, w, h, o) {
  const { W, H } = o;                                             /* canvas size in real pixels; x y w h = where the picture sits */
  if (o.paper) { c.fillStyle = o.paper; c.fillRect(0, 0, W, H); }
  const full = o.c >= 1 && wide(P.im), none = o.c <= 0;
  if (!full && P.L) {
    c.save(); c.translate(x, y); const k = w / 2000; c.scale(k, k); pen(c, P.L, o.d, o.px / k, o.ink || INK, o.guide); c.restore();
  }
  if (none || !wide(P.im)) return;
  if (full) { c.drawImage(P.im, x, y, w, h); return; }
  if (off.width < W) off.width = W; if (off.height < H) off.height = H;
  ox.globalCompositeOperation = 'copy'; ox.drawImage(P.im, x, y, w, h);
  ox.globalCompositeOperation = 'destination-in'; ox.imageSmoothingQuality = 'high'; ox.drawImage(P.wash.make(o.c), x, y, w, h);
  c.drawImage(off, 0, 0, W, H, 0, 0, W, H);
}

let ids = 0;

/* wait for a photo; ask once more if the connection dropped */
const photo = (im, src) => { if (src) im.src = src; return im.decode().catch(() => new Promise(r => setTimeout(r, 900)).then(() => { im.src = im.src.split('?')[0] + '?again'; return im.decode(); })).catch(() => {}); };
const wide = im => im.naturalWidth ?? im.width;   /* 0 while a photo is missing */
class Sheet {
  constructor(box, { focus = [.5, .5], pos = [.5, .5], fit = 'cover', paper = PAPER, ink = INK, guide = GUIDE, dir } = {}) {
    Object.assign(this, { box, focus, pos, fit, paper, ink, guide, dir, id: 's' + ids++, d: 0, c: 0 });
    this.im = box.querySelector('img'); this.cv = document.createElement('canvas'); this.cv.setAttribute('aria-hidden', 'true'); this.cx = this.cv.getContext('2d'); box.append(this.cv);
    if (fit === 'cover') this.im.style.objectPosition = pos.map(v => v * 100 + '%').join(' ');
    new ResizeObserver(() => { this.size(); this.draw(); }).observe(box);
    if (box.dataset.name) this.load(box.dataset.name);
  }
  load(name, src) {
    this.name = name; this.L = null; this.box.classList.remove('done');
    if (!src) this.im.loading = 'eager';
    const ready = photo(this.im, src);
    return this.ready = Promise.all([strokes(name).catch(() => null), ready]).then(([L]) => {
      if (this.name !== name) return false;
      this.L = L; this.wash = new Wash(this.im.naturalWidth / this.im.naturalHeight || 1, this.focus, this.dir);
      if (!L) { this.d = this.c = 1; } this.size(); this.draw(); return true;
    });
  }
  size() {
    const r = Math.min(devicePixelRatio || 1, 2); this.k = r; this.W = Math.round(this.box.clientWidth * r); this.H = Math.round(this.box.clientHeight * r);
    const ar = this.im.naturalWidth / this.im.naturalHeight || 1, w = (this.fit === 'cover' ? Math.max : Math.min)(this.W, this.H * ar), h = w / ar;
    this.R = [(this.W - w) * this.pos[0], (this.H - h) * this.pos[1], w, h];
  }
  draw() {
    if (!this.wash || !this.W) return;
    const done = this.c >= 1 && (wide(this.im) || !this.L);   /* no photo: keep the drawing */
    this.box.classList.toggle('done', done);
    if (done) { this.cv.width = this.cv.height = 0; return; }     /* finished: show the real photo and free the memory */
    if (this.cv.width !== this.W || this.cv.height !== this.H) { this.cv.width = this.W; this.cv.height = this.H; }
    paint(this.cx, this, ...this.R, { W: this.W, H: this.H, d: this.d, c: this.c, px: this.k * clamp(this.R[2] / this.k / 850, .62, 1.25), paper: this.paper, ink: this.ink, guide: this.guide });
  }
  to(key, v, ms, fn) { return tween(this, key, v, ms, () => this.draw(), fn); }
  async play(a = 700, b = 850, wait = 60, delay = 0) {
    const run = this.run = (this.run || 0) + 1, rest = t => t && !still ? new Promise(r => setTimeout(r, t)) : 0;
    await this.ready; await rest(delay);
    if (run !== this.run || !await this.to('d', 1, a, t => t)) return;
    await rest(wait); if (run === this.run) return this.to('c', 1, b, soft);
  }
  /* back to an empty page, out of sight, so the next visit draws it again */
  reset() {
    this.run = (this.run || 0) + 1; running.get(this.id + 'd')?.(); running.get(this.id + 'c')?.();
    if (still || !this.L) return; this.d = this.c = 0; this.box.classList.remove('done'); this.cv.width = this.cv.height = 0;
  }
}
/* enter: each time enough of the node comes on screen. leave: once the area around it is completely off screen */
function onView(node, enter, leave, threshold = .3, area = node) {
  let on = false;
  const see = new IntersectionObserver(es => { if (on || !es.at(-1).isIntersecting) return; on = true; enter(); if (still) see.disconnect(); }, { threshold });
  if (!still) new IntersectionObserver(es => { if (on && !es.at(-1).isIntersecting) { on = false; leave(); } }).observe(area);
  see.observe(node);
}
