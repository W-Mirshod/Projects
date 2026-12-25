// Runs the page's own scripts in Node, so the video shows exactly what the page draws.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export function openStage(w, h, { over = 2, options = {} } = {}) {
  const f = (n, a) => GlobalFonts.registerFromPath(path.join(root, 'fonts', n), a);
  f('jetbrains-mono-latin-600-normal.woff2', 'JetBrains Mono'); for (const n of ['latin', 'latin-ext', 'cyrillic']) f(`onest-${n}-500-normal.woff2`, 'Onest');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), script = (id) => html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))[1];
  const gl = createRequire(import.meta.url)('gl')(w * over, h * over, { preserveDrawingBuffer: true, premultipliedAlpha: true }); if (!gl) throw new Error('No WebGL here. Run it with xvfb-run.');
  gl.getExtension('OES_element_index_uint');
  const words = createCanvas(w, h), ctx = words.getContext('2d');
  const make = new Function('gl', 'ctx', 'newCanvas', 'recipeText', 'options', `${script('engine')}\n${script('recipe')}\nreturn { b: createBouquet(gl, ctx, readRecipe(recipeText), newCanvas, options), smooth, mix, clamp };`);
  const { b, ...tools } = make(gl, ctx, (x, y) => createCanvas(x, y), script('recipe'), options), raw = new Uint8Array(w * h * 4 * over * over), out = Buffer.alloc(w * h * 4);
  return { b, ...tools, frame(o) {
    b.draw({ w, h, ...o }); gl.readPixels(0, 0, w * over, h * over, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    const under = ctx.getImageData(0, 0, w, h).data, n = over * over, W = w * over;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, bl = 0, a = 0; for (let j = 0; j < over; j++) { let i = ((h * over - 1 - (y * over + j)) * W + x * over) * 4; for (let k = 0; k < over; k++, i += 4) { r += raw[i]; g += raw[i + 1]; bl += raw[i + 2]; a += raw[i + 3]; } }
      const q = (y * w + x) * 4, t = 1 - a / n / 255; out[q] = Math.min(255, r / n + under[q] * t); out[q + 1] = Math.min(255, g / n + under[q + 1] * t); out[q + 2] = Math.min(255, bl / n + under[q + 2] * t); out[q + 3] = 255;
    }
    return out;
  }, png(o) { const d = this.frame(o), c = createCanvas(w, h), x = c.getContext('2d'), im = x.createImageData(w, h); im.data.set(d); x.putImageData(im, 0, 0); return c.toBuffer('image/png'); } };
}
