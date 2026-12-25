const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
let lang = store.get('lang') || ((navigator.language || '').startsWith('el') ? 'el' : 'en');
const T = k => TEXT[lang][k];

/* ---------- opening: the logo is a doorway. Its door opens into a drawing that fills with colour by itself, then the camera walks on from room to room ---------- */
const walk = $('#walk'), view = $('.view'), scene = $('#scene'), sx = scene.getContext('2d'), intro = $('#intro'), tags = $$('.tag');
/* door: the opening in each photo as fractions (left, top, right, bottom). at: the point kept in the middle of the screen */
const ROOMS = [
  { name: 'naousa-entrance', door: [.4574, .1927, .5839, .676], at: [.5206, .45], focus: [.27, .42] },
  { name: 'naousa-living', door: [.4282, .2369, .595, .7614], at: [.5116, .5], focus: [.51, .5] },
  { name: 'mykonos-terrace', at: [.52, .5], focus: [.6, .4] },
];
const hole = $('#hole'), logo = $('#logo'), leaf = $('#leaf');
const DOOR = .2, inside = v => span(v, DOOR, 1);                   /* share of the scroll spent on the door; what is left walks through the rooms */
let G = null, ajar = 40, ajarTo = 40, thin = 1;
const shown = { id: 'open', d: 0 };
let W = 0, H = 0, K = 1, cur = 0, live = false;

function measure() {
  K = Math.min(devicePixelRatio || 1, 1.75); W = scene.width = Math.round(view.clientWidth * K); H = scene.height = Math.round(view.clientHeight * K);
  ROOMS.forEach(r => {
    const ar = RATIO[r.name], w = Math.max(W, H * ar), h = w / ar;
    r.x = clamp(W / 2 - r.at[0] * w, W - w, 0); r.y = clamp(H * .48 - r.at[1] * h, H - h, 0); r.w = w; r.h = h;
    if (r.door) { const [a, b, c, d] = r.door; r.D = { x: r.x + a * w, y: r.y + b * h, w: (c - a) * w, h: (d - b) * h }; }
  });
  /* the opening inside the letter F */
  const w = logo.offsetWidth, x = logo.offsetLeft + w * .061, y = logo.offsetTop + w * .056;
  G = { W: view.clientWidth, H: view.clientHeight, x, y, w: w * .3805, h: w * .898 };
  logo.style.transformOrigin = `${w * .251}px ${w * .505}px`;
}
function door(p) {
  if (!G) return; const { W, H } = G, grow = ease(span(p, .055, DOOR)), angle = lerp(ajar, 89, ease(span(p, .005, .11)));
  leaf.style.transform = `rotateY(${-angle}deg)`; leaf.style.visibility = angle > 88.5 ? 'hidden' : 'visible';
  logo.style.opacity = 1 - span(p, .1, .17); logo.style.visibility = p > .17 ? 'hidden' : '';
  const x = lerp(G.x, 0, grow), y = lerp(G.y, 0, grow), w = lerp(G.w, W, grow), h = lerp(G.h, H, grow), r = lerp(G.w / 2, 0, grow), b = lerp(G.w * .3, 0, grow);
  logo.style.transform = `translate(${x + w / 2 - G.x - G.w / 2}px,${y + h / 2 - G.y - G.h / 2}px) scale(${w / G.w})`;   /* the letter stays wrapped around the opening */
  const k = lerp(Math.max(G.w / W, G.h / H) * 1.04, 1, grow); thin = Math.min(2.4, 1 / k);           /* lines keep their weight while the room is seen small */
  hole.style.clipPath = grow < 1 ? `inset(${y}px ${W - x - w}px ${H - y - h}px ${x}px round ${r}px ${r}px ${b}px ${b}px)` : '';
  scene.style.transform = grow < 1 ? `translate(${x + w / 2 - W * k / 2}px,${y + h / 2 - H * k / 2}px) scale(${k})` : '';
  const out = span(p, .02, .09); intro.style.opacity = 1 - out; intro.style.visibility = out === 1 ? 'hidden' : '';
}
const px = () => K * clamp(W / K / 1000, .8, 1.35) * thin;
function room(i, s, tx, ty, d, c) {
  const r = ROOMS[i]; if (!r.wash) return;
  if (!wide(r.im)) c = 0; else if (!r.L) c = 1;                                             /* one of the two is missing: show the other */
  paint(sx, r, r.x * s + tx, r.y * s + ty, r.w * s, r.h * s, { W, H, d, c, px: px() * Math.min(1.6, s ** .35), paper: PAPER, guide: GUIDE });
}
function render() {
  door(still ? 0 : cur); if (!W || !ROOMS[0].wash) return;
  const p = still ? 0 : inside(cur), legs = [span(p, .16, .46), span(p, .58, .88)], colour = ROOMS.map(r => r.c);
  const lines = [Math.max(shown.d, span(cur, 0, .03)), span(p, 0, .15), span(p, .44, .58)];
  const first = legs[0] < 1 ? 0 : legs[1] < 1 ? 1 : 2, r = ROOMS[first], D = r.D;
  if (first < 2 && D) {
    const t = ease(legs[first]), Z = Math.max(W / D.w, H / D.h) * 1.02, s = Z ** t, cx = D.x + D.w / 2, cy = D.y + D.h / 2, nx = lerp(cx, W / 2, t), ny = lerp(cy, H / 2, t);
    if (t < .995) room(first, s, nx - cx * s, ny - cy * s, lines[first], colour[first]);
    const next = soft(first ? span(p, .53, .59) : span(p, .1, .16));                       /* the next drawing waits in the doorway */
    if (next && ROOMS[first + 1].wash) {
      const w = D.w * s, h = D.h * s, q = Math.max((Math.max(D.w / W, D.h / H) * 1.1) ** (1 - t), Math.min(1, w / W) * 1.004, Math.min(1, h / H) * 1.004);
      sx.save(); sx.beginPath(); sx.rect(nx - w / 2, ny - h / 2, w, h); sx.clip(); sx.globalAlpha = next;
      if (next < 1) { sx.fillStyle = PAPER; sx.fillRect(nx - w / 2, ny - h / 2, w, h); }
      room(first + 1, q, nx - W / 2 * q, ny - H / 2 * q, lines[first + 1], colour[first + 1]); sx.restore();
    }
  } else room(2, 1, 0, 0, 1, colour[2]);
  [[.44, .47, .53, .57], [.9, .94, 2, 3]].forEach(([a, b, e, f], i) => { const o = span(p, a, b) * (1 - span(p, e, f)); tags[i].style.opacity = o; tags[i].style.visibility = o ? 'visible' : 'hidden'; });
}
const target = () => clamp(-walk.getBoundingClientRect().top / Math.max(1, walk.offsetHeight - innerHeight));
function tick() {
  const to = still ? 0 : target();
  cur = Math.abs(to - cur) < .0004 ? to : lerp(cur, to, .16);
  ajar = Math.abs(ajarTo - ajar) < .05 ? ajarTo : lerp(ajar, ajarTo, .09);
  fill(); render(); live = cur !== to || ajar !== ajarTo; if (live) requestAnimationFrame(tick);
}
const wake = () => { if (!live) { live = true; requestAnimationFrame(tick); } };
/* the door opens a little wider as the pointer comes near */
walk.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || !G || still || cur > .05) return;
  ajarTo = lerp(62, 40, clamp(Math.hypot(e.clientX - G.x - G.w / 2, e.clientY - G.y - G.h / 2) / (G.W * .42))); wake();
});
leaf.onclick = $('#open').onclick = () => still ? $('#work').scrollIntoView() : scrollTo({ top: walk.offsetTop + (walk.offsetHeight - innerHeight) * (DOOR + .03), behavior: 'smooth' });
/* each photo fills on its own clock, once the walk gets near it. The first starts at the first bit of scroll, or after a moment without any */
let waited = false;
const FILL = [.004, .16, .59];
function fill() { ROOMS.forEach((r, i) => { const at = i ? inside(cur) : cur, on = still || at > FILL[i] || (!i && waited) ? 1 : at < FILL[i] - .12 || !i ? 0 : r.goal ?? 0; if (!r.wash || r.goal === on || (!i && !on)) return; r.goal = on; if (!i) view.classList.add('full'); tween(r, 'c', on, on ? 1300 : 500, render, soft); }); }
Promise.all(ROOMS.map((r, i) => {
  r.id = 'r' + i; r.c = 0; const im = r.im = i ? new Image() : $('.base');
  return Promise.all([strokes(r.name).catch(() => null), photo(im, i ? `assets/img/${r.name}.webp` : '').then(() => wide(im) && createImageBitmap(im).then(b => { r.im = b; }, () => {}))]).then(([L]) => {
    r.L = L; r.wash = new Wash(RATIO[r.name], r.focus); measure();
    if (i) return wake();
    if (!L || still) { shown.d = r.c = 1; view.classList.add('full'); return render(); }
    view.classList.add('ready');
    if (cur > .02) shown.d = 1;
    tween(shown, 'd', 1, 1700, render, t => t).then(() => setTimeout(() => { waited = true; fill(); }, 1100));
  });
}));
let lastY = scrollY;
addEventListener('scroll', () => {
  wake(); const y = scrollY, h = $('header'); h.classList.toggle('solid', y > 40); if (Math.abs(y - lastY) < 6) return;
  h.classList.toggle('hid', y > lastY && y > 120); lastY = y;
}, { passive: true });
addEventListener('resize', () => { measure(); render(); wake(); });
measure(); door(0);
document.addEventListener('visibilitychange', () => { live = false; if (!document.hidden) wake(); });
if (still) walk.classList.add('still');

/* ---------- projects ---------- */
const grid = $('#grid'), chips = $('#chips'), SPAN = [5, 3, 4, 4, 5, 3, 3, 4, 5, 5, 3, 4];
const cards = PROJECTS.map((p, i) => {
  const b = el('button', 'card'); b.type = 'button';
  const box = el('span', 'sheet'), im = new Image(); im.loading = 'lazy'; im.alt = ''; im.draggable = false;
  const r = RATIO[p.photos[0]]; box.style.aspectRatio = r; im.src = `assets/img/${p.photos[0]}${innerWidth > 820 && SPAN[i] > 3 ? '' : '-s'}.webp`;
  box.append(im); const l = el('span', 'dim'); l.append(el('strong'), el('span')); b.append(box, l); grid.append(b);
  const sheet = new Sheet(box);
  onSight(b, () => { sheet.load(p.photos[0]).then(() => setTimeout(() => sheet.play(), still ? 0 : i % 3 * 120)); }, .15);
  b.onclick = () => openProject(p.id); return { p, b };
});
let filter = 'all';
['all', 'home', 'hotel', 'food', 'work'].forEach(k => {
  const b = el('button'); b.type = 'button'; b.dataset.k = k; chips.append(b);
  b.onclick = () => { filter = k; const go = () => layout(); if (document.startViewTransition && !still) { const v = document.startViewTransition(go); v.ready.catch(() => {}); v.finished.catch(() => {}); } else go(); };
});
function layout() {
  const on = cards.filter(c => filter === 'all' || c.p.type === filter), few = { 1: [7], 2: [7, 5], 4: [7, 5, 5, 7], 5: [5, 3, 4, 5, 7] }[on.length] || SPAN;
  cards.forEach(c => { c.b.hidden = !on.includes(c); }); on.forEach((c, i) => c.b.style.setProperty('--n', few[i]));
  [...chips.children].forEach(b => { b.textContent = T(b.dataset.k); b.setAttribute('aria-pressed', b.dataset.k === filter); });
}

/* ---------- project viewer ---------- */
const look = $('#look'), big = new Sheet($('#big'), { fit: 'contain' }); let P = null, n = 0, asLine = false;
const lineBtn = () => { $('#line').textContent = T(asLine ? 'showPhoto' : 'showLine'); $('#line').setAttribute('aria-pressed', asLine); };
function show(i) {
  n = (i + P.photos.length) % P.photos.length; const [t, place, text] = P[lang], many = P.photos.length > 1, name = P.photos[n];
  $('#lookT').textContent = t; $('#lookP').textContent = place; $('#lookD').textContent = text; $('#lookI').alt = `${t}, ${T('photo')} ${n + 1}`;
  $('#pp').hidden = $('#pn').hidden = !many; asLine = false; lineBtn();
  $('#after strong').textContent = PROJECTS[(PROJECTS.indexOf(P) + 1) % PROJECTS.length][lang][0];
  $('#thumbs').replaceChildren(...(many ? P.photos.map((f, j) => {
    const b = el('button'), im = new Image(); b.type = 'button'; im.src = `assets/img/${f}-s.webp`; im.alt = `${T('photo')} ${j + 1}`;
    b.setAttribute('aria-current', j === n); b.append(im); b.onclick = () => show(j); return b;
  }) : []));
  if (big.name !== name) { running.get(big.id + 'd')?.(); running.get(big.id + 'c')?.(); big.d = big.c = still ? 1 : 0; big.wash = null; big.cv.width = 0; big.load(name, `assets/img/${name}.webp`).then(ok => ok && big.play(700, 900, 60)); }
}
function openProject(id) { P = PROJECTS.find(p => p.id === id); if (!look.open) look.showModal(); document.documentElement.style.overflow = 'hidden'; $('.info').scrollTop = 0; show(0); }
look.addEventListener('close', () => { document.documentElement.style.overflow = ''; big.name = null; });
$('#shut').onclick = () => look.close(); $('#pp').onclick = () => show(n - 1); $('#pn').onclick = () => show(n + 1);
$('#line').onclick = () => { asLine = !asLine; lineBtn(); running.get(big.id + 'd')?.(); big.d = 1; big.to('c', asLine ? 0 : 1, 1100, soft); };
$('#after').onclick = () => { openProject(PROJECTS[(PROJECTS.indexOf(P) + 1) % PROJECTS.length].id); $('#lookT').focus?.(); };
look.addEventListener('keydown', e => { if (P.photos.length > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) show(n + (e.key === 'ArrowRight' ? 1 : -1)); });
$('#seeGalinos').onclick = () => openProject('galinos');

/* ---------- approach: listen, create, enjoy ---------- */
const slide = $('#slide'), sofa = new Sheet($('#draw'), { dir: 'x' }), prog = { id: 'prog', v: 0 };
function stage() {
  const v = prog.v / 100; slide.value = prog.v; sofa.d = v < .5 ? lerp(.1, 1, v / .5) : 1; sofa.c = span(v, .5, 1); sofa.draw();
  $$('.steps button').forEach((b, i) => b.setAttribute('aria-current', i === (v < .25 ? 0 : v < .75 ? 1 : 2)));
}
const goStage = (v, ms = 1700) => tween(prog, 'v', v, ms, stage);
const setStage = v => { running.get('progv')?.(); prog.v = v; stage(); };
slide.oninput = () => setStage(+slide.value);
$$('.steps button').forEach(b => { b.onclick = () => goStage(+b.dataset.v); });
const box = $('#draw');
sofa.ready.then(stage); onSight(box, () => sofa.ready.then(() => still ? setStage(100) : prog.v === 0 && goStage(50, 1100).then(ok => ok && goStage(100, 1500))), .3);

/* ---------- light: the lines appear, the lights come on, the cord switches them ---------- */
const night = $('#night'), cord = $('#cord');
const glow = new Sheet($('#lamp'), { pos: [.5, .3], focus: [.58, .3], paper: '#10151a', ink: '#e9dcc6', guide: '#2c4a5c' });
let lit = false, asked = false;
const lights = on => { lit = on; night.classList.toggle('on', on); cord.setAttribute('aria-pressed', on); cord.setAttribute('aria-label', T(on ? 'cordOff' : 'cordOn')); };
const light = on => { lights(on); glow.to('c', on ? 1 : 0, 1300, soft); };
onSight(night, () => glow.ready.then(() => glow.to('d', 1, 1200, t => t)).then(ok => ok && !asked && setTimeout(() => asked || light(true), still ? 0 : 250)), .3);
let pull = null;
cord.onpointerdown = e => { pull = e.clientY; cord.setPointerCapture(e.pointerId); cord.style.transition = 'none'; };
cord.onpointermove = e => { if (pull !== null) cord.style.transform = `translateY(${clamp((e.clientY - pull) * .7, 0, 110)}px)`; };
cord.onpointerup = cord.onpointercancel = () => { pull = null; cord.style.transition = cord.style.transform = ''; };
cord.onclick = () => { asked = true; running.get(glow.id + 'd')?.(); glow.d = 1; light(!lit); };

/* ---------- everyone ---------- */
const mirror = new Sheet($('#mirror'), { focus: [.38, .44] }); onSight($('#mirror'), () => mirror.play(), .25);

/* ---------- contact: a blueprint that turns into the room ---------- */
const yours = new Sheet($('#yours'), { paper: '#1c4260', ink: '#d5e6f0', guide: '#4d7f9e', focus: [.3, .45], pos: [.35, .5] });
onSight($('#contact'), () => yours.play(1300, 1500, 300), .25);
const answers = { type: 0, place: '', size: '90', job: 0, when: 0 };
const LABEL = { type: 'lType', place: 'lPlace', size: 'lSize', job: 'lJob', when: 'lWhen' };
const answer = (k, v) => { answers[k] = v; };
function letter() {
  /* each blank keeps the comma or bracket that touches it */
  $('#letter').replaceChildren(...T('msg').split(/(\{\w+\}[^\s{]*)/).map(bit => {
    const [, k, end] = bit.match(/^\{(\w+)\}(.*)$/) || []; if (!k) return document.createTextNode(bit);
    let f;
    if (Array.isArray(T(k))) { f = el('select'); T(k).forEach((o, i) => f.add(new Option(o, i))); f.value = answers[k]; f.onchange = () => answer(k, +f.value); }
    else { f = el('input'); f.value = answers[k]; f.size = k === 'size' ? 3 : 9; f.maxLength = 40; f.required = true; if (k === 'size') f.inputMode = 'numeric'; else { f.placeholder = T('placePh'); f.autocomplete = 'off'; } f.pattern = '.*\\S.*'; f.oninput = () => answer(k, f.value); }
    f.id = 'm-' + k; f.name = k; f.setAttribute('aria-label', T(LABEL[k])); const w = el('span', 'blank'); w.append(f, end); return w;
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
function words() {
  document.documentElement.lang = lang; document.title = T('title');
  $$('[data-t]').forEach(x => { x.textContent = T(x.dataset.t); }); $$('[data-h]').forEach(x => { x.innerHTML = T(x.dataset.h); });
  $$('[data-a]').forEach(x => x.setAttribute('aria-label', T(x.dataset.a)));
  const other = lang === 'en' ? 'el' : 'en', b = $('#lang'); b.textContent = other === 'el' ? 'ΕΛ' : 'EN'; b.lang = other; b.setAttribute('aria-label', other === 'el' ? 'Ελληνικά' : 'English');
  cards.forEach(({ p, b }) => { const [t, place] = p[lang]; b.querySelector('strong').textContent = t; b.querySelector('.dim span').textContent = place; });
  layout(); letter(); lights(lit); lineBtn();
}
$('#lang').onclick = () => { lang = lang === 'en' ? 'el' : 'en'; store.set('lang', lang); words(); };
words();
