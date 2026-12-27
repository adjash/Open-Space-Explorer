# 11. Test world

A separate, flat map for trying new buildings, tools, ores and rockets. Nothing costs money, everything is unlocked, and it can't affect your real game.

```sh
pnpm test-world
```

It opens at `localhost:5180`, so it can run next to `pnpm dev`. `pnpm test` is something else: it runs the automatic checks.

## The test menu

Press T, or LT on a controller.

| Tab     | What you can do                                                     |
| ------- | ------------------------------------------------------------------- |
| Place   | Put a building, ore or plant where you are looking, and remove them |
| Tools   | Hold any tool, and pick a jetpack, light or ore finder              |
| Rockets | Choose a rocket, a launch pad and endless fuel                      |
| World   | Jump to town, the pad or an open field, fill your bag, start again  |

The Forge, Rocket Shop and launch pad are there too, and work as usual. You can't dig in town or by the pad, so use **Open field for digging**.

What you place, dig and choose is saved. **Reset the test world** clears it.

## Make something new

Everything new goes in one file: `src/test-world/new-things.js`. It has an example of each kind to copy. Save the file and the test world reloads, with your new thing in the test menu marked **New**.

| List            | Makes                               | The values are explained in                                          |
| --------------- | ----------------------------------- | -------------------------------------------------------------------- |
| `NEW_BUILDINGS` | Anything that stands on the ground  | [Build a model](06-world-and-objects.md#build-a-model)               |
| `NEW_TOOLS`     | Something to dig with               | [Content: quick changes](03-content-and-balance.md#quick-changes)    |
| `NEW_ORES`      | Ore, on the surface and underground | [Content: quick changes](03-content-and-balance.md#quick-changes)    |
| `NEW_ROCKETS`   | A whole rocket, with its own look   | [Change a part's look](08-rockets-and-flight.md#change-a-parts-look) |

For example, a wooden tower. In `src/test-world/new-things.js`, find:

```text
export const NEW_BUILDINGS = [
```

Add after it:

```js
  {
    name: "Tower",
    model() {
      return new Kit()
        .add(roundedCylinder(1.5, 6, 1.2), WOOD)
        .add(roundedCylinder(1.9, 1.6, 0.1), RED, 0, 6, 0)
        .mesh();
    },
  },
```

Good to know:

- **Buildings** are solid boxes that fit around the model. Add `solid: false` to walk through one.
- **Tools** need `draw(kit, gripUpright)`. `gripUpright([x, y, z], 1)` adds the hand.
- **Rockets** borrow their weight, fuel and thrust from the parts in `fit`. The model stands on `y = 0`.
- **Names** must be different, because the save uses them to remember what you placed.
- To test other changes, such as walking speed or the sky, edit the normal files. The test world uses the same code. Those changes **do** affect the real game.

## Move it into the real game

When you like it, cut it from `new-things.js` and paste it here:

| From            | To                                                                                                                                                                                       |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEW_BUILDINGS` | Follow [Add an object](06-world-and-objects.md#add-an-object)                                                                                                                            |
| `NEW_TOOLS`     | The end of `TOOLS` in `src/data.js`, without `draw`. Put what `draw` does in `tool()` in `src/models/tools.js`, as in [Add a digging tool](03-content-and-balance.md#add-a-digging-tool) |
| `NEW_ORES`      | The end of `ITEMS` in `src/data.js`, and its name at the end of `ores`, as in [Add an ore](03-content-and-balance.md#add-an-ore)                                                         |
| `NEW_ROCKETS`   | The game builds rockets from parts, so split the look into parts, as in [Add a sixth tier](08-rockets-and-flight.md#add-a-sixth-tier)                                                    |

## How it stays separate

- `src/main.js` starts `TestGame` instead of `Game` in this mode only. `pnpm build` leaves all of `src/test-world/` out.
- It saves under its own name, `open-space-explorer-test-world`.
- The map is `TEST_PLANET` in `src/test-world/catalogue.js`. `empty: true` makes it flat, with no plants or caves.
