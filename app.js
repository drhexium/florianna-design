const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const span = (p, a, b) => clamp((p - a) / (b - a));
const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
let lang = store.get('lang') || ((navigator.language || '').startsWith('el') ? 'el' : 'en');
const T = k => TEXT[lang][k];

/* ---------- the walk: one hole in a wall, and a camera that passes through real doorways ---------- */
const walk = $('#walk'), hole = $('.hole'), stage = $('.stage'), logo = $('#logo'), leaf = $('#leaf'), intro = $('#intro');
const rooms = $$('.room'), passes = $$('.pass'), caps = $$('.cap');
/* where the opening sits in each photo, as fractions of the photo: left, top, right, bottom */
const DOORS = [[.438, .178, .629, .667], [.392, .233, .668, .79]];
const WALLS = [[244, 244, 241], [216, 203, 182], [157, 177, 186], [143, 22, 80]];
let G = null, cur = 0, ajar = 40, ajarTo = 40;

function measure() {
  const W = walk.clientWidth, H = $('.view').clientHeight, small = W <= 820;
  const S = small ? { x: 0, y: 0, w: W, h: H * .62 } : { x: W * .38, y: 0, w: W * .62, h: H };
  const L = { x: logo.offsetLeft, y: logo.offsetTop, w: logo.offsetWidth };
  const D = { x: L.x + L.w * .061, y: L.y + L.w * .056, w: L.w * .3805, h: L.w * .898 };
  Object.assign(stage.style, { left: 0, top: 0, width: S.w + 'px', height: S.h + 'px' });
  /* opening position after object-fit: cover crops the photo */
  const doors = DOORS.map((d, i) => {
    const im = rooms[i], ar = (im.naturalWidth || 1) / (im.naturalHeight || 1);
    const w = Math.max(S.w, S.h * ar), h = w / ar, ox = (S.w - w) / 2, oy = (S.h - h) / 2;
    return { x: ox + d[0] * w, y: oy + d[1] * h, w: (d[2] - d[0]) * w, h: (d[3] - d[1]) * h };
  });
  logo.style.transformOrigin = `${(D.x + D.w / 2 - L.x)}px ${(D.y + D.h / 2 - L.y)}px`;
  G = { W, H, S, D, doors };
  draw(cur);
}

function draw(p) {
  if (!G) return;
  const { W, H, S, D, doors } = G;
  const swing = ease(span(p, .01, .15)), grow = ease(span(p, .08, .27));
  const angle = lerp(ajar, 89, swing);
  leaf.style.transform = `rotateY(${-angle}deg)`;
  leaf.style.visibility = angle > 88.5 ? 'hidden' : 'visible';
  logo.style.transform = `scale(${lerp(1, 3.2, grow)})`;
  logo.style.opacity = 1 - span(p, .13, .22);
  logo.style.pointerEvents = p > .1 ? 'none' : '';
  const out = span(p, .03, .13);
  intro.style.opacity = 1 - out; intro.style.visibility = out === 1 ? 'hidden' : 'visible';

  const x = lerp(D.x, S.x, grow), y = lerp(D.y, S.y, grow), w = lerp(D.w, S.w, grow), h = lerp(D.h, S.h, grow), r = lerp(D.w / 2, 0, grow), rb = lerp(D.w * .3, 0, grow);
  hole.style.clipPath = `inset(${y}px ${W - x - w}px ${H - y - h}px ${x}px round ${r}px ${r}px ${rb}px ${rb}px)`;
  const k = lerp(Math.max(D.w / S.w, D.h / S.h) * 1.04, 1, grow);
  stage.style.transform = `translate(${x + w / 2 - S.w * k / 2}px,${y + h / 2 - S.h * k / 2}px) scale(${k})`;

  const legs = [span(p, .37, .58), span(p, .66, .86)];
  for (let i = 0; i < 2; i++) {
    const t = ease(legs[i]), d = doors[i], cx = d.x + d.w / 2, cy = d.y + d.h / 2;
    const Z = Math.max(S.w / d.w, S.h / d.h) * 1.02, s = Z ** t;
    const nx = lerp(cx, S.w / 2, t), ny = lerp(cy, S.h / 2, t), pw = d.w * s, ph = d.h * s;
    /* room being left: once it is itself seen through an opening, that opening's own scale is already 1 */
    if (i === 0 || legs[0] === 1) rooms[i].style.transform = `translate(${nx - cx * s}px,${ny - cy * s}px) scale(${s})`;
    passes[i].style.visibility = legs[i] > 0 ? 'visible' : 'hidden';
    passes[i].style.opacity = span(legs[i], 0, .3);
    passes[i].style.clipPath = `inset(${Math.max(0, ny - ph / 2)}px ${Math.max(0, S.w - nx - pw / 2)}px ${Math.max(0, S.h - ny - ph / 2)}px ${Math.max(0, nx - pw / 2)}px)`;
    const k0 = Math.max(d.w / S.w, d.h / S.h) * 1.12, q = Math.max(k0 ** (1 - t), Math.min(1, pw / S.w) * 1.004, Math.min(1, ph / S.h) * 1.004);
    if (legs[i] < 1) rooms[i + 1].style.transform = `translate(${nx - S.w * q / 2}px,${ny - S.h * q / 2}px) scale(${q})`;
    else if (i === 1) rooms[2].style.transform = 'none';
  }

  const stops = [span(p, .1, .25), span(p, .44, .56), span(p, .73, .84)];
  let c = WALLS[0]; stops.forEach((t, i) => { c = c.map((v, n) => lerp(v, WALLS[i + 1][n], t)); });
  $('.view').style.backgroundColor = `rgb(${c.map(Math.round)})`;
  [[.23, .28, .39, .45], [.54, .59, .67, .73], [.82, .87, 2, 3]].forEach(([a, b, e, f], i) => {
    const o = span(p, a, b) * (1 - span(p, e, f));
    caps[i].style.opacity = o; caps[i].style.visibility = o ? 'visible' : 'hidden';
    caps[i].style.transform = `translateY(${(1 - span(p, a, b)) * 26 - span(p, e, f) * 26}px)`;
  });
}

const target = () => clamp(-walk.getBoundingClientRect().top / Math.max(1, walk.offsetHeight - innerHeight));
let ticking = false;
function tick() {
  const to = still ? 0 : target();
  cur = Math.abs(to - cur) < .0004 ? to : lerp(cur, to, .16);
  ajar = Math.abs(ajarTo - ajar) < .05 ? ajarTo : lerp(ajar, ajarTo, .09);
  draw(cur);
  ticking = cur !== to || ajar !== ajarTo;
  if (ticking) requestAnimationFrame(tick);
}
const wake = () => { if (!ticking) { ticking = true; requestAnimationFrame(tick); } };
let lastY = scrollY;
addEventListener('scroll', () => {
  wake(); const y = scrollY; if (Math.abs(y - lastY) < 6) return;
  $('header').classList.toggle('hid', y > lastY && y > 120); lastY = y;
}, { passive: true });
addEventListener('resize', () => { measure(); wake(); });
/* a hidden tab gets no animation frames: settle straight away when it comes back */
document.addEventListener('visibilitychange', () => { cur = still ? 0 : target(); draw(cur); });
walk.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || !G || still || cur > .05) return;
  const d = Math.hypot(e.clientX - G.D.x - G.D.w / 2, e.clientY - G.D.y - G.D.h / 2);
  ajarTo = lerp(64, 40, clamp(d / (G.W * .42))); wake();
});
const enter = () => {
  if (still) return $('.stills').scrollIntoView();
  scrollTo({ top: walk.offsetTop + (walk.offsetHeight - innerHeight) * .31, behavior: 'smooth' });
};
leaf.onclick = $('#open').onclick = enter;
if (still) {
  walk.classList.add('still');
  const box = document.createElement('div'); box.className = 'stills';
  rooms.forEach((im, i) => {
    const f = document.createElement('figure'), pic = new Image(); pic.src = im.src; pic.alt = im.alt;
    const c = document.createElement('figcaption'); c.innerHTML = `<h2 data-t="r${i + 1}t"></h2><p data-t="r${i + 1}"></p>`;
    f.append(pic, c); box.append(f);
  });
  walk.append(box);
}
rooms.forEach(im => im.complete || im.addEventListener('load', measure));

/* ---------- lamp ---------- */
const night = $('#night'), cord = $('#cord');
const lamp = (x, y) => { night.style.setProperty('--x', x + 'px'); night.style.setProperty('--y', y + 'px'); };
night.addEventListener('pointermove', e => { const b = night.getBoundingClientRect(); lamp(e.clientX - b.left, e.clientY - b.top); });
night.addEventListener('pointerdown', e => { const b = night.getBoundingClientRect(); if (!e.target.closest('.cord')) lamp(e.clientX - b.left, e.clientY - b.top); });
const lights = on => { night.classList.toggle('on', on); cord.setAttribute('aria-pressed', on); cord.setAttribute('aria-label', T(on ? 'cordOff' : 'cordOn')); };
let pull = null;
cord.onpointerdown = e => { pull = e.clientY; cord.setPointerCapture(e.pointerId); cord.style.transition = 'none'; };
cord.onpointermove = e => { if (pull !== null) cord.style.transform = `translateY(${clamp((e.clientY - pull) * .7, 0, 110)}px)`; };
cord.onpointerup = cord.onpointercancel = () => { pull = null; cord.style.transition = cord.style.transform = ''; };
cord.onclick = () => lights(!night.classList.contains('on'));

/* ---------- project wall ---------- */
const wall = $('#wall'), chips = $('#chips');
let filter = 'all';
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
PROJECTS.forEach(p => {
  const b = el('button', 'bay'); b.type = 'button'; b.dataset.id = p.id; b.dataset.type = p.type;
  const up = el('span', 'up'), o = el('span', 'open ' + p.shape), im = new Image();
  o.style.cssText = `width:calc(var(--H)*${p.w});height:calc(var(--H)*${p.h});margin-bottom:calc(var(--H)*${p.up})`;
  im.src = `assets/img/${p.photos[0]}-s.webp`; im.alt = ''; im.draggable = false; im.style.objectPosition = p.pos;
  o.append(im); up.append(o); const l = el('span', 'lab'); l.append(el('strong'), el('span')); b.append(up, l); wall.append(b);
  b.onclick = () => { if (!moved) openProject(p.id); };
});
const bays = $$('.bay');
['all', 'home', 'hotel', 'food', 'work'].forEach(k => {
  const b = el('button'); b.type = 'button'; b.dataset.k = k;
  b.onclick = () => {
    filter = k; paintFilter();
    const first = bays.find(x => k === 'all' || x.dataset.type === k);
    wall.scrollTo({ left: first.offsetLeft - bays[0].offsetLeft, behavior: still ? 'auto' : 'smooth' });
  };
  chips.append(b);
});
function paintFilter() {
  [...chips.children].forEach(b => { b.textContent = T(b.dataset.k === 'work' ? 'workf' : b.dataset.k); b.setAttribute('aria-pressed', b.dataset.k === filter); });
  bays.forEach(b => b.classList.toggle('off', filter !== 'all' && b.dataset.type !== filter));
}
const slideWall = d => wall.scrollBy({ left: d * wall.clientWidth * .6, behavior: still ? 'auto' : 'smooth' });
$('#wl').onclick = () => slideWall(-1); $('#wr').onclick = () => slideWall(1);
let from = null, moved = false;
wall.addEventListener('pointerdown', e => { moved = false; if (e.pointerType === 'mouse' && e.button === 0) from = { x: e.clientX, l: wall.scrollLeft }; });
addEventListener('pointermove', e => { if (!from) return; const d = e.clientX - from.x; if (Math.abs(d) > 6) { moved = true; wall.classList.add('drag'); } if (moved) wall.scrollLeft = from.l - d; });
addEventListener('pointerup', () => { from = null; wall.classList.remove('drag'); setTimeout(() => { moved = false; }, 0); });

/* ---------- project viewer ---------- */
const look = $('#look'); let P = null, n = 0;
function show(i) {
  n = (i + P.photos.length) % P.photos.length;
  const [t, place, text] = P[lang];
  $('#lookI').src = `assets/img/${P.photos[n]}.webp`; $('#lookI').alt = `${t}, ${T('photo').toLowerCase()} ${n + 1}`;
  $('#lookT').textContent = t; $('#lookP').textContent = place; $('#lookD').textContent = text;
  $('#count').textContent = `${n + 1} / ${P.photos.length}`;
  $('.pn').hidden = P.photos.length < 2; $('.pn').style.display = P.photos.length < 2 ? 'none' : '';
  $('#thumbs').replaceChildren(...(P.photos.length < 2 ? [] : P.photos.map((f, j) => {
    const b = el('button'), im = new Image(); b.type = 'button'; im.src = `assets/img/${f}-s.webp`; im.alt = `${T('photo')} ${j + 1}`;
    b.setAttribute('aria-current', j === n); b.append(im); b.onclick = () => show(j); return b;
  })));
}
function openProject(id) { P = PROJECTS.find(p => p.id === id); show(0); look.showModal(); document.documentElement.style.overflow = 'hidden'; }
look.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
$('#shut').onclick = () => look.close(); $('#pp').onclick = () => show(n - 1); $('#pn').onclick = () => show(n + 1);
look.addEventListener('keydown', e => { if (P.photos.length > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) show(n + (e.key === 'ArrowRight' ? 1 : -1)); });
$('#seeGalinos').onclick = () => openProject('galinos');

/* ---------- mirror: the reflection shifts against your movement ---------- */
$('#mirror').addEventListener('pointermove', e => {
  if (still) return; const b = $('#mirror').getBoundingClientRect();
  $('#glass').style.backgroundPosition = `${lerp(80, 20, (e.clientX - b.left) / b.width)}% ${lerp(70, 30, (e.clientY - b.top) / b.height)}%`;
});

/* ---------- drawing to room ---------- */
const slide = $('#slide'), parts = $$('.plan > *'), pic = $('#draw img'), wipe = $('#wipe');
function room() {
  const v = +slide.value / 100, line = clamp(v / .5) * (parts.length + 3), cut = span(v, .5, 1);
  parts.forEach((x, i) => { const o = 1 - clamp((line - i) / 3); x.style.setProperty('--o', o); x.style.opacity = o === 1 ? 0 : 1; });
  pic.style.clipPath = `inset(0 ${(1 - cut) * 100}% 0 0)`;
  wipe.style.left = `calc(${cut * 100}% - 1px)`; wipe.style.opacity = cut > 0 && cut < 1 ? 1 : 0;
  $$('.steps button').forEach((b, i) => b.classList.toggle('now', i === (v < .25 ? 0 : v < .75 ? 1 : 2)));
}
slide.oninput = room;
let run = 0;
$$('.steps button').forEach(b => b.onclick = () => {
  const a = +slide.value, z = +b.dataset.v, t0 = performance.now(), id = ++run;
  if (still) { slide.value = z; return room(); }
  (function go(t) { if (id !== run) return; const k = clamp((t - t0) / 1300); slide.value = lerp(a, z, ease(k)); room(); if (k < 1) requestAnimationFrame(go); })(t0);
});
const box = $('#draw');
const wipeTo = e => { const b = box.getBoundingClientRect(); run++; slide.value = 50 + clamp((e.clientX - b.left) / b.width) * 50; room(); };
box.onpointerdown = e => { box.setPointerCapture(e.pointerId); wipeTo(e); };
box.onpointermove = e => { if (e.buttons) wipeTo(e); };

/* ---------- message ---------- */
const answers = { type: 0, place: '', size: '90', job: 0, when: 0 };
const LABEL = { type: 'lType', place: 'lPlace', size: 'lSize', job: 'lJob', when: 'lWhen' };
function letter() {
  $('#letter').replaceChildren(...T('msg').split(/(\{\w+\})/).map(bit => {
    const k = (bit.match(/^\{(\w+)\}$/) || [])[1]; if (!k) return document.createTextNode(bit);
    let f;
    if (Array.isArray(T(k))) { f = el('select'); T(k).forEach((o, i) => f.add(new Option(o, i))); f.value = answers[k]; f.onchange = () => { answers[k] = +f.value; }; }
    else { f = el('input'); f.value = answers[k]; f.size = k === 'size' ? 3 : 9; f.maxLength = 40; f.required = true; if (k === 'size') f.inputMode = 'numeric'; else { f.placeholder = T('placePh'); f.autocomplete = 'off'; } f.pattern = ".*\\S.*"; f.oninput = () => { answers[k] = f.value; }; }
    f.id = 'm-' + k; f.name = k; f.setAttribute('aria-label', T(LABEL[k])); return f;
  }));
}
const message = () => T('msg').replace(/\{(\w+)\}/g, (_, k) => Array.isArray(T(k)) ? T(k)[answers[k]] : answers[k].trim());
$('#form').onsubmit = async e => {
  e.preventDefault(); const text = message(), done = $('#done');
  const copy = navigator.clipboard ? navigator.clipboard.writeText(text).then(() => true, () => false) : Promise.resolve(false);
  open(`https://ig.me/m/${INSTAGRAM}`, '_blank', 'noopener');
  if (await copy) done.textContent = T('copied');
  else { const a = el('textarea'); a.readOnly = true; a.value = text; done.replaceChildren(T('manual'), a); a.select(); }
};
$('#ig').href = `https://www.instagram.com/${INSTAGRAM}/`;

/* ---------- language ---------- */
function paint() {
  document.documentElement.lang = lang; document.title = T('title');
  $$('[data-t]').forEach(x => { const k = x.dataset.t; if (k === 'name') x.innerHTML = T(k); else x.textContent = k === 'name2' ? T('name').replace('<br>', ' ') : T(k); });
  $$('[data-a]').forEach(x => x.setAttribute('aria-label', T(x.dataset.a)));
  $('#lang').textContent = lang === 'en' ? 'ΕΛ' : 'EN'; $('#lang').lang = lang === 'en' ? 'el' : 'en'; $('#lang').setAttribute('aria-label', lang === 'en' ? 'Ελληνικά' : 'English');
  bays.forEach((b, i) => { const [t, place] = PROJECTS[i][lang]; b.querySelector('strong').textContent = t; b.querySelector('.lab span').textContent = place; });
  $('#done').textContent = '';
  paintFilter(); letter(); lights(night.classList.contains('on'));
}
$('#lang').onclick = () => { lang = lang === 'en' ? 'el' : 'en'; store.set('lang', lang); paint(); measure(); };

paint(); room(); cur = still ? 0 : target(); measure();
