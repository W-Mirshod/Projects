# Day 003: a flower from your name

A coral flower opens in the evening sun. The wind takes it away as dust, and the dust grows into a glowing flower at night. There are no pictures, models or video files here: every petal, shadow and drop of dew is drawn live by code, with no libraries.

Live at [day003.mirshod.uz](https://day003.mirshod.uz)

- Type a name: its letters decide the colour, the shape and the number of petals. Copy the link and send it. Links look like `/?to=Emma`.
- Tap the flower to blow it away.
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
| `shaders.js` | The petals, light, wind, dust and background, in GLSL. The panel shows lines from this file and from `story.js`. |
| `flower.js` | Draws one moment of the 12.8 second loop with WebGL 2. |
| `story.js` | Says when things happen, and turns a name into a flower. |
| `page.js` | The name box, the link, looking around, the wind and the code panel. |

- **The petals** are one flat sheet, bent again and again. Each one turns by the golden angle, as in real flowers, so they never line up.
- **The light** goes through the petals as well as onto them. The sun has its own view of the flower, to know what is in shadow.
- **The wind** moves tens of thousands of grains that sit on the petals. As each petal dissolves, its grains take over and fly.
- **The name** becomes one number, and that number picks everything else. The same name always grows the same flower.

It needs a browser with WebGL 2. If the scene can't be drawn, the page shows a picture instead.

## Thanks

- Fonts: Geologica and JetBrains Mono, SIL Open Font License, licences in `fonts/`.
