import { createPlanet } from './planet.js';
import { chapters } from './panel.js';
import { LOOP, power, place, words } from './story.js';

const $ = (id) => document.getElementById(id), canvas = $('scene'), code = $('code'), say = $('say'), grow = $('grow'), back = $('back'), news = $('news'), main = document.querySelector('main');
const phone = matchMedia('(pointer: coarse)').matches, still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// the panel: the page's own code, once round for every loop
const rows = [], starts = [], KEY = /\b(float|int|vec2|vec3|vec4|mat3|for|return|const|function|unit|cross|add|sin|abs|length|exp|mix|max|min|dot|step|smoothstep|textureLod)\b|(?<![\w.])\d*\.?\d+\.?(?!\w)/g;
for (const lines of chapters) {
  starts.push(rows.length);
  for (const text of [...lines, '']) {
    const row = document.createElement('span'); let at = 0;
    if (text.trim().startsWith('//')) { row.className = 'note'; row.textContent = text; }
    else { for (const m of text.matchAll(KEY)) { row.append(text.slice(at, m.index), Object.assign(document.createElement(/[\d.]/.test(m[0][0]) ? 'i' : 'b'), { textContent: m[0] })); at = m.index + m[0].length; } row.append(text.slice(at)); }
    code.append(row); rows.push(row);
  }
}
let touched = -1e9, lit = -1;
for (const e of ['pointerdown', 'wheel', 'keydown']) code.addEventListener(e, () => { touched = performance.now(); }, { passive: true });
function follow(t, jump) {
  const p = place(t), c = Math.min(chapters.length - 1, Math.floor(p)), line = Math.min(rows.length - 1, Math.floor(starts[c] + (p - c) * chapters[c].length));
  if (line !== lit) { rows.forEach((r, i) => r.classList.toggle('on', Math.abs(i - line) < 2)); lit = line; }
  if (performance.now() - touched > 5000) { const way = Math.max(0, rows[line].offsetTop - rows[0].offsetTop - code.clientHeight * 0.3) - code.scrollTop; code.scrollTop += jump || Math.abs(way) > 700 ? way : way * 0.06; }
}
let said = ''; const speak = (a = '', b = '') => { if (said === a + b) return; said = a + b; say.classList.toggle('on', !!a); if (a) say.replaceChildren(a, ...(b ? [document.createElement('br'), b] : [])); };

// your planet: every number grows its own world, and the address keeps the number
let mine = null, busy = 0; const HOME = 0.2, READY = 12.6, wanted = () => { const n = Math.floor(Number(new URLSearchParams(location.search).get('planet'))); return n >= 1 && n <= 9999 ? n : 0; };
function swap(n) {
  if (busy) return; canvas.classList.add('dark');
  busy = setTimeout(() => {
    busy = 0; scene.plant(n || 14); mine = n ? { n, t: still ? READY : 2.6, clock: 0 } : null; turn = lift = speed = 0; if (!n && !still) clock = 0;
    history.replaceState(null, '', n ? `?planet=${n}` : location.pathname); back.hidden = !n; news.textContent = n ? `Planet ${n}` : ''; canvas.classList.remove('dark'); if (still) go();
  }, still ? 0 : 260);
}
grow.addEventListener('click', () => swap(1 + Math.floor(Math.random() * 9999)));
back.addEventListener('click', () => { grow.focus(); swap(0); });

// look around
let clock = 0, last = 0, turn = 0, lift = 0, speed = 0, held = null, size = phone ? 0.6 : 0.8, slow = 0, fast = 0, frames = 0, scene;
const clamp = (x, a) => Math.max(-a, Math.min(a, x));
canvas.addEventListener('pointerdown', (e) => { held = [e.clientX, e.clientY, turn, lift]; speed = 0; canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); });
canvas.addEventListener('pointermove', (e) => { if (!held) return; const was = turn; turn = held[2] + (e.clientX - held[0]) * 0.006; if (mine) speed = clamp((turn - was) * 30, 4); else turn = clamp(turn, 0.9); lift = clamp(held[3] + (e.clientY - held[1]) * 0.005, 1.1); if (still) go(); });
for (const e of ['pointerup', 'pointercancel']) canvas.addEventListener(e, () => { held = null; canvas.classList.remove('held'); });
canvas.addEventListener('keydown', (e) => { const x = { ArrowLeft: -1, ArrowRight: 1 }[e.key], y = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!x && !y) return; e.preventDefault(); if (still) { turn += (x || 0) * 0.15; lift = clamp(lift + (y || 0) * 0.12, 1.1); go(); } else { speed += (x || 0) * 0.9; lift = clamp(lift + (y || 0) * 0.12, 1.1); } });

function show() {
  const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2.5), k = Math.min(1, 1500 / Math.max(W, H) / dpr) * dpr * (0.35 + 0.65 * size), w = Math.round(W * k / 8) * 8, h = Math.round(H * k / 8) * 8;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  // the part of the window that the panel leaves free
  const wide = W >= H, left = wide ? main.offsetWidth * 0.94 : 0, under = wide ? 0 : code.offsetHeight, fw = W - left, fh = H - under, tall = Math.min(fh, fw / 0.82), low = wide ? 0 : Math.min(40, (fh - tall) / 2 + 24);
  const view = [(left + fw / 2) / W * w, (under + low + fh / 2) / H * h, tall * fw / fh / H * h, tall / H * h], a = HOME + lift;
  const own = mine ? { t: mine.t, clock: mine.clock, turn, seeds: 12.2, camera: { eye: [0, 2.8 * Math.sin(a), 2.8 * Math.cos(a)], to: [0, 0, 0], zoom: 1.0 } } : null;
  scene.draw(clock, { w, h, view, turn, lift, own });
}
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden) { last = now; return; }
  const took = now - last, dt = Math.min(0.1, took / 1000); last = now; clock = (clock + dt) % LOOP;
  if (!held) { turn += speed * dt; speed *= Math.exp(-dt * (mine ? 1.2 : 5)); if (mine) turn += 0.08 * dt; else { turn *= 1 - dt * 0.8; lift *= 1 - dt * 0.6; } }
  // as sharp as this phone or computer can keep smooth
  if (++frames > 20) { if (took > 38) { slow++; fast = 0; } else if (took < 19) { fast++; slow = Math.max(0, slow - 1); } if (slow > 12 && size > -0.2) { size -= 0.14; slow = 0; frames = 0; } else if (fast > 240 && size < 1) { size = Math.min(1, size + 0.08); fast = 0; } }
  if (mine) { mine.t += dt * (mine.t < READY ? 1.5 : 1); mine.clock += dt; speak(`Planet ${mine.n}`); }
  else { const line = words.find(([a, b]) => clock >= a && clock < b); speak(...(line ? line.slice(2) : [])); }
  main.style.setProperty('--glow', (mine ? 0.3 : Math.min(1, power(clock))).toFixed(2)); show(); follow(mine ? Math.min(15.2, mine.t) : clock);
}
const go = () => { if (mine) speak(`Planet ${mine.n}`); else speak('What if a planet', 'grew from a seed?'); show(); follow(clock, true); };
const sorry = () => { $('sorry').hidden = false; main.hidden = true; };
try {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }), n = wanted();
  scene = createPlanet(gl, phone ? { side: 512, seeds: 700, shift: n || 14 } : { side: 1024, seeds: 1500, shift: n || 14 });
  if (n) { mine = { n, t: still ? READY : 2.6, clock: 0 }; back.hidden = false; }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
  // with reduced motion: one still view of the living planet. you can still turn it and grow a new one
  if (still) { clock = 12.1; go(); addEventListener('resize', go); }
  else requestAnimationFrame((n) => { last = n; frame(n); });
} catch (e) { console.error(e); sorry(); }
