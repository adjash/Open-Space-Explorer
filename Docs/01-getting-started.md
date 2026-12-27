# 1. Getting started

## Run the game

You need [nvm](https://github.com/nvm-sh/nvm) and [pnpm](https://pnpm.io). In Terminal:

```sh
cd ~/space-miner
nvm use          # picks the Node version in .nvmrc
pnpm install     # only the first time, or after package.json changes
pnpm dev         # opens the game in your browser
```

Leave `pnpm dev` running while you work. When you save a file, the page reloads by itself. CSS changes appear without a reload. Press Ctrl+C to stop.

## Make a first change

1. Open `src/data.js`.
2. Find `name: "Bent Shovel"` and change its `radius: 0.95` to `radius: 2`.
3. Save, go back to the browser and dig. The holes are twice as wide.
4. Undo the change.

`src/data.js` holds most numbers you will want to change, and is the safest file to experiment in.

## Cheats for testing

For trying new things, the [test world](11-test-world.md) is easier: `pnpm test-world` has everything unlocked and its own save.

While `pnpm dev` is running, the whole game is available as `game` in the browser console (Cmd+Option+J in Chrome). It is not there in the published version. Start playing first, then paste any of these:

```js
// Money
game.state.money = 99999;
game.ui.hud();

// Best tool, bag, jetpack, lamp and ore finder
game.state.gear = { tool: 3, bag: 3, jet: 2, lamp: 1, scanner: 1 };
game.setTool();
game.ui.hud();

// Best launch pad, and every rocket part owned and fitted
game.state.pad = 3;
game.setPad();
for (const slot of ["nose", "body", "engine", "fins"])
  game.state.owned[slot] = [0, 1, 2, 3, 4];
game.state.owned.boost = [2, 3, 4];
game.state.autopilot = true;
game.state.fit = { nose: 4, body: 4, engine: 4, fins: 4, boost: 4 };
game.setRocket();

// Teleport: x, height, z
game.player.pos.set(3, 7, 24);

// Jump to a goal. The first goal is 0
game.state.goal = 5;
game.ui.goal();

// Where am I?
game.player.pos;
```

These change your real save. Back it up first:

```js
copy(localStorage.getItem("open-space-explorer-1")); // copies the save. Paste it into a text file
```

To restore it, go to the title screen (reload and do not press Play), then run this with your saved text between the backticks:

```js
localStorage.setItem("open-space-explorer-1", `PASTE HERE`);
location.reload();
```

For a clean save without losing yours, open the game in a private window.

## Save your work to GitHub

Use a branch for each change, so `main` always works:

```sh
git checkout main && git pull        # start from the latest version
git checkout -b my-change            # new branch
# ...edit, then run pnpm test...
git add -A
git commit -m "Say what changed"
git push -u origin my-change         # then open a pull request on GitHub
```

| To                             | Run                       |
| ------------------------------ | ------------------------- |
| See what you changed           | `git diff`                |
| Throw away changes to one file | `git restore src/data.js` |
| Go back to main                | `git checkout main`       |

`git restore` cannot be undone.

## Publish the game

```sh
pnpm build       # writes the finished game to dist/
pnpm preview     # opens that version, to check it
```

Upload the contents of `dist/` to any static web host. There is no server or database. Paths are relative, so it also works in a subfolder. Opening `dist/index.html` by double-clicking does not work, because browsers block scripts loaded that way.

Each player's save lives in their own browser, tied to the web address. If you move the game to a new address, players start again.
