# Open Space Explorer docs

How to change, extend and maintain the game. Each guide is short and stands alone.

| Guide                                                          | Read it to                                                             |
| -------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [1. Getting started](01-getting-started.md)                    | Run the game, make a first change, use cheats, save to GitHub, publish |
| [2. How it works](02-how-it-works.md)                          | Find the right file, and understand the game loop, modes and saves     |
| [3. Content and balance](03-content-and-balance.md)            | Change prices, ores, tools, upgrades and goals                         |
| [4. Colours and style](04-colours-and-style.md)                | Recolour the menus, world, sky and models                              |
| [5. Player and controls](05-player-and-controls.md)            | Change speed, jumping, camera, keys and controller buttons             |
| [6. World and objects](06-world-and-objects.md)                | Build models, place them, make them solid, make them usable            |
| [7. Scenes and planets](07-scenes-and-planets.md)              | Add menus, rooms, game modes and new planets                           |
| [8. Rockets and flight](08-rockets-and-flight.md)              | Change parts, physics and launch pads                                  |
| [9. Screen, sound and effects](09-screen-sound-and-effects.md) | Add messages, HUD items, sounds and particles                          |
| [10. Upgrades and fixes](10-upgrades-and-fixes.md)             | Update packages, protect saves, keep it fast, fix common problems      |
| [11. Test world](11-test-world.md)                             | Try new buildings, tools, ores and rockets on a separate map           |

## I want to...

| Change                                       | Go to                                                                                                         |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Change a price, or how much an ore sells for | [Content: quick changes](03-content-and-balance.md#quick-changes)                                             |
| Add an ore                                   | [Content: add an ore](03-content-and-balance.md#add-an-ore)                                                   |
| Add an upgrade to the Forge                  | [Content: add an upgrade](03-content-and-balance.md#add-an-upgrade)                                           |
| Change the colour scheme                     | [Colours: menus](04-colours-and-style.md#menus-and-hud) and [world](04-colours-and-style.md#ground-and-grass) |
| Run faster or jump higher                    | [Player: movement numbers](05-player-and-controls.md#movement-numbers)                                        |
| Add a key or controller button               | [Player: add a control](05-player-and-controls.md#add-a-control)                                              |
| Add an object to the world                   | [World: add an object](06-world-and-objects.md#add-an-object)                                                 |
| Make an object solid                         | [World: collision](06-world-and-objects.md#collision)                                                         |
| Check that nothing broke                     | [Upgrades: test your changes](10-upgrades-and-fixes.md#test-your-changes)                                     |
| Do something when the player presses E       | [World: make it usable](06-world-and-objects.md#make-it-usable)                                               |
| Add a menu                                   | [Scenes: add a menu](07-scenes-and-planets.md#add-a-menu)                                                     |
| Add a room or separate scene                 | [Scenes: add a scene](07-scenes-and-planets.md#add-a-scene)                                                   |
| Add a planet                                 | [Scenes: add a planet](07-scenes-and-planets.md#add-a-planet)                                                 |
| Add a sound                                  | [Screen: sounds](09-screen-sound-and-effects.md#sounds)                                                       |
| Try something new safely                     | [Test world](11-test-world.md)                                                                                |

## How to read the examples

The examples show a short snippet to search for. In VS Code, press Cmd+Shift+F and paste it.

- **Find** is text that is already in the file.
- **Replace with** swaps that text.
- **Add after it** goes straight after that text. Start a new line there.

Each example was tried on the version of the game these docs were written for. If a snippet is no longer there, the code has moved on: search for the function name instead.
