import { createScene, TINTS } from './sky.js';
import { LOOP, HITS, FULL, LAYERS, WORDS, SHOWN, film, count, pieces, place } from './story.js';

const $ = (id) => document.getElementById(id), canvas = $('scene'), code = $('code'), say = $('say'), read = $('read'), total = document.querySelector('#count b');
const phone = matchMedia('(pointer: coarse)').matches, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; }, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const color = (k) => TINTS[k].map((x) => Math.round(255 * Math.sqrt(clamp(x, 0, 1)))).join(' ');

// the panel: the real lines of this page's code, once round for every loop
const rows = [], starts = [];
async function panel() {
  const files = [...new Set(SHOWN.map(([f]) => f))], texts = Object.fromEntries(await Promise.all(files.map(async (f) => [f, await (await fetch(f)).text()])));
  for (const part of pieces(texts)) {
    starts.push([rows.length, part.length]);
    for (const line of [...part, '']) {
      const row = document.createElement('span'), at = line.indexOf('//'), work = at < 0 ? line : line.slice(0, at);
      for (const bit of work.split(/((?<![\w.])\d*\.?\d+\.?(?!\w)|\b(?:float|vec[234]|int|if|return|const|function|export|pow|exp|sqrt|clamp|cos|sin)\b)/)) row.append(/^[\d.]+$/.test(bit) && /\d/.test(bit) ? Object.assign(document.createElement('i'), { textContent: bit }) : /^(float|vec[234]|int|if|return|const|function|export|pow|exp|sqrt|clamp|cos|sin)$/.test(bit) ? Object.assign(document.createElement('b'), { textContent: bit }) : bit);
      if (at >= 0) row.append(Object.assign(document.createElement('em'), { textContent: line.slice(at) }));
      code.append(row); rows.push(row);
    }
  }
}
let touched = -1e9, lit = -1;
for (const e of ['pointerdown', 'wheel', 'keydown']) code.addEventListener(e, () => { touched = performance.now(); }, { passive: true });
function follow(t, jump) {
  const p = place(t), [from, many] = starts[Math.min(starts.length - 1, Math.floor(p))], line = Math.min(rows.length - 1, Math.floor(from + (p % 1) * many));
  if (line !== lit) { rows.forEach((r, i) => r.classList.toggle('on', Math.abs(i - line) < 2)); lit = line; }
  if (performance.now() - touched > 5000) { const goal = Math.max(0, rows[line].offsetTop - rows[0].offsetTop - code.clientHeight * 0.3), way = goal - code.scrollTop; code.scrollTop += jump || Math.abs(way) > 900 ? way : way * 0.06; }
}

// one layer alone: the film stops at the moment that shows it best
const NAMES = ['Station', 'Internet', 'Low orbit', 'GPS', 'Far out'], BEST = [1.1, 5.1, 7.7, 10.4, 12.9], PACE = [0.25, 1.6, 2.2, 6, 12];
let clock = 0, alone = -1, held = null, idle = -1e9, turn = 0, lift = 0, late = 0, looking = false; const show = [1, 1, 1, 1, 1];
const buttons = NAMES.map((name, k) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: name }); b.setAttribute('aria-pressed', 'false'); b.style.setProperty('--dot', color(k));
  b.addEventListener('click', () => { alone = alone === k ? -1 : k; looking = false; if (alone < 0) idle = -1e9; else { turn = 0; lift = 0; } $('hint').style.opacity = 0; buttons.forEach((x, i) => x.setAttribute('aria-pressed', String(i === alone))); if (still) { settle(); draw(true); } });
  $('layers').append(b); return b;
});
const settle = () => { clock = alone < 0 ? 12.9 : BEST[alone]; show.forEach((_, i) => { show[i] = alone < 0 || alone === i ? 1 : 0; }); };
const grab = () => { looking = true; clock = film(clock); idle = performance.now(); $('hint').style.opacity = 0; };
canvas.addEventListener('pointerdown', (e) => { grab(); held = [e.clientX, e.clientY, turn, lift]; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { if (!held) return; idle = performance.now(); turn = held[2] - (e.clientX - held[0]) / Math.min(innerWidth, 900) * 3; lift = clamp(held[3] + (e.clientY - held[1]) * 0.004, -1.2, 1.2); if (still) draw(true); });
for (const e of ['pointerup', 'pointercancel']) canvas.addEventListener(e, () => { held = null; idle = performance.now(); });
canvas.addEventListener('keydown', (e) => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!k) return; e.preventDefault(); grab(); turn += k[0] * 0.09; lift = clamp(lift + k[1] * 0.07, -1.2, 1.2); if (still) draw(true); });

function tell() {
  const k = alone >= 0 ? alone : HITS.findLastIndex((h) => film(clock) >= h), hit = Math.max(...[...HITS, FULL].map((h) => Math.exp(-((clock - h + LOOP) % LOOP) * 3)));
  const w = alone >= 0 ? WORDS[alone] : looking && !still ? WORDS[Math.max(0, k)] : WORDS.find(([a, b]) => clock >= a && clock < b);
  put(say, w ? (alone >= 0 ? w[2].replace('+ ', '').replace('Everything above you', 'The space station') : w[2]) : ''); put(read, w ? (alone === 0 ? '250 miles up, once round every 93 minutes' : w[3]) : '');
  put(total, (alone >= 0 ? LAYERS[alone].many : count(clock)).toLocaleString('en-US'));
  document.body.style.setProperty('--tint', color(Math.max(0, k))); document.body.style.setProperty('--hit', alone >= 0 || looking ? 1 : hit.toFixed(2));
}
let size = phone ? 0.55 : 0.8, slow = 0, fast = 0, frames = 0, last = 0, scene;
function draw(jump) {
  const dpr = Math.min(devicePixelRatio || 1, 2.5), k = Math.min(1, 1700 / Math.max(innerWidth, innerHeight) / dpr) * dpr * (0.35 + 0.65 * size), w = Math.round(innerWidth * k / 8) * 8, h = Math.round(innerHeight * k / 8) * 8;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  scene.draw(clock, { w, h, turn, lift, late, only: show }); tell(); follow(clock, jump);
}
function step(dt, now) {
  show.forEach((x, i) => { const to = alone < 0 || alone === i ? 1 : 0; show[i] = x + clamp(to - x, -dt * 1.6, dt * 1.6); });
  if (held) idle = now;
  if (alone >= 0) { clock = film(clock); const way = BEST[alone] - clock; clock += Math.sign(way) * Math.min(Math.abs(way), dt * (0.6 + 2.4 * Math.abs(way))); late += dt * PACE[alone]; return; }
  if (looking && now - idle < 5000) { late += dt * PACE[Math.max(0, HITS.findLastIndex((h) => clock >= h))]; return; }
  // everything goes back to its place, and the film goes on
  looking = false; const k = 1 - Math.exp(-dt * 3.2); turn -= turn * k; lift -= lift * k; late -= late * k; if (Math.abs(turn) + Math.abs(lift) + late * 0.01 < 0.02) clock = (clock + dt) % LOOP; else if (Math.abs(turn) < 0.4 && late < 6) clock = (clock + dt * 0.5) % LOOP;
}
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden) { last = now; return; }
  const took = now - last; last = now; step(Math.min(0.1, took / 1000), performance.now());
  // as sharp as this phone or computer can keep smooth
  if (++frames > 20) { if (took > 38) { slow++; fast = 0; } else if (took < 19) { fast++; slow = Math.max(0, slow - 1); } if (slow > 12 && size > 0.12) { size *= 0.82; slow = 0; frames = 0; } else if (fast > 240 && size < 1) { size = Math.min(1, size * 1.08); fast = 0; } }
  draw();
}
const picture = async (name) => { const i = new Image(); i.src = `img/${name}.webp`; await i.decode(); return i; };
try {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('No WebGL 2 here.');
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
  const [day, night] = await Promise.all([picture('day'), picture('night'), panel()]);
  scene = createScene(gl, { pictures: { day, night }, weather: phone ? 2048 : 4096, shade: phone ? 1024 : 2048 });
  // with reduced motion: one still view of the full sky, and the layers and the turning still work by hand
  if (still) { settle(); draw(true); addEventListener('resize', () => draw(true)); }
  else requestAnimationFrame((n) => { last = n; frame(n); });
} catch (e) { console.error(e); $('sorry').hidden = false; document.querySelector('main').hidden = true; $('top').hidden = true; }
