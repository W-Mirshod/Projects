// npm run video  makes out/day001-phone-2k.mp4 (1440 x 2560), a 1080 x 1920 copy and preview.jpg from the page itself. Needs ffmpeg and, on a machine with no screen, xvfb-run.
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStage } from './stage.mjs';
import { writeSound } from './sound.mjs';
import { T, FPS, W, H, moment, SITE } from './story.mjs';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), out = path.join(root, 'out'), tmp = path.join(out, 'tmp'), total = T * FPS, [, me, job, a, z] = process.argv;
const still = (list, make) => { for (const x of list) make(x); };
if (job === 'part') { // frames a to z, kept without loss
  const s = openStage(W, H), ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', FPS, '-i', '-', '-c:v', 'libx264rgb', '-preset', 'ultrafast', '-qp', '0', path.join(tmp, a.padStart(5, '0') + '.mkv')].map(String), { stdio: ['pipe', 'inherit', 'inherit'] });
  let name = 'for you'; for (let i = +a; i < +z; i++) { const m = moment(i / FPS, s.b); if (m.name !== name) s.b.setName(name = m.name); if (!ff.stdin.write(Buffer.from(s.frame(m)))) await once(ff.stdin, 'drain'); }
  ff.stdin.end(); await once(ff, 'close'); process.exit(ff.exitCode);
} else if (job === 'frames') { // node tools/video.mjs frames 0,3.5,9  writes single frames to look at
  fs.mkdirSync(out, { recursive: true }); const s = openStage(W, H); still(a.split(',').map(Number), (t) => { const m = moment(t, s.b); s.b.setName(m.name); fs.writeFileSync(path.join(out, `frame-${t}.png`), s.png(m)); }); process.exit();
} else {
  fs.mkdirSync(tmp, { recursive: true });
  const p = openStage(1200, 630, { options: { fine: 0.8 } }); fs.writeFileSync(path.join(tmp, 'preview.png'), p.png({ at: p.b.LAST, turn: 0.1, time: 5 })); writeSound(p.b, path.join(tmp, 'sound.wav'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(tmp, 'preview.png'), '-q:v', '3', path.join(root, 'preview.jpg')]);
  const n = Math.min(8, os.cpus().length), cut = (i) => Math.round((total * i) / n);
  const codes = await Promise.all(Array.from({ length: n }, (_, i) => once(spawn(process.execPath, [me, 'part', cut(i), cut(i + 1)].map(String), { stdio: 'inherit' }), 'close')));
  if (codes.some(([c]) => c)) throw new Error('A part of the video failed.');
  fs.writeFileSync(path.join(tmp, 'parts.txt'), Array.from({ length: n }, (_, i) => `file '${String(cut(i)).padStart(5, '0')}.mkv'`).join('\n'));
  // the format Instagram asks for: H.264, closed groups of frames, index at the front, no edit list
  const make = (name, more, rate) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-i', path.join(tmp, 'parts.txt'), '-i', path.join(tmp, 'sound.wav'), '-vf', `${more}scale=out_color_matrix=bt709:out_range=tv,format=yuv420p`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-aq-mode', '3', '-maxrate', rate, '-bufsize', rate, '-profile:v', 'high', '-g', FPS * 2, '-bf', 0, '-flags', '+cgop', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-r', FPS, '-c:a', 'aac', '-b:a', '128k', '-ar', 48000, '-t', T, '-use_editlist', 0, '-movflags', '+faststart', '-map_metadata', -1, path.join(out, name)].map(String));
  make('day001-phone-2k.mp4', '', '24M'); make('day001-phone-1080.mp4', 'scale=1080:1920:flags=lanczos,', '18M');
  fs.rmSync(tmp, { recursive: true }); console.log(`Both videos are in out/ (${T} s). They show ${SITE}.`); process.exit();
}
