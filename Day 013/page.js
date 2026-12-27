import { createStreet } from './scene.js';
import { chapters } from './shaders.js';
import { LOOP, place } from './story.js';

const $ = (id) => document.getElementById(id), canvas = $('scene'), code = $('code'), word = $('word'), share = $('share');
const phone = matchMedia('(pointer: coarse)').matches, still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// the panel: real lines from the code, once round for every loop
const rows = [], KEYS = /^(float|vec[23]|for|return|const|function|fract|length|exp|sin|cos|sqrt|abs|max|dot|mix|hash3?|floor|atan|reflect|normalize|smoothstep|pow|textureLod|Math)$/;
for (const c of chapters) {
  c.at = rows.length;
  for (const text of [...c.lines, '']) {
    const row = document.createElement('span');
    if (text.trim().startsWith('//')) { row.className = 'note'; row.textContent = text; }
    else for (const part of text.split(/((?<![\w.])\d*\.?\d+\.?(?!\w)|[A-Za-z]\w*)/)) { const tag = KEYS.test(part) ? 'b' : /^[.\d]*\d[.\d]*$/.test(part) ? 'i' : ''; row.append(tag ? Object.assign(document.createElement(tag), { textContent: part }) : part); }
    code.append(row); rows.push(row);
  }
}
let touched = -1e9, lit = -1;
for (const e of ['pointerdown', 'wheel', 'keydown']) code.addEventListener(e, () => { touched = performance.now(); }, { passive: true });
function follow(t) {
  const p = place(t), c = chapters[Math.min(chapters.length - 1, Math.floor(p))], line = Math.min(rows.length - 1, Math.floor(c.at + (p % 1) * c.lines.length));
  if (line !== lit) { rows.forEach((r, i) => r.classList.toggle('on', Math.abs(i - line) < 2)); lit = line; }
  if (performance.now() - touched > 5000) { const goal = Math.max(0, rows[line].offsetTop - rows[0].offsetTop - code.clientHeight * 0.3); code.scrollTop += Math.abs(goal - code.scrollTop) > 900 ? goal - code.scrollTop : (goal - code.scrollTop) * 0.06; }
}

// your name, on the board over the street
const BOARD = 1.9, clean = (s) => s.normalize('NFD').toUpperCase().replace(/[^A-Z0-9 '.!&-]/g, '').slice(0, 12);
const read = () => { try { return clean(decodeURIComponent(location.hash.slice(1))).trim(); } catch { return ''; } };
let clock = still ? 8 : 0, last = 0, turn = 0, lift = 0, speed = 0, held = null, size = phone ? 0.6 : 0.8, slow = 0, fast = 0, frames = 0, wait = 0, street;
function write(name, go = true) {
  street.write(name.trim()); share.hidden = !name.trim(); share.textContent = 'Copy link';
  history.replaceState(null, '', name.trim() ? `#${encodeURIComponent(name.trim())}` : location.pathname + location.search);
  if (go) { clock = BOARD; wait = still ? 0 : 1.6; } if (still) show(); // go to where the board can be read, and stay a moment
}
word.addEventListener('input', () => { const name = clean(word.value); if (name !== word.value.toUpperCase()) word.value = name; write(name); });
$('sign').addEventListener('submit', (e) => { e.preventDefault(); word.blur(); });
share.addEventListener('click', async () => { try { await navigator.clipboard.writeText(location.href); share.textContent = 'Copied'; } catch { share.textContent = 'Copy it from the address bar'; } });
addEventListener('hashchange', () => { word.value = read(); write(word.value); });

// look around
const limit = () => { turn = Math.max(-0.9, Math.min(0.9, turn)); lift = Math.max(-0.35, Math.min(0.6, lift)); };
canvas.addEventListener('pointerdown', (e) => { word.blur(); held = [e.clientX, e.clientY, turn, lift]; canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); });
canvas.addEventListener('pointermove', (e) => { if (!held) return; turn = held[2] - (e.clientX - held[0]) * 0.004; lift = held[3] + (e.clientY - held[1]) * 0.003; limit(); if (still) show(); });
for (const e of ['pointerup', 'pointercancel']) canvas.addEventListener(e, () => { held = null; canvas.classList.remove('held'); });
canvas.addEventListener('keydown', (e) => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!k) return; e.preventDefault(); if (still) turn += k[0] * 0.08; else speed += k[0] * 0.9; lift += k[1] * 0.08; limit(); if (still) show(); });

function show() {
  const dpr = Math.min(devicePixelRatio || 1, 2.5), k = Math.min(1, 1600 / Math.max(innerWidth, innerHeight) / dpr) * dpr * (0.35 + 0.65 * size), w = Math.round(innerWidth * k / 8) * 8, h = Math.round(innerHeight * k / 8) * 8;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  street.draw(clock, { w, h, turn, lift });
}
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden) { last = now; return; }
  const took = now - last, dt = Math.min(0.1, took / 1000); last = now;
  // while you type, the street almost stands still
  const typing = document.activeElement === word && word.value; wait = typing ? 1.6 : Math.max(0, wait - dt); clock = (clock + dt * (wait > 0 ? 0.12 : 1)) % LOOP; if (typing && clock > BOARD + 0.35) clock = BOARD + 0.35;
  turn += speed * dt; speed *= 0.92; limit(); if (!held) { turn *= 1 - dt * 0.7; lift *= 1 - dt * 0.7; }
  // as sharp as this phone or computer can keep smooth
  if (++frames > 20) { if (took > 38) { slow++; fast = 0; } else if (took < 19) { fast++; slow = Math.max(0, slow - 1); } if (slow > 12 && size > 0.12) { size *= 0.82; slow = 0; frames = 0; } else if (fast > 240 && size < 1) { size = Math.min(1, size * 1.08); fast = 0; } }
  show(); follow(clock);
}
const sorry = () => { $('sorry').hidden = false; document.querySelector('main').hidden = true; };
try {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }), name = word.value = read();
  street = createStreet(gl, { drops: phone ? 3500 : 8000, lamps: phone ? 16 : 26, name }); share.hidden = !name;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
  // with reduced motion: one still view, which can be turned and written on
  if (still) { if (name) clock = BOARD; const go = () => { show(); follow(clock); code.scrollTop = rows[lit].offsetTop - rows[0].offsetTop - code.clientHeight * 0.3; }; go(); addEventListener('resize', go); }
  else requestAnimationFrame((n) => { last = n; frame(n); });
} catch (e) { console.error(e); sorry(); }
