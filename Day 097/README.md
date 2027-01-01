# Day 097: everything above you

About 17,000 working satellites circle the Earth right now. This page draws one light for each: 17,001 of them. The view starts beside the space station, 250 miles up, and pulls back while each layer lights up, until the sky is full.

Live at [day097.mirshod.uz](https://day097.mirshod.uz)

- Drag, or use the arrow keys, to turn the sky.
- Tap a layer to see it alone. Tap it again to bring everything back.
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
| `story.js` | The layers, all 17,001 orbits, the camera and the 16 second loop. |
| `shaders.js` | The Earth, the clouds, the trails and the satellites, in GLSL. The panel shows lines from this file and `story.js`. |
| `models.js` | The space station and three kinds of satellite, built from corners in code. |
| `sky.js` | Draws one moment of the loop with WebGL 2. |
| `page.js` | Your finger, the layer buttons and the code panel. |
| `img/` | Two maps of the Earth: by day, and the city lights by night. |

- **The first layer** is the space station.
- **The next 11,157** all belong to one internet network, 300 to 350 miles up. About two out of three working satellites are in it.
- **5,048 more** share the rest of low orbit, up to about 1,240 miles: weather, maps, pictures, phone calls and other internet networks. 95 out of 100 working satellites are in these low layers.
- **195** fly in the middle. Most of them are for finding your way: GPS, about 12,550 miles up, and the networks like it.
- **600** are far out. Most of them are 22,236 miles up, where one trip round takes exactly as long as the Earth takes to turn, so they stay over one spot.
- **One small function**, `fly`, moves every light. The graphics chip works it out for each satellite, each time the picture is drawn. Twice as far out means almost three times as long for one trip round.

## What is real and what is not

The numbers are working satellites in late December 2026, from CelesTrak's public list as counted by azmth.space. Other counts differ by several hundred, and the number goes up almost every week. The heights and the tilts of the big groups are the published ones, but this is a model and not a live map: each satellite is placed in its group by code, and a few small groups are simplified.

The space station is at its real size in the first seconds. All other satellites are drawn far larger than they are, or you could not see them. Time runs fast: the whole loop covers a little over an hour in orbit.

It needs a browser with WebGL 2. If the scene can't be drawn, the page shows a picture instead.

## Thanks

- The Earth by day and by night: NASA Blue Marble and NASA night lights, public domain.
- Coastlines for the water: Natural Earth, public domain.
- Fonts: Oxanium and Reddit Mono, SIL Open Font License, licenses in `fonts/`.
