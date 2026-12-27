import { createScene } from './scene.js';
import { chapters } from './shaders.js';
import { LOOP, PRINT, CITY, STEPS, WORDS, place, clamp } from './story.js';

const $ = (id) => document.getElementById(id), canvas = $('scene'), code = $('code'), share = $('share'), draw = $('draw'), grid = $('grid'), words = $('words');
const phone = matchMedia('(pointer: coarse)').matches, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let clock = 0, last = 0, turn = 0, lift = 0, speed = 0, held = null, stopped = still, size = phone ? 0.65 : 0.8, slow = 0, fast = 0, frames = 0, drawn = '', prints = 0, scene;

// the panel: real lines from the shaders, once round for every loop
const rows = [];
for (const c of chapters) {
  c.at = rows.length;
  for (const text of [...c.lines, '']) {
    const row = document.createElement('span');
    if (text.trim().startsWith('//')) { row.className = 'note'; row.textContent = text; }
    else for (const [i, part] of text.split(/((?<![\w.])\d*\.?\d+\.?(?!\w))/).entries()) if (i % 2) row.append(Object.assign(document.createElement('i'), { textContent: part })); else row.append(part);
    code.append(row); rows.push(row);
  }
}
let touched = -1e9, lit = -1;
for (const e of ['pointerdown', 'wheel', 'keydown']) code.addEventListener(e, () => { touched = performance.now(); }, { passive: true });

// the five steps; press one to go there
const steps = STEPS.map(([at, name], i) => {
  const b = document.createElement('button'), end = STEPS[i + 1]?.[0] ?? LOOP; b.textContent = name; b.addEventListener('click', () => { clock = still ? [0.6, 3.6, 7.2, 9.6, 13][i] : at; if (!still) stopped = false; turn = lift = 0; });
  $('steps').append(b); return { b, at, end };
});
function follow(t) {
  const p = place(t), c = chapters[Math.min(chapters.length - 1, Math.floor(p))], line = Math.min(rows.length - 1, Math.floor(c.at + (p % 1) * c.lines.length));
  if (line !== lit) { rows.forEach((r, i) => r.classList.toggle('on', Math.abs(i - line) < 2)); lit = line; }
  if (performance.now() - touched > 5000) { const far = Math.max(0, rows[line].offsetTop - code.clientHeight * 0.38) - code.scrollTop; code.scrollTop += Math.abs(far) > 700 ? far : far * 0.06; }
  for (const { b, at, end } of steps) { b.style.setProperty('--done', clamp((t - at) / (end - at)).toFixed(3)); const on = t >= at && t < end; if (on !== b.classList.contains('on')) { b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'step' : 'false'); } }
  const say = WORDS.find(([a, b]) => t >= a && t < b); words.classList.toggle('off', !say); if (say && words.textContent !== say[2]) words.textContent = say[2];
}

// a drawing is 12 by 12 squares, and it fits in a link as 36 letters and digits
const HEART = '000000 30c79e fff fff fff 7fe 3fc 1f8 0f0 060'.replace(/ /g, ''), N = 144, cells = [];
const pack = (m) => Array.from({ length: 36 }, (_, i) => parseInt(m.slice(i * 4, i * 4 + 4).join(''), 2).toString(16)).join('');
const unpack = (s) => /^[0-9a-f]{36}$/.test(s ?? '') ? [...s].flatMap((c) => [...parseInt(c, 16).toString(2).padStart(4, '0')].map(Number)) : null;
let mask = unpack(new URLSearchParams(location.search).get('chip')), sketch = mask ?? unpack(HEART), pen = null, here = 65;
const address = () => `${location.origin}${location.pathname}?chip=${pack(mask)}`;
for (let i = 0; i < N; i++) { const c = document.createElement('span'); grid.append(c); cells.push(c); }
const show = () => { cells.forEach((c, i) => { c.classList.toggle('full', !!sketch[i]); c.classList.toggle('here', i === here); }); $('print').disabled = !sketch.some(Boolean); };
const under = (e) => { const r = cells[0].getBoundingClientRect(), z = cells[N - 1].getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / (z.right - r.left)) * 12), y = Math.floor(((e.clientY - r.top) / (z.bottom - r.top)) * 12); return x >= 0 && x < 12 && y >= 0 && y < 12 ? y * 12 + x : -1; };
const mark = (from, to) => { const [x, y, X, Y] = [from % 12, Math.floor(from / 12), to % 12, Math.floor(to / 12)], n = Math.max(Math.abs(X - x), Math.abs(Y - y), 1); for (let k = 0; k <= n; k++) sketch[Math.round(y + ((Y - y) * k) / n) * 12 + Math.round(x + ((X - x) * k) / n)] = pen.ink; here = to; show(); };
grid.addEventListener('pointerdown', (e) => { const i = under(e); if (i < 0) return; pen = { ink: sketch[i] ? 0 : 1, at: i }; grid.setPointerCapture(e.pointerId); mark(i, i); });
grid.addEventListener('pointermove', (e) => { if (!pen) return; const i = under(e); if (i >= 0 && i !== pen.at) { mark(pen.at, i); pen.at = i; } });
for (const e of ['pointerup', 'pointercancel']) grid.addEventListener(e, () => { pen = null; });
grid.addEventListener('keydown', (e) => {
  const x = here % 12, y = Math.floor(here / 12), go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (go) here = clamp(y + go[1], 0, 11) * 12 + clamp(x + go[0], 0, 11); else if (e.key === ' ') sketch[here] = sketch[here] ? 0 : 1; else return; e.preventDefault(); show();
});
$('open').addEventListener('click', () => { sketch = [...(mask ?? sketch)]; show(); draw.showModal(); });
$('clear').addEventListener('click', () => { sketch.fill(0); show(); });
$('close').addEventListener('click', () => draw.close());
draw.addEventListener('click', (e) => { if (e.target === draw) draw.close(); });
$('print').addEventListener('click', () => { mask = [...sketch]; draw.close(); scene.print(35, mask); prints++; history.replaceState(null, '', address()); share.hidden = false; turn = lift = 0; frames = 0; clock = still ? 13.75 : PRINT; stopped = still; canvas.focus({ preventScroll: true }); });
share.addEventListener('click', async () => {
  let said = 'Copied';
  try { if (phone && navigator.share) { await navigator.share({ title: 'A chip I drew', url: address() }); said = ''; } else await navigator.clipboard.writeText(address()); }
  catch (err) { said = err.name === 'AbortError' ? '' : 'Copy it from the address bar'; }
  if (said) { const was = share.dataset.was ??= share.textContent; share.textContent = said; setTimeout(() => { share.textContent = was; }, 1800); }
});
if (phone && navigator.share) share.textContent = 'Send this chip';
share.hidden = !mask;

// look round with a finger or the arrow keys; a tap stops and starts
canvas.addEventListener('pointerdown', (e) => { held = [e.clientX, e.clientY, turn, lift]; canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); });
canvas.addEventListener('pointermove', (e) => { if (!held) return; turn = clamp(held[2] - (e.clientX - held[0]) * 0.004, -1.2, 1.2); lift = clamp(held[3] + (e.clientY - held[1]) * 0.012, -0.4, 4); });
canvas.addEventListener('pointerup', (e) => { if (held && !still && Math.hypot(e.clientX - held[0], e.clientY - held[1]) < 8) stopped = !stopped; });
for (const e of ['pointerup', 'pointercancel']) canvas.addEventListener(e, () => { held = null; canvas.classList.remove('held'); });
canvas.addEventListener('keydown', (e) => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) speed += k * 0.6; else if (e.key === ' ' && !still) stopped = !stopped; else return; e.preventDefault(); });
const view = () => { const w = canvas.width, h = canvas.height; return w >= h ? { w, h, turn, lift, shift: [0.36, 0.04], fov: 0.44 } : { w, h, turn, lift, shift: [0, 0.36], fov: 0.56 * Math.max(1, (0.5625 * h) / w) }; };

const sorry = () => { $('sorry').hidden = false; document.querySelector('main').hidden = words.hidden = true; };
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden) { last = now; return; }
  const took = now - last, dt = Math.min(0.1, took / 1000); last = now;
  const rest = mask ? clamp((clock - CITY - 2.2) * 2) * clamp((14 - clock) * 4) : 0; // time to look at your own chip from above
  if (!stopped && !draw.open) clock = (clock + dt * (1 - 0.75 * rest)) % LOOP;
  turn = clamp(turn + speed * dt, -1.2, 1.2); speed *= 0.92; if (!held && !stopped) { turn *= 1 - dt * 0.6; lift *= 1 - dt * 0.6; }
  // as sharp as this phone or computer can keep smooth
  if (++frames > 20 && !stopped && !draw.open) { if (took > 38) { slow++; fast = 0; } else if (took < 19) { fast++; slow = Math.max(0, slow - 1); } if (slow > 12 && size > 0.2) { size *= 0.84; slow = 0; frames = 0; } else if (fast > 240 && size < 1) { size = Math.min(1, size * 1.08); fast = 0; } }
  const dpr = Math.min(devicePixelRatio || 1, 2.5), k = Math.min(1, 1500 / Math.max(innerWidth, innerHeight) / dpr) * dpr * (0.35 + 0.65 * size), w = Math.max(16, Math.round((innerWidth * k) / 8) * 8), h = Math.max(16, Math.round((innerHeight * k) / 8) * 8);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const key = [clock, turn.toFixed(4), lift.toFixed(4), w, h, prints].join(); if (key !== drawn) { scene.draw(clock, view()); drawn = key; } follow(clock); // a stopped picture is not drawn again
}
try {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  scene = createScene(gl, phone ? {} : { grains: 6000, ball: 3, hero: 4, boxes: 9000, near: 700, shadow: 2048, round: 120 });
  scene.print(35, mask); if (still) clock = 13; else if (mask) clock = PRINT;
  requestAnimationFrame((n) => { last = n; frame(n); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
} catch (err) { console.error(err); sorry(); }
