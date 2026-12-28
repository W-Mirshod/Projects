# Day 102: planet seed

A seed cracks open in space. A ball of lava grows out of it, the crust cools into mountains, rain fills the low ground and forests spread from the coasts. Then the living planet lets go of its own seeds, and one of them starts the story again. There are no pictures, models or video files here: everything is drawn live by code, with no libraries.

Live at [day102.mirshod.uz](https://day102.mirshod.uz)

- Press "Grow a new planet" and watch a new world grow. Each one has a number, and the address keeps it, like `?planet=4821`. Open that address anywhere to grow the same planet.
- Drag to turn the planet, or use the arrow keys.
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
| `shaders.js` | The seed, the land, the lava, the sea, the forests, the clouds and the air, in GLSL. |
| `shell.js` | Cuts the shell of the seed into pieces with broken edges. |
| `planet.js` | Draws one moment of the 16 second loop with WebGL 2. |
| `story.js` | Says when things happen and which words show. |
| `panel.js` | Collects the lines for the code panel from the running program. |
| `page.js` | The buttons, turning the planet and the code panel. |

- **The land** is layered noise, worked out once for every planet and kept on the six sides of a cube. Steep places get less of the small detail, which looks like land worn down by rain.
- **The lava** follows a map of cracks. The hotter the planet, the wider they stand open. High ground cools first, so the last lava runs through the valleys.
- **The sea** rises to one level everywhere, and gets darker where the water is deep.
- **The forests** start at the coasts and in the valleys. Every point has its own time of arrival, so life spreads in branches and not as a circle.
- **The air** is a thin layer that scatters blue light more than red, the same reason our own sky is blue.
- **The loop.** The camera flies up to one of the seeds that the planet sends out. The closer it gets, the larger the seed looks, until it fills the picture exactly as in the first moment.

The planet is a picture of an idea and not a model of a real one. Real planets take millions of years to cool, and the mountains and trees here are far too large for a world this size, so that you can see them.

It needs a browser with WebGL 2. If the scene can't be drawn, the page shows a picture instead.

## Thanks

- Fonts: Yeseva One and Victor Mono, SIL Open Font License, licenses in `fonts/`.
