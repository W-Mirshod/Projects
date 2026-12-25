# Day 001: flowers grown from their own code

A bouquet drawn letter by letter from the code that makes it. As the code scrolls, each flower grows out of its own lines.

Live at [day001.mirshod.uz](https://day001.mirshod.uz)

- Drag to turn the vase.
- Scroll over the code to grow the flowers or send them back.
- Tap a flower to scatter it.
- Type a name to put it on the vase, then copy the link. Links look like `/?to=Amina`.

## Run it

The page is plain HTML and WebGL with no build step. Serve this folder with any web server:

```
python3 -m http.server
```

The bouquet itself is the short script called `recipe` in `index.html`. Change a colour, a size or a petal there and the flowers and the code on screen both change.

## Make the video

The video is drawn by the page's own code, with sound made in `tools/sound.mjs`. It needs Node 22 and ffmpeg. On a machine with no screen, put `xvfb-run -a` in front.

```
npm install
npm run video
```

It writes `out/day001.mp4`, a 16 second loop at 1080x1920.

## Fonts

JetBrains Mono and Young Serif, both under the SIL Open Font License. The licences are in `fonts/`.
