import { createFlower } from './flower.js';
import { chapters } from './shaders.js';
import { LOOP, HALF, pair, place } from './story.js';

const $ = (id) => document.getElementById(id), canvas = $('scene'), code = $('code'), to = $('to'), link = document.querySelector('form button');
const phone = matchMedia('(pointer: coarse)').matches, still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// the panel: real lines from the code, once round for every loop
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
let touched = 0, lit = -1;
for (const e of ['pointerdown', 'wheel', 'keydown']) code.addEventListener(e, () => { touched = performance.now(); }, { passive: true });
function follow(t) {
  const p = place(t), c = chapters[Math.min(chapters.length - 1, Math.floor(p))], line = Math.min(rows.length - 1, Math.floor(c.at + (p % 1) * c.lines.length));
  if (line !== lit) { rows.forEach((r, i) => r.classList.toggle('on', Math.abs(i - line) < 2)); lit = line; }
  if (performance.now() - touched > 5000) { const goal = Math.max(0, rows[line].offsetTop - code.offsetTop - code.clientHeight * 0.3); code.scrollTop += Math.abs(goal - code.scrollTop) > 900 ? goal - code.scrollTop : (goal - code.scrollTop) * 0.06; }
}

// the name, from the link or from the box
const clean = (s) => s.replace(/\s+/g, ' ').trim().slice(0, 14);
let name = clean(new URLSearchParams(location.search).get('to') || ''), flower;
to.value = name;
const address = () => `${location.origin}${location.pathname}${name ? `?to=${encodeURIComponent(name)}` : ''}`;

let clock = 0, last = 0, turn = 0, lift = 0, speed = 0, held = null, size = phone ? 0.7 : 0.85, slow = 0, fast = 0, frames = 0;
to.addEventListener('input', () => { name = clean(to.value); history.replaceState(null, '', address()); if (flower) { flower.setFlowers(pair(name)); if (!still && clock > 1) clock = 0; } });
$('gift').addEventListener('submit', async (e) => {
  e.preventDefault(); to.blur(); let said = 'Copied';
  try { if (phone && navigator.share) { await navigator.share({ title: document.title, url: address() }); said = ''; } else await navigator.clipboard.writeText(address()); }
  catch (err) { said = err.name === 'AbortError' ? '' : 'Copy the address above'; }
  if (said) { const was = link.dataset.was ??= link.textContent; link.textContent = said; setTimeout(() => { link.textContent = was; }, 1800); }
});
if (phone && navigator.share) link.textContent = 'Send it';

// a tap: the wind comes now
const blow = () => { const s = clock % HALF; if (!still && s > 0.5 && s < 3.95) clock += 3.95 - s; };

// look around
canvas.addEventListener('pointerdown', (e) => { held = [e.clientX, e.clientY, turn, lift]; canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); });
canvas.addEventListener('pointermove', (e) => { if (!held) return; turn = Math.max(-1.1, Math.min(1.1, held[2] - (e.clientX - held[0]) * 0.004)); lift = Math.max(-0.9, Math.min(2.6, held[3] + (e.clientY - held[1]) * 0.008)); });
canvas.addEventListener('pointerup', (e) => { if (held && Math.hypot(e.clientX - held[0], e.clientY - held[1]) < 8) blow(); });
for (const e of ['pointerup', 'pointercancel']) canvas.addEventListener(e, () => { held = null; canvas.classList.remove('held'); });
canvas.addEventListener('keydown', (e) => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) speed += k * 0.9; else if (e.key === 'Enter' || e.key === ' ') blow(); else return; e.preventDefault(); });

const sorry = () => { $('sorry').hidden = false; document.querySelector('main').hidden = true; };
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden) { last = now; return; }
  const took = now - last, dt = Math.min(0.1, took / 1000); last = now;
  const s = clock % HALF, hold = Math.min(1, Math.max(0, (s - 0.9) * 2)) * Math.min(1, Math.max(0, (3.9 - s) * 3)); // time for a good look while it is open
  if (!still) clock = (clock + dt * (1 - 0.55 * hold)) % LOOP;
  turn += speed * dt; speed *= 0.92; if (!held) { turn *= 1 - dt * 0.7; lift *= 1 - dt * 0.7; }
  // as sharp as this phone or computer can keep smooth
  if (++frames > 20) { if (took > 38) { slow++; fast = 0; } else if (took < 19) { fast++; slow = Math.max(0, slow - 1); } if (slow > 12 && size > 0.22) { size *= 0.84; slow = 0; frames = 0; } else if (fast > 240 && size < 1) { size = Math.min(1, size * 1.08); fast = 0; } }
  const dpr = Math.min(devicePixelRatio || 1, 2.5), k = Math.min(1, 1500 / Math.max(innerWidth, innerHeight) / dpr) * dpr * (0.45 + 0.55 * size), w = Math.round(innerWidth * k / 8) * 8, h = Math.round(innerHeight * k / 8) * 8;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  flower.draw(clock, { w, h, turn, lift }); follow(clock);
}
try {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  flower = createFlower(gl, phone ? { grid: [16, 20], grains: 60000, dust: 2500, shadow: 1024 } : { grid: [28, 38], grains: 260000, dust: 6000, shadow: 2048 });
  flower.setFlowers(pair(name));
  if (still) clock = 2;
  requestAnimationFrame((n) => { last = n; frame(n); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
} catch { sorry(); }
