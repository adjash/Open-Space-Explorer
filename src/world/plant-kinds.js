// Which plants grow on the island, how many, and where.
//
// size: smallest and largest. lean: 0 grows straight up, 1 follows the slope of the ground.
// detailRange: metres within which the detailed model is used (leave it out for small plants).
// drawRange: metres beyond which it is not drawn. outlined: gets an ink outline of its own.
// grows: receives a place, and says whether this plant grows there.
const EVERYWHERE = 999;

export const PLANT_KINDS = {
  tree: {
    count: 150,
    size: [0.85, 1.5],
    lean: 0,
    detailRange: 26,
    drawRange: EVERYWHERE,
    grows: (place) =>
      place.height > 2.6 &&
      place.height < 13 &&
      place.fromTown > 22 &&
      place.fromPad > 20 &&
      place.forest > 0.02 &&
      place.flatness > 0.8,
  },
  pine: {
    count: 90,
    size: [0.9, 1.7],
    lean: 0,
    detailRange: 26,
    drawRange: EVERYWHERE,
    grows: (place) =>
      place.height > 8 &&
      place.height < 17 &&
      place.fromTown > 24 &&
      place.fromPad > 21 &&
      place.flatness > 0.7,
  },
  palm: {
    count: 46,
    size: [0.9, 1.35],
    lean: 0,
    detailRange: 26,
    drawRange: EVERYWHERE,
    outlined: true,
    grows: (place) =>
      place.height > 1.1 &&
      place.height < 2.1 &&
      place.fromTown > 24 &&
      place.fromPad > 13,
  },
  bush: {
    count: 110,
    size: [0.7, 1.3],
    lean: 0.6,
    detailRange: 20,
    drawRange: EVERYWHERE,
    grows: (place) =>
      place.height > 2.4 &&
      place.height < 13 &&
      place.fromTown > 18 &&
      place.fromPad > 11,
  },
  rock: {
    count: 80,
    size: [0.5, 1.5],
    lean: 0.7,
    detailRange: 22,
    drawRange: EVERYWHERE,
    outlined: true,
    grows: (place) => place.fromTown > 20 && place.fromPad > 12,
  },
  flower: {
    count: 420,
    size: [0.8, 1.4],
    lean: 0.8,
    drawRange: 36,
    grows: (place) => place.height > 2.4 && place.height < 12,
  },
  tuft: {
    count: 5200,
    size: [0.8, 1.7],
    lean: 0.9,
    drawRange: 42,
    grows: (place) => place.height > 2.3 && place.height < 13.5,
  },
  grass: {
    count: 24000,
    size: [0.4, 1],
    lean: 0.9,
    drawRange: 30,
    grows: (place) => place.height > 2.3 && place.height < 13.5,
  },
};
