# 4. Colours and style

Colours live in five places. Change the ones you need.

| What                       | Where                                                    |
| -------------------------- | -------------------------------------------------------- |
| Menus and HUD              | `src/style.css`, plus one colour per menu in `src/ui.js` |
| Outlines                   | `INK` in `src/toon.js`, and `--ink` in `src/style.css`   |
| Ground, grass, sand, paths | `buildMaterial()` in `src/terrain.js`                    |
| Sky, sea, sun and moon     | `Sky` in `src/world.js`                                  |
| Buildings, rockets, trees  | `src/models.js`                                          |

Ore colours are `color` in `ITEMS` in `src/data.js`. They set the ore, glints, bag dots and field guide together.

## Menus and HUD

The main colours are at the top of `src/style.css`:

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

Example: a mint and navy scheme. In `src/style.css`, find:

```text
  --ink: #2a1f3d;
  --yel: #ffc933;
```

Replace with:

```text
  --ink: #14304a;
  --yel: #5fe3b0;
```

A few shades are written out in full, such as `#fff7dc` for menu footers and `#2a1f3d55` behind bars. Search the file for `#` to find them.

**Menu headers.** Each menu passes its colour as the last value of `this.show(...)` in `src/ui.js`:

| Menu                       | Colour                                |
| -------------------------- | ------------------------------------- |
| Forge                      | `#ef6a50`                             |
| Rocket Shop and launch pad | `#2f8fd8`                             |
| Star map                   | `#6a5acd`                             |
| Field guide                | `#2fae9c`                             |
| Flight results             | `#2fc7b0`, or `#ff5a4d` after a crash |

**Steering dial.** It is drawn in `flightHud()` in `main.js`, with its own colours.

**Fonts.** Lilita One is for headings and Fredoka for text. To change one:

1. Run `pnpm add @fontsource/your-font`.
2. Change the `@import` at the top of `style.css`.
3. Replace the font name everywhere in `style.css`.
4. Shop signs use `"Lilita One"` in `signTexture()` in `toon.js`. Change it there too.

## Two kinds of number

Graphics code (the long text blocks inside `terrain.js` and `world.js`) writes colours as `vec3(red, green, blue)`, from 0 to 1. The two files need different numbers for the same colour:

- **Sky and sea** (`world.js`): divide each part of the colour by 255.
- **Ground** (`terrain.js`): the numbers are _linear_, so they look darker than you expect.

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

In this code, whole numbers need a dot: write `1.`, not `1`.

## Ground and grass

In `buildMaterial()` in `src/terrain.js`:

| Part                         | Find                                   |
| ---------------------------- | -------------------------------------- |
| Grass, dark and mid green    | `vec3 grass = mix(`                    |
| Grass, light patches         | `grass = mix(grass, vec3(.33,.70,.13)` |
| Sand                         | `vec3 sand = mix(`                     |
| Paths                        | `vec3 pathc = mix(`                    |
| Edge of paths                | `vec3(.55,.36,.2)`                     |
| Glowing specks deep down     | `vec3(.25, .95, .85) * glow`           |
| Dirt, stone and other layers | `color` in `layers` in `data.js`       |

Example: autumn grass. In `src/terrain.js`, find:

```glsl
vec3 grass = mix(vec3(.13,.47,.10), vec3(.22,.60,.11),
```

Replace with:

```glsl
vec3 grass = mix(vec3(.50,.24,.05), vec3(.66,.36,.07),
```

Then in `src/terrain.js`, find:

```glsl
grass = mix(grass, vec3(.33,.70,.13),
```

Replace with:

```glsl
grass = mix(grass, vec3(.80,.50,.10),
```

Grass blades, bushes and trees have their own colours in `scenery` at the bottom of `src/models.js`.

## Sky, sea and light

| Part                          | Where                                                                                                 |
| ----------------------------- | ----------------------------------------------------------------------------------------------------- |
| Daytime sky                   | `vec3 day = mix(` in `world.js`: first colour at the horizon, second above it                         |
| Clouds seen from the ground   | `vec3 clouds(` in `world.js`: shaded, middle and sunlit colours                                       |
| Clouds you fly past           | `emissive: 0xc9bda6` in `world.js`                                                                    |
| Space                         | `vec3 nt = mix(` in `world.js`                                                                        |
| Sun                           | `vec3(1.,.87,.3)` in `world.js`                                                                       |
| Sea, deep to shallow          | `vec3 deep =`, `mid =`, `sh =` in `world.js`                                                          |
| Sunlight colour and strength  | `new THREE.DirectionalLight(0xffd6a0, 3.9)` in `main.js`                                              |
| Fill light                    | `new THREE.HemisphereLight(0xb4d3e4, 0x7d5c44, 1.7)` in `main.js` (strength is also set in `frame()`) |
| Sun direction                 | `SUN` in `world.js`                                                                                   |
| Fog, which hides the distance | `DAY_FOG` in `main.js`                                                                                |
| Darkness in caves             | `0x1a130f` in `main.js`                                                                               |

If you change the horizon colour, change the fog to match, or the sea and hills will show an edge.

## Models

`src/models.js` starts with shared colours: `WOOD`, `METAL`, `RED`, `YELLOW`, `BLUE`, `TEAL`, `CREAM` and more. Changing one recolours everything that uses it. Other colours are written next to each shape, such as `0xef6a50` for the Forge roof.

## The inked look

| To change                     | Edit                                                                                 |
| ----------------------------- | ------------------------------------------------------------------------------------ |
| Outline thickness on models   | `inkMaterial(width = 2.2` in `toon.js`                                               |
| Outline colour                | `INK` in `toon.js`                                                                   |
| Lines where things overlap    | `mix(1.1, 3.,` in `picture.js`: thinnest and thickest                                |
| Pencil strokes in dark places | `* .7);` at the end of the `c = mix(c, c * .42, stroke` line in `picture.js`         |
| Shadows in corners            | `vec3(.26, .22, .28)` in `picture.js`. Closer to 1 is lighter                        |
| Overall contrast              | `.5 - .3 * uCave` in `picture.js`                                                    |
| Warm light and cool shade     | The two `vec3` values on the line after it                                           |
| Dark corners of the screen    | `dot(middle, middle) * .5` in `picture.js`                                           |
| How stepped the light is      | `0.35 * steps + 0.65 * natural` in `toon.js`. More `steps` looks more like a cartoon |
| How rusty painted metal is    | `smoothstep(.17, .4,` in `surfaces.js`. Lower numbers mean more rust                 |
| How sharp box edges are       | `radius * 0.45` in `roundedBox()` in `toon.js`                                       |

Example: a cleaner world with less rust. In `src/surfaces.js`, find:

```text
float chips = smoothstep(.17, .4,
```

Replace with:

```text
float chips = smoothstep(.27, .5,
```

**Textures.** Each file in `public/textures/` is 1024 wide and 2048 tall: the photo on top, and its ink lines in white on black underneath. Replace a file to change a surface. Edges must match up, because the picture repeats.

Use `toonMaterial({ vertexColors: true })` for new materials, so they match everything else.
