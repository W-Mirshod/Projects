# Day 035: sand to chip

A grain of sand rises from a beach at sunrise and melts. The silicon in it grows into one crystal, a wire saw cuts the crystal into thin discs, and light prints a chip on a disc, square by square. Then the chip rises like a city, and ends up back on the sand. There are no pictures, models or video files here: everything is drawn live by code, with no libraries.

Live at [day035.mirshod.uz](https://day035.mirshod.uz)

- Press "Draw your own chip", fill some squares and press "Print it". The light prints your drawing and a city rises in its shape. Your drawing gets its own link, like `/?chip=00000030c79efffffffff7fe3fc1f80f0060`, so you can send it to a friend.
- Press a step (Sand, Melt, Slice, Print, Build) to go there.
- Drag to look around, or use the arrow keys. Tap the scene, or press Space, to stop and start it.
- The code at the bottom is the code that draws the scene. The lines light up as they are used, and you can scroll through them.
- The page draws fewer grains on phones, and a smaller picture when a device is slow, so it stays smooth.

## What is true, and what is made simple

- Sand is mostly quartz, which is silicon and oxygen. Real factories start with very pure quartz, because ordinary beach sand holds too much of other things.
- The oxygen is taken out with carbon in a very hot furnace, and the silicon is cleaned several times. The film shows that as one flash.
- The crystal really is pulled slowly out of melted silicon at about 2,570 °F, turning as it goes. It takes days. Here it takes three seconds.
- Many thin wires cut the crystal into discs at once, and the discs are polished until they are mirrors.
- Light shines through a pattern and lenses onto the disc, one square at a time, and the disc moves under it.
- A real chip is built from dozens of printed layers with copper lines on top. Its parts are far too small to see, and the heights here are stretched so that you can see them.

## Run it

There is no build step. Serve this folder with any web server:

```
python3 -m http.server
```

## How it works

| File | What it does |
| --- | --- |
| `story.js` | Says when things happen, how hot the grain is and where the camera is. |
| `shapes.js` | Makes the lists of points: the grains of the beach, and the plan of the chip from a seed or from your drawing. |
| `shaders.js` | The sand, the furnace, the crystal, the light and the city, in GLSL. The code panel shows lines from this file. |
| `scene.js` | Draws one moment of the 16 second loop with WebGL 2. |
| `page.js` | The buttons, the drawing grid, looking around and the code panel. |

- **Every grain** is a ball cut by 12 flat planes. For the first one, the code follows light into the stone, bounces it off the faces inside and finds where it comes out.
- **The glow** follows Planck's law. The code turns a temperature in °F into the color that hot things really have.
- **The rainbows** on the disc come from its fine lines. Each color of light leaves a fine pattern at its own angle, and the code works that angle out.
- **The city** is the same plan that was printed on the disc a moment before.

It needs a browser with WebGL 2. If the scene can't be drawn, the page shows a picture instead.

## Thanks

- Fonts: Big Shoulders Display and Red Hat Mono, SIL Open Font License, licenses in `fonts/`.
