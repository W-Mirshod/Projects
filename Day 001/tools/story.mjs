// What happens in the video, second by second. The last frame runs into the first one.
export const T = 16, FPS = 30, W = 1440, H = 2560;
const TAU = Math.PI * 2, clamp = (x) => Math.min(1, Math.max(0, x)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const HOOK = 'Watch this code\nturn into flowers', TURN = 'Put any name on the vase', NOTE = 'with love, line by line', SITE = 'day001.mirshod.uz';
export const GO = 1, DONE = 10.3, BACK = 14.7; // the camera starts back, the last flower is open, the camera returns
export const NOTES = [10.5, 11.8];
// typed on the vase: [when, text]
export const typed = (() => {
  const out = []; let t = 12.1, now = 'you';
  for (const [name, hold] of [['Mom', 0.55], ['Amina', 0.55], ['you', 0]]) {
    while (now) { now = now.slice(0, -1); out.push([t, 'for ' + now]); t += 0.045; }
    for (const ch of name) { now += ch; out.push([t, 'for ' + now]); t += 0.075; }
    t += hold;
  }
  return out;
})();
// speeds up for a second, reads evenly, slows down for a second
const way = (t) => { const L = DONE - GO, x = Math.min(L, Math.max(0, t - GO)); return (x < 1 ? (x * x) / 2 : x < L - 1 ? x - 0.5 : L - 1 - (L - x) ** 2 / 2) / (L - 1); };
export const lineAt = (t, b) => t < BACK ? b.OPEN + (b.LAST - b.OPEN) * way(t) : b.LAST + (b.OPEN - b.LAST) * ease(BACK, T, t);
export function whenLine(n, b) { let a = GO, z = DONE; for (let i = 0; i < 30; i++) { const m = (a + z) / 2; if (lineAt(m, b) < n) a = m; else z = m; } return a; }
export function moment(t, b) {
  const at = lineAt(t, b), late = t > DONE + 0.4, home = b.OPEN + b.ROUND;
  return {
    at, reel: true, lap: late ? 1 : 0, naming: t > 11.9 && t < BACK, scroll: late ? b.LAST + (home - b.LAST) * ease(DONE + 0.4, 11.9, t) : at, name: typed.findLast(([when]) => when <= t)?.[1] ?? 'for you', time: t,
    turn: 0.42 * Math.sin(TAU * ease(0.6, 11.6, t)) + 0.08 * Math.sin((TAU * 2 * t) / T), tilt: 0.2 + 0.04 * Math.sin((TAU * t) / T + 1), sway: 0.012 * Math.sin((TAU * 4 * t) / T),
    headline: [[HOOK, t < 8 ? 1 - ease(3.8, 4.5, t) : ease(15.3, 15.85, t)], [TURN, ease(11.7, 12.1, t) * (1 - ease(14.6, 14.95, t))]],
    note: [NOTE, clamp((t - NOTES[0]) / (NOTES[1] - NOTES[0])), t > NOTES[0] - 0.2 ? 1 - ease(14.6, 14.95, t) : 0], glow: 1 + 0.9 * ease(DONE, DONE + 0.6, t) * (1 - ease(DONE + 0.7, DONE + 2.4, t)),
  };
}
