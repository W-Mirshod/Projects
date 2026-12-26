// When things happen in the 13 second loop, for the page and for the video.
import { LOOP } from './whale.js';
export const NAME = [7.6, 13.3]; // the name starts to form, and has drifted away
export const show = (t) => { let u = t - NAME[0]; if (u < 0) u += LOOP; return u > NAME[1] - NAME[0] ? 0 : u < 2.6 ? (u / 2.6) : u < 4 ? 1 : 1 + ((u - 4) / 1.7) * 1.02; };
export const plan = (t, w, h, ratio) => { const wide = w > h, bw = Math.min(wide ? 0.9 : 1.62, (ratio * 0.31 * h * (wide ? 1.15 : 1)) / w), bh = (bw * w) / ratio / h; return { show: show(t), box: [wide ? 0.3 : 0, wide ? 0.72 : 0.71, bw, bh] }; };
// which chapter of the code is at work, as a place in the list: 0 to 4
export const place = (t) => { const at = [[0, 0], [3.2, 1], [6, 2], [8.6, 3], [LOOP, 4]]; for (let i = 1; i < at.length; i++) if (t <= at[i][0]) return at[i - 1][1] + (t - at[i - 1][0]) / (at[i][0] - at[i - 1][0]); return 0; };
// write a name on a small hidden canvas and scatter points over its letters
export function letters(text, canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })) {
  const size = 220; let c = canvas(8, 8), x = c.getContext('2d'); const font = `300 ${size}px Geologica, system-ui, sans-serif`; x.font = font;
  const w = Math.ceil(x.measureText(text).width) + 40, h = Math.round(size * 1.5); c = canvas(w, h); x = c.getContext('2d', { willReadFrequently: true }); x.font = font; x.textBaseline = 'middle'; x.lineWidth = 3; x.fillText(text, 20, h / 2); x.strokeText(text, 20, h / 2);
  const d = x.getImageData(0, 0, w, h).data, on = []; for (let i = 3; i < d.length; i += 4) if (d[i] > 110) on.push(i >> 2);
  const n = Math.min(14000, Math.round(on.length * 0.42)), points = new Float32Array(n * 2); let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { const p = on[Math.floor(rnd() * on.length)]; points[i * 2] = ((p % w) + rnd()) / w - 0.5; points[i * 2 + 1] = 0.5 - (Math.floor(p / w) + rnd()) / h; }
  return { points, ratio: w / h };
}
