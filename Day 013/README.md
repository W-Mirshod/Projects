# Day 013: neon rain street

A narrow street at night, full of neon, in the rain. The view sinks to a puddle, turns over and goes through it, and comes out in the street that was its reflection. There are no pictures, models or video files here: every house, sign, raindrop and ripple is drawn live by code, with no libraries. The signs are written in an alphabet made up for this street.

Live at [day013.mirshod.uz](https://day013.mirshod.uz)

- Type your name and it lights up on the board over the street, and upside down in the puddles. The link you copy opens the street with that name.
- Drag to look around, or use the arrow keys.
- The code at the bottom is the code that draws the scene. The lines light up as you go, and you can scroll through them.
- The page draws a smaller picture on slower phones, so it stays smooth.

## Run it

There is no build step. Serve this folder with any web server:

```
python3 -m http.server
```

## How it works

| File | What it does |
| --- | --- |
| `shaders.js` | The houses, glass tubes, water, rain and wet air, in GLSL. Most of the code in the panel comes from here. |
| `neon.js` | The made-up letters, the letters for your name, and the crane, the bowl, the fish and the other signs. |
| `street.js` | Builds the street: houses, windows, shops, cables and signs. |
| `scene.js` | Draws one moment of the 12.8 second loop with WebGL 2. |
| `story.js` | Says when things happen: the dive, the rain that almost stops, the signs that blink. |
| `page.js` | Your name, looking around and the code panel. |

- **The puddles** show the street drawn a second time, upside down. Every ripple bends the look a little and picks another point of that picture.
- **The dive** works because a reflection is the same street the other way up. At the moment the view touches the water, the two halves of the picture match, and the half rings of neon become whole circles. After that, the reflection is the street.
- **The loop** has no cut. Every second stretch of the street is the mirror image of the one before, so after one dive everything is back where it started.
- **The rooms** behind the windows are not there. Each pixel works out which wall of an imaginary room it would see.
- **The glow** in the air is added up along each line of sight for the 26 nearest lights.

It needs a browser with WebGL 2. If the scene can't be drawn, the page shows a picture instead.

## Thanks

- Fonts: DM Mono and Tilt Neon, SIL Open Font License, licenses in `fonts/`.
