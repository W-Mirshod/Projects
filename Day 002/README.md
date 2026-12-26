# Day 002: a whale above the clouds

A glowing whale breaks out of a sea of clouds at sunset. When it dives, the sparks it leaves behind write a name in the sky. There are no pictures, models or video files here: every shape, cloud and light is drawn live by code, with no libraries.

Live at [day002.mirshod.uz](https://day002.mirshod.uz)

- Type a name, then copy the link and send it. Links look like `/?to=Emma`.
- Drag to look around, or use the arrow keys.
- The code at the bottom is the code that draws the scene. The lines light up as you go, and you can scroll through them.
- The page draws fewer cloud details on slower phones, so it stays smooth.

## Run it

There is no build step. Serve this folder with any web server:

```
python3 -m http.server
```

## How it works

| File | What it does |
| --- | --- |
| `shaders.js` | The whale's body, light, sparks and clouds, in GLSL. The panel shows lines from this file. |
| `whale.js` | Draws one moment of the 13 second loop with WebGL 2. |
| `story.js` | Says when things happen, and turns a name into points. |
| `page.js` | The name box, the link, looking around and the code panel. |

- **The whale** is one formula: a ring that changes its size from nose to tail, moved along a wave.
- **The clouds** are drawn by walking along a ray for every point on the screen and adding up mist, light and shadow. The whale lights them from inside.
- **The name** is written on a small hidden canvas first. Thousands of sparks then fly to points inside its letters.

It needs a browser with WebGL 2. If the scene can't be drawn, the page shows a picture instead.

## Thanks

- Fonts: Geologica and JetBrains Mono, SIL Open Font License, licences in `fonts/`.
