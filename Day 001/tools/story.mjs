// What happens in the video, second by second. The last frame runs into the first one.
export const T = 16, FPS = 30, W = 1080, H = 1920;
const TAU = Math.PI * 2, clamp = (x) => Math.min(1, Math.max(0, x)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const HOOK = 'Watch this code\nturn into flowers', TURN = 'Put any name\non the vase', SITE = 'day001.mirshod.uz';
const UNDO = [1.35, 2.35], GROW = [2.35, 12.3], BEGIN = 3, START = 16.6; // the vase is finished by line 16 and stays
// typed on the vase: [when, text]
export const typed = (() => {
  const out = []; let t = 12.95, now = 'you';
  for (const [name, hold] of [['Mom', 0.6], ['Amina', 0.6], ['you', 0]]) {
    while (now) { now = now.slice(0, -1); out.push([t, 'for ' + now]); t += 0.05; }
    for (const ch of name) { now += ch; out.push([t, 'for ' + now]); t += 0.085; }
    t += hold;
  }
  return out;
})();
export function lineAt(t, last) { return t < UNDO[0] ? last : t < UNDO[1] ? last + (START - last) * ease(...UNDO, t) : Math.min(last, START + (last - START) * clamp((t - GROW[0]) / (GROW[1] - GROW[0]))); }
export const whenLine = (n, last) => GROW[0] + ((n - START) / (last - START)) * (GROW[1] - GROW[0]);
export function moment(t, b) {
  const at = lineAt(t, b.LAST), end = b.ROUND + BEGIN, growing = t >= UNDO[1];
  const second = ease(12.35, 12.75, t) * (1 - ease(15.3, 15.6, t)), first = t < 14 ? 1 - ease(12.05, 12.35, t) : ease(15.55, 15.9, t);
  return {
    at, reel: true, naming: t > 12.8 && t < 15.7, scroll: growing ? Math.min(at, end) : BEGIN + (START - BEGIN) * ease(...UNDO, t), name: typed.findLast(([when]) => when <= t)?.[1] ?? 'for you',
    turn: 0.55 * Math.sin(TAU * ease(0.4, 13.2, t)) + 0.09 * Math.sin((TAU * 2 * t) / T), tilt: 0.17 + 0.05 * Math.sin((TAU * t) / T + 1), sway: 0.014 * Math.sin((TAU * 4 * t) / T), time: 0,
    zoom: 0.97 + 0.02 * Math.exp(-(((t - 12.7) / 0.35) ** 2)), headline: [[HOOK, first], [TURN, second]], tag: SITE, tagAlpha: 1 - ease(1.3, 1.6, t) * (1 - ease(12.2, 12.6, t)),
  };
}
