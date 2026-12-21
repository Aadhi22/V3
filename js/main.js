{
const S = window.SITE;
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- content ---------- */
const sets = {
  photos: (window.PHOTOS || []).map((f) => ({ src: `img/web/photo/${f}`, title: '', meta: '' })),
  sketches: S.sketches.map(([f, t, m]) => ({ src: `img/charcoal/${f}.jpg`, title: t, meta: m })),
  captures: [],
};
// Captures: one group per folder in img/captures, listed in js/captures.js
// Captures: newest first, one marker per year (list in js/captures.js)
const years = {};
(window.CAPTURES || []).forEach((c) => {
  const g = years[c.year] || (years[c.year] = { year: c.year, count: 0 });
  g.count++;
  sets.captures.push({ src: c.src, title: c.label, meta: c.label, group: g });
});
Object.values(years).forEach((g) => { g.title = `${g.count} ${g.count === 1 ? 'capture' : 'captures'}`; });
if (!sets.captures.length) $('#capLead').textContent = 'My own moments, year by year. This timeline is coming soon.';
$('#services').innerHTML = S.services.map((s) => `<article><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p></article>`).join('');
$('#steps').innerHTML = S.steps.map((s) => `<li>${esc(s)}</li>`).join('');
$('#mail').textContent = S.email;
$('#mail').href = `mailto:${S.email}`;
$('#insta').innerHTML = S.instagram.map((a) => `<li><a href="https://www.instagram.com/${encodeURIComponent(a.handle)}/" target="_blank" rel="noopener">@${esc(a.handle)}<small>${esc(a.label)}</small></a></li>`).join('');
$('#year').textContent = new Date().getFullYear();
// plain grids, used only when the visitor has turned off motion
const grid = (set) => sets[set].map((w, i) => `<button type="button" data-set="${set}" data-i="${i}" aria-label="Open ${esc(w.title)}"><img src="${esc(w.src)}" alt="${esc(w.title)}" loading="lazy"></button>`).join('');
$('#photoGrid').innerHTML = grid('photos');
$('#sketchGrid').innerHTML = grid('sketches');
$('#capGrid').innerHTML = grid('captures');

/* ---------- the 3D timeline ----------
   Everything in the world sits at a depth "at", measured in screens of scrolling.
   A section takes one screen. A gallery section is followed by its pictures, GAP apart. */
const mobile = innerWidth < 700;
// Pictures come in small grids that sit at the same depth, so they never cover each other:
// 8 at a time on a computer (4 x 2), 6 on a phone (2 x 3). Every picture gets the same 4:5 frame,
// sized so the grid fills the screen as it arrives (FILL = its scale then, from the 3D perspective).
const GRID = mobile ? { cols: 2, rows: 3 } : { cols: 4, rows: 2 };
const FILL = 0.78, GUT = mobile ? 10 : 16; // gap between pictures, px
const cellSize = (label) => {
  const availW = (innerWidth * 0.96) / FILL, availH = (innerHeight - (mobile ? 150 : 140)) / FILL;
  const byW = (availW - GUT * (GRID.cols - 1)) / GRID.cols;
  const byH = ((availH - GUT * (GRID.rows - 1)) / GRID.rows - label) / 1.25;
  const w = Math.floor(Math.min(byW, byH));
  return { w, h: Math.round(w * 1.25) + label };
};
const STEP = 0.45;
const DEPTH = 1500; // px of 3D depth per screen of scrolling
const world = $('#world');
const layers = [...document.querySelectorAll('.layer')].filter((l) => !l.hidden);
const items = []; // { el, at, x, y, rot, kind }
const sections = []; // { el, at }
let pos = 0;
layers.forEach((l) => {
  l.style.setProperty('--bg', l.dataset.bg);
  l.style.setProperty('--ink', l.dataset.ink);
  sections.push({ el: l, at: pos });
  items.push({ el: l, at: pos, x: 0, y: 0, rot: 0, kind: 'layer' });
  pos += 1;
  const set = l.dataset.set;
  if (!set) return;
  pos += 0.05; // pictures start once the title has flown past
  const per = GRID.cols * GRID.rows;
  let slot = 0;
  sets[set].forEach((w, i) => {
    // a new year starts a new grid after a short pause; the year shows in the corner badge
    if (w.group && i > 0 && sets[set][i - 1].group !== w.group) { if (slot) pos += STEP; slot = 0; pos += 0.3; }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'card' + (set === 'sketches' ? ' paper' : '');
    b.dataset.set = set;
    b.dataset.i = i;
    b.setAttribute('aria-label', `Open ${w.title}`);
    b.style.setProperty('--cink', l.dataset.ink);
    const cell = cellSize(sets[set].some((x) => x.title) ? 26 : 0);
    b.style.width = cell.w + 'px';
    b.innerHTML = `<img alt="${esc(w.title || 'Photograph')}">${w.title ? `<span>${esc(w.title)}</span>` : ''}`;
    b.dataset.src = w.src; // loaded only when it comes close
    world.append(b);
    // how many pictures share this grid (the last one of a year or set may be short), so it stays centred
    let n = slot + 1;
    while (n < per && sets[set][i + n - slot] && sets[set][i + n - slot].group === w.group) n++;
    const rowsUsed = Math.ceil(n / GRID.cols);
    const row = Math.floor(slot / GRID.cols), col = slot % GRID.cols;
    const inRow = row < rowsUsed - 1 ? GRID.cols : n - row * GRID.cols;
    items.push({
      el: b, at: pos, kind: 'card', year: w.group && w.group.year, gate: sections[sections.length - 1].at + 0.38,
      x: (col - (inRow - 1) / 2) * (cell.w + GUT),
      y: (row - (rowsUsed - 1) / 2) * (cell.h + GUT),
      rot: (Math.random() - 0.5) * 1.5, unit: 'px',
    });
    slot++;
    if (slot === per) { slot = 0; pos += STEP; }
  });
  if (slot) pos += STEP;
  pos += 0.8;
});
const END = sections[sections.length - 1].at; // camera stops on the last section

/* floating shapes, spread along the whole journey */
const palette = ['#ff6b6b', '#ffc145', '#7fd6c2', '#3a4fd8', '#fff4e0', '#0f7c7a'];
const shapeCount = Math.round(END * (mobile ? 1.2 : 2.2));
for (let k = 0; k < shapeCount; k++) {
  const el = document.createElement('i');
  el.className = 'shape';
  const size = 26 + Math.random() * 110;
  const c = palette[k % palette.length];
  el.style.cssText = `width:${size}px;height:${size}px;margin:${-size / 2}px;${Math.random() < 0.45 ? `border:${4 + size / 14}px solid ${c}` : `background:${c}`};${Math.random() < 0.3 ? 'border-radius:22%;' : ''}`;
  world.prepend(el);
  const side = Math.random() < 0.5 ? -1 : 1;
  items.push({ el, at: Math.random() * END + 0.3, kind: 'shape', x: side * (mobile ? 44 + Math.random() * 12 : 36 + Math.random() * 20), y: (Math.random() - 0.5) * 90, rot: Math.random() * 360, z: -250 });
}

/* scroll length: one screen of scrolling per unit of depth */
const track = $('#track');
const sizeTrack = () => { track.style.height = `${(END + 1) * innerHeight}px`; };
sizeTrack();

/* ---------- nav, dots ---------- */
$('#nav').innerHTML = layers.slice(1).map((l) => `<a href="#${l.id}" data-go="${l.id}">${l.dataset.label}</a>`).join('')
  + '<a class="hub" href="movies/hub/">The Movies Hub</a>'; // its own page, opened only by this link
$('#dots').innerHTML = layers.map(() => '<i></i>').join('');
const navLinks = [...document.querySelectorAll('#nav a')];
const dots = [...document.querySelectorAll('#dots i')];

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let flat = reduce.matches;

/* ---------- camera ---------- */
let cam = 0;          // where the camera is now, in screens
let flight = null;    // a fast fly-to after a menu click
let tiltX = 0, tiltY = 0, tx = 0, ty = 0, active = -1, raf = 0;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const badge = $('#yearBadge');
const hint = $('#hint');
const target = () => clamp(scrollY / innerHeight, 0, END);

const go = (id) => {
  const i = layers.findIndex((l) => l.id === id);
  if (i < 0) return;
  if (flat) { layers[i].scrollIntoView({ behavior: 'smooth' }); return; }
  const to = sections[i].at;
  const dist = Math.abs(to - cam);
  flight = { from: cam, to, t0: performance.now(), dur: clamp(350 + dist * 90, 450, 1500) };
  window.scrollTo({ top: to * innerHeight, behavior: 'instant' });
  tick();
};

const render = (now) => {
  raf = 0;
  if (flat) return;
  let moving = false;
  if (flight) {
    const k = clamp((now - flight.t0) / flight.dur, 0, 1);
    cam = flight.from + (flight.to - flight.from) * ease(k);
    if (k >= 1) flight = null;
    moving = true;
  } else {
    const t = target();
    cam += (t - cam) * 0.1;
    if (Math.abs(t - cam) < 0.0005) cam = t; else moving = true;
  }
  for (const it of items) {
    const d = it.at - cam; // >0 ahead of the camera, <0 already passed
    let op;
    if (it.kind === 'layer') op = d < 0 ? 1 + d * 2.4 : 1 - d * 1.7;
    else if (it.kind === 'card') op = Math.min(cam < it.gate ? 0 : (cam - it.gate) / 0.25, d < 0.08 ? 1 + (d - 0.08) * 6 : (0.55 - d) / 0.3); // only the grid in front is shown
    else op = Math.min(d < 0 ? 1 + d * 2 : 1 - d * 0.9, 0.7);
    op = clamp(op, 0, 1);
    it.op = op;
    if (!flight && it.kind === 'card' && it.el.dataset.src && d < 5 && d > -1) { it.el.querySelector('img').src = it.el.dataset.src; delete it.el.dataset.src; }
    const show = op > 0.01;
    if (it.shown !== show) { it.el.style.visibility = show ? 'visible' : 'hidden'; it.shown = show; }
    if (!show) continue;
    const z = -d * DEPTH + (it.z || 0);
    it.el.style.opacity = op.toFixed(3);
    it.el.style.transform = it.kind === 'layer'
      ? `translate3d(0,0,${z.toFixed(1)}px)`
      : `translate3d(calc(-50% + ${it.x}${it.unit || 'vw'}),calc(-50% + ${it.y}${it.unit || 'vh'}),${z.toFixed(1)}px) rotate(${(it.rot + (it.kind === 'shape' ? cam * 40 : 0)).toFixed(2)}deg)`;
    if (it.kind === 'card' && it.el.tagName === 'BUTTON') it.el.classList.toggle('on', d > -0.15 && d < 0.45 && !flight);
  }
  // year badge while travelling through the Captures timeline
  let yr = '';
  for (const it of items) if (it.year && cam >= it.gate && it.at - cam > -0.05) { if (it.at - cam < 1.2) yr = it.year; break; }
  if (yr !== badge.textContent) badge.textContent = yr;
  badge.classList.toggle('on', !!yr);
  // the scroll hint: always there until the last section
  const hintText = cam < 0.3 ? 'Scroll to fly through' : 'Keep scrolling';
  if (hint.textContent !== hintText) hint.textContent = hintText;
  hint.classList.toggle('off', cam > END - 0.6);
  // section colours and the active section
  let si = 0;
  for (let i = 0; i < sections.length; i++) if (cam >= sections[i].at - 0.5) si = i;
  const cur = sections[si], nxt = sections[Math.min(si + 1, sections.length - 1)];
  const t = nxt === cur ? 0 : clamp((cam - (nxt.at - 1)) / 0.5, 0, 1);
  const root = document.documentElement.style;
  root.setProperty('--bg', mix(cur.el.dataset.bg, nxt.el.dataset.bg, t));
  root.setProperty('--ink', cur.el.dataset.ink);
  if (si !== active) {
    active = si;
    layers.forEach((l, i) => l.classList.toggle('on', i === si));
    dots.forEach((d, i) => d.classList.toggle('on', i === si));
    navLinks.forEach((a) => a.toggleAttribute('aria-current', a.dataset.go === layers[si].id));
    if (location.hash !== '#' + layers[si].id) history.replaceState(null, '', '#' + layers[si].id);
  }
  tiltX += (tx - tiltX) * 0.08;
  tiltY += (ty - tiltY) * 0.08;
  world.style.transform = `rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
  if (moving || Math.abs(tx - tiltX) > 0.01 || Math.abs(ty - tiltY) > 0.01) tick();
};
const tick = () => { if (!raf) raf = requestAnimationFrame(render); };
addEventListener('scroll', () => { if (!flight) tick(); }, { passive: true });
addEventListener('resize', () => { sizeTrack(); tick(); });
if (matchMedia('(pointer: fine)').matches) {
  addEventListener('pointermove', (e) => {
    ty = (e.clientX / innerWidth - 0.5) * 6;
    tx = -(e.clientY / innerHeight - 0.5) * 4;
    tick();
  });
}

const setMode = () => {
  flat = reduce.matches;
  document.documentElement.classList.toggle('flat', flat);
  if (flat) {
    document.documentElement.style.removeProperty('--bg');
    layers.forEach((l) => l.classList.add('on'));
  } else { active = -1; tick(); }
};
reduce.addEventListener('change', setMode);

document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-go]');
  if (!a) return;
  e.preventDefault();
  go(a.dataset.go);
  $('#nav').classList.remove('open');
  $('#menu').setAttribute('aria-expanded', 'false');
});
$('#menu').addEventListener('click', () => {
  const open = $('#nav').classList.toggle('open');
  $('#menu').setAttribute('aria-expanded', String(open));
});

/* start at the section named in the address, if any */
setMode();
const startIdx = layers.findIndex((l) => l.id === location.hash.slice(1));
if (startIdx > 0 && !flat) {
  cam = sections[startIdx].at;
  window.scrollTo(0, cam * innerHeight);
}
tick();
addEventListener('hashchange', () => go(location.hash.slice(1)));

/* ---------- image viewer ---------- */
const viewer = $('#viewer');
let list = [], at = 0;
const show = () => {
  const w = list[at];
  $('#vImg').src = w.src;
  $('#vImg').alt = w.title;
  $('#vCap').textContent = [w.title, w.meta].filter((x, j, a) => x && a.indexOf(x) === j).join(' · ');
};
// Phones don't always hit-test 3D layers right, so a tap that lands near a photo
// opens the photo closest to the camera under the finger.
const pickCard = (e) => {
  if (flat || flight || e.target.closest('a,button,input,select,textarea,label,form,header,dialog,nav')) return null;
  let best = null, bestD = Infinity;
  for (const it of items) {
    if (it.kind !== 'card' || it.el.tagName !== 'BUTTON' || !it.shown || !(it.op > 0.4)) continue;
    const d = it.at - cam;
    if (d < -0.2 || d > 2.2 || d >= bestD) continue;
    const r = it.el.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { best = it.el; bestD = d; }
  }
  return best;
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-set]') || pickCard(e);
  if (!b) return;
  list = sets[b.dataset.set];
  at = Number(b.dataset.i);
  show();
  viewer.showModal();
});
const step = (n) => { at = (at + n + list.length) % list.length; show(); };
$('#vPrev').addEventListener('click', () => step(-1));
$('#vNext').addEventListener('click', () => step(1));
$('#vClose').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', (e) => { if (e.target === viewer) viewer.close(); });
viewer.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') step(-1);
  if (e.key === 'ArrowRight') step(1);
});

/* ---------- contact form: opens the visitor's email app ---------- */
$('#form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target.elements;
  const subject = `${f.type.value} enquiry from ${f.name.value}`;
  const body = `Hi Aadhityaa,\n\n${f.msg.value}\n\n${f.name.value}`;
  location.href = `mailto:${S.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  $('#formNote').textContent = `Your email app should open now. If it doesn't, write to ${S.email}.`;
});
}
