// Everything that can be placed or used in the test world: the real game's things, then yours.
import { ITEMS, PLANETS, TOOLS } from "../data.js";
import * as models from "../models/index.js";
import { plantModel } from "../world/scenery.js";
import {
  NEW_BUILDINGS,
  NEW_ORES,
  NEW_ROCKETS,
  NEW_TOOLS,
} from "./new-things.js";

// This file is only loaded in the test world, so the real game never sees these.
TOOLS.push(...NEW_TOOLS);
Object.assign(ITEMS, NEW_ORES);

const oreTypes = Object.keys(ITEMS).filter((type) => ITEMS[type].hp);

export const TEST_PLANET = {
  ...PLANETS.home,
  name: "Test world",
  empty: true, // flat, with no caves, plants or ore on the surface
  ores: oreTypes,
};

const person = () =>
  models.person({ shirt: 0x3fa9f5, skin: 0xe0a57e, hair: 0x4a2f20 });

/** Things to place, by tab. `isNew` marks the ones from new-things.js. */
export const PLACEABLE = {
  Buildings: [
    ...NEW_BUILDINGS.map((thing) => ({ solid: true, ...thing, isNew: true })),
    { name: "Forge", solid: true, model: models.forge },
    { name: "Rocket Shop", solid: true, model: models.shop },
    { name: "Launch pad", model: () => models.pad(2) },
    { name: "Person", solid: true, model: person },
  ],
  Ores: oreTypes.map((type) => ({
    name: ITEMS[type].name,
    ore: type,
    isNew: type in NEW_ORES,
  })),
  Plants: Object.keys(models.scenery)
    .filter((plant) => plant !== "cloud")
    .map((plant) => ({
      name: plant[0].toUpperCase() + plant.slice(1),
      model: () => plantModel(plant),
    })),
};
export const findThing = (name) =>
  Object.values(PLACEABLE)
    .flat()
    .find((thing) => thing.name === name);

export const isNewTool = (tool) => NEW_TOOLS.includes(tool);
export { NEW_ROCKETS };
