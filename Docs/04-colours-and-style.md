# 4. Colours and style

Colours live in five places. Change the ones you need.

| What                       | Where                                                                      |
| -------------------------- | -------------------------------------------------------------------------- |
| Menus and HUD              | `src/styles/`, plus one colour per menu in `src/interface/menus.js`        |
| Outlines                   | `INK` in `src/graphics/materials.js`, and `--ink` in `src/styles/base.css` |
| Ground, grass, sand, paths | `src/graphics/shaders/ground.frag.glsl`                                    |
| Sky, sea, sun and moon     | `sky.frag.glsl` and `sea.frag.glsl` in the same folder                     |
| Buildings, rockets, trees  | The files in `src/models/`                                                 |

Ore colours are `color` in `ITEMS` in `src/data.js`. They set the ore, glints, bag dots and field guide together.

## Menus and HUD

The main colours are at the top of `src/styles/base.css`:

```css
:root {
  --ink: #2a1f3d;
  --yel: #ffc933;
  --red: #ff5a4d;
  --blue: #3fa9f5;
  --teal: #2fc7b0;
  --white: #fff;
  --soft: #eaf4ff;
  color-scheme: light;
}
```

| Name     | Used for                                        |
| -------- | ----------------------------------------------- |
| `--ink`  | Text, borders, shadows, message boxes           |
| `--yel`  | Money, main buttons, progress bars, goal marker |
| `--red`  | Full bag, crosshair when you can't dig, sliders |
| `--blue` | Highlight around the selected button            |
| `--teal` | Bag bar                                         |
| `--soft` | Quiet buttons and speech strips                 |

Example: a mint and navy scheme. In `src/styles/base.css`, find:

```text
  --ink: #2a1f3d;
  --yel: #ffc933;
```

Replace with:

```text
  --ink: #14304a;
  --yel: #5fe3b0;
```

A few shades are written out in full, such as `#fff7dc` for menu footers and `#2a1f3d55` behind bars. Search `src/styles/` for `#` to find them.

**Menu headers.** Each menu passes its colour as the last value of `this.show(...)` in `src/interface/menus.js`:

| Menu                       | Colour                                |
| -------------------------- | ------------------------------------- |
| Forge                      | `#ef6a50`                             |
| Rocket Shop and launch pad | `#2f8fd8`                             |
| Star map                   | `#6a5acd`                             |
| Field guide                | `#2fae9c`                             |
| Flight results             | `#2fc7b0`, or `#ff5a4d` after a crash |

**Steering dial.** It is drawn in `src/game/flight-display.js`, with its own colours.

**Fonts.** Lilita One is for headings and Fredoka for text. To change one:

1. Run `pnpm add @fontsource/your-font`.
2. Change the `@import` at the top of `src/styles/main.css`.
3. Replace the font name everywhere in `src/styles/`.
4. Shop signs use `"Lilita One"` in `signTexture()` in `src/graphics/shapes.js`. Change it there too.

## Two kinds of number

[Shaders](02-how-it-works.md#shaders) write colours as `vec3(red, green, blue)`, from 0 to 1. The files need different numbers for the same colour:

- **Sky and sea** (`sky.frag.glsl`, `sea.frag.glsl`): divide each part of the colour by 255.
- **Ground** (`ground.frag.glsl`): the numbers are _linear_, so they look darker than you expect.

Paste this in the browser console to convert:

```js
const shaderColour = (hex) => {
  const parts = hex.match(/\w\w/g).map((pair) => parseInt(pair, 16) / 255);
  const toLinear = (value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  const write = (values) =>
    `vec3(${values.map((value) => value.toFixed(2)).join(", ")})`;
  return { sky: write(parts), ground: write(parts.map(toLinear)) };
};
shaderColour("#7ec850");
```

In shaders, whole numbers need a dot: write `1.`, not `1`.

## Ground and grass

In `src/graphics/shaders/ground.frag.glsl`:

| Part                         | Find                                                         |
| ---------------------------- | ------------------------------------------------------------ |
| Grass, dark and mid green    | `vec3(.13, .47, .10), vec3(.22, .60, .11)` in `grassColor()` |
| Grass, light patches         | `vec3(.33, .70, .13)`                                        |
| Tint of the grass photo      | `vec3 green =` in `groundPhotos()`                           |
| Sand                         | `vec3 sand = mix(`                                           |
| Paths                        | `vec3(.80, .58, .34), vec3(.72, .49, .28)`                   |
| Edge of paths                | `vec3(.55, .36, .2)`                                         |
| Glowing specks deep down     | `vec3(.25, .95, .85) * glow`                                 |
| Dirt, stone and other layers | `color` in `layers` in `src/data.js`                         |

Example: autumn grass. In `src/graphics/shaders/ground.frag.glsl`, find:

```glsl
vec3(.13, .47, .10), vec3(.22, .60, .11)
```

Replace with:

```glsl
vec3(.50, .24, .05), vec3(.66, .36, .07)
```

Then in `src/graphics/shaders/ground.frag.glsl`, find:

```glsl
vec3 green = vec3(.17, .27, .045)
```

Replace with:

```glsl
vec3 green = vec3(.42, .20, .035)
```

Grass blades, bushes and trees have their own colours in `scenery` in `src/models/plants-and-rocks.js`.

## Sky, sea and light

| Part                          | Where                                                                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Daytime sky                   | `horizon`, `teal` and `blue` in `daySky()` in `sky.frag.glsl`                                                            |
| Clouds seen from the ground   | `shaded`, `warm` and `bright` in `addClouds()` in `sky.frag.glsl`                                                        |
| Clouds you fly past           | `emissive: 0xc9bda6` in `src/world/scenery.js`                                                                           |
| Space                         | `nightSky()` in `sky.frag.glsl`                                                                                          |
| Sun                           | `vec3(1., .87, .3)` in `addSun()` in `sky.frag.glsl`                                                                     |
| Sea                           | `DEEP`, `MIDDLE` and `SHALLOW` in `sea.frag.glsl`                                                                        |
| Sunlight colour and strength  | `new THREE.DirectionalLight(0xffd6a0, 3.9)` in `src/game/game.js`                                                        |
| Fill light                    | `new THREE.HemisphereLight(0xb4d3e4, 0x7d5c44, 1.7)` in `game.js` (strength is also set in `updateLight()` in `view.js`) |
| Sun direction                 | `SUN` in `src/world/sky.js`                                                                                              |
| Fog, which hides the distance | `DAY_FOG` in `src/game/view.js`                                                                                          |
| Darkness in caves             | `CAVE_FOG` in `view.js`                                                                                                  |

If you change the horizon colour, change the fog to match, or the sea and hills will show an edge.

## Models

`src/models/shared-parts.js` starts with shared colours: `WOOD`, `METAL`, `RED`, `YELLOW`, `BLUE`, `TEAL`, `CREAM` and more. Changing one recolours everything that uses it. To use one in a file that does not have it yet, add its name to the `shared-parts.js` import at the top. Other colours are written next to each shape, such as `0x6ff5ff`.

## The inked look

| To change                     | Edit                                                                                      |
| ----------------------------- | ----------------------------------------------------------------------------------------- |
| Outline thickness on models   | `inkMaterial(width = 2.2` in `materials.js`                                               |
| Outline colour                | `INK` in `materials.js`                                                                   |
| Lines where things overlap    | `mix(1.1, 3.,` in `finish.frag.glsl`: thinnest and thickest                               |
| Pencil strokes in dark places | `* .7);` at the end of `addPencil()` in `finish.frag.glsl`                                |
| Shadows in corners            | `vec3(.26, .22, .28)` in `finish.frag.glsl`. Closer to 1 is lighter                       |
| Overall contrast              | `.5 - .3 * uCave` in `finish.frag.glsl`                                                   |
| Warm light and cool shade     | The two `vec3` values on the line after it                                                |
| Dark corners of the screen    | `dot(fromMiddle, fromMiddle) * .5` in `finish.frag.glsl`                                  |
| How stepped the light is      | `0.35 * steps + 0.65 * natural` in `materials.js`. More `steps` looks more like a cartoon |
| How rusty painted metal is    | `smoothstep(.17, .4,` in `surfaces.glsl`. Lower numbers mean more rust                    |
| How sharp box edges are       | `radius * 0.45` in `roundedBox()` in `shapes.js`                                          |

Example: a cleaner world with less rust. In `src/graphics/shaders/surfaces.glsl`, find:

```text
float chips = smoothstep(.17, .4,
```

Replace with:

```text
float chips = smoothstep(.27, .5,
```

**Textures.** Each file in `public/textures/` is 1024 wide and 2048 tall: the photo on top, and its ink lines in white on black underneath. Replace a file to change a surface. Edges must match up, because the picture repeats.

Use `toonMaterial({ vertexColors: true })` for new materials, so they match everything else.
